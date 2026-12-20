package app.kestack.capacitor.accounts;

import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import androidx.browser.customtabs.CustomTabsIntent;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "KestackAccounts")
public class AccountsPlugin extends Plugin {
    private static final long GRACE_MS = 500;

    private final Handler main = new Handler(Looper.getMainLooper());
    private String pendingId;
    private String pendingScheme;
    private boolean leftForTab;

    private final Runnable cancelIfStillWaiting = () -> reject("The sign-in window was closed.", "Cancelled");

    @PluginMethod
    public void app(PluginCall call) {
        Context context = getContext();
        JSObject answer = new JSObject();
        answer.put("scheme", context.getPackageName());
        answer.put("name", context.getApplicationInfo().loadLabel(context.getPackageManager()).toString());
        try {
            PackageInfo info = context.getPackageManager().getPackageInfo(context.getPackageName(), 0);
            answer.put("version", info.versionName == null ? "0" : info.versionName);
        } catch (PackageManager.NameNotFoundException e) {
            answer.put("version", "0");
        }
        call.resolve(answer);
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
            call.reject("A sign-in window is already open.", "Failed");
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
    private PluginCall take() {
        PluginCall call = bridge.getSavedCall(pendingId);
        pendingId = null;
        pendingScheme = null;
        leftForTab = false;
        return call;
    }
}
