import SwiftUI
import Capacitor

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        HubViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}

// The Hub lays itself out at the screen's height and scrolls its own parts,
// so the web view itself never rubber-bands past its edges, as a browser
// page would.
final class HubViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        webView?.scrollView.bounces = false
    }
}
