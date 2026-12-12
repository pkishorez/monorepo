import CryptoKit
import Foundation

/// One download as the plugin keeps it on disk.
struct Record: Codable {
    let id: String
    let url: String
    let title: String
    var state: String
    var received: Int64
    var total: Int64?
    var error: String?
    let headers: [String: String]
    let createdAt: Date
    /// The file's name inside `Downloads/<id>/`, once it is stored.
    var fileName: String?
    /// How many times the download was resumed after the system stopped it.
    var resumes: Int

    /// What to say when it finishes with the app off screen.
    var whenDone: Notice?
    /// Whether this download mirrors progress into LiveStatus natively.
    var liveStatus: Bool?
    /// Optional group key for LiveStatus (e.g. "downloads").
    var liveStatusGroup: String?
    /// Optional deep-link route opened when tapping the LiveStatus surface.
    var liveStatusDeepLink: String?

    struct Notice: Codable {
        let title: String
        let body: String
        let data: String?
    }

    var isFinished: Bool { state == "done" || state == "failed" || state == "cancelled" }

    /// The `Download` the JavaScript side sees.
    var json: [String: Any] {
        [
            "id": id,
            "url": url,
            "title": title,
            "state": state,
            "received": received,
            "total": total.map { $0 as Any } ?? NSNull(),
            "error": error.map { $0 as Any } ?? NSNull()
        ]
    }
}

/// Download records as one JSON file in Application Support, and the files
/// themselves under Application Support/Downloads/<id>/. Not thread safe:
/// the downloader uses it from its one serial queue.
final class Store {
    private(set) var records: [String: Record] = [:]
    private let root: URL
    private let file: URL

    init() {
        let support = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        root = support.appendingPathComponent("Downloads", isDirectory: true)
        file = support.appendingPathComponent("kestack-background-download.json")
        try? FileManager.default.createDirectory(at: root, withIntermediateDirectories: true)
        if let data = try? Data(contentsOf: file),
           let saved = try? JSONDecoder().decode([String: Record].self, from: data) {
            records = saved
        }
    }

    var sorted: [Record] { records.values.sorted { $0.createdAt > $1.createdAt } }

    subscript(id: String) -> Record? { records[id] }

    func put(_ record: Record) {
        records[record.id] = record
        save()
    }

    /// Keeps the change in memory only; progress is saved with the next state change or `flush`.
    func putQuietly(_ record: Record) {
        records[record.id] = record
    }

    func flush() { save() }

    func delete(_ id: String) {
        records[id] = nil
        try? FileManager.default.removeItem(at: folder(id))
        save()
    }

    /// `Downloads/<sha256 of id>/`: no id (`..`, empty) can reach outside `Downloads`.
    func folder(_ id: String) -> URL {
        let name = SHA256.hash(data: Data(id.utf8)).map { String(format: "%02x", $0) }.joined()
        return root.appendingPathComponent(name, isDirectory: true)
    }

    func fileURL(_ record: Record) -> URL? {
        guard let name = record.fileName else { return nil }
        let url = folder(record.id).appendingPathComponent(name)
        return FileManager.default.fileExists(atPath: url.path) ? url : nil
    }

    func saveResumeData(_ data: Data, for id: String) {
        let dir = folder(id)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        try? data.write(to: dir.appendingPathComponent("resume.bin"), options: .atomic)
    }

    func loadResumeData(for id: String) -> Data? {
        let url = folder(id).appendingPathComponent("resume.bin")
        return try? Data(contentsOf: url)
    }

    func clearResumeData(for id: String) {
        let url = folder(id).appendingPathComponent("resume.bin")
        try? FileManager.default.removeItem(at: url)
    }

    /// Moves a finished download's temporary file into place. Must run before the delegate call returns.
    func keep(_ temporary: URL, for id: String, named name: String) throws -> String {
        let folder = folder(id)
        try? FileManager.default.removeItem(at: folder)
        var directory = folder
        try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
        var values = URLResourceValues()
        values.isExcludedFromBackup = true
        try? directory.setResourceValues(values)
        try FileManager.default.moveItem(at: temporary, to: folder.appendingPathComponent(name))
        return name
    }

    private func save() {
        guard let data = try? JSONEncoder().encode(records) else { return }
        try? data.write(to: file, options: .atomic)
    }
}
