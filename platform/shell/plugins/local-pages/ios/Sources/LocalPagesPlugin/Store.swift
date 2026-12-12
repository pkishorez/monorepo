import CryptoKit
import Foundation

/// A failure with the code the page sees: `Invalid`, `NotFound`, `Corrupt` or `Failed`.
struct PageError: Error {
    let code: String
    let message: String

    static func invalid(_ message: String) -> PageError { PageError(code: "Invalid", message: message) }
    static func notFound(_ name: String) -> PageError { PageError(code: "NotFound", message: "No page named \(name) is installed.") }
    static func corrupt(_ message: String) -> PageError { PageError(code: "Corrupt", message: message) }
    static func failed(_ message: String) -> PageError { PageError(code: "Failed", message: message) }
}

/// The installed version of one page: what `current.json` beside its folders says.
struct Current: Codable {
    let version: String
    let entry: String
    let installedAt: Double
    let folder: String
}

/// What a page's manifest says.
struct Manifest {
    struct File {
        let path: String
        let sha256: String
        let size: Int
    }

    let version: String
    let entry: String
    let files: [File]
}

/// The pages on disk, at `Application Support/local-pages/<name>/`: one folder per
/// version, named for the version's hash, and `current.json` naming the one served.
/// `current.json` is replaced in one atomic write, so a failed install leaves the
/// current version as it was. Shared by the plugin and the scheme handler, which
/// WebKit calls on the main thread.
final class Store {
    static let shared = Store()

    let root: URL
    private let lock = NSLock()
    private var currents: [String: Current] = [:]
    private var installs: [String: Task<(Current, Bool), Error>] = [:]
    /// The folder the app's own origin serves now: kept on disk until the next launch.
    private var servedHub: URL?

    init(root: URL? = nil) {
        self.root = root ?? FileManager.default
            .urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
            .appendingPathComponent("local-pages", isDirectory: true)
    }

    // MARK: - Names and paths

    static func isName(_ name: String) -> Bool {
        name.range(of: "^[a-z0-9][a-z0-9-]{0,62}$", options: .regularExpression) != nil
    }

    /// The parts of a relative path, or nil when it could leave its folder.
    static func segments(of path: String) -> [String]? {
        if path.isEmpty || path.hasPrefix("/") { return nil }
        let parts = path.split(separator: "/", omittingEmptySubsequences: false).map(String.init)
        for part in parts {
            if part.isEmpty || part == "." || part == ".." { return nil }
            if part.contains("\\") || part.contains("\0") { return nil }
        }
        return parts
    }

    func folder(of name: String) -> URL {
        root.appendingPathComponent(name, isDirectory: true)
    }

    // MARK: - Reading

    func current(_ name: String) -> (Current, URL)? {
        guard Store.isName(name) else { return nil }
        lock.lock()
        defer { lock.unlock() }
        let known = currents[name] ?? readCurrent(name)
        guard let current = known else { return nil }
        currents[name] = current
        let dir = folder(of: name).appendingPathComponent(current.folder, isDirectory: true)
        return (current, dir)
    }

    private func readCurrent(_ name: String) -> Current? {
        let file = folder(of: name).appendingPathComponent("current.json")
        guard let data = try? Data(contentsOf: file) else { return nil }
        return try? JSONDecoder().decode(Current.self, from: data)
    }

    func names() -> [String] {
        let found = (try? FileManager.default.contentsOfDirectory(atPath: root.path)) ?? []
        return found.filter(Store.isName).sorted()
    }

    /// The file a page's path names in its current version, or nil.
    func file(for name: String, path: String) -> URL? {
        guard let (current, dir) = self.current(name) else { return nil }
        let relative = (path.isEmpty || path == "/") ? current.entry : String(path.dropFirst())
        guard let parts = Store.segments(of: relative) else { return nil }
        let file = parts.reduce(dir) { $0.appendingPathComponent($1) }.standardizedFileURL
        guard file.path.hasPrefix(dir.standardizedFileURL.path + "/") else { return nil }
        var isDirectory: ObjCBool = false
        guard FileManager.default.fileExists(atPath: file.path, isDirectory: &isDirectory), !isDirectory.boolValue else {
            return nil
        }
        return file
    }

    // MARK: - The Hub

    func serveHub(_ dir: URL?) {
        lock.lock()
        servedHub = dir?.standardizedFileURL
        lock.unlock()
    }

