import Foundation
import UIKit

struct Refusal: Error {
    let code: String
    let message: String

    static func missing(_ id: String) -> Refusal {
        Refusal(code: "NotFound", message: "There is no download \"\(id)\".")
    }
}

final class Downloader: NSObject, URLSessionDownloadDelegate {
    static let shared = Downloader()

    var onList: (([[String: Any]]) -> Void)?

    private let queue = DispatchQueue(label: "kestack.downloads")
    private let store = Store()
    private var session: URLSession!
    private var pausingRuns: Set<String> = []
    private var savedAt = Date.distantPast
    private var toldAt = Date.distantPast

    private override init() {
        super.init()
        let configuration = URLSessionConfiguration.background(withIdentifier: "kestack.downloads")
        configuration.isDiscretionary = false
        let delegateQueue = OperationQueue()
        delegateQueue.maxConcurrentOperationCount = 1
        delegateQueue.underlyingQueue = queue
        session = URLSession(configuration: configuration, delegate: self, delegateQueue: delegateQueue)
        catchUp()
        queue.asyncAfter(deadline: .now() + 5) { self.startLostOnes() }
        NotificationCenter.default.addObserver(
            forName: UIApplication.willEnterForegroundNotification, object: nil, queue: nil
        ) { [weak self] _ in self?.catchUp() }
    }

    func run(_ work: @escaping () -> Void) { queue.async(execute: work) }

    var list: [[String: Any]] { store.newestFirst.map(\.json) }

    func start(id: String, url: String, title: String, sha256: String?) throws {
        guard let target = URL(string: url), ["http", "https"].contains(target.scheme?.lowercased() ?? "") else {
            throw Refusal(code: "Failed", message: "Not an http(s) address: \(url)")
        }
        let known = store[id]
        if let known {
            if known.state == .Downloading, known.url == url { return }
            if known.state == .Done, store.file(known) != nil { return }
        }
        var record = known ?? Record(
            id: id, url: url, title: title, sha256: sha256, state: .Downloading,
            done: 0, total: nil, why: nil, file: nil, run: "", startedAt: Date())
        if record.url != url {
            store.dropResumeData(id)
            record.done = 0
            record.total = nil
            if record.state == .Downloading, !pausingRuns.contains(record.run) { cancel(record.run) }
        }
        record.url = url
        record.title = title
        record.sha256 = sha256
        goOn(record)
    }

    func pause(_ id: String) throws {
        guard var record = store[id] else { throw Refusal.missing(id) }
        guard record.state == .Downloading else { return }
        record.state = .Paused
        store.put(record)
        tell()
        let run = record.run
        let url = record.url
        guard pausingRuns.insert(run).inserted else { return }
        session.getAllTasks { tasks in
            let task = tasks.first { $0.taskDescription == run } as? URLSessionDownloadTask
            guard let task else { return self.queue.async { self.paused(id, run: run, url: url, with: nil) } }
            task.cancel { data in self.queue.async { self.paused(id, run: run, url: url, with: data) } }
        }
    }

    func resume(_ id: String) throws {
        guard let record = store[id] else { throw Refusal.missing(id) }
        guard record.state == .Paused || record.state == .Failed else { return }
        goOn(record)
    }

    func remove(_ id: String) {
        guard let record = store[id] else { return }
        store.remove(id)
        tell()
        cancel(record.run)
    }

    func file(_ id: String) throws -> URL {
        guard let record = store[id] else { throw Refusal.missing(id) }
        guard record.state == .Done else {
            throw Refusal(code: "NotDone", message: "\"\(id)\" is not downloaded yet.")
        }
        guard let file = store.file(record) else {
            throw Refusal(code: "NotFound", message: "The file of \"\(id)\" is gone.")
        }
        return file
    }

    private func cancel(_ run: String) {
        session.getAllTasks { tasks in
            tasks.filter { $0.taskDescription == run }.forEach { $0.cancel() }
        }
    }

    private func goOn(_ record: Record) {
        var record = record
        record.state = .Downloading
        record.why = nil
        store.put(record)
        tell()
        if !pausingRuns.contains(record.run) { launch(record) }
    }

