import UIKit
import UserNotifications
import Capacitor
import BackgroundDownloadPlugin
import BackgroundSyncPlugin

/// Holds any notification tap that arrives during iOS cold launch — before
/// SwiftUI mounts `CapacitorView()` and Capacitor's `NotificationRouter`
/// takes over `UNUserNotificationCenter.current().delegate` — then replays it
/// straight into Capacitor's standard delegate without importing any plugin.
private final class LaunchNotificationRelay: NSObject, UNUserNotificationCenterDelegate {
    static let shared = LaunchNotificationRelay()

    private var pendingResponse: UNNotificationResponse?
    private var attempts = 0

    func install() {
        let center = UNUserNotificationCenter.current()
        if center.delegate == nil {
            center.delegate = self
        }
    }

    func userNotificationCenter(
        _ center: UNUserNotificationCenter,
        willPresent notification: UNNotification,
        withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void
    ) {
        completionHandler([.badge, .sound, .banner, .list])
    }

    func userNotificationCenter(
        _ center: UNUserNotificationCenter,
        didReceive response: UNNotificationResponse,
        withCompletionHandler completionHandler: @escaping () -> Void
    ) {
        pendingResponse = response
        attempts = 0
        completionHandler()
        replayWhenCapacitorReady()
    }

    private func replayWhenCapacitorReady() {
        guard let response = pendingResponse else { return }
        let center = UNUserNotificationCenter.current()
        if let current = center.delegate, current !== self {
            pendingResponse = nil
            DispatchQueue.main.async {
                current.userNotificationCenter?(center, didReceive: response, withCompletionHandler: {})
            }
            return
        }
        attempts += 1
        guard attempts < 60 else {
            pendingResponse = nil
            return
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.05) { [weak self] in
            self?.replayWhenCapacitorReady()
        }
    }
}

class AppDelegate: NSObject, UIApplicationDelegate {
    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        LaunchNotificationRelay.shared.install()
        return true
    }

    func application(
        _ application: UIApplication,
        configurationForConnecting connectingSceneSession: UISceneSession,
        options: UIScene.ConnectionOptions
    ) -> UISceneConfiguration {
        let configuration = UISceneConfiguration(name: nil, sessionRole: connectingSceneSession.role)
        configuration.delegateClass = SceneDelegate.self
        return configuration
    }

    // A background URLSession that finished while the app was suspended or not running
    // wakes it here: each plugin takes the sessions it owns, by their identifier.
    func application(
        _ application: UIApplication,
        handleEventsForBackgroundURLSession identifier: String,
        completionHandler: @escaping () -> Void
    ) {
        if BackgroundDownloadPlugin.handleEvents(identifier: identifier, completionHandler: completionHandler) { return }
        if BackgroundSyncPlugin.handleEvents(identifier: identifier, completionHandler: completionHandler) { return }
        completionHandler()
    }

    func application(
        _ application: UIApplication,
        supportedInterfaceOrientationsFor window: UIWindow?
    ) -> UIInterfaceOrientationMask {
        ApplicationDelegateProxy.shared.application(application, supportedInterfaceOrientationsFor: window)
    }
}
