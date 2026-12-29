import SwiftUI
import Capacitor

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        SplashedViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}

final class SplashedViewController: CAPBridgeViewController {
    private var loading: NSKeyValueObservation?
    private var theme: NSKeyValueObservation?

    override func viewDidLoad() {
        super.viewDidLoad()
        theme = webView?.observe(\.themeColor) { [weak self] webView, _ in
            var white: CGFloat = 0
            guard webView.themeColor?.getWhite(&white, alpha: nil) == true else { return }
            self?.overrideUserInterfaceStyle = white < 0.5 ? .dark : .light
        }
        if #available(iOS 26.0, *) {
            webView?.scrollView.topEdgeEffect.isHidden = true
        }
        guard let webView,
              let launchScreen = UIStoryboard(name: "LaunchScreen", bundle: nil).instantiateInitialViewController(),
              let splash = launchScreen.view
        else { return }
        addChild(launchScreen)
        splash.frame = view.bounds
        splash.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        view.addSubview(splash)
        launchScreen.didMove(toParent: self)
        loading = webView.observe(\.isLoading) { [weak self] webView, _ in
            guard !webView.isLoading else { return }
            self?.loading = nil
            Task { @MainActor in
                _ = try? await webView.callAsyncJavaScript(
                    "await new Promise((drawn) => requestAnimationFrame(() => requestAnimationFrame(drawn)))",
                    contentWorld: .defaultClient
                )
                UIView.animate(withDuration: 0.15) {
                    splash.alpha = 0
                } completion: { _ in
                    launchScreen.willMove(toParent: nil)
                    splash.removeFromSuperview()
                    launchScreen.removeFromParent()
                }
            }
        }
    }
}
