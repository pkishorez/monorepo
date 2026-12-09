import AuthenticationServices
import Capacitor
import Foundation

/// The `AuthSession` plugin on iOS: opens a URL in `ASWebAuthenticationSession`
/// and resolves with the callback URL the sheet ends on. The session shares
/// Safari's cookies, so a person already signed in there is not asked again.
/// One sheet at a time: a second `open` while one shows rejects `Failed`.
@objc(AuthSessionPlugin)
public class AuthSessionPlugin: CAPPlugin, CAPBridgedPlugin, ASWebAuthenticationPresentationContextProviding {
    public let identifier = "AuthSessionPlugin"
    public let jsName = "AuthSession"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "support", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "open", returnType: CAPPluginReturnPromise)
    ]

    /// The sheet showing now. Only touched on the main thread.
    private var session: ASWebAuthenticationSession?

    @objc func support(_ call: CAPPluginCall) {
        call.resolve(["available": true])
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
                call.reject("A sign-in sheet is already open.", "Failed")
                return
            }
            let session = ASWebAuthenticationSession(url: url, callbackURLScheme: scheme) { callback, error in
                DispatchQueue.main.async { self.session = nil }
                if let callback {
                    call.resolve(["url": callback.absoluteString])
                } else if let error = error as? ASWebAuthenticationSessionError, error.code == .canceledLogin {
                    call.reject("The sign-in sheet was closed.", "Cancelled")
                } else {
                    call.reject(error?.localizedDescription ?? "The sign-in sheet failed.", "Failed", error)
                }
            }
            session.presentationContextProvider = self
            session.prefersEphemeralWebBrowserSession = false
            self.session = session
            if !session.start() {
                self.session = nil
                call.reject("The sign-in sheet could not start.", "Failed")
            }
        }
    }

    public func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor {
        bridge?.webView?.window ?? ASPresentationAnchor()
    }
}
