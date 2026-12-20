package app.kestack.capacitor.appupdate;

import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import androidx.core.content.pm.PackageInfoCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.play.core.appupdate.AppUpdateManagerFactory;
import com.google.android.play.core.install.model.UpdateAvailability;
import java.util.Iterator;
import org.json.JSONObject;

@CapacitorPlugin(name = "KestackAppUpdate")
public class AppUpdatePlugin extends Plugin {

    private static final String PLAY = "com.android.vending";

    private String installer() {
        Context context = getContext();
        String name = context.getPackageName();
        PackageManager manager = context.getPackageManager();
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                return manager.getInstallSourceInfo(name).getInstallingPackageName();
            }
            return manager.getInstallerPackageName(name);
        } catch (Exception error) {
            return null;
        }
    }

    private String channel() {
        boolean debuggable = (getContext().getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
        if (debuggable) return "Development";
        return PLAY.equals(installer()) ? "Store" : "Development";
    }

    private JSObject carried() {
        JSObject plugins = new JSObject();
        JSONObject config = getBridge().getConfig().getPluginConfiguration("Kestack").getObject("plugins");
        if (config == null) return plugins;
        Iterator<String> names = config.keys();
        while (names.hasNext()) {
            String name = names.next();
            plugins.put(name, config.optString(name));
        }
        return plugins;
    }

    @PluginMethod
    public void info(PluginCall call) {
        Context context = getContext();
        try {
            PackageInfo info = context.getPackageManager().getPackageInfo(context.getPackageName(), 0);
            JSObject answer = new JSObject();
            answer.put("version", info.versionName == null ? "0" : info.versionName);
            answer.put("build", String.valueOf(PackageInfoCompat.getLongVersionCode(info)));
            answer.put("channel", channel());
            answer.put("plugins", carried());
            call.resolve(answer);
        } catch (PackageManager.NameNotFoundException error) {
            call.reject("The app did not say what it is.");
        }
    }

    @PluginMethod
    public void check(PluginCall call) {
        if (!"Store".equals(channel())) {
            JSObject answer = new JSObject();
            answer.put("state", "NotFromStore");
            call.resolve(answer);
            return;
        }
        AppUpdateManagerFactory.create(getContext())
            .getAppUpdateInfo()
            .addOnSuccessListener(found -> {
                JSObject answer = new JSObject();
                if (found.updateAvailability() == UpdateAvailability.UPDATE_AVAILABLE) {
                    answer.put("state", "UpdateAvailable");
                    answer.put("version", String.valueOf(found.availableVersionCode()));
                } else {
                    answer.put("state", "UpToDate");
                }
                call.resolve(answer);
            })
            .addOnFailureListener(error -> call.reject("Google Play did not answer."));
    }

    @PluginMethod
    public void openStore(PluginCall call) {
        String name = getContext().getPackageName();
        Intent market = new Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=" + name));
        market.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            getContext().startActivity(market);
        } catch (ActivityNotFoundException missing) {
            Intent web = new Intent(Intent.ACTION_VIEW, Uri.parse("https://play.google.com/store/apps/details?id=" + name));
            web.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(web);
        }
        call.resolve();
    }
}
