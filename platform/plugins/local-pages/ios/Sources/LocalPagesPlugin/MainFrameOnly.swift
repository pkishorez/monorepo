import Capacitor
import WebKit

/// Capacitor's `bridge` message handler, for the app's own page only. WebKit gives
/// a script message handler to every frame, so without this a page in a frame, such
/// as a local page the Hub shows, could call every native plugin.
final class MainFrameOnly: NSObject, WKScriptMessageHandler {
    static let name = "bridge"

    private weak var target: WKScriptMessageHandler?

    init(_ target: WKScriptMessageHandler) {
        self.target = target
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame else { return }
        target?.userContentController(controller, didReceive: message)
    }

    /// Puts itself in front of the bridge's own handler.
    static func guardBridge(_ bridge: CapacitorBridge) {
        guard let controller = bridge.webView?.configuration.userContentController else { return }
        controller.removeScriptMessageHandler(forName: name)
        controller.add(MainFrameOnly(bridge.webViewDelegationHandler), name: name)
    }
}