    func isServedHub(_ name: String) -> Bool {
        lock.lock()
        defer { lock.unlock() }
        guard let served = servedHub else { return false }
        return served.deletingLastPathComponent().lastPathComponent == name
    }

    // MARK: - Installing

    /// One install per name at a time; a second waits for the first.
    func install(name: String, manifestUrl: URL, headers: [String: String]) async throws -> (Current, Bool) {
        let task = lock.withLock {
            let previous = installs[name]
            let task = Task<(Current, Bool), Error> {
                _ = await previous?.result
                return try await self.run(name: name, manifestUrl: manifestUrl, headers: headers)
            }
            installs[name] = task
            return task
        }
        defer {
            lock.withLock {
                if installs[name] == task { installs[name] = nil }
            }
        }
        return try await task.value
    }

    private func run(name: String, manifestUrl: URL, headers: [String: String]) async throws -> (Current, Bool) {
        let manifest = try await fetchManifest(manifestUrl, headers: headers)
        if let (current, dir) = current(name), current.version == manifest.version,
           FileManager.default.fileExists(atPath: dir.path) {
            return (current, false)
        }
        let pageDir = folder(of: name)
        let incoming = pageDir.appendingPathComponent(".incoming-\(UUID().uuidString)", isDirectory: true)
        do {
            try FileManager.default.createDirectory(at: incoming, withIntermediateDirectories: true)
            try await download(manifest, from: manifestUrl, headers: headers, into: incoming)
            let folderName = Store.hash(manifest.version)
            let target = pageDir.appendingPathComponent(folderName, isDirectory: true)
            if FileManager.default.fileExists(atPath: target.path) {
                try FileManager.default.removeItem(at: target)
            }
            try FileManager.default.moveItem(at: incoming, to: target)
            let current = Current(
                version: manifest.version,
                entry: manifest.entry,
                installedAt: (Date().timeIntervalSince1970 * 1000).rounded(),
                folder: folderName)
            let data = try JSONEncoder().encode(current)
            try data.write(to: pageDir.appendingPathComponent("current.json"), options: .atomic)
            lock.withLock { currents[name] = current }
            prune(name)
            return (current, true)
        } catch {
            try? FileManager.default.removeItem(at: incoming)
            if let error = error as? PageError { throw error }
            throw PageError.failed("Could not install \(name): \(error.localizedDescription)")
        }
    }

