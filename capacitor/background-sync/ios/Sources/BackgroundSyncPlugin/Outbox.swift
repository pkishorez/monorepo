import Foundation
import Network
import UIKit

enum OutboxError: Error {
    case exists(String)
    case failed(String)

    var code: String {
        switch self {
        case .exists: return "Exists"
        case .failed: return "Failed"
        }
    }

    var message: String {
        switch self {
        case .exists(let message), .failed(let message): return message
        }
    }
}

/// Sends jobs as upload tasks on one background URLSession, so the system
/// delivers them even while the app is suspended or after it was killed.
///
/// Every job has at most one live task, found by `taskDescription` = job id.
/// All state is touched on `queue`, which is also the session's delegate queue.
final class Outbox: NSObject, URLSessionDataDelegate {
    static let identifier = "kestack.background-sync"
    static let shared = Outbox()

    /// Every job change, on the main queue.
    var onChange: ((Job) -> Void)?

    private let queue = DispatchQueue(label: "kestack.background-sync")
    private let store = JobStore()
    private var session: URLSession!
    private var live: [String: URLSessionTask] = [:]
    /// Jobs whose delayed task `flush` cancelled, to start again at once.
    private var replacing: Set<String> = []
    /// False until tasks from earlier launches are reattached; no task starts before.
    private var ready = false
    private var started = false
    private var finishEvents: (() -> Void)?
    private let monitor = NWPathMonitor()
    private var online = false

    /// Opens the session, reattaches to live tasks, and starts watching for retries. Safe to call again.
    func start() {
        queue.sync { startOnQueue() }
    }

    /// The system relaunched the app for this session's events; `completion` runs once they are handled.
    func handleEvents(completion: @escaping () -> Void) {
        queue.sync {
            finishEvents = completion
            startOnQueue()
        }
    }

    func enqueue(
        id: String, url: String, method: String, headers: [String: String], body: String?,
        done: @escaping (Result<Job, OutboxError>) -> Void
    ) {
        queue.async {
            guard !id.isEmpty else { return done(.failure(.failed("A job needs a non-empty id"))) }
            guard Job.methods.contains(method) else { return done(.failure(.failed("Unsupported method \(method)"))) }
            guard let parsed = URL(string: url), parsed.scheme != nil, parsed.host != nil else {
                return done(.failure(.failed("Not an absolute URL: \(url)")))
            }
            guard self.store.get(id) == nil else { return done(.failure(.exists("Job \(id) already exists"))) }
            let job = Job(
                id: id, url: url, method: method, headers: headers, body: body,
                state: "pending", attempts: 0, status: nil, error: nil,
                createdAt: Outbox.now(), sentAt: nil, nextAt: 0
            )
            do {
                try self.store.writeBody(job)
            } catch {
                return done(.failure(.failed("Could not save the body: \(error.localizedDescription)")))
            }
            self.store.put(job)
            self.announce(job)
            done(.success(job))
            self.resume()
        }
    }

    func get(_ id: String, done: @escaping (Job?) -> Void) {
        queue.async { done(self.store.get(id)) }
    }

    func list(done: @escaping ([Job]) -> Void) {
        queue.async { done(self.store.all()) }
    }

    func remove(_ id: String, done: @escaping () -> Void) {
        queue.async {
            // Forget the task first, so its cancellation is not taken for a result.
            self.live.removeValue(forKey: id)?.cancel()
            self.replacing.remove(id)
            self.store.remove(id)
            done()
        }
    }

    /// Tries every pending job now, including those waiting out a backoff.
    func flush(done: @escaping () -> Void) {
        queue.async {
            let now = Outbox.now()
            for var job in self.store.all() where job.state == "pending" {
                job.nextAt = now
                self.store.put(job)
                // A delayed task is cancelled; its completion starts the new one, so two never overlap.
                if let task = self.live[job.id], task.state == .running || task.state == .suspended {
                    self.replacing.insert(job.id)
                    task.cancel()
                }
            }
            self.resume()
            done()
        }
    }

    // MARK: - Scheduling

