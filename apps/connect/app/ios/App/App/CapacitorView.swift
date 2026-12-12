import SwiftUI
import Capacitor
import LocalPagesPlugin

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        HubViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}

// The Hub and each app's pages are served from the phone: the web view is
// made with LocalPages' scheme handler, which must be on its configuration
// before Capacitor makes it. The Hub lays itself out at the screen's height
// and scrolls its own parts, so the web view itself never rubber-bands past
// its edges, as a browser page would.
final class HubViewController: LocalPagesViewController {
    override func capacitorDidLoad() {
        webView?.scrollView.bounces = false
    }
}
