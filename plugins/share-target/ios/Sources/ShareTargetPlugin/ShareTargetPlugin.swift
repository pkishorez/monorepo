import Foundation
import UIKit
import Capacitor

// What the share extension saved, in the App Group both targets share.
// The app's Info.plist names the group as KestackShareTargetAppGroup.
public enum ShareTargetStore {
    static let key = "kestack.share-target.shares"

    static var defaults: UserDefaults? {
        guard let group = Bundle.main.object(forInfoDictionaryKey: "KestackShareTargetAppGroup") as? String,
              !group.isEmpty else { return nil }
        return UserDefaults(suiteName: group)
    }

    static func all() -> [[String: Any]] {
        (defaults?.array(forKey: key) as? [[String: Any]]) ?? []
    }

    static func remove(id: String) {
        guard let defaults else { return }
        defaults.set(all().filter { ($0["id"] as? String) != id }, forKey: key)
    }
}

@objc(ShareTargetPlugin)
public class ShareTargetPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "ShareTargetPlugin"
    public let jsName = "ShareTarget"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "waiting", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "taken", returnType: CAPPluginReturnPromise),
    ]

    private var announced = Set<String>()

    override public func load() {
        for share in ShareTargetStore.all() {
            if let id = share["id"] as? String { announced.insert(id) }
        }
        let center = NotificationCenter.default
        center.addObserver(self, selector: #selector(announce), name: UIApplication.didBecomeActiveNotification, object: nil)
        center.addObserver(self, selector: #selector(announce), name: Notification.Name.capacitorOpenURL, object: nil)
    }

    @objc func waiting(_ call: CAPPluginCall) {
        let shares = ShareTargetStore.all()
        for share in shares {
            if let id = share["id"] as? String { announced.insert(id) }
        }
        call.resolve(["shares": shares])
    }

    @objc func taken(_ call: CAPPluginCall) {
        guard let id = call.getString("id") else { return call.reject("An id is needed", "Failed") }
        ShareTargetStore.remove(id: id)
        call.resolve()
    }

    @objc private func announce() {
        for share in ShareTargetStore.all() {
            guard let id = share["id"] as? String, !announced.contains(id) else { continue }
            announced.insert(id)
            notifyListeners("received", data: share)
        }
    }
}
