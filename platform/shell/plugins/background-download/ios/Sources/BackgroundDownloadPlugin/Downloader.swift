import Foundation
import UIKit
import UserNotifications

/// Why a call failed; `code` is the `reason` the JavaScript side sees.
struct Failure: Error {
    let code: String
    let message: String

    static func notFound(_ id: String) -> Failure {
        Failure(code: "NotFound", message: "No download with id \"\(id)\".")
    }
}

/// Runs every download in one background URLSession, which the system keeps
/// going while the app is suspended or terminated, and keeps the records in
/// step with it. All state lives on one serial queue, which is also the
/// session's delegate queue.
final class Downloader: NSObject, URLSessionDownloadDelegate {
    static let identifier = "kestack.background-download"
    static let shared = Downloader()

    private static let liveStatusUpsert = Notification.Name("kestack.live-status.upsert")
    private static let liveStatusEnd = Notification.Name("kestack.live-status.end")

    /// Set by `handleEvents` when the system wakes the app for this session.
    private static let lock = NSLock()
    private static var systemCompletion: (() -> Void)?

    static func wake(completionHandler: @escaping () -> Void) {
        lock.lock()
        systemCompletion = completionHandler
        lock.unlock()
        _ = shared
    }

    /// Called on the state queue for every change; the plugin forwards it to JavaScript.
    var onChange: ((Record) -> Void)?

    private let queue = DispatchQueue(label: "kestack.background-download.state")
    private let store = Store()
    private var session: URLSession!
    private var lastSaved: [String: Date] = [:]
    private var lastTold: [String: Date] = [:]
    private var pausing: Set<String> = []

    private override init() {
        super.init()
        let configuration = URLSessionConfiguration.background(withIdentifier: Self.identifier)
        configuration.sessionSendsLaunchEvents = true
        configuration.isDiscretionary = false
        let delegateQueue = OperationQueue()
        delegateQueue.maxConcurrentOperationCount = 1
        delegateQueue.underlyingQueue = queue
        // Creating the session with the same identifier reattaches to tasks
        // started before a relaunch, and delivers the events they left.
        session = URLSession(configuration: configuration, delegate: self, delegateQueue: delegateQueue)
        reconcile()
    }

    // MARK: Calls from the plugin

    func run(_ work: @escaping () -> Void) { queue.async(execute: work) }

    func list() -> [Record] { store.sorted }

    func get(_ id: String) -> Record? { store[id] }

    func start(
        id: String,
        url: String,
        title: String,
        headers: [String: String],
        whenDone: Record.Notice?,
        liveStatus: Bool,
        liveStatusGroup: String?,
        liveStatusDeepLink: String? = nil
    ) -> Result<Record, Failure> {
        if store[id] != nil {
            return .failure(Failure(code: "Exists", message: "A download with id \"\(id)\" already exists. Remove it first."))
        }
        guard let target = URL(string: url), let scheme = target.scheme?.lowercased(),
              scheme == "http" || scheme == "https" else {
            return .failure(Failure(code: "Failed", message: "Not an absolute http(s) URL: \(url)"))
        }
        var request = URLRequest(url: target)
        for (name, value) in headers { request.setValue(value, forHTTPHeaderField: name) }
        let record = Record(
            id: id, url: target.absoluteString, title: title, state: "running",
            received: 0, total: nil, error: nil, headers: headers, createdAt: Date(),
            fileName: nil, resumes: 0, whenDone: whenDone,
            liveStatus: liveStatus, liveStatusGroup: liveStatusGroup,
            liveStatusDeepLink: liveStatusDeepLink)
        store.clearResumeData(for: id)
        store.put(record)
        let task = session.downloadTask(with: request)
        task.taskDescription = id
        task.resume()
        tell(record)
        publishLiveStatus(record)
        return .success(record)
    }

    /// Pauses an active download while saving URLSession resumeData so `resume`
    /// can continue from where it stopped.
    func pause(_ id: String) -> Result<Void, Failure> {
        guard var record = store[id] else { return .failure(.notFound(id)) }
        if record.isFinished || record.state == "paused" { return .success(()) }
        pausing.insert(id)
        record.state = "paused"
        record.error = nil
        store.put(record)
        tell(record)
        publishLiveStatus(record)
        session.getAllTasks { tasks in
            let matching = tasks.compactMap { $0 as? URLSessionDownloadTask }.filter { $0.taskDescription == id }
            if matching.isEmpty {
                self.queue.async { self.pausing.remove(id) }
                return
            }
            for task in matching {
                task.cancel { data in
                    self.queue.async {
                        if let data { self.store.saveResumeData(data, for: id) }
                        self.pausing.remove(id)
                    }
                }
            }
        }
        return .success(())
    }

