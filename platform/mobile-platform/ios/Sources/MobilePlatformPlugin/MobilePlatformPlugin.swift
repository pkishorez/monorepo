import Capacitor
import WebKit

/// Keeps the plugins for the app's own page. WebKit gives Capacitor's message
/// handler to every frame, so without this a page inside an `<iframe>` could
/// call any plugin. Android's Capacitor already refuses those.
@objc(MobilePlatformPlugin)
public class MobilePlatformPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "MobilePlatformPlugin"
    public let jsName = "KestackMobilePlatform"
    public let pluginMethods: [CAPPluginMethod] = []

    override public func load() {
        guard let handler = (bridge as? CapacitorBridge)?.webViewDelegationHandler else { return }
        let messages = handler.contentController
        messages.removeScriptMessageHandler(forName: "bridge")
        messages.add(MainFrameOnly(handler), name: "bridge")
    }
}

private class MainFrameOnly: NSObject, WKScriptMessageHandler {
    private weak var handler: WKScriptMessageHandler?

    init(_ handler: WKScriptMessageHandler) {
        self.handler = handler
    }

    func userContentController(
        _ userContentController: WKUserContentController, didReceive message: WKScriptMessage
    ) {
        guard message.frameInfo.isMainFrame else { return }
        handler?.userContentController(userContentController, didReceive: message)
    }
}
