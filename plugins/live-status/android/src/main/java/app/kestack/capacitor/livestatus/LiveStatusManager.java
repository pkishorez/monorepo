package app.kestack.capacitor.livestatus;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Manages every LiveStatus entry on Android: renders Android 16+ Live Updates
 * (promoted ongoing notifications) and Android 8-15 persistent ongoing
 * notifications, with progress bars, chronometers, status lines, and grouped
 * multi-item summaries. Can also be called natively by sibling plugins (such
 * as BackgroundDownload) while the WebView is closed.
 */
public final class LiveStatusManager {

    private static final String CHANNEL_ONGOING = "kestack-live-status";
    private static final String CHANNEL_ALERTS = "kestack-live-status-alerts";
    private static final int ID_BASE = 41000;

    public interface Listener {
        void changed(JSArray entries);
    }

    private static LiveStatusManager instance;

    public static synchronized LiveStatusManager get(Context context) {
        if (instance == null) {
            instance = new LiveStatusManager(context.getApplicationContext());
        }
        return instance;
    }

    private final Context context;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final Map<String, JSObject> entries = new LinkedHashMap<>();
    private final Map<String, Runnable> dismissTasks = new HashMap<>();
    private final Set<String> postedSlots = new HashSet<>();
    private volatile Listener listener;

    private LiveStatusManager(Context context) {
        this.context = context;
        ensureChannels(context);
    }

    public void setListener(Listener listener) {
        this.listener = listener;
    }

    public synchronized JSObject upsert(JSObject raw) {
        String id = raw.getString("id");
        if (id == null || id.isEmpty()) return raw;
        cancelDismiss(id);

        JSObject entry = copy(raw);
        if (!entry.has("updatedAt")) entry.put("updatedAt", System.currentTimeMillis());
        if (!entry.has("group")) entry.put("group", JSONObject.NULL);
        if (!entry.has("subtitle")) entry.put("subtitle", JSONObject.NULL);
        if (!entry.has("deepLink")) entry.put("deepLink", JSONObject.NULL);
        if (!entry.has("icon")) {
            JSONObject body = entry.optJSONObject("body");
            String kind = body == null ? "status" : body.optString("kind", "status");
            entry.put("icon", "progress".equals(kind) ? "download" : ("timer".equals(kind) ? "timer" : "activity"));
        }

        entries.put(id, entry);
        syncNotifications();
        notifyListener();
        return entry;
    }

    public synchronized void end(String id, String title, String subtitle, String state, long dismissAfterMs) {
        if (id == null || id.isEmpty()) return;
        cancelDismiss(id);

        JSObject current = entries.get(id);
        if (current != null && dismissAfterMs > 0) {
            JSObject finished = copy(current);
            if (title != null) finished.put("title", title);
            if (subtitle != null) finished.put("subtitle", subtitle);
            finished.put("state", state != null ? state : "done");
            finished.put("updatedAt", System.currentTimeMillis());
            entries.put(id, finished);
            syncNotifications();
            notifyListener();

            Runnable task = () -> {
                synchronized (LiveStatusManager.this) {
                    dismissTasks.remove(id);
                    entries.remove(id);
                    syncNotifications();
                    notifyListener();
                }
            };
            dismissTasks.put(id, task);
            main.postDelayed(task, dismissAfterMs);
            return;
        }

        entries.remove(id);
        syncNotifications();
        notifyListener();
    }

    public synchronized JSArray list() {
        List<JSObject> all = new ArrayList<>(entries.values());
        all.sort((a, b) -> Long.compare(b.optLong("updatedAt", 0), a.optLong("updatedAt", 0)));
        JSArray result = new JSArray();
        for (JSObject each : all) result.put(each);
        return result;
    }

    private void cancelDismiss(String id) {
        Runnable existing = dismissTasks.remove(id);
        if (existing != null) main.removeCallbacks(existing);
    }

    private void notifyListener() {
        Listener current = listener;
        if (current != null) current.changed(list());
    }