    private func paused(_ id: String, run: String, url: String, with data: Data?) {
        pausingRuns.remove(run)
        guard let record = store[id], record.run == run else { return }
        if let data, record.url == url { store.saveResumeData(data, for: id) }
        if record.state == .Downloading { launch(record) }
    }

    private func launch(_ record: Record) {
        guard let url = URL(string: record.url) else { return }
        var record = record
        record.run = UUID().uuidString
        store.put(record)
        let resumeData = store.resumeData(record.id)
        store.dropResumeData(record.id)
        let task = resumeData.map(session.downloadTask(withResumeData:)) ?? session.downloadTask(with: url)
        task.taskDescription = record.run
        task.resume()
    }

    private func catchUp() {
        session.getAllTasks { tasks in
            self.queue.async {
                for task in tasks {
                    guard var record = self.wanted(task) else { continue }
                    record.done = max(record.done, task.countOfBytesReceived)
                    if task.countOfBytesExpectedToReceive > 0 { record.total = task.countOfBytesExpectedToReceive }
                    self.store.put(record, save: false)
                }
                self.tell()
            }
        }
    }

    private func startLostOnes() {
        session.getAllTasks { tasks in
            self.queue.async {
                let live = Set(tasks.compactMap(\.taskDescription))
                for record in self.store.newestFirst
                where record.state == .Downloading && !live.contains(record.run) && !self.pausingRuns.contains(record.run) {
                    self.launch(record)
                }
            }
        }
    }

    private func wanted(_ task: URLSessionTask) -> Record? {
        guard let run = task.taskDescription else { return nil }
        return store.newestFirst.first {
            $0.run == run && $0.state == .Downloading && !pausingRuns.contains(run)
        }
    }

    private func tell() {
        toldAt = Date()
        onList?(list)
    }

    private func fail(_ record: Record, _ why: String) {
        var record = record
        record.state = .Failed
        record.why = why
        store.put(record)
        tell()
    }

    func urlSession(
        _ session: URLSession, downloadTask: URLSessionDownloadTask, didWriteData bytesWritten: Int64,
        totalBytesWritten: Int64, totalBytesExpectedToWrite: Int64
    ) {
        guard var record = wanted(downloadTask) else { return }
        record.done = totalBytesWritten
        record.total = totalBytesExpectedToWrite > 0 ? totalBytesExpectedToWrite : nil
        let now = Date()
        let save = now.timeIntervalSince(savedAt) > 1
        store.put(record, save: save)
        if save { savedAt = now }
        if now.timeIntervalSince(toldAt) > 0.25 { tell() }
    }

    func urlSession(
        _ session: URLSession, downloadTask: URLSessionDownloadTask, didFinishDownloadingTo location: URL
    ) {
        guard var record = wanted(downloadTask) else { return }
        store.dropResumeData(record.id)
        if let status = (downloadTask.response as? HTTPURLResponse)?.statusCode, !(200..<300).contains(status) {
            return fail(record, "HTTP \(status)")
        }
        do {
            if let expected = record.sha256, try Store.sha256(of: location) != expected {
                record.done = 0
                record.total = nil
                return fail(record, "The file is not the one that was expected.")
            }
            record.file = try store.keep(location, for: record, response: downloadTask.response)
            record.state = .Done
            record.url = Store.withoutQuery(record.url)
            let size = store.file(record).flatMap {
                try? FileManager.default.attributesOfItem(atPath: $0.path)[.size] as? NSNumber
            }
            record.done = size?.int64Value ?? record.done
            record.total = record.done
            store.put(record)
            tell()
        } catch {
            fail(record, "The file could not be saved: \(error.localizedDescription)")
        }
    }

    func urlSession(_ session: URLSession, task: URLSessionTask, didCompleteWithError error: Error?) {
        guard let error = error as NSError?, let record = wanted(task) else { return }
        if let data = error.userInfo[NSURLSessionDownloadTaskResumeData] as? Data {
            store.saveResumeData(data, for: record.id)
        }
        let isStoppedBySystem = error.userInfo[NSURLErrorBackgroundTaskCancelledReasonKey] != nil
        if isStoppedBySystem { return launch(record) }
        fail(record, error.localizedDescription)
    }
}
