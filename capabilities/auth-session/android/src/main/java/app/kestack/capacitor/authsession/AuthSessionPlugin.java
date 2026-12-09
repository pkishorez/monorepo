package app.kestack.capacitor.authsession;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import androidx.browser.customtabs.CustomTabsIntent;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * The AuthSession Capacitor plugin on Android: opens a URL in a Custom Tab
 * and resolves with the callback URL the sign-in ends on. The app's
 * MainActivity declares an intent-filter for the scheme, so the redirect
 * brings it back with that URL as a new intent. Closing the tab brings it
 * back without one, which is a cancel. One tab at a time: a second `open`
 * while one shows rejects `Failed`.
 */
@CapacitorPlugin(name = "AuthSession")
public class AuthSessionPlugin extends Plugin {

    /** How long a resume waits for the redirect's new intent before it counts as a cancel. */
    private static final long GRACE_MS = 500;

    private final Handler main = new Handler(Looper.getMainLooper());

    /** The waiting `open` call's id, kept alive in the bridge; null when no tab is open. */
    private String pendingId;
    private String pendingScheme;
    /** The activity went to the background after the tab opened, so a resume means it came back. */
    private boolean leftForTab;

    private final Runnable cancelIfStillWaiting = () -> reject("The sign-in tab was closed.", "Cancelled");

    @PluginMethod
    public void support(PluginCall call) {
        JSObject result = new JSObject();
        result.put("available", true);
        call.resolve(result);
    }

    @PluginMethod
    public void open(PluginCall call) {
        Uri url = Uri.parse(call.getString("url", ""));
        String scheme = call.getString("scheme", "");
        if (url.getScheme() == null) {
            call.reject("open needs an absolute url.", "Failed");
            return;
        }
        if (scheme == null || scheme.isEmpty()) {
            call.reject("open needs a callback scheme.", "Failed");
            return;
        }
        if (pendingId != null) {
            call.reject("A sign-in tab is already open.", "Failed");
            return;
        }
        call.setKeepAlive(true);
        bridge.saveCall(call);
        pendingId = call.getCallbackId();
        pendingScheme = scheme;
        leftForTab = false;
        try {
            new CustomTabsIntent.Builder().build().launchUrl(getActivity(), url);
        } catch (ActivityNotFoundException e) {
            reject("No browser can open the sign-in page.", "Failed");
        }
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        Uri data = intent == null ? null : intent.getData();
        if (pendingId == null || data == null || !pendingScheme.equalsIgnoreCase(data.getScheme())) return;
        main.removeCallbacks(cancelIfStillWaiting);
        PluginCall call = take();
        if (call == null) return;
        JSObject result = new JSObject();
        result.put("url", data.toString());
        call.resolve(result);
        call.release(bridge);
    }

    @Override
    protected void handleOnPause() {
        if (pendingId != null) leftForTab = true;
    }

    @Override
    protected void handleOnResume() {
        // The redirect's new intent arrives before this resume; wait a little in case it is late.
        if (pendingId != null && leftForTab) main.postDelayed(cancelIfStillWaiting, GRACE_MS);
    }

    @Override
    protected void handleOnDestroy() {
        main.removeCallbacks(cancelIfStillWaiting);
    }

    private void reject(String message, String code) {
        PluginCall call = take();
        if (call == null) return;
        call.reject(message, code);
        call.release(bridge);
    }

    /** The waiting call, now no longer waiting. */
    private PluginCall take() {
        PluginCall call = bridge.getSavedCall(pendingId);
        pendingId = null;
        pendingScheme = null;
        leftForTab = false;
        return call;
    }
}
