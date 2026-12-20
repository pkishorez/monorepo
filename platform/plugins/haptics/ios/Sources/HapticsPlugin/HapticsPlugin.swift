import Capacitor
import CoreHaptics
import Foundation

/// Plays a run of taps through Core Haptics, each at its own time, strength and crispness.
@objc(HapticsPlugin)
public class HapticsPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "HapticsPlugin"
    public let jsName = "KestackHaptics"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "play", returnType: CAPPluginReturnPromise)
    ]

    private var engine: CHHapticEngine?

    private func ready() throws -> CHHapticEngine? {
        guard CHHapticEngine.capabilitiesForHardware().supportsHaptics else { return nil }
        if let engine { return engine }
        let made = try CHHapticEngine()
        made.playsHapticsOnly = true
        made.isAutoShutdownEnabled = true
        made.resetHandler = { [weak made] in try? made?.start() }
        engine = made
        return made
    }

    @objc func play(_ call: CAPPluginCall) {
        let taps = call.getArray("taps", JSObject.self) ?? []
        let events = taps.map { tap in
            CHHapticEvent(
                eventType: .hapticTransient,
                parameters: [
                    CHHapticEventParameter(
                        parameterID: .hapticIntensity,
                        value: Float(tap["intensity"] as? Double ?? 1)),
                    CHHapticEventParameter(
                        parameterID: .hapticSharpness,
                        value: Float(tap["sharpness"] as? Double ?? 0.5)),
                ],
                relativeTime: (tap["at"] as? Double ?? 0) / 1000)
        }
        DispatchQueue.main.async {
            do {
                guard let engine = try self.ready(), !events.isEmpty else {
                    return call.resolve()
                }
                try engine.start()
                let player = try engine.makePlayer(with: CHHapticPattern(events: events, parameters: []))
                try player.start(atTime: CHHapticTimeImmediate)
                call.resolve()
            } catch {
                call.reject(error.localizedDescription)
            }
        }
    }
}
