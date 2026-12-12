import Foundation
import UIKit
import Capacitor

// What the share extension saved, in the App Group both targets share: one
// file per share, so the app removing one never loses another the extension
// saves at the same moment. The app's Info.plist names the group as
// KestackShareTargetAppGroup.
public enum ShareTargetStore {
    static let folder = "kestack.share-target"

    static var directory: URL? {
        guard let group = Bundle.main.object(forInfoDictionaryKey: "KestackShareTargetAppGroup") as? String,
              !group.isEmpty else { return nil }
        return FileManager.default
            .containerURL(forSecurityApplicationGroupIdentifier: group)?
            .appendingPathComponent(folder, isDirectory: true)
    }

    static func all() -> [[String: Any]] {
        guard let directory,
              let files = try? FileManager.default.contentsOfDirectory(at: directory, includingPropertiesForKeys: nil)
        else { return [] }
        return files
            .filter { $0.pathExtension == "json" }
            .compactMap { try? Data(contentsOf: $0) }
            .compactMap { (try? JSONSerialization.jsonObject(with: $0)) as? [String: Any] }
            .sorted { (($0["at"] as? Double) ?? 0) < (($1["at"] as? Double) ?? 0) }
    }

    static func remove(id: String) {
        guard let directory, UUID(uuidString: id) != nil else { return }
        try? FileManager.default.removeItem(at: directory.appendingPathComponent("\(id).json"))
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

    // Read and written on the main queue only.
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
        DispatchQueue.main.async {
            let shares = ShareTargetStore.all()
            for share in shares {
                if let id = share["id"] as? String { self.announced.insert(id) }
            }
            call.resolve(["shares": shares])
        }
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
            // Kept for the page when it does not listen yet.
            notifyListeners("received", data: share, retainUntilConsumed: true)
        }
    }
}