    /// Resumes a paused or failed download using saved resumeData when available.
    func resume(_ id: String) -> Result<Record, Failure> {
        guard var record = store[id] else { return .failure(.notFound(id)) }
        if record.state == "done" || record.state == "running" { return .success(record) }
        pausing.remove(id)
        record.state = "running"
        record.error = nil
        store.put(record)

        let task: URLSessionDownloadTask
        if let resumeData = store.loadResumeData(for: id) {
            store.clearResumeData(for: id)
            task = session.downloadTask(withResumeData: resumeData)
        } else if let target = URL(string: record.url) {
            var request = URLRequest(url: target)
            for (name, value) in record.headers { request.setValue(value, forHTTPHeaderField: name) }
            task = session.downloadTask(with: request)
        } else {
            return .failure(Failure(code: "Failed", message: "Invalid URL for download \"\(id)\"."))
        }
        task.taskDescription = id
        task.resume()
        tell(record)
        publishLiveStatus(record)
        return .success(record)
    }

    /// A finished download is left as it is.
    func cancel(_ id: String) -> Result<Void, Failure> {
        guard var record = store[id] else { return .failure(.notFound(id)) }
        if record.isFinished { return .success(()) }
        pausing.remove(id)
        record.state = "cancelled"
        record.error = nil
        store.clearResumeData(for: id)
        store.put(record)
        tell(record)
        endLiveStatus(record)
        cancelTasks(id)
        return .success(())
    }

    func remove(_ id: String) {
        pausing.remove(id)
        let existing = store[id]
        cancelTasks(id)
        store.delete(id)
        if let existing { endLiveStatus(existing) }
    }

    func file(_ id: String) -> Result<URL, Failure> {
        guard let record = store[id] else { return .failure(.notFound(id)) }
        guard record.state == "done" else {
            return .failure(Failure(code: "NotFound", message: "Download \"\(id)\" is \(record.state); it has no file yet."))
        }
        guard let url = store.fileURL(record) else {
            return .failure(Failure(code: "NotFound", message: "The file of download \"\(id)\" is gone."))
        }
        return .success(url)
    }

    /// Re-syncs all active URLSession tasks and pushes current records to JS
    /// when the app returns to the foreground (fixes stale WKWebView state).
    func sync() {
        session.getAllTasks { tasks in
            self.queue.async {
                for task in tasks {
                    guard let id = task.taskDescription, var record = self.store[id], !record.isFinished else { continue }
                    record.state = task.state == .suspended ? "paused" : "running"
                    record.received = max(record.received, task.countOfBytesReceived)
                    if task.countOfBytesExpectedToReceive > 0 {
                        record.total = task.countOfBytesExpectedToReceive
                    }
                    self.store.put(record)
                    self.publishLiveStatus(record)
                }
                for record in self.store.sorted {
                    self.tell(record)
                }
            }
        }
    }

    // MARK: URLSession events

    func urlSession(_ session: URLSession, downloadTask: URLSessionDownloadTask, didWriteData bytesWritten: Int64,
                    totalBytesWritten: Int64, totalBytesExpectedToWrite: Int64) {
        guard let id = downloadTask.taskDescription, var record = store[id], !record.isFinished, record.state != "paused" else { return }
        record.state = "running"
        record.received = totalBytesWritten
        record.total = totalBytesExpectedToWrite > 0 ? totalBytesExpectedToWrite : record.total
        let now = Date()
        if now.timeIntervalSince(lastSaved[id] ?? .distantPast) > 2 {
            store.put(record)
            lastSaved[id] = now
        } else {
            store.putQuietly(record)
        }
        if now.timeIntervalSince(lastTold[id] ?? .distantPast) > 0.25 {
            tell(record)
            publishLiveStatus(record)
            lastTold[id] = now
        }
    }

