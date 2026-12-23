import CryptoKit
import Foundation
import UniformTypeIdentifiers

struct Record: Codable {
    enum State: String, Codable { case Downloading, Paused, Done, Failed }

    let id: String
    var url: String
    var title: String
    var sha256: String?
    var state: State
    var done: Int64
    var total: Int64?
    var why: String?
    var file: String?
    var run: String
    let startedAt: Date

    var json: [String: Any] {
        [
            "id": id,
            "url": url,
            "title": title,
            "state": state.rawValue,
            "done": done,
            "total": total.map { $0 as Any } ?? NSNull(),
            "why": why.map { $0 as Any } ?? NSNull()
        ]
    }
}

final class Store {
    private var records: [String: Record] = [:]
    private let folder: URL
    private let list: URL

    init() {
        let support = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        var folder = support.appendingPathComponent("kestack-downloads", isDirectory: true)
        try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        var values = URLResourceValues()
        values.isExcludedFromBackup = true
        try? folder.setResourceValues(values)
        self.folder = folder
        list = folder.appendingPathComponent("list.json")
        if let data = try? Data(contentsOf: list),
           let saved = try? JSONDecoder().decode([String: Record].self, from: data) {
            records = saved
        }
    }

    var newestFirst: [Record] { records.values.sorted { $0.startedAt > $1.startedAt } }

    subscript(id: String) -> Record? { records[id] }

    func put(_ record: Record, save: Bool = true) {
        records[record.id] = record
        if save { write() }
    }

    func remove(_ id: String) {
        if let name = records[id]?.file { try? FileManager.default.removeItem(at: folder.appendingPathComponent(name)) }
        dropResumeData(id)
        records[id] = nil
        write()
    }

    func file(_ record: Record) -> URL? {
        guard let name = record.file else { return nil }
        let url = folder.appendingPathComponent(name)
        return FileManager.default.fileExists(atPath: url.path) ? url : nil
    }

    func keep(_ location: URL, for record: Record, response: URLResponse?) throws -> String {
        let name = "\(Self.hash(record.id)).\(Self.ending(of: response, url: record.url))"
        let target = folder.appendingPathComponent(name)
        try? FileManager.default.removeItem(at: target)
        try FileManager.default.moveItem(at: location, to: target)
        return name
    }

    func resumeData(_ id: String) -> Data? { try? Data(contentsOf: resumeFile(id)) }

    func saveResumeData(_ data: Data, for id: String) { try? data.write(to: resumeFile(id), options: .atomic) }

    func dropResumeData(_ id: String) { try? FileManager.default.removeItem(at: resumeFile(id)) }

    static func sha256(of file: URL) throws -> String {
        let handle = try FileHandle(forReadingFrom: file)
        defer { try? handle.close() }
        var hasher = SHA256()
        while try autoreleasepool(invoking: {
            guard let part = try handle.read(upToCount: 1 << 20), !part.isEmpty else { return false }
            hasher.update(data: part)
            return true
        }) {}
        return hex(hasher.finalize())
    }

    static func withoutQuery(_ url: String) -> String {
        guard var parts = URLComponents(string: url) else { return url }
        parts.query = nil
        return parts.string ?? url
    }

    private func write() {
        guard let data = try? JSONEncoder().encode(records) else { return }
        try? data.write(to: list, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
    }

    private func resumeFile(_ id: String) -> URL { folder.appendingPathComponent("\(Self.hash(id)).resume") }

    private static func hash(_ id: String) -> String { hex(SHA256.hash(data: Data(id.utf8))) }

    private static func hex(_ digest: SHA256.Digest) -> String {
        digest.map { String(format: "%02x", $0) }.joined()
    }

    private static func ending(of response: URLResponse?, url: String) -> String {
        let written = URL(string: url)?.pathExtension ?? ""
        if (1...8).contains(written.count), written.allSatisfy({ $0.isASCII && ($0.isLetter || $0.isNumber) }) {
            return written.lowercased()
        }
        return response?.mimeType.flatMap { UTType(mimeType: $0)?.preferredFilenameExtension } ?? "bin"
    }
}
