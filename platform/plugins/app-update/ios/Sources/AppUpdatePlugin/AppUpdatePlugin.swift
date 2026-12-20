import Capacitor
import Foundation
import StoreKit
import UIKit

@objc(AppUpdatePlugin)
public class AppUpdatePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "AppUpdatePlugin"
    public let jsName = "KestackAppUpdate"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "info", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "check", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "openStore", returnType: CAPPluginReturnPromise),
    ]

    private var version: String {
        Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "0"
    }

    private var build: String {
        Bundle.main.infoDictionary?["CFBundleVersion"] as? String ?? "0"
    }

    private var carried: [String: String] {
        let plugins = bridge?.config.getPluginConfig("Kestack").getObject("plugins") ?? [:]
        return plugins.compactMapValues { $0 as? String }
    }

    private func channel() async -> String {
        #if DEBUG
            return "Development"
        #else
            guard let result = try? await AppTransaction.shared else { return "Development" }
            let environment: AppStore.Environment
            switch result {
            case .verified(let transaction), .unverified(let transaction, _):
                environment = transaction.environment
            }
            switch environment {
            case .production: return "Store"
            case .sandbox: return "Testing"
            default: return "Development"
            }
        #endif
    }

    private func lookup() async throws -> [String: Any]? {
        guard let id = Bundle.main.bundleIdentifier else { return nil }
        var parts = URLComponents(string: "https://itunes.apple.com/lookup")!
        parts.queryItems = [URLQueryItem(name: "bundleId", value: id)]
        if let region = Locale.current.region?.identifier {
            parts.queryItems?.append(URLQueryItem(name: "country", value: region))
        }
        var request = URLRequest(url: parts.url!)
        request.cachePolicy = .reloadIgnoringLocalCacheData
        let (data, _) = try await URLSession.shared.data(for: request)
        let json = try JSONSerialization.jsonObject(with: data) as? [String: Any]
        return (json?["results"] as? [[String: Any]])?.first
    }

    @objc func info(_ call: CAPPluginCall) {
        Task {
            let channel = await channel()
            call.resolve([
                "version": version,
                "build": build,
                "channel": channel,
                "plugins": carried,
            ])
        }
    }

    @objc func check(_ call: CAPPluginCall) {
        Task {
            guard await channel() == "Store" else {
                call.resolve(["state": "NotFromStore"])
                return
            }
            do {
                guard let found = try await lookup(), let latest = found["version"] as? String,
                    latest.compare(version, options: .numeric) == .orderedDescending
                else {
                    call.resolve(["state": "UpToDate"])
                    return
                }
                call.resolve(["state": "UpdateAvailable", "version": latest])
            } catch {
                call.reject("The App Store did not answer.")
            }
        }
    }

    @objc func openStore(_ call: CAPPluginCall) {
        Task {
            guard let found = try? await lookup(), let id = found["trackId"] as? Int,
                let url = URL(string: "itms-apps://apps.apple.com/app/id\(id)")
            else {
                call.reject("This app is not in the App Store.")
                return
            }
            await MainActor.run {
                UIApplication.shared.open(url)
            }
            call.resolve()
        }
    }
}
