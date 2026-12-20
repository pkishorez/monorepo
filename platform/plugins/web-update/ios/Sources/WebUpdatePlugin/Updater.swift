import Foundation

actor Updater {
    static let manifestFile = "__manifest.json"

    let folder: URL
    private let site: URL?
    private let carried: [String: String]
    private let running: @Sendable () -> URL
    private let persist: @Sendable (URL) -> Void
    private let notify: @Sendable ([String: Any]) -> Void
    private(set) var status: [String: Any] = ["state": "Idle"]
    private var ready: URL?

    init(
        site: URL?,
        carried: [String: String],
        running: @escaping @Sendable () -> URL,
        persist: @escaping @Sendable (URL) -> Void,
        notify: @escaping @Sendable ([String: Any]) -> Void
    ) {
        let library = FileManager.default.urls(for: .libraryDirectory, in: .userDomainMask)[0]
        folder = library
            .appendingPathComponent("NoCloud", isDirectory: true)
            .appendingPathComponent("ionic_built_snapshots", isDirectory: true)
        self.site = site
        self.carried = carried
        self.running = running
        self.persist = persist
        self.notify = notify
    }

    nonisolated func keepOnly(_ name: String?) {
        let found = (try? FileManager.default.contentsOfDirectory(atPath: folder.path)) ?? []
        for item in found where item != name {
            try? FileManager.default.removeItem(at: folder.appendingPathComponent(item))
        }
    }

    private func say(_ next: [String: Any]) {
        status = next
        notify(next)
    }

    func current() throws -> [String: Any] {
        let served = running()
        let file = served.appendingPathComponent(Updater.manifestFile)
        let manifest = try Manifest(Data(contentsOf: file))
        var downloadedAt: Any = NSNull()
        if served.standardizedFileURL.path.hasPrefix(folder.standardizedFileURL.path),
           let date = try? FileManager.default.attributesOfItem(atPath: file.path)[.modificationDate] as? Date {
            downloadedAt = Updater.iso(date)
        }
        return [
            "id": manifest.version,
            "builtAt": manifest.builtAt,
            "downloadedAt": downloadedAt,
            "files": manifest.files.map { ["path": $0.path, "bytes": $0.bytes] }
        ]
    }

    func check() async throws -> [String: Any] {
        if status["state"] as? String == "Downloading", let version = status["version"] {
            return ["state": "Downloading", "version": version]
        }
        guard let site else { throw WebUpdateError("The app names no website to update from.") }
        let before = status
        say(["state": "Checking"])
        let manifest: Manifest
        do {
            manifest = try Manifest(try await Updater.fetch(URL(string: "/\(Updater.manifestFile)", relativeTo: site)!))
        } catch {
            say(before)
            throw WebUpdateError("The website could not be reached.")
        }
        let version = manifest.version
        let runningVersion = try? Manifest(Data(contentsOf: running().appendingPathComponent(Updater.manifestFile))).version
        if version == runningVersion {
            say(["state": "Idle"])
            return ["state": "Latest"]
        }
        if !Manifest.fits(carried: carried, needed: manifest.plugins) {
            say(["state": "NeedsNewerApp", "version": version])
            return ["state": "NeedsNewerApp", "version": version]
        }
        if ready?.lastPathComponent == version {
            say(["state": "Downloaded", "version": version])
            return ["state": "Downloaded", "version": version]
        }
        say(["state": "Downloading", "version": version, "done": 0, "total": manifest.files.count])
        Task { await self.download(manifest, from: site) }
        return ["state": "Downloading", "version": version]
    }

    func takeReady() throws -> URL {
        guard let ready else { throw WebUpdateError("No new version is downloaded.") }
        self.ready = nil
        say(["state": "Idle"])
        return ready
    }

    private func download(_ manifest: Manifest, from site: URL) async {
        let version = manifest.version
        let into = folder.appendingPathComponent("\(version).incoming", isDirectory: true)
        let target = folder.appendingPathComponent(version, isDirectory: true)
        let total = manifest.files.count
        do {
            try? FileManager.default.removeItem(at: into)
            try FileManager.default.createDirectory(at: into, withIntermediateDirectories: true)
            var done = 0
            try await withThrowingTaskGroup(of: Void.self) { group in
                var pending = manifest.files.makeIterator()
                func next() -> Bool {
                    guard let file = pending.next() else { return false }
                    group.addTask { try await Updater.save(file, from: site, into: into) }
                    return true
                }
                for _ in 0..<6 where next() {}
                while try await group.next() != nil {
                    done += 1
                    say(["state": "Downloading", "version": version, "done": done, "total": total])
                    _ = next()
                }
            }
            try manifest.raw.write(to: into.appendingPathComponent(Updater.manifestFile))
            try FileManager.default.copyItem(
                at: Updater.place(manifest.entry, in: into),
                to: into.appendingPathComponent("index.html"))
            if FileManager.default.fileExists(atPath: target.path) {
                try FileManager.default.removeItem(at: target)
            }
            try FileManager.default.moveItem(at: into, to: target)
            persist(target)
            ready = target
            say(["state": "Downloaded", "version": version])
        } catch {
            try? FileManager.default.removeItem(at: into)
            let why = (error as? WebUpdateError)?.message ?? "The new version stopped downloading."
            say(["state": "Failed", "why": why])
        }
    }

    private static func place(_ path: String, in folder: URL) -> URL {
        path.dropFirst().split(separator: "/").reduce(folder) { $0.appendingPathComponent(String($1)) }
    }

    private static func fetch(_ url: URL) async throws -> Data {
        let request = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 60)
        let (data, response) = try await URLSession.shared.data(for: request)
        let code = (response as? HTTPURLResponse)?.statusCode ?? 0
        guard code == 200 else { throw WebUpdateError("\(url.absoluteString) answered \(code).") }
        return data
    }

    private static func save(_ file: Manifest.File, from site: URL, into folder: URL) async throws {
        let encoded = file.path.addingPercentEncoding(withAllowedCharacters: .urlPathAllowed) ?? file.path
        guard let url = URL(string: encoded, relativeTo: site)?.absoluteURL else {
            throw WebUpdateError("\(file.path) is not a URL path.")
        }
        let data = try await fetch(url)
        guard data.count == file.bytes, Manifest.hex(data) == file.sha256 else {
            throw WebUpdateError("\(file.path) is not the file the manifest names.")
        }
        let target = place(file.path, in: folder)
        try FileManager.default.createDirectory(
            at: target.deletingLastPathComponent(), withIntermediateDirectories: true)
        try data.write(to: target)
    }

    private static func iso(_ date: Date) -> String {
        let formatter = ISO8601DateFormatter()
        formatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        return formatter.string(from: date)
    }
}