    /// The file must be moved before this returns: the system deletes it afterwards.
    func urlSession(_ session: URLSession, downloadTask: URLSessionDownloadTask, didFinishDownloadingTo location: URL) {
        guard let id = downloadTask.taskDescription, var record = store[id], !record.isFinished else { return }
        store.clearResumeData(for: id)
        let response = downloadTask.response as? HTTPURLResponse
        if let status = response?.statusCode, !(200..<300).contains(status) {
            record.state = "failed"
            record.error = "HTTP \(status)"
        } else {
            let name = Self.fileName(response: downloadTask.response, url: record.url)
            do {
                record.fileName = try store.keep(location, for: id, named: name)
                let attributes = try? FileManager.default.attributesOfItem(
                    atPath: store.folder(id).appendingPathComponent(name).path)
                let size = (attributes?[.size] as? NSNumber)?.int64Value
                record.received = size ?? downloadTask.countOfBytesReceived
                record.total = record.received
                record.state = "done"
                record.error = nil
            } catch {
                record.state = "failed"
                record.error = "The file could not be stored: \(error.localizedDescription)"
            }
        }
        store.put(record)
        tell(record)
        publishLiveStatus(record)
        if record.state == "done" {
            announce(record, failed: false)
        } else if record.state == "failed" {
            announce(record, failed: true)
        }
    }

    func urlSession(_ session: URLSession, task: URLSessionTask, didCompleteWithError error: Error?) {
        guard let id = task.taskDescription, var record = store[id], !record.isFinished else { return }
        let nsError = error as NSError?
        let resumeData = nsError?.userInfo[NSURLSessionDownloadTaskResumeData] as? Data

        // Ignore cancellations triggered by explicit `pause(id)`.
        if pausing.contains(id) || record.state == "paused" {
            if let resumeData { store.saveResumeData(resumeData, for: id) }
            return
        }

        let reason = nsError?.userInfo[NSURLErrorBackgroundTaskCancelledReasonKey] as? Int
        if reason == NSURLErrorCancelledReasonUserForceQuitApplication {
            // A force-quit stops every transfer. Continue where it stopped when the server allows it.
            if let resumeData, record.resumes < 3 {
                record.resumes += 1
                store.put(record)
                let resumed = session.downloadTask(withResumeData: resumeData)
                resumed.taskDescription = id
                resumed.resume()
                return
            }
            if let resumeData { store.saveResumeData(resumeData, for: id) }
            record.error = "The app was force-quit, which stops downloads on iOS. Resume or start it again."
        } else if let nsError {
            if let resumeData { store.saveResumeData(resumeData, for: id) }
            record.error = nsError.localizedDescription
        } else {
            record.error = "The download ended without a file."
        }
        record.state = "failed"
        store.put(record)
        tell(record)
        publishLiveStatus(record)
        announce(record, failed: true)
    }

    func urlSessionDidFinishEvents(forBackgroundURLSession session: URLSession) {
        store.flush()
        Self.lock.lock()
        let completion = Self.systemCompletion
        Self.systemCompletion = nil
        Self.lock.unlock()
        if let completion { DispatchQueue.main.async(execute: completion) }
    }

    // MARK: LiveStatus native bridge

    private func publishLiveStatus(_ record: Record) {
        guard record.liveStatus == true else { return }
        let statusId = "download:\(record.id)"
        let mappedState: String
        switch record.state {
        case "done": mappedState = "done"
        case "failed": mappedState = "failed"
        case "paused": mappedState = "paused"
        default: mappedState = "active"
        }
        let subtitle: String
        if record.state == "done" {
            subtitle = "Ready offline · \(Self.formatBytes(record.received))"
        } else if record.state == "failed" {
            subtitle = record.error ?? "Download failed"
        } else if record.state == "paused" {
            subtitle = "Paused · \(Self.formatBytes(record.received))"
        } else if let total = record.total, total > 0 {
            subtitle = "\(Self.formatBytes(record.received)) / \(Self.formatBytes(total))"
        } else {
            subtitle = record.received > 0 ? Self.formatBytes(record.received) : "Downloading in background…"
        }

        var entry: [String: Any] = [
            "id": statusId,
            "title": record.title,
            "subtitle": subtitle,
            "icon": "download",
            "state": mappedState,
            "body": [
                "kind": "progress",
                "current": Double(record.received),
                "total": record.total.map { Double($0) as Any } ?? NSNull(),
                "unit": "bytes"
            ]
        ]
        if let group = record.liveStatusGroup { entry["group"] = group }
        if let deepLink = record.liveStatusDeepLink { entry["deepLink"] = deepLink }
        NotificationCenter.default.post(name: Self.liveStatusUpsert, object: nil, userInfo: ["entry": entry])

        if record.state == "done" || record.state == "failed" {
            NotificationCenter.default.post(
                name: Self.liveStatusEnd,
                object: nil,
                userInfo: [
                    "id": statusId,
                    "title": record.title,
                    "subtitle": subtitle,
                    "state": mappedState,
                    "dismissAfterMs": 5000.0
                ]
            )
        }
    }

