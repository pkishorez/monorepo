import Capacitor
import Foundation

@objc(WebUpdatePlugin)
public class WebUpdatePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "WebUpdatePlugin"
    public let jsName = "KestackWebUpdate"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "current", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "check", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "switchToNew", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "status", returnType: CAPPluginReturnPromise),
    ]

    private var updater: Updater?

    override public func load() {
        let config = bridge?.config.getPluginConfig("Kestack")
        let carried = (config?.getObject("plugins") ?? [:]).compactMapValues { $0 as? String }
        let site = config?.getString("url").flatMap(URL.init(string:))
        let fallback = bridge?.config.appLocation ?? Bundle.main.bundleURL
        let updater = Updater(
            site: site,
            carried: carried,
            running: { [weak self] in self?.bridge?.config.appLocation ?? fallback },
            persist: { folder in KeyValueStore.standard["serverBasePath"] = folder.path },
            notify: { [weak self] status in self?.notifyListeners("status", data: status) }
        )
        self.updater = updater
        let controller = bridge?.viewController as? CAPBridgeViewController
        let persisted = controller?.isNewBinary == true
            ? nil
            : KeyValueStore.standard["serverBasePath", as: String.self]
        let kept = persisted.flatMap { $0.isEmpty ? nil : URL(fileURLWithPath: $0).lastPathComponent }
        updater.keepOnly(kept)
        Task { _ = try? await updater.check() }
    }

    @objc func current(_ call: CAPPluginCall) {
        guard let updater else { return call.reject("The plugin did not start.") }
        Task {
            do { call.resolve(try await updater.current()) } catch { reject(call, error) }
        }
    }

    @objc func check(_ call: CAPPluginCall) {
        guard let updater else { return call.reject("The plugin did not start.") }
        Task {
            do { call.resolve(try await updater.check()) } catch { reject(call, error) }
        }
    }

    @objc func switchToNew(_ call: CAPPluginCall) {
        guard let updater else { return call.reject("The plugin did not start.") }
        Task {
            do {
                let folder = try await updater.takeReady()
                await MainActor.run {
                    guard let bridge = self.bridge else { return }
                    bridge.setServerBasePath(folder.path)
                    bridge.webView?.reload()
                }
                call.resolve()
            } catch {
                reject(call, error)
            }
        }
    }

    @objc func status(_ call: CAPPluginCall) {
        guard let updater else { return call.reject("The plugin did not start.") }
        Task { call.resolve(await updater.status) }
    }

    private func reject(_ call: CAPPluginCall, _ error: Error) {
        call.reject((error as? WebUpdateError)?.message ?? error.localizedDescription)
    }
}