    private func startOnQueue() {
        guard !started else { return }
        started = true
        let configuration = URLSessionConfiguration.background(withIdentifier: Outbox.identifier)
        configuration.sessionSendsLaunchEvents = true
        configuration.isDiscretionary = false
        let delegateQueue = OperationQueue()
        delegateQueue.maxConcurrentOperationCount = 1
        delegateQueue.underlyingQueue = queue
        session = URLSession(configuration: configuration, delegate: self, delegateQueue: delegateQueue)
        session.getAllTasks { tasks in
            self.queue.async { self.reattach(tasks) }
        }
        monitor.pathUpdateHandler = { [weak self] path in
            guard let self else { return }
            let back = path.status == .satisfied && !self.online
            self.online = path.status == .satisfied
            if back { self.resume() }
        }
        monitor.start(queue: queue)
        NotificationCenter.default.addObserver(
            forName: UIApplication.willEnterForegroundNotification, object: nil, queue: nil
        ) { [weak self] _ in
            self?.queue.async { self?.resume() }
        }
    }

    /// Adopts the tasks an earlier launch left running; a job left `sending` without one goes back to `pending`.
    private func reattach(_ tasks: [URLSessionTask]) {
        for task in tasks where task.state != .completed {
            guard let id = task.taskDescription, let job = store.get(id), job.isOpen, live[id] == nil else {
                task.cancel()
                continue
            }
            live[id] = task
        }
        for var job in store.all() where job.state == "sending" && live[job.id] == nil {
            job.state = "pending"
            store.put(job)
            announce(job)
        }
        ready = true
        resume()
    }

    /// Starts a task for every pending job without one, oldest first, delayed until its backoff ends.
    private func resume() {
        guard ready else { return }
        let now = Outbox.now()
        for job in store.all() where job.isOpen && live[job.id] == nil {
            guard let url = URL(string: job.url) else { continue }
            var request = URLRequest(url: url)
            request.httpMethod = job.method
            for (name, value) in job.headers { request.setValue(value, forHTTPHeaderField: name) }
            request.setValue(job.id, forHTTPHeaderField: "Idempotency-Key")
            let file = store.bodyFile(job.id)
            if !FileManager.default.fileExists(atPath: file.path) { try? store.writeBody(job) }
            let task = session.uploadTask(with: request, fromFile: file)
            task.taskDescription = job.id
            var next = job
            if job.nextAt > now {
                task.earliestBeginDate = Date(timeIntervalSince1970: job.nextAt / 1_000)
                next.state = "pending"
            } else {
                next.state = "sending"
            }
            live[job.id] = task
            task.resume()
            if next.state != job.state {
                store.put(next)
                announce(next)
            }
        }
    }

    private func announce(_ job: Job) {
        let onChange = self.onChange
        DispatchQueue.main.async { onChange?(job) }
    }

    private static func now() -> Double { Date().timeIntervalSince1970 * 1_000 }

    // MARK: - URLSession delegate

    func urlSession(
        _ session: URLSession, task: URLSessionTask, willBeginDelayedRequest request: URLRequest,
        completionHandler: @escaping (URLSession.DelayedRequestDisposition, URLRequest?) -> Void
    ) {
        if let id = task.taskDescription, live[id] === task, var job = store.get(id), job.state == "pending" {
            job.state = "sending"
            store.put(job)
            announce(job)
        }
        completionHandler(.continueLoading, nil)
    }

    func urlSession(_ session: URLSession, task: URLSessionTask, didCompleteWithError error: Error?) {
        guard let id = task.taskDescription else { return }
        // A task this outbox no longer tracks (replaced, or its job removed) says nothing about the job.
        if let current = live[id], current !== task { return }
        live[id] = nil
        let response = task.response as? HTTPURLResponse
        if replacing.remove(id) != nil, response == nil {
            resume()
            return
        }
        guard let job = store.get(id), job.isOpen else { return }
        let settled = job.settled(
            status: response?.statusCode,
            error: response == nil ? (error?.localizedDescription ?? "No response") : nil,
            now: Outbox.now()
        )
        store.put(settled)
        announce(settled)
        resume()
    }

    func urlSessionDidFinishEvents(forBackgroundURLSession session: URLSession) {
        let finish = finishEvents
        finishEvents = nil
        DispatchQueue.main.async { finish?() }
    }
}
