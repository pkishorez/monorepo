import SwiftUI
import Capacitor
import Speech

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        HybridBridge()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}

private final class HybridBridge: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(HybridAudio())
        if #available(iOS 26.0, *), SpeechTranscriber.isAvailable {
            bridge?.registerPluginInstance(HybridSpeech())
        }
    }
}