    private func request(_ url: URL, headers: [String: String]) -> URLRequest {
        var request = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 60)
        for (key, value) in headers { request.setValue(value, forHTTPHeaderField: key) }
        return request
    }

    private func fetch(_ url: URL, headers: [String: String]) async throws -> Data {
        let (data, response): (Data, URLResponse)
        do {
            (data, response) = try await URLSession.shared.data(for: request(url, headers: headers))
        } catch {
            throw PageError.failed("Could not fetch \(url.absoluteString): \(error.localizedDescription)")
        }
        let status = (response as? HTTPURLResponse)?.statusCode ?? 0
        guard status == 200 else {
            throw PageError.failed("\(url.absoluteString) answered \(status).")
        }
        return data
    }

    private func fetchManifest(_ url: URL, headers: [String: String]) async throws -> Manifest {
        let data = try await fetch(url, headers: headers)
        guard let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else {
            throw PageError.invalid("The manifest at \(url.absoluteString) is not a JSON object.")
        }
        return try Store.manifest(from: json)
    }

    static func manifest(from json: [String: Any]) throws -> Manifest {
        guard let version = json["version"] as? String, !version.isEmpty else {
            throw PageError.invalid("The manifest has no version.")
        }
        guard let entry = json["entry"] as? String, segments(of: entry) != nil else {
            throw PageError.invalid("The manifest's entry is not a relative path.")
        }
        guard let list = json["files"] as? [[String: Any]] else {
            throw PageError.invalid("The manifest has no files.")
        }
        var seen = Set<String>()
        let files = try list.map { item -> Manifest.File in
            guard let path = item["path"] as? String, segments(of: path) != nil else {
                throw PageError.invalid("The manifest names a file outside its folder: \(item["path"] ?? "nothing").")
            }
            guard let sha = (item["sha256"] as? String)?.lowercased(),
                  sha.range(of: "^[0-9a-f]{64}$", options: .regularExpression) != nil else {
                throw PageError.invalid("\(path) has no sha256.")
            }
            guard let size = (item["size"] as? NSNumber)?.intValue, size >= 0 else {
                throw PageError.invalid("\(path) has no size.")
            }
            guard seen.insert(path).inserted else {
                throw PageError.invalid("The manifest names \(path) twice.")
            }
            return Manifest.File(path: path, sha256: sha, size: size)
        }
        guard seen.contains(entry) else {
            throw PageError.invalid("The manifest's entry \(entry) is not one of its files.")
        }
        return Manifest(version: version, entry: entry, files: files)
    }

    /// Fetches every file, six at a time, checks its size and SHA-256, and writes it under `dir`.
    private func download(_ manifest: Manifest, from manifestUrl: URL, headers: [String: String], into dir: URL) async throws {
        try await withThrowingTaskGroup(of: Void.self) { group in
            var pending = manifest.files.makeIterator()
            func next() -> Bool {
                guard let file = pending.next() else { return false }
                group.addTask { try await self.fetchFile(file, from: manifestUrl, headers: headers, into: dir) }
                return true
            }
            for _ in 0..<6 where next() {}
            while try await group.next() != nil { _ = next() }
        }
    }

    private func fetchFile(_ file: Manifest.File, from manifestUrl: URL, headers: [String: String], into dir: URL) async throws {
        let encoded = file.path.split(separator: "/").map {
            String($0).addingPercentEncoding(withAllowedCharacters: .urlPathAllowed.subtracting(CharacterSet(charactersIn: "/?#"))) ?? String($0)
        }.joined(separator: "/")
        guard let url = URL(string: encoded, relativeTo: manifestUrl)?.absoluteURL else {
            throw PageError.invalid("\(file.path) is not a URL path.")
        }
        let data = try await fetch(url, headers: headers)
        guard data.count == file.size else {
            throw PageError.corrupt("\(file.path) is \(data.count) bytes, not \(file.size).")
        }
        guard Store.hex(SHA256.hash(data: data)) == file.sha256 else {
            throw PageError.corrupt("\(file.path) does not match its sha256.")
        }
        let target = file.path.split(separator: "/").reduce(dir) { $0.appendingPathComponent(String($1)) }
        try FileManager.default.createDirectory(at: target.deletingLastPathComponent(), withIntermediateDirectories: true)
        try data.write(to: target)
    }

    static func hex<D: Sequence>(_ digest: D) -> String where D.Element == UInt8 {
        digest.map { String(format: "%02x", $0) }.joined()
    }

    static func hash(_ version: String) -> String {
        String(hex(SHA256.hash(data: Data(version.utf8))).prefix(32))
    }

    // MARK: - Removing

    func remove(_ name: String) throws {
        guard Store.isName(name) else { throw PageError.invalid("\(name) is not a page name.") }
        guard current(name) != nil else { throw PageError.notFound(name) }
        if isServedHub(name) {
            throw PageError.invalid("\(name) is the Hub the app serves now: reset the Hub first.")
        }
        lock.lock()
        currents[name] = nil
        lock.unlock()
        do {
            try FileManager.default.removeItem(at: folder(of: name))
        } catch {
            throw PageError.failed("Could not remove \(name): \(error.localizedDescription)")
        }
    }

    /// Deletes every folder of a page but its current version and the Hub being served.
    func prune(_ name: String) {
        guard let (_, dir) = current(name) else { return }
        lock.lock()
        let keep = [dir.standardizedFileURL.path, servedHub?.path].compactMap { $0 }
        let installing = installs[name] != nil
        lock.unlock()
        let pageDir = folder(of: name)
        let found = (try? FileManager.default.contentsOfDirectory(atPath: pageDir.path)) ?? []
        for item in found where item != "current.json" {
            if installing && item.hasPrefix(".incoming-") { continue }
            let path = pageDir.appendingPathComponent(item, isDirectory: true).standardizedFileURL.path
            if !keep.contains(path) { try? FileManager.default.removeItem(atPath: path) }
        }
    }

    /// At launch: nothing is installing, and nothing is served yet.
    func pruneAll() {
        for name in names() {
            if current(name) == nil {
                try? FileManager.default.removeItem(at: folder(of: name))
            } else {
                prune(name)
            }
        }
    }
}
