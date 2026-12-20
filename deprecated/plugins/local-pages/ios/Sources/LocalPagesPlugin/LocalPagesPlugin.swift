import Capacitor
import Foundation
import WebKit

/// The `LocalPages` plugin on iOS: downloads bundles of web pages, keeps them on
/// disk, serves each at `kestack-page://<name>.kestack-page.invalid/` through
/// `SchemeHandler`, and can serve one as the app's own pages at
/// `capacitor://kestack-page.invalid`, as the Hub.
@objc(LocalPagesPlugin)
public class LocalPagesPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "LocalPagesPlugin"
    public let jsName = "LocalPages"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "support", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "install", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "list", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "remove", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "urlFor", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "useHub", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "resetHub", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "shown", returnType: CAPPluginReturnPromise)
    ]

    /// Where the Hub's name is kept between launches.
    static let hubKey = "LocalPages.hub"

    private let store = Store.shared
    /// The app's own pages, the webDir, to go back to.
    private var builtIn: URL?

    /// Runs while Capacitor makes the bridge, before the first page loads. Only
    /// the app's own page may call native code. The Hub kept from the last launch
    /// is served from the start, as Capacitor itself does with a persisted server
    /// path, and not after an app update.
    override public func load() {
        builtIn = bridge?.config.appLocation
        if let capacitor = bridge as? CapacitorBridge { MainFrameOnly.guardBridge(capacitor) }
        if let name = UserDefaults.standard.string(forKey: LocalPagesPlugin.hubKey),
           let controller = bridge?.viewController as? CAPBridgeViewController,
           !controller.isNewBinary,
           let (current, dir) = store.current(name), current.entry == "index.html",
           let capacitor = bridge as? CapacitorBridge {
            capacitor.setServerBasePath(dir.path)
            store.serveHub(dir)
        }
        let store = self.store
        DispatchQueue.global(qos: .utility).async {
            store.pruneAll()
        }
    }

    @objc func support(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            let configuration = self.bridge?.webView?.configuration
            if configuration?.urlSchemeHandler(forURLScheme: LocalPages.scheme) == nil {
                call.resolve(["available": false, "missing": "AppLacksSchemeHandler"])
            } else if configuration?.limitsNavigationsToAppBoundDomains == true {
                call.resolve(["available": false, "missing": "AppBoundDomains"])
            } else {
                call.resolve(["available": true])
            }
        }
    }

    @objc func install(_ call: CAPPluginCall) {
        let name = call.getString("name") ?? ""
        guard Store.isName(name) else {
            return reject(call, .invalid("\(name) is not a page name: ^[a-z0-9][a-z0-9-]{0,62}$."))
        }
        guard let url = URL(string: call.getString("manifestUrl") ?? ""),
              url.scheme == "https" || url.scheme == "http" else {
            return reject(call, .invalid("install needs an http(s) manifestUrl."))
        }
        var headers: [String: String] = [:]
        for (key, value) in call.getObject("headers") ?? [:] {
            if let value = value as? String { headers[key] = value }
        }
        Task {
            do {
                let (current, fresh) = try await store.install(name: name, manifestUrl: url, headers: headers)
                call.resolve([
                    "name": name,
                    "version": current.version,
                    "installedAt": current.installedAt,
                    "fresh": fresh
                ])
            } catch let error as PageError {
                reject(call, error)
            } catch {
                reject(call, .failed(error.localizedDescription))
            }
        }
    }

    @objc func list(_ call: CAPPluginCall) {
        let pages: [[String: Any]] = store.names().compactMap { name in
            guard let (current, _) = store.current(name) else { return nil }
            return [
                "name": name,
                "version": current.version,
                "installedAt": current.installedAt,
                "url": LocalPagesPlugin.url(for: name)
            ]
        }
        call.resolve(["pages": pages])
    }

    @objc func remove(_ call: CAPPluginCall) {
        do {
            try store.remove(call.getString("name") ?? "")
            call.resolve()
        } catch let error as PageError {
            reject(call, error)
        } catch {
            reject(call, .failed(error.localizedDescription))
        }
    }

    @objc func urlFor(_ call: CAPPluginCall) {
        let name = call.getString("name") ?? ""
        guard Store.isName(name) else {
            return reject(call, .invalid("\(name) is not a page name: ^[a-z0-9][a-z0-9-]{0,62}$."))
        }
        call.resolve(["url": LocalPagesPlugin.url(for: name)])
    }

    @objc func useHub(_ call: CAPPluginCall) {
        let name = call.getString("name") ?? ""
        guard let (current, dir) = store.current(name) else { return reject(call, .notFound(name)) }
        guard current.entry == "index.html" else {
            return reject(call, .invalid("Capacitor serves index.html at /, so the Hub's entry must be index.html, not \(current.entry)."))
        }
        UserDefaults.standard.set(name, forKey: LocalPagesPlugin.hubKey)
        store.serveHub(dir)
        serve(dir)
        call.resolve()
    }

    @objc func resetHub(_ call: CAPPluginCall) {
        UserDefaults.standard.removeObject(forKey: LocalPagesPlugin.hubKey)
        store.serveHub(nil)
        if let builtIn { serve(builtIn) }
        call.resolve()
    }

    @objc func shown(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            (self.bridge?.viewController as? LocalPagesViewController)?.liftLaunchCover()
            call.resolve()
        }
    }

    /// Points Capacitor's own server at `dir` and reloads the app's page from it.
    private func serve(_ dir: URL) {
        DispatchQueue.main.async {
            (self.bridge?.viewController as? CAPBridgeViewController)?.setServerBasePath(path: dir.path)
        }
    }

    static func url(for name: String) -> String {
        "\(LocalPages.scheme)://\(name).\(LocalPages.host)/"
    }

    private func reject(_ call: CAPPluginCall, _ error: PageError) {
        call.reject(error.message, error.code)
    }
}
