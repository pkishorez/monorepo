import Capacitor
import Foundation
import UIKit
import UniformTypeIdentifiers

/// The `BackgroundDownload` plugin on iOS: background URLSession downloads
/// that finish while the app is suspended. The app delegate must forward
/// `application(_:handleEventsForBackgroundURLSession:completionHandler:)`
/// to `BackgroundDownloadPlugin.handleEvents`.
@objc(BackgroundDownloadPlugin)
public class BackgroundDownloadPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "BackgroundDownloadPlugin"
    public let jsName = "BackgroundDownload"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "support", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "start", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "get", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "list", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "pause", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "resume", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "cancel", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "remove", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "src", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "read", returnType: CAPPluginReturnPromise)
    ]

    /// Forward the app delegate's background-session events here. Returns
    /// `false` when the identifier belongs to another session.
    @discardableResult
    public static func handleEvents(identifier: String, completionHandler: @escaping () -> Void) -> Bool {
        guard identifier == Downloader.identifier else { return false }
        Downloader.wake(completionHandler: completionHandler)
        return true
    }

    private let downloader = Downloader.shared
    private var activeObserver: NSObjectProtocol?

    override public func load() {
        downloader.onChange = { [weak self] record in
            self?.notifyListeners("change", data: record.json)
        }
        activeObserver = NotificationCenter.default.addObserver(
            forName: UIApplication.didBecomeActiveNotification,
            object: nil,
            queue: .main
        ) { [weak self] _ in
            self?.downloader.sync()
        }
    }

    deinit {
        if let observer = activeObserver {
            NotificationCenter.default.removeObserver(observer)
        }
    }

    @objc func support(_ call: CAPPluginCall) {
        call.resolve(["background": true])
    }

    @objc func start(_ call: CAPPluginCall) {
        guard let id = call.getString("id"), let url = call.getString("url") else {
            call.reject("start needs an id and a url.", "Failed")
            return
        }
        let title = call.getString("title") ?? id
        var headers: [String: String] = [:]
        for (name, value) in call.getObject("headers") ?? [:] {
            if let value = value as? String { headers[name] = value }
        }
        var whenDone: Record.Notice?
        if let note = call.getObject("whenDone"), let title = note["title"] as? String, let body = note["body"] as? String {
            whenDone = Record.Notice(title: title, body: body, data: note["data"] as? String)
        }
        var liveStatus = false
        var liveStatusGroup: String?
        var liveStatusDeepLink: String?
        if let enabled = call.getBool("liveStatus") {
            liveStatus = enabled
        } else if let obj = call.getObject("liveStatus") {
            liveStatus = true
            liveStatusGroup = obj["group"] as? String
            liveStatusDeepLink = obj["deepLink"] as? String
        }
        downloader.run {
            switch self.downloader.start(
                id: id,
                url: url,
                title: title,
                headers: headers,
                whenDone: whenDone,
                liveStatus: liveStatus,
                liveStatusGroup: liveStatusGroup,
                liveStatusDeepLink: liveStatusDeepLink
            ) {
            case .success(let record): call.resolve(record.json)
            case .failure(let failure): call.reject(failure.message, failure.code)
            }
        }
    }

    @objc func get(_ call: CAPPluginCall) {
        let id = call.getString("id") ?? ""
        downloader.run {
            call.resolve(["download": self.downloader.get(id)?.json ?? NSNull()])
        }
    }

    @objc func list(_ call: CAPPluginCall) {
        downloader.run {
            call.resolve(["downloads": self.downloader.list().map { $0.json }])
        }
    }

    @objc func pause(_ call: CAPPluginCall) {
        let id = call.getString("id") ?? ""
        downloader.run {
            switch self.downloader.pause(id) {
            case .success: call.resolve()
            case .failure(let failure): call.reject(failure.message, failure.code)
            }
        }
    }

    @objc func resume(_ call: CAPPluginCall) {
        let id = call.getString("id") ?? ""
        downloader.run {
            switch self.downloader.resume(id) {
            case .success(let record): call.resolve(record.json)
            case .failure(let failure): call.reject(failure.message, failure.code)
            }
        }
    }

    @objc func cancel(_ call: CAPPluginCall) {
        let id = call.getString("id") ?? ""
        downloader.run {
            switch self.downloader.cancel(id) {
            case .success: call.resolve()
            case .failure(let failure): call.reject(failure.message, failure.code)
            }
        }
    }

    @objc func remove(_ call: CAPPluginCall) {
        let id = call.getString("id") ?? ""
        downloader.run {
            self.downloader.remove(id)
            call.resolve()
        }
    }

    @objc func src(_ call: CAPPluginCall) {
        let id = call.getString("id") ?? ""
        downloader.run {
            switch self.downloader.file(id) {
            case .success(let file):
                DispatchQueue.main.async {
                    guard let bridge = self.bridge else {
                        call.reject("The web view cannot reach the file.", "Failed")
                        return
                    }
                    // The bridge serves files on its own scheme (capacitor://localhost),
                    // which a page loaded from `server.url` (https) cannot load:
                    // answer no URL, and the page reads the file with `read`.
                    guard Self.pageOnLocalScheme(bridge.config) else {
                        call.resolve(["url": NSNull(), "type": Self.mimeType(of: file) ?? NSNull()])
                        return
                    }
                    guard let url = bridge.portablePath(fromLocalURL: file) else {
                        call.reject("The web view cannot reach the file.", "Failed")
                        return
                    }
                    call.resolve(["url": url.absoluteString])
                }
            case .failure(let failure):
                call.reject(failure.message, failure.code)
            }
        }
    }

    @objc func read(_ call: CAPPluginCall) {
        let id = call.getString("id") ?? ""
        guard let offset = call.getDouble("offset"), let length = call.getInt("length"),
              offset >= 0, offset == offset.rounded(), length > 0 else {
            call.reject("read needs a whole offset of 0 or more and a length of 1 or more.", "Failed")
            return
        }
        downloader.run {
            switch self.downloader.file(id) {
            case .success(let file):
                // Off the state queue: reading megabytes must not hold up downloads.
                DispatchQueue.global(qos: .userInitiated).async {
                    do {
                        let handle = try FileHandle(forReadingFrom: file)
                        defer { try? handle.close() }
                        let size = try handle.seekToEnd()
                        let start = min(UInt64(offset), size)
                        try handle.seek(toOffset: start)
                        let data = try handle.read(upToCount: length) ?? Data()
                        call.resolve([
                            "data": data.base64EncodedString(),
                            "eof": start + UInt64(data.count) >= size
                        ])
                    } catch {
                        call.reject("Could not read the file of download \"\(id)\": \(error.localizedDescription)", "Failed")
                    }
                }
            case .failure(let failure):
                call.reject(failure.message, failure.code)
            }
        }
    }

    /// Whether the web view's page comes from the bridge's own scheme. With
    /// `server.url` set, `serverURL` is that site; without it, it is `localURL`.
    private static func pageOnLocalScheme(_ config: InstanceConfiguration) -> Bool {
        config.serverURL.scheme?.lowercased() == config.localURL.scheme?.lowercased()
            && config.serverURL.host?.lowercased() == config.localURL.host?.lowercased()
    }

    private static func mimeType(of file: URL) -> String? {
        UTType(filenameExtension: file.pathExtension)?.preferredMIMEType
    }
}
