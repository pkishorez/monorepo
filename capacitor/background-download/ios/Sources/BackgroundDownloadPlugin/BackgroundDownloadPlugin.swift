import Capacitor
import Foundation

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
        CAPPluginMethod(name: "cancel", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "remove", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "src", returnType: CAPPluginReturnPromise)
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

    override public func load() {
        downloader.onChange = { [weak self] record in
            self?.notifyListeners("change", data: record.json)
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
        downloader.run {
            switch self.downloader.start(id: id, url: url, title: title, headers: headers) {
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
                    guard let url = self.bridge?.portablePath(fromLocalURL: file) else {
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
}
