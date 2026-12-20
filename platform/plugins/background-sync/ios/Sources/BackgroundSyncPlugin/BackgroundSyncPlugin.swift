import Capacitor
import Foundation

/// The BackgroundSync Capacitor plugin on iOS: a durable HTTP outbox over a background URLSession.
@objc(BackgroundSyncPlugin)
public class BackgroundSyncPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "BackgroundSyncPlugin"
    public let jsName = "BackgroundSync"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "support", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "enqueue", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "get", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "list", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "remove", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "flush", returnType: CAPPluginReturnPromise)
    ]

    /// Forward `application(_:handleEventsForBackgroundURLSession:completionHandler:)` here.
    /// Returns false, without calling `completionHandler`, when the session is not this plugin's.
    @discardableResult
    public static func handleEvents(identifier: String, completionHandler: @escaping () -> Void) -> Bool {
        guard identifier == Outbox.identifier else { return false }
        Outbox.shared.handleEvents(completion: completionHandler)
        return true
    }

    override public func load() {
        Outbox.shared.onChange = { [weak self] job in
            self?.notifyListeners("change", data: job.json)
        }
        Outbox.shared.start()
    }

    @objc func support(_ call: CAPPluginCall) {
        call.resolve(["background": true])
    }

    @objc func enqueue(_ call: CAPPluginCall) {
        let headers = (call.getObject("headers") ?? [:]).compactMapValues { $0 as? String }
        Outbox.shared.enqueue(
            id: call.getString("id") ?? "",
            url: call.getString("url") ?? "",
            method: call.getString("method") ?? "POST",
            headers: headers,
            body: call.getString("body")
        ) { result in
            switch result {
            case .success(let job): call.resolve(job.json)
            case .failure(let error): call.reject(error.message, error.code)
            }
        }
    }

    @objc func get(_ call: CAPPluginCall) {
        Outbox.shared.get(call.getString("id") ?? "") { job in
            call.resolve(["job": job?.json ?? NSNull()])
        }
    }

    @objc func list(_ call: CAPPluginCall) {
        Outbox.shared.list { jobs in
            call.resolve(["jobs": jobs.map { $0.json }])
        }
    }

    @objc func remove(_ call: CAPPluginCall) {
        Outbox.shared.remove(call.getString("id") ?? "") { call.resolve() }
    }

    @objc func flush(_ call: CAPPluginCall) {
        Outbox.shared.flush { call.resolve() }
    }
}
