import CryptoKit
import Foundation

struct WebUpdateError: Error {
    let message: String
    init(_ message: String) { self.message = message }
}

struct Manifest {
    struct File {
        let path: String
        let sha256: String
        let bytes: Int
    }

    let version: String
    let builtAt: String
    let entry: String
    let files: [File]
    let plugins: [String: String]
    let raw: Data

    init(_ raw: Data) throws {
        guard let json = try? JSONSerialization.jsonObject(with: raw) as? [String: Any],
              let version = json["version"] as? String, !version.isEmpty,
              Manifest.isName(version),
              let builtAt = json["builtAt"] as? String,
              let entry = json["entry"] as? String, Manifest.isPath(entry),
              let list = json["files"] as? [[String: Any]] else {
            throw WebUpdateError("The website's manifest cannot be read.")
        }
        files = try list.map { item in
            guard let path = item["path"] as? String, Manifest.isPath(path),
                  let sha = item["sha256"] as? String,
                  let bytes = (item["bytes"] as? NSNumber)?.intValue else {
                throw WebUpdateError("The website's manifest names a file it cannot hold.")
            }
            return File(path: path, sha256: sha.lowercased(), bytes: bytes)
        }
        guard files.contains(where: { $0.path == entry }) else {
            throw WebUpdateError("The website's manifest opens a file it does not list.")
        }
        self.version = version
        self.builtAt = builtAt
        self.entry = entry
        self.plugins = (json["plugins"] as? [String: Any] ?? [:]).compactMapValues { $0 as? String }
        self.raw = raw
    }

    static func isName(_ name: String) -> Bool {
        name.range(of: "^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$", options: .regularExpression) != nil
    }

    static func isPath(_ path: String) -> Bool {
        guard path.hasPrefix("/") else { return false }
        let parts = path.dropFirst().split(separator: "/", omittingEmptySubsequences: false)
        return !parts.isEmpty && parts.allSatisfy { part in
            !part.isEmpty && part != "." && part != ".." && !part.contains("\\") && !part.contains("\0")
        }
    }

    static func fits(carried: [String: String], needed: [String: String]) -> Bool {
        needed.allSatisfy { name, version in
            guard let has = carried[name] else { return true }
            guard let app = parts(has), let site = parts(version) else { return has == version }
            return app.0 == site.0 && app.1 >= site.1
        }
    }

    private static func parts(_ version: String) -> (Int, Int)? {
        let pieces = version.split(separator: ".", omittingEmptySubsequences: false)
        guard pieces.count >= 3, let major = Int(pieces[0]), let minor = Int(pieces[1]) else { return nil }
        return (major, minor)
    }

    static func hex(_ data: Data) -> String {
        SHA256.hash(data: data).map { String(format: "%02x", $0) }.joined()
    }
}
