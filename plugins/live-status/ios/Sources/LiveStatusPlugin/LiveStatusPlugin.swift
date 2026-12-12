import Capacitor
import Foundation

/// The `LiveStatus` Capacitor plugin on iOS: updates Dynamic Island & Lock Screen
/// Live Activities when available (iOS 16.2+), and falls back to local notifications
/// on older iOS versions or when Live Activities are disabled in Settings.
@objc(LiveStatusPlugin)
public class LiveStatusPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "LiveStatusPlugin"
    public let jsName = "LiveStatus"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "support", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "requestPermission", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "setTheme", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "upsert", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "end", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "list", returnType: CAPPluginReturnPromise)
    ]

    private let manager = LiveStatusManager.shared

    override public func load() {
        manager.onChange = { [weak self] entries in
            self?.notifyListeners("change", data: ["entries": entries])
        }
    }

    @objc func support(_ call: CAPPluginCall) {
        call.resolve(manager.support())
    }

    @objc func requestPermission(_ call: CAPPluginCall) {
        call.resolve(manager.support())
    }

    @objc func setTheme(_ call: CAPPluginCall) {
        manager.setTheme(call.options as? [String: Any] ?? [:]) {
            call.resolve()
        }
    }

    @objc func upsert(_ call: CAPPluginCall) {
        guard let id = call.getString("id"), !id.isEmpty, let title = call.getString("title") else {
            call.reject("upsert needs an id and a title.", "Failed")
            return
        }
        var payload: [String: Any] = [
            "id": id,
            "title": title,
            "state": call.getString("state") ?? "active"
        ]
        if let group = call.getString("group") { payload["group"] = group }
        if let subtitle = call.getString("subtitle") { payload["subtitle"] = subtitle }
        if let icon = call.getString("icon") { payload["icon"] = icon }
        if let deepLink = call.getString("deepLink") { payload["deepLink"] = deepLink }
        if let body = call.getObject("body") { payload["body"] = body }
        manager.upsert(raw: payload) { entry in
            call.resolve(entry)
        }
    }

    @objc func end(_ call: CAPPluginCall) {
        guard let id = call.getString("id"), !id.isEmpty else {
            call.reject("end needs an id.", "Failed")
            return
        }
        manager.end(
            id: id,
            title: call.getString("title"),
            subtitle: call.getString("subtitle"),
            state: call.getString("state"),
            dismissAfterMs: call.getDouble("dismissAfterMs") ?? 0
        ) {
            call.resolve()
        }
    }

    @objc func list(_ call: CAPPluginCall) {
        manager.list { entries in
            call.resolve(["entries": entries])
        }
    }
}
