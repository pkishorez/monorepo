import CryptoKit
import Foundation

/// One queued request, as JavaScript sees it, plus when it may next be tried.
struct Job: Codable {
    let id: String
    let url: String
    let method: String
    let headers: [String: String]
    let body: String?
    var state: String
    var attempts: Int
    var status: Int?
    var error: String?
    let createdAt: Double
    var sentAt: Double?
    var nextAt: Double

    static let methods: Set<String> = ["POST", "PUT", "PATCH", "DELETE"]
    static let maxAttempts = 10

    var isOpen: Bool { state == "pending" || state == "sending" }

    /// The job for JavaScript, without `nextAt`.
    var json: [String: Any] {
        [
            "id": id,
            "url": url,
            "method": method,
            "headers": headers,
            "body": body ?? NSNull(),
            "state": state,
            "attempts": attempts,
            "status": status ?? NSNull(),
            "error": error ?? NSNull(),
            "createdAt": createdAt,
            "sentAt": sentAt ?? NSNull()
        ]
    }

    /// 2xx is sent; no response, 408, 429 and 5xx retry; anything else fails.
    static func classify(_ status: Int?) -> String {
        guard let status else { return "retry" }
        if (200..<300).contains(status) { return "sent" }
        if status == 408 || status == 429 || status >= 500 { return "retry" }
        return "failed"
    }

    /// 1s, 2s, 4s, ... capped at 5 minutes, after `attempts` tries; in ms.
    static func backoff(_ attempts: Int) -> Double {
        min(1_000 * pow(2, Double(max(0, attempts - 1))), 300_000)
    }

    /// The job after one try ended with `status` (nil: no response) at `now` (epoch ms).
    func settled(status: Int?, error: String?, now: Double) -> Job {
        var next = self
        next.attempts = attempts + 1
        next.status = status
        switch Job.classify(status) {
        case "sent":
            next.state = "sent"
            next.error = nil
            next.sentAt = now
        case "retry" where next.attempts < Job.maxAttempts:
            next.state = "pending"
            next.error = error ?? status.map { "HTTP \($0)" }
            next.nextAt = now + Job.backoff(next.attempts)
        default:
            next.state = "failed"
            next.error = error ?? status.map { "HTTP \($0)" }
        }
        return next
    }
}

/// Jobs as JSON and request bodies as files, in Application Support. Use from one queue only.
final class JobStore {
    private let folder: URL
    private let file: URL
    private var jobs: [String: Job] = [:]

    init() {
        let support = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        folder = support.appendingPathComponent("kestack-background-sync", isDirectory: true)
        file = folder.appendingPathComponent("jobs.json")
        try? FileManager.default.createDirectory(
            at: folder.appendingPathComponent("bodies", isDirectory: true),
            withIntermediateDirectories: true
        )
        if let data = try? Data(contentsOf: file),
           let saved = try? JSONDecoder().decode([Job].self, from: data) {
            jobs = Dictionary(saved.map { ($0.id, $0) }, uniquingKeysWith: { first, _ in first })
        }
    }

    func get(_ id: String) -> Job? { jobs[id] }

    /// Oldest first.
    func all() -> [Job] {
        jobs.values.sorted { ($0.createdAt, $0.id) < ($1.createdAt, $1.id) }
    }

    func put(_ job: Job) {
        jobs[job.id] = job
        save()
    }

    func remove(_ id: String) {
        jobs[id] = nil
        try? FileManager.default.removeItem(at: bodyFile(id))
        save()
    }

    /// The file a job's body is uploaded from; written empty when the job has none.
    func bodyFile(_ id: String) -> URL {
        let name = SHA256.hash(data: Data(id.utf8)).map { String(format: "%02x", $0) }.joined()
        return folder.appendingPathComponent("bodies", isDirectory: true).appendingPathComponent(name)
    }

    func writeBody(_ job: Job) throws {
        try Data((job.body ?? "").utf8).write(to: bodyFile(job.id), options: .atomic)
    }

    private func save() {
        guard let data = try? JSONEncoder().encode(Array(jobs.values)) else { return }
        try? data.write(to: file, options: .atomic)
    }
}