    private func endLiveStatus(_ record: Record) {
        guard record.liveStatus == true else { return }
        NotificationCenter.default.post(
            name: Self.liveStatusEnd,
            object: nil,
            userInfo: ["id": "download:\(record.id)"]
        )
    }

    // MARK: Helpers

    /// The system wakes the app for this even when it was closed. Shown only off
    /// screen; not shown at all when the person never allowed notifications.
    /// `cap_extra` is where `@capacitor/local-notifications` reads a tap's data.
    private func announce(_ record: Record, failed: Bool) {
        guard let note = record.whenDone else { return }
        DispatchQueue.main.async {
            guard UIApplication.shared.applicationState != .active else { return }
            let content = UNMutableNotificationContent()
            content.title = failed ? "Download failed" : note.title
            content.body = failed ? "\(record.title): \(record.error ?? "Tap to resume")" : note.body
            content.sound = .default
            if let data = note.data { content.userInfo = ["cap_extra": ["data": data]] }
            let request = UNNotificationRequest(
                identifier: String(Int.random(in: 1...Int(Int32.max))), content: content, trigger: nil)
            UNUserNotificationCenter.current().add(request)
        }
    }

    private func tell(_ record: Record) { onChange?(record) }

    private func cancelTasks(_ id: String) {
        session.getAllTasks { tasks in
            tasks.filter { $0.taskDescription == id }.forEach { $0.cancel() }
        }
    }

    /// After a launch: picks up the tasks the system still runs. A download
    /// with no task and no pending event is marked failed, so it never stays
    /// `running` forever. Events left by finished tasks arrive first.
    private func reconcile() {
        session.getAllTasks { tasks in
            self.queue.async {
                for task in tasks {
                    guard let id = task.taskDescription, var record = self.store[id], !record.isFinished else { continue }
                    record.state = task.state == .suspended ? "paused" : "running"
                    record.received = task.countOfBytesReceived
                    if task.countOfBytesExpectedToReceive > 0 { record.total = task.countOfBytesExpectedToReceive }
                    self.store.put(record)
                }
            }
            self.queue.asyncAfter(deadline: .now() + 10) { self.failOrphans() }
        }
    }

    private func failOrphans() {
        session.getAllTasks { tasks in
            self.queue.async {
                let live = Set(tasks.compactMap { $0.taskDescription })
                for var record in self.store.sorted where !record.isFinished && record.state != "paused" && !live.contains(record.id) {
                    record.state = "failed"
                    record.error = "The system ended this download (the device restarted, or the app was reinstalled). Resume or start it again."
                    self.store.put(record)
                    self.tell(record)
                    self.publishLiveStatus(record)
                }
            }
        }
    }

    private static func formatBytes(_ bytes: Int64) -> String {
        if bytes < 1024 { return "\(bytes) B" }
        if bytes < 1024 * 1024 { return "\(bytes / 1024) KB" }
        return String(format: "%.1f MB", Double(bytes) / 1024.0 / 1024.0)
    }

    private static func fileName(response: URLResponse?, url: String) -> String {
        let suggested = response?.suggestedFilename ?? URL(string: url)?.lastPathComponent ?? ""
        let cleaned = suggested.replacingOccurrences(of: "/", with: "_")
        return cleaned.isEmpty || cleaned == "." || cleaned == ".." ? "download" : short(cleaned)
    }

    /// iOS refuses a name over 255 bytes, and a signed link is often longer.
    private static func short(_ name: String) -> String {
        if name.utf8.count <= 200 { return name }
        let ending = (name as NSString).pathExtension
        let kept = ending.isEmpty || ending.utf8.count > 10 ? "" : ".\(ending)"
        var stem = name.prefix(200)
        while stem.utf8.count > 200 - kept.utf8.count { stem.removeLast() }
        return stem + kept
    }
}
