import Capacitor
import Foundation
import UIKit
import UniformTypeIdentifiers
import WebKit

/// Serves `kestack-page://<name>.kestack-page.invalid/<path>` from the current version
/// of the page `<name>`: each name is a host, so each page is an origin of its own. `/` is the
/// manifest's entry. Anything else that is not a file of that version, or that could
/// leave its folder, is a 404. The query string never changes which file is served.
final class SchemeHandler: NSObject, WKURLSchemeHandler {
    private let store: Store
    private let queue = DispatchQueue(label: "kestack.local-pages.scheme", qos: .userInitiated, attributes: .concurrent)
    private var active = Set<ObjectIdentifier>()

    init(store: Store) {
        self.store = store
    }

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url else {
            task.didFailWithError(URLError(.badURL))
            return
        }
        let id = ObjectIdentifier(task)
        active.insert(id)
        queue.async { [weak self] in
            guard let self else { return }
            let resolved = self.resolve(url)
            let body = resolved.flatMap { try? Data(contentsOf: $0) }
            DispatchQueue.main.async {
                guard self.active.remove(id) != nil else { return }
                guard let file = resolved, let data = body else {
                    self.respond(task, url: url, status: 404, type: "text/plain; charset=utf-8", body: Data("Not found".utf8))
                    return
                }
                self.respond(task, url: url, status: 200, type: SchemeHandler.type(of: file.pathExtension), body: data)
            }
        }
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {
        active.remove(ObjectIdentifier(task))
    }

    private func resolve(_ url: URL) -> URL? {
        let suffix = "." + LocalPages.host
        guard let host = url.host?.lowercased(), host.hasSuffix(suffix) else { return nil }
        let name = String(host.dropLast(suffix.count))
        // An encoded slash or backslash is a path part pretending to be two.
        let raw = URLComponents(url: url, resolvingAgainstBaseURL: false)?.percentEncodedPath ?? ""
        let lowered = raw.lowercased()
        if lowered.contains("%2f") || lowered.contains("%5c") || lowered.contains("%00") { return nil }
        return store.file(for: name, path: url.path)
    }

    private func respond(_ task: WKURLSchemeTask, url: URL, status: Int, type: String, body: Data) {
        let headers = [
            "Content-Type": type,
            "Content-Length": String(body.count),
            "Cache-Control": "no-cache"
        ]
        guard let response = HTTPURLResponse(url: url, statusCode: status, httpVersion: "HTTP/1.1", headerFields: headers) else {
            task.didFailWithError(URLError(.cannotParseResponse))
            return
        }
        task.didReceive(response)
        task.didReceive(body)
        task.didFinish()
    }

    static let types: [String: String] = [
        "html": "text/html; charset=utf-8",
        "htm": "text/html; charset=utf-8",
        "js": "text/javascript; charset=utf-8",
        "mjs": "text/javascript; charset=utf-8",
        "css": "text/css; charset=utf-8",
        "json": "application/json",
        "map": "application/json",
        "webmanifest": "application/manifest+json",
        "txt": "text/plain; charset=utf-8",
        "xml": "application/xml",
        "svg": "image/svg+xml",
        "png": "image/png",
        "jpg": "image/jpeg",
        "jpeg": "image/jpeg",
        "gif": "image/gif",
        "webp": "image/webp",
        "avif": "image/avif",
        "ico": "image/x-icon",
        "woff": "font/woff",
        "woff2": "font/woff2",
        "ttf": "font/ttf",
        "otf": "font/otf",
        "wasm": "application/wasm",
        "mp3": "audio/mpeg",
        "mp4": "video/mp4",
        "webm": "video/webm"
    ]

    static func type(of pathExtension: String) -> String {
        let ext = pathExtension.lowercased()
        if let known = types[ext] { return known }
        return UTType(filenameExtension: ext)?.preferredMIMEType ?? "application/octet-stream"
    }
}

/// What an app's iOS project uses to serve local pages. The web view's configuration
/// is made before any plugin loads, so the scheme handler has to be added by the
/// view controller that makes it: `LocalPagesViewController` does, or an app's own
/// `CAPBridgeViewController` calls `LocalPages.register(on:)` in its
/// `webViewConfiguration(for:)`.
public enum LocalPages {
    public static let scheme = "kestack-page"

    /// The parent of every page's host, and the app's own hostname in Capacitor's
    /// config. iOS deletes the storage of a site nobody tapped, and counts a tap in a
    /// frame for the app's own page, so both must be one site: ADR 0036.
    public static let host = "kestack-page.invalid"

    public static func register(on configuration: WKWebViewConfiguration) {
        guard configuration.urlSchemeHandler(forURLScheme: scheme) == nil else { return }
        configuration.setURLSchemeHandler(SchemeHandler(store: .shared), forURLScheme: scheme)
    }
}

/// Capacitor's own view controller, with the `kestack-page` scheme handler added.
/// Main.storyboard names it in place of `CAPBridgeViewController`.
///
/// It also keeps the app's launch screen over the web view until the page says
/// it has drawn what the user came for (`LocalPages.shown()`), so the pages it
/// passes through on the way, the app's first page, the Hub starting and a
/// frame loading, never flash. It lifts by itself after `launchCoverAtMost`.
open class LocalPagesViewController: CAPBridgeViewController {
    open var launchCoverAtMost: TimeInterval { 3 }

    private var launchCover: UIView?

    override open func webViewConfiguration(for instanceConfiguration: InstanceConfiguration) -> WKWebViewConfiguration {
        let configuration = super.webViewConfiguration(for: instanceConfiguration)
        LocalPages.register(on: configuration)
        return configuration
    }

    override open func viewDidLoad() {
        super.viewDidLoad()
        guard let cover = Self.launchScreen() else { return }
        cover.frame = view.bounds
        cover.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        view.addSubview(cover)
        launchCover = cover
        DispatchQueue.main.asyncAfter(deadline: .now() + launchCoverAtMost) { [weak self] in
            self?.liftLaunchCover()
        }
    }

    /// Fades the launch screen away. Safe to call more than once.
    public func liftLaunchCover() {
        guard let cover = launchCover else { return }
        launchCover = nil
        UIView.animate(withDuration: 0.12, delay: 0, options: [.curveEaseOut], animations: {
            cover.alpha = 0
        }, completion: { _ in
            cover.removeFromSuperview()
        })
    }

    private static func launchScreen() -> UIView? {
        guard let name = Bundle.main.object(forInfoDictionaryKey: "UILaunchStoryboardName") as? String,
              Bundle.main.path(forResource: name, ofType: "storyboardc") != nil
        else { return nil }
        return UIStoryboard(name: name, bundle: .main).instantiateInitialViewController()?.view
    }
}