    private void syncNotifications() {
        NotificationManagerCompat manager = NotificationManagerCompat.from(context);
        List<JSObject> slots = foldSlots();
        Set<String> activeSlotIds = new HashSet<>();

        for (JSObject slot : slots) {
            String slotId = slot.optString("id", "");
            if (slotId.isEmpty()) continue;
            activeSlotIds.add(slotId);
            postSlot(manager, slotId, slot);
        }

        for (String oldSlot : new ArrayList<>(postedSlots)) {
            if (!activeSlotIds.contains(oldSlot)) {
                manager.cancel(notificationId(oldSlot));
                postedSlots.remove(oldSlot);
            }
        }
        postedSlots.addAll(activeSlotIds);
    }

    private void postSlot(NotificationManagerCompat manager, String slotId, JSObject entry) {
        if (!manager.areNotificationsEnabled()) return;
        String state = entry.optString("state", "active");
        boolean ongoing = "active".equals(state) || "paused".equals(state);
        String channel = ongoing ? CHANNEL_ONGOING : CHANNEL_ALERTS;
        String title = entry.optString("title", slotId);
        String subtitle = entry.isNull("subtitle") ? null : entry.optString("subtitle", null);
        JSONObject body = entry.optJSONObject("body");
        String kind = body == null ? "status" : body.optString("kind", "status");

        Intent launch = context.getPackageManager().getLaunchIntentForPackage(context.getPackageName());
        PendingIntent open = launch == null
            ? null
            : PendingIntent.getActivity(
                context,
                notificationId(slotId),
                launch,
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT
            );

        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, channel)
            .setSmallIcon(R.drawable.ic_live_status)
            .setContentTitle(title)
            .setOngoing(ongoing)
            .setOnlyAlertOnce(true)
            .setSilent(ongoing)
            .setAutoCancel(!ongoing);

        if (open != null) builder.setContentIntent(open);
        if (ongoing) builder.setRequestPromotedOngoing(true);

        if ("progress".equals(kind) && body != null) {
            builder.setCategory(NotificationCompat.CATEGORY_PROGRESS);
            double current = body.optDouble("current", 0);
            double total = body.isNull("total") ? -1 : body.optDouble("total", -1);
            if (ongoing) {
                if (total > 0) {
                    int pct = (int) Math.max(0, Math.min(100, Math.round((current / total) * 100.0)));
                    builder.setProgress(100, pct, false);
                    builder.setContentText(subtitle != null ? subtitle : (pct + "%"));
                } else {
                    builder.setProgress(0, 0, true);
                    builder.setContentText(subtitle != null ? subtitle : "In progress…");
                }
            } else {
                builder.setProgress(0, 0, false);
                builder.setContentText(subtitle != null ? subtitle : ("done".equals(state) ? "Finished" : "Failed"));
            }
        } else if ("timer".equals(kind) && body != null && ongoing) {
            long at = (long) body.optDouble("at", System.currentTimeMillis());
            boolean countdown = "countdown".equals(body.optString("mode", "countdown"));
            builder.setCategory(NotificationCompat.CATEGORY_STOPWATCH);
            builder.setContentText(subtitle != null ? subtitle : (countdown ? "Counting down" : "In progress"));
            builder.setWhen(at);
            builder.setShowWhen(true);
            builder.setUsesChronometer(true);
            builder.setChronometerCountDown(countdown);
            if (countdown) {
                long left = Math.max(0, at - System.currentTimeMillis());
                if (left > 0) builder.setTimeoutAfter(left);
            }
        } else if ("list".equals(kind) && body != null) {
            builder.setCategory(NotificationCompat.CATEGORY_STATUS);
            builder.setContentText(subtitle != null ? subtitle : "In progress");
            JSONArray items = body.optJSONArray("items");
            if (items != null && items.length() > 0) {
                NotificationCompat.InboxStyle style = new NotificationCompat.InboxStyle().setBigContentTitle(title);
                int count = Math.min(items.length(), 4);
                for (int i = 0; i < count; i++) {
                    JSONObject item = items.optJSONObject(i);
                    if (item == null) continue;
                    String label = item.optString("label", "");
                    String detail = item.optString("detail", "");
                    style.addLine(detail.isEmpty() ? label : (label + " · " + detail));
                }
                builder.setStyle(style);
            }
        } else {
            builder.setCategory(NotificationCompat.CATEGORY_STATUS);
            String badge = body == null ? "" : body.optString("badge", "");
            String summary = subtitle != null ? subtitle : (!badge.isEmpty() ? badge : state);
            builder.setContentText(summary);
            JSONArray lines = body == null ? null : body.optJSONArray("lines");
            if (lines != null && lines.length() > 0) {
                NotificationCompat.InboxStyle style = new NotificationCompat.InboxStyle().setBigContentTitle(title);
                int count = Math.min(lines.length(), 4);
                for (int i = 0; i < count; i++) style.addLine(lines.optString(i, ""));
                builder.setStyle(style);
            }
        }

