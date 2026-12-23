import Capacitor
import Foundation

@objc(DownloadsPlugin)
public class DownloadsPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "DownloadsPlugin"
    public let jsName = "KestackDownloads"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "start", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "pause", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "resume", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "remove", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "list", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "url", returnType: CAPPluginReturnPromise)
    ]

    private let downloader = Downloader.shared

    override public func load() {
        downloader.run { [weak self, downloader] in
            downloader.onList = { list in self?.notifyListeners("list", data: ["downloads": list]) }
        }
    }

    @objc func start(_ call: CAPPluginCall) {
        guard let id = call.getString("id"), let url = call.getString("url") else {
            return call.reject("A download needs an id and a url.", "Failed")
        }
        let title = call.getString("title") ?? id
        let sha256 = call.getString("sha256")
        answer(call) { try self.downloader.start(id: id, url: url, title: title, sha256: sha256) }
    }

    @objc func pause(_ call: CAPPluginCall) {
        answer(call) { try self.downloader.pause(call.getString("id") ?? "") }
    }

    @objc func resume(_ call: CAPPluginCall) {
        answer(call) { try self.downloader.resume(call.getString("id") ?? "") }
    }

    @objc func remove(_ call: CAPPluginCall) {
        answer(call) { self.downloader.remove(call.getString("id") ?? "") }
    }

    @objc func list(_ call: CAPPluginCall) {
        downloader.run { call.resolve(["downloads": self.downloader.list]) }
    }

    @objc func url(_ call: CAPPluginCall) {
        downloader.run {
            do {
                let file = try self.downloader.file(call.getString("id") ?? "")
                DispatchQueue.main.async {
                    guard let url = self.bridge?.portablePath(fromLocalURL: file) else {
                        return call.reject("The page cannot reach the file.", "Failed")
                    }
                    call.resolve(["url": url.absoluteString])
                }
            } catch {
                self.reject(call, error)
            }
        }
    }

    private func answer(_ call: CAPPluginCall, _ work: @escaping () throws -> Void) {
        downloader.run {
            do {
                try work()
                call.resolve()
            } catch {
                self.reject(call, error)
            }
        }
    }

    private func reject(_ call: CAPPluginCall, _ error: Error) {
        let refusal = error as? Refusal
        call.reject(refusal?.message ?? error.localizedDescription, refusal?.code ?? "Failed")
    }
}
