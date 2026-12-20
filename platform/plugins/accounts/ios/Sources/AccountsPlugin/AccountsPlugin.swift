import AuthenticationServices
import Capacitor
import Foundation

@objc(AccountsPlugin)
public class AccountsPlugin: CAPPlugin, CAPBridgedPlugin, ASWebAuthenticationPresentationContextProviding {
    public let identifier = "AccountsPlugin"
    public let jsName = "KestackAccounts"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "app", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "open", returnType: CAPPluginReturnPromise),
    ]

    private var session: ASWebAuthenticationSession?

    @objc func app(_ call: CAPPluginCall) {
        let info = Bundle.main.infoDictionary ?? [:]
        call.resolve([
            "scheme": Bundle.main.bundleIdentifier ?? "",
            "name": info["CFBundleDisplayName"] as? String ?? info["CFBundleName"] as? String ?? "app",
            "version": info["CFBundleShortVersionString"] as? String ?? "0",
        ])
    }

    @objc func open(_ call: CAPPluginCall) {
        guard let url = URL(string: call.getString("url") ?? ""), url.scheme != nil else {
            call.reject("open needs an absolute url.", "Failed")
            return
        }
        guard let scheme = call.getString("scheme"), !scheme.isEmpty else {
            call.reject("open needs a callback scheme.", "Failed")
            return
        }
        DispatchQueue.main.async {
            guard self.session == nil else {
                call.reject("A sign-in window is already open.", "Failed")
                return
            }
            let session = ASWebAuthenticationSession(url: url, callbackURLScheme: scheme) { callback, error in
                DispatchQueue.main.async { self.session = nil }
                if let callback {
                    call.resolve(["url": callback.absoluteString])
                } else if let error = error as? ASWebAuthenticationSessionError, error.code == .canceledLogin {
                    call.reject("The sign-in window was closed.", "Cancelled")
                } else {
                    call.reject(error?.localizedDescription ?? "The sign-in window failed.", "Failed", error)
                }
            }
            session.presentationContextProvider = self
            session.prefersEphemeralWebBrowserSession = false
            self.session = session
            if !session.start() {
                self.session = nil
                call.reject("The sign-in window could not start.", "Failed")
            }
        }
    }

    public func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor {
        bridge?.webView?.window ?? ASPresentationAnchor()
    }
}
