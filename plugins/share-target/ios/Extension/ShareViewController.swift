import UIKit
import UniformTypeIdentifiers

// The share extension: it shows nothing. It saves the shared link in the
// App Group first, so the app finds it even if it does not open now, then
// asks the system to open the app through its URL scheme.
final class ShareViewController: UIViewController {
    private let key = "kestack.share-target.shares"

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .clear
        Task { @MainActor in
            if let text = await sharedText() { save(text) }
            openApp()
            extensionContext?.completeRequest(returningItems: nil)
        }
    }

    private func info(_ key: String) -> String? {
        (Bundle.main.object(forInfoDictionaryKey: key) as? String).flatMap { $0.isEmpty ? nil : $0 }
    }

    private func sharedText() async -> String? {
        let items = (extensionContext?.inputItems as? [NSExtensionItem]) ?? []
        for item in items {
            for provider in item.attachments ?? [] {
                if provider.hasItemConformingToTypeIdentifier(UTType.url.identifier),
                   let url = try? await provider.loadItem(forTypeIdentifier: UTType.url.identifier) as? URL,
                   url.scheme == "http" || url.scheme == "https" {
                    return url.absoluteString
                }
            }
            for provider in item.attachments ?? [] {
                if provider.hasItemConformingToTypeIdentifier(UTType.plainText.identifier),
                   let text = try? await provider.loadItem(forTypeIdentifier: UTType.plainText.identifier) as? String {
                    return text
                }
            }
            if let text = item.attributedContentText?.string, !text.isEmpty { return text }
        }
        return nil
    }

    private func save(_ text: String) {
        guard let group = info("KestackShareTargetAppGroup"),
              let defaults = UserDefaults(suiteName: group) else { return }
        var shares = (defaults.array(forKey: key) as? [[String: Any]]) ?? []
        shares.append([
            "id": UUID().uuidString,
            "text": text,
            "at": Date().timeIntervalSince1970 * 1000,
        ])
        defaults.set(shares, forKey: key)
    }

    // An extension has no UIApplication.shared; the app object is found up
    // the responder chain instead, and asked to open the app's own URL.
    private func openApp() {
        guard let scheme = info("KestackShareTargetScheme"),
              let url = URL(string: "\(scheme)://shared") else { return }
        var responder: UIResponder? = self
        while let next = responder {
            if let application = next as? UIApplication {
                application.open(url, options: [:], completionHandler: nil)
                return
            }
            responder = next.next
        }
    }
}
