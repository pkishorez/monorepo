import ActivityKit
import Capacitor
import Foundation

/// Starts and ends Hybrid's timer as a Live Activity. iOS draws it in the
/// Dynamic Island and on the Lock Screen and counts it down itself, so it
/// keeps going with the app in the background or closed. Only one runs at
/// a time: a new one ends the last.
@objc(LiveActivityPlugin)
public class LiveActivityPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "LiveActivityPlugin"
    public let jsName = "LiveActivity"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "support", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "start", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "end", returnType: CAPPluginReturnPromise),
    ]

    @objc func support(_ call: CAPPluginCall) {
        if #available(iOS 16.2, *) {
            call.resolve(["enabled": ActivityAuthorizationInfo().areActivitiesEnabled])
        } else {
            call.resolve(["enabled": false, "tooOld": true])
        }
    }

    @objc func start(_ call: CAPPluginCall) {
        guard #available(iOS 16.2, *) else {
            return call.reject("Live Activities need iOS 16.2 or later.")
        }
        guard let title = call.getString("title"), let endsAt = call.getDouble("endsAt") else {
            return call.reject("start needs a title and endsAt.")
        }
        let end = Date(timeIntervalSince1970: endsAt / 1000)
        Task {
            await Self.endAll()
            do {
                _ = try Activity.request(
                    attributes: TimerAttributes(title: title),
                    content: ActivityContent(
                        state: TimerAttributes.ContentState(endsAt: end),
                        staleDate: end),
                    pushType: nil)
                call.resolve()
            } catch {
                call.reject(error.localizedDescription)
            }
        }
    }

    @objc func end(_ call: CAPPluginCall) {
        guard #available(iOS 16.2, *) else { return call.resolve() }
        Task {
            await Self.endAll()
            call.resolve()
        }
    }

    @available(iOS 16.2, *)
    private static func endAll() async {
        for activity in Activity<TimerAttributes>.activities {
            await activity.end(nil, dismissalPolicy: .immediate)
        }
    }
}
