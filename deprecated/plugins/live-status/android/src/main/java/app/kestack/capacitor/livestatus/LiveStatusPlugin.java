package app.kestack.capacitor.livestatus;

import android.Manifest;
import android.os.Build;
import androidx.core.app.NotificationManagerCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

/**
 * The LiveStatus plugin on Android: exposes promoted Live Updates (Android 16+)
 * and ongoing notifications (Android 8-15) behind the unified LiveStatus contract.
 */
@CapacitorPlugin(
    name = "LiveStatus",
    permissions = { @Permission(alias = "notifications", strings = { Manifest.permission.POST_NOTIFICATIONS }) }
)
public class LiveStatusPlugin extends Plugin {

    private LiveStatusManager manager;

    @Override
    public void load() {
        manager = LiveStatusManager.get(getContext());
        manager.setListener((entries) -> {
            JSObject payload = new JSObject();
            payload.put("entries", entries);
            notifyListeners("change", payload);
        });
    }

    @Override
    protected void handleOnDestroy() {
        if (manager != null) manager.setListener(null);
    }

    @PluginMethod
    public void support(PluginCall call) {
        JSObject result = new JSObject();
        result.put("surface", Build.VERSION.SDK_INT >= 36 ? "android-live-update" : "android-ongoing");
        result.put("permission", permission());
        call.resolve(result);
    }

    @PluginMethod
    public void requestPermission(PluginCall call) {
        if (Build.VERSION.SDK_INT < 33 || getPermissionState("notifications") == PermissionState.GRANTED) {
            support(call);
            return;
        }
        requestPermissionForAlias("notifications", call, "answered");
    }

    @PermissionCallback
    private void answered(PluginCall call) {
        support(call);
    }

    @PluginMethod
    public void setTheme(PluginCall call) {
        manager.setTheme(call.getData());
        call.resolve();
    }

    @PluginMethod
    public void upsert(PluginCall call) {
        String id = call.getString("id");
        String title = call.getString("title");
        if (id == null || id.isEmpty() || title == null) {
            call.reject("upsert needs an id and a title.", "Failed");
            return;
        }
        JSObject entry = manager.upsert(call.getData());
        call.resolve(entry);
    }

    @PluginMethod
    public void end(PluginCall call) {
        String id = call.getString("id");
        if (id == null || id.isEmpty()) {
            call.reject("end needs an id.", "Failed");
            return;
        }
        long dismissAfterMs = (long) call.getData().optDouble("dismissAfterMs", 0);
        manager.end(
            id,
            call.getString("title"),
            call.getString("subtitle"),
            call.getString("state"),
            dismissAfterMs
        );
        call.resolve();
    }

    @PluginMethod
    public void list(PluginCall call) {
        JSObject result = new JSObject();
        result.put("entries", manager.list());
        call.resolve(result);
    }

    private String permission() {
        if (!NotificationManagerCompat.from(getContext()).areNotificationsEnabled()) {
            return Build.VERSION.SDK_INT >= 33 && getPermissionState("notifications") != PermissionState.DENIED
                ? "prompt"
                : "denied";
        }
        return "granted";
    }
}
