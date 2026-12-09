package app.kishore.hybrid.liveupdate;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import androidx.core.app.NotificationCompat;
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
 * Hybrid's timer as an Android Live Update: an ongoing notification whose
 * countdown Android draws itself, so it keeps going with the app in the
 * background or closed. On Android 16 and later it is promoted to the top
 * of the shade, the Lock Screen and a chip in the status bar; before, it
 * is an ongoing notification with the same countdown. A tap opens Hybrid.
 * It goes away when the time is up, or when the page ends it.
 */
@CapacitorPlugin(
    name = "LiveUpdate",
    permissions = { @Permission(alias = "notifications", strings = { Manifest.permission.POST_NOTIFICATIONS }) }
)
public class LiveUpdatePlugin extends Plugin {

    private static final String CHANNEL = "hybrid-live-update";
    private static final int ID = 4207;

    @PluginMethod
    public void support(PluginCall call) {
        JSObject result = new JSObject();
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
    public void start(PluginCall call) {
        String title = call.getString("title");
        double endsAt = call.getData().optDouble("endsAt", Double.NaN);
        if (title == null || Double.isNaN(endsAt)) {
            call.reject("start needs a title and endsAt.");
            return;
        }
        if (!permission().equals("granted")) {
            call.reject("Notifications are off for Hybrid.", "Denied");
            return;
        }
        Context context = getContext();
        createChannel(context);
        long end = (long) endsAt;
        long left = Math.max(0, end - System.currentTimeMillis());

        Intent launch = context.getPackageManager().getLaunchIntentForPackage(context.getPackageName());
        PendingIntent open = launch == null
            ? null
            : PendingIntent.getActivity(context, ID, launch, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);

        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, CHANNEL)
            .setSmallIcon(R.drawable.ic_live_update)
            .setContentTitle(title)
            .setContentText("Counting down in Hybrid")
            .setCategory(NotificationCompat.CATEGORY_STOPWATCH)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setSilent(true)
            .setWhen(end)
            .setShowWhen(true)
            .setUsesChronometer(true)
            .setChronometerCountDown(true)
            .setTimeoutAfter(left)
            .setRequestPromotedOngoing(true);
        if (open != null) builder.setContentIntent(open);

        try {
            NotificationManagerCompat.from(context).notify(ID, builder.build());
            call.resolve();
        } catch (SecurityException error) {
            call.reject("Notifications are off for Hybrid.", "Denied");
        }
    }

    @PluginMethod
    public void end(PluginCall call) {
        NotificationManagerCompat.from(getContext()).cancel(ID);
        call.resolve();
    }

    private String permission() {
        if (!NotificationManagerCompat.from(getContext()).areNotificationsEnabled()) {
            return Build.VERSION.SDK_INT >= 33 && getPermissionState("notifications") != PermissionState.DENIED
                ? "prompt"
                : "denied";
        }
        return "granted";
    }

    private static void createChannel(Context context) {
        NotificationChannel channel = new NotificationChannel(CHANNEL, "Live timers", NotificationManager.IMPORTANCE_DEFAULT);
        channel.setDescription("A timer you started in Hybrid, counting down.");
        channel.setSound(null, null);
        channel.enableVibration(false);
        context.getSystemService(NotificationManager.class).createNotificationChannel(channel);
    }
}