        try {
            manager.notify(notificationId(slotId), builder.build());
        } catch (SecurityException ignored) {
            // Permission revoked mid-flight; state remains available in-app.
        }
    }

    private List<JSObject> foldSlots() {
        Map<String, List<JSObject>> byGroup = new LinkedHashMap<>();
        List<JSObject> standalone = new ArrayList<>();

        for (JSObject entry : entries.values()) {
            String group = entry.isNull("group") ? null : entry.optString("group", null);
            if (group == null || group.isEmpty()) {
                standalone.add(entry);
            } else {
                byGroup.computeIfAbsent(group, k -> new ArrayList<>()).add(entry);
            }
        }

        List<JSObject> slots = new ArrayList<>(standalone);
        for (Map.Entry<String, List<JSObject>> each : byGroup.entrySet()) {
            String group = each.getKey();
            List<JSObject> members = each.getValue();
            if (members.size() == 1) {
                slots.add(members.get(0));
                continue;
            }
            int active = 0;
            boolean allDone = true;
            boolean allFailed = true;
            JSArray items = new JSArray();
            for (int i = 0; i < members.size(); i++) {
                JSObject m = members.get(i);
                String s = m.optString("state", "active");
                if ("active".equals(s) || "paused".equals(s)) active++;
                if (!"done".equals(s)) allDone = false;
                if (!"failed".equals(s)) allFailed = false;
                if (i < 4) {
                    JSObject row = new JSObject();
                    row.put("id", m.optString("id", ""));
                    row.put("label", m.optString("title", ""));
                    row.put("detail", m.isNull("subtitle") ? s : m.optString("subtitle", s));
                    items.put(row);
                }
            }
            String state = active > 0 ? "active" : (allFailed ? "failed" : (allDone ? "done" : "active"));
            JSObject summary = new JSObject();
            summary.put("id", "group:" + group);
            summary.put("group", group);
            summary.put("title", group.substring(0, 1).toUpperCase() + group.substring(1) + " (" + members.size() + ")");
            summary.put("subtitle", active > 0 ? (active + " in progress") : (members.size() + " items"));
            summary.put("state", state);
            JSObject body = new JSObject();
            body.put("kind", "list");
            body.put("items", items);
            summary.put("body", body);
            slots.add(summary);
        }
        return slots;
    }

    private static int notificationId(String slotId) {
        return ID_BASE + (Math.abs(slotId.hashCode()) % 20000);
    }

    private static JSObject copy(JSObject source) {
        try {
            return new JSObject(source.toString());
        } catch (Exception e) {
            return source;
        }
    }

    private static void ensureChannels(Context context) {
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        if (manager == null) return;
        NotificationChannel ongoing = new NotificationChannel(
            CHANNEL_ONGOING,
            "Live status",
            NotificationManager.IMPORTANCE_DEFAULT
        );
        ongoing.setDescription("Ongoing downloads, timers, and active tasks.");
        ongoing.setSound(null, null);
        ongoing.enableVibration(false);
        manager.createNotificationChannel(ongoing);

        NotificationChannel alerts = new NotificationChannel(
            CHANNEL_ALERTS,
            "Live status updates",
            NotificationManager.IMPORTANCE_DEFAULT
        );
        alerts.setDescription("Finished or failed background tasks.");
        manager.createNotificationChannel(alerts);
    }
}
