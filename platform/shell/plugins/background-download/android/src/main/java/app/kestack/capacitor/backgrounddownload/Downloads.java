package app.kestack.capacitor.backgrounddownload;

import android.app.DownloadManager;
import android.content.Context;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.net.Uri;
import android.webkit.URLUtil;
import com.getcapacitor.JSObject;
import java.io.File;
import java.lang.reflect.Method;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Every download, kept as JSON in SharedPreferences and run by the system
 * DownloadManager, which goes on while the app is closed. One instance per
 * process; every method is synchronized.
 */
final class Downloads {

    /** Why a call failed; {@code code} is the reason the JavaScript side sees. */
    static final class Failure extends Exception {

        private static final long serialVersionUID = 1L;

        final String code;

        Failure(String code, String message) {
            super(message);
            this.code = code;
        }

        static Failure notFound(String id) {
            return new Failure("NotFound", "No download with id \"" + id + "\".");
        }
    }

    interface Listener {
        void changed(JSObject download);
    }

    /** One download as the plugin keeps it. */
    static final class Record {

        String id;
        String url;
        String title;
        String state;
        long received;
        Long total;
        String error;
        long systemId;
        String path;
        long createdAt;
        String headersJson;
        boolean liveStatus;
        String liveStatusGroup;
        String liveStatusDeepLink;

        boolean isFinished() {
            return "done".equals(state) || "failed".equals(state) || "cancelled".equals(state);
        }

        /** The {@code Download} the JavaScript side sees. */
        JSObject toDownload() {
            JSObject download = new JSObject();
            download.put("id", id);
            download.put("url", url);
            download.put("title", title);
            download.put("state", state);
            download.put("received", received);
            download.put("total", total == null ? JSONObject.NULL : total);
            download.put("error", error == null ? JSONObject.NULL : error);
            return download;
        }

        String toJson() throws JSONException {
            JSONObject json = new JSONObject();
            json.put("id", id);
            json.put("url", url);
            json.put("title", title);
            json.put("state", state);
            json.put("received", received);
            json.put("total", total == null ? JSONObject.NULL : total);
            json.put("error", error == null ? JSONObject.NULL : error);
            json.put("systemId", systemId);
            json.put("path", path == null ? JSONObject.NULL : path);
            json.put("createdAt", createdAt);
            json.put("headersJson", headersJson == null ? JSONObject.NULL : headersJson);
            json.put("liveStatus", liveStatus);
            json.put("liveStatusGroup", liveStatusGroup == null ? JSONObject.NULL : liveStatusGroup);
            json.put("liveStatusDeepLink", liveStatusDeepLink == null ? JSONObject.NULL : liveStatusDeepLink);
            return json.toString();
        }

        static Record fromJson(String text) throws JSONException {
            JSONObject json = new JSONObject(text);
            Record record = new Record();
            record.id = json.getString("id");
            record.url = json.getString("url");
            record.title = json.optString("title", record.id);
            record.state = json.getString("state");
            record.received = json.optLong("received", 0);
            record.total = json.isNull("total") ? null : json.getLong("total");
            record.error = json.isNull("error") ? null : json.getString("error");
            record.systemId = json.optLong("systemId", -1);
            record.path = json.isNull("path") ? null : json.optString("path", null);
            record.createdAt = json.optLong("createdAt", 0);
            record.headersJson = json.isNull("headersJson") ? null : json.optString("headersJson", null);
            record.liveStatus = json.optBoolean("liveStatus", false);
            record.liveStatusGroup = json.isNull("liveStatusGroup") ? null : json.optString("liveStatusGroup", null);
            record.liveStatusDeepLink = json.isNull("liveStatusDeepLink") ? null : json.optString("liveStatusDeepLink", null);
            return record;
        }
    }

    private static Downloads instance;

    static synchronized Downloads get(Context context) {
        if (instance == null) instance = new Downloads(context.getApplicationContext());
        return instance;
    }

    private final Context context;
    private final DownloadManager manager;
    private final SharedPreferences records;
    private volatile Listener listener;

    private Downloads(Context context) {
        this.context = context;
        this.manager = (DownloadManager) context.getSystemService(Context.DOWNLOAD_SERVICE);
        this.records = context.getSharedPreferences("kestack-background-download", Context.MODE_PRIVATE);
    }

    void setListener(Listener listener) {
        this.listener = listener;
    }

    synchronized Record start(
        String id,
        String url,
        String title,
        JSObject headers,
        boolean liveStatus,
        String liveStatusGroup,
        String liveStatusDeepLink
    ) throws Failure {
        if (records.contains(id)) {
            throw new Failure("Exists", "A download with id \"" + id + "\" already exists. Remove it first.");
        }
        Uri uri = Uri.parse(url);
        String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase(Locale.ROOT);
        if (!scheme.equals("http") && !scheme.equals("https")) {
            throw new Failure("Failed", "Not an absolute http(s) URL: " + url);
        }
        Record record = new Record();
        record.id = id;
        record.url = url;
        record.title = title;
        record.state = "queued";
        record.received = 0;
        record.createdAt = System.currentTimeMillis();
        record.headersJson = headers == null ? null : headers.toString();
        record.liveStatus = liveStatus;
        record.liveStatusGroup = liveStatusGroup;
        record.liveStatusDeepLink = liveStatusDeepLink;
        enqueueRecord(record, headers);
        save(record);
        tell(record);
        publishLiveStatus(record);
        return record;
    }

    private void enqueueRecord(Record record, JSObject headers) throws Failure {
        if (manager == null) throw new Failure("Unsupported", "This device has no download manager.");
        File root = context.getExternalFilesDir("downloads");
        if (root == null) throw new Failure("Unsupported", "This device has no storage for downloads right now.");

        String folder = safe(record.id);
        deleteTree(new File(root, folder));
        String name = shortened(URLUtil.guessFileName(record.url, null, null).replace('/', '_'));

        DownloadManager.Request request = new DownloadManager.Request(Uri.parse(record.url));
        if (headers != null) {
            Iterator<String> names = headers.keys();
            while (names.hasNext()) {
                String header = names.next();
                String value = headers.optString(header, null);
                if (value != null) request.addRequestHeader(header, value);
            }
        }
        request.setTitle(record.title);
        request.setNotificationVisibility(
            record.liveStatus && hasLiveStatus()
                ? DownloadManager.Request.VISIBILITY_HIDDEN
                : DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED
        );
        request.setDestinationInExternalFilesDir(context, "downloads", folder + "/" + name);

        record.path = new File(new File(root, folder), name).getAbsolutePath();
        try {
            record.systemId = manager.enqueue(request);
        } catch (RuntimeException e) {
            throw new Failure("Failed", "The download manager refused the download: " + e.getMessage());
        }
    }

    /** Android refuses a name over 255 bytes, and a signed link is often longer. */
    private static String shortened(String name) {
        if (name.getBytes(StandardCharsets.UTF_8).length <= 200) return name;
        int dot = name.lastIndexOf('.');
        String ending = dot >= 0 && name.length() - dot <= 11 ? name.substring(dot) : "";
        int[] points = name.codePoints().limit(200).toArray();
        int count = points.length;
        while (new String(points, 0, count).getBytes(StandardCharsets.UTF_8).length > 180) count--;
        return new String(points, 0, count) + ending;
    }

    synchronized Record find(String id) {
        Record record = load(id);
        if (record != null && !record.isFinished() && !"paused".equals(record.state)) refresh(record);
        return record;
    }

    synchronized List<Record> all() {
        List<Record> all = new ArrayList<>();
        for (Map.Entry<String, ?> entry : records.getAll().entrySet()) {
            Record record = parse(entry.getValue());
            if (record == null) continue;
            if (!record.isFinished() && !"paused".equals(record.state)) refresh(record);
            all.add(record);
        }
        all.sort((a, b) -> Long.compare(b.createdAt, a.createdAt));
        return all;
    }

    synchronized void pause(String id) throws Failure {
        Record record = find(id);
        if (record == null) throw Failure.notFound(id);
        if (record.isFinished() || "paused".equals(record.state)) return;
        record.state = "paused";
        record.error = null;
        if (manager != null && record.systemId >= 0) {
            manager.remove(record.systemId);
            record.systemId = -1;
        }
        save(record);
        tell(record);
        publishLiveStatus(record);
    }

    synchronized Record resume(String id) throws Failure {
        Record record = load(id);
        if (record == null) throw Failure.notFound(id);
        if ("done".equals(record.state) || "running".equals(record.state)) return record;
        if (manager != null && record.systemId >= 0) {
            manager.remove(record.systemId);
            record.systemId = -1;
        }
        JSObject headers = null;
        if (record.headersJson != null) {
            try {
                headers = new JSObject(record.headersJson);
            } catch (JSONException ignored) {}
        }
        record.state = "queued";
        record.error = null;
        enqueueRecord(record, headers);
        save(record);
        tell(record);
        publishLiveStatus(record);
        return record;
    }

    /** A finished download is left as it is. */
    synchronized void cancel(String id) throws Failure {
        Record record = find(id);
        if (record == null) throw Failure.notFound(id);
        if (record.isFinished()) return;
        record.state = "cancelled";
        record.error = null;
        save(record);
        if (manager != null && record.systemId >= 0) manager.remove(record.systemId);
        tell(record);
        endLiveStatus(record);
    }

    synchronized void remove(String id) {
        Record record = load(id);
        if (record == null) return;
        if (manager != null && record.systemId >= 0) manager.remove(record.systemId);
        File root = context.getExternalFilesDir("downloads");
        if (root != null) deleteTree(new File(root, safe(id)));
        records.edit().remove(id).commit();
        endLiveStatus(record);
    }

    synchronized File file(String id) throws Failure {
        Record record = find(id);
        if (record == null) throw Failure.notFound(id);
        if (!"done".equals(record.state)) {
            throw new Failure("NotFound", "Download \"" + id + "\" is " + record.state + "; it has no file yet.");
        }
        File file = record.path == null ? null : new File(record.path);
        if (file == null || !file.exists()) {
            throw new Failure("NotFound", "The file of download \"" + id + "\" is gone.");
        }
        return file;
    }

    /** Re-reads every unfinished download. Returns whether any is still unfinished. */
    synchronized boolean refreshAll() {
        boolean unfinished = false;
        for (Map.Entry<String, ?> entry : records.getAll().entrySet()) {
            Record record = parse(entry.getValue());
            if (record == null || record.isFinished() || "paused".equals(record.state)) continue;
            refresh(record);
            if (!record.isFinished() && !"paused".equals(record.state)) unfinished = true;
        }
        return unfinished;
    }

    /** DOWNLOAD_COMPLETE for one system download. */
    synchronized void completed(long systemId) {
        for (Map.Entry<String, ?> entry : records.getAll().entrySet()) {
            Record record = parse(entry.getValue());
            if (record != null && record.systemId == systemId && !record.isFinished()) refresh(record);
        }
    }

    /** Copies the system's view into the record; saves and tells only on a change. */
    private void refresh(Record record) {
        if (record.systemId < 0) return;
        String before = record.state + "|" + record.received + "|" + record.total + "|" + record.error;
        if (manager == null) {
            fail(record, "This device has no download manager.");
        } else {
            try (Cursor cursor = manager.query(new DownloadManager.Query().setFilterById(record.systemId))) {
                if (cursor == null || !cursor.moveToFirst()) {
                    fail(record, "The system download manager lost this download (its downloads were cleared). Resume or start it again.");
                } else {
                    read(record, cursor);
                }
            } catch (RuntimeException e) {
                return;
            }
        }
        String after = record.state + "|" + record.received + "|" + record.total + "|" + record.error;
        if (!after.equals(before)) {
            save(record);
            tell(record);
            publishLiveStatus(record);
        }
    }

    private void read(Record record, Cursor cursor) {
        int status = cursor.getInt(cursor.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS));
        int reason = cursor.getInt(cursor.getColumnIndexOrThrow(DownloadManager.COLUMN_REASON));
        long received = cursor.getLong(cursor.getColumnIndexOrThrow(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR));
        long total = cursor.getLong(cursor.getColumnIndexOrThrow(DownloadManager.COLUMN_TOTAL_SIZE_BYTES));
        record.received = Math.max(received, 0);
        // A resumed download can report the rest's length as its total; never show less than received.
        record.total = total > 0 && total >= record.received ? Long.valueOf(total) : null;
        switch (status) {
            case DownloadManager.STATUS_PENDING:
                record.state = "queued";
                break;
            case DownloadManager.STATUS_RUNNING:
                record.state = "running";
                break;
            case DownloadManager.STATUS_PAUSED:
                record.state = "paused";
                break;
            case DownloadManager.STATUS_SUCCESSFUL:
                String local = cursor.getString(cursor.getColumnIndexOrThrow(DownloadManager.COLUMN_LOCAL_URI));
                if (local != null && Uri.parse(local).getPath() != null) record.path = Uri.parse(local).getPath();
                File file = record.path == null ? null : new File(record.path);
                if (file == null || !file.exists()) {
                    fail(record, "The download finished but its file is missing.");
                } else {
                    record.state = "done";
                    record.received = file.length();
                    record.total = record.received;
                    record.error = null;
                }
                break;
            case DownloadManager.STATUS_FAILED:
                fail(record, describe(reason));
                break;
            default:
                break;
        }
    }

    // Optional native bridge into `@kestack/plugin-live-status` when installed in the app.
    private boolean hasLiveStatus() {
        try {
            Class.forName("app.kestack.capacitor.livestatus.LiveStatusManager");
            return true;
        } catch (ClassNotFoundException e) {
            return false;
        }
    }

    private void publishLiveStatus(Record record) {
        if (!record.liveStatus) return;
        try {
            Class<?> cls = Class.forName("app.kestack.capacitor.livestatus.LiveStatusManager");
            Object mgr = cls.getMethod("get", Context.class).invoke(null, context);
            String statusId = "download:" + record.id;
            String state = "done".equals(record.state)
                ? "done"
                : ("failed".equals(record.state) ? "failed" : ("paused".equals(record.state) ? "paused" : "active"));
            String subtitle;
            if ("done".equals(record.state)) {
                subtitle = "Ready offline · " + formatBytes(record.received);
            } else if ("failed".equals(record.state)) {
                subtitle = record.error != null ? record.error : "Download failed";
            } else if ("paused".equals(record.state)) {
                subtitle = "Paused · " + formatBytes(record.received);
            } else if (record.total != null && record.total > 0) {
                subtitle = formatBytes(record.received) + " / " + formatBytes(record.total);
            } else {
                subtitle = record.received > 0 ? formatBytes(record.received) : "Downloading…";
            }

            JSObject body = new JSObject();
            body.put("kind", "progress");
            body.put("current", record.received);
            body.put("total", record.total == null ? JSONObject.NULL : record.total);
            body.put("unit", "bytes");

            JSObject entry = new JSObject();
            entry.put("id", statusId);
            if (record.liveStatusGroup != null) entry.put("group", record.liveStatusGroup);
            if (record.liveStatusDeepLink != null) entry.put("deepLink", record.liveStatusDeepLink);
            entry.put("title", record.title);
            entry.put("subtitle", subtitle);
            entry.put("icon", "download");
            entry.put("state", state);
            entry.put("body", body);

            Method upsert = cls.getMethod("upsert", JSObject.class);
            upsert.invoke(mgr, entry);

            if ("done".equals(record.state) || "failed".equals(record.state)) {
                Method end = cls.getMethod("end", String.class, String.class, String.class, String.class, long.class);
                end.invoke(mgr, statusId, record.title, subtitle, state, 5000L);
            }
        } catch (Throwable ignored) {
            // LiveStatus plugin not installed in this app.
        }
    }

    private void endLiveStatus(Record record) {
        if (!record.liveStatus) return;
        try {
            Class<?> cls = Class.forName("app.kestack.capacitor.livestatus.LiveStatusManager");
            Object mgr = cls.getMethod("get", Context.class).invoke(null, context);
            Method end = cls.getMethod("end", String.class, String.class, String.class, String.class, long.class);
            end.invoke(mgr, "download:" + record.id, null, null, null, 0L);
        } catch (Throwable ignored) {}
    }

    private static String formatBytes(long bytes) {
        if (bytes < 1024) return bytes + " B";
        if (bytes < 1024 * 1024) return (bytes / 1024) + " KB";
        return String.format(Locale.US, "%.1f MB", bytes / 1024.0 / 1024.0);
    }

    private static String describe(int reason) {
        if (reason >= 400 && reason < 600) return "HTTP " + reason;
        switch (reason) {
            case DownloadManager.ERROR_CANNOT_RESUME:
                return "The download stopped and the server cannot resume it.";
            case DownloadManager.ERROR_DEVICE_NOT_FOUND:
                return "The storage for downloads is not available.";
            case DownloadManager.ERROR_FILE_ALREADY_EXISTS:
                return "A file with this name already exists.";
            case DownloadManager.ERROR_FILE_ERROR:
                return "The file could not be written.";
            case DownloadManager.ERROR_HTTP_DATA_ERROR:
                return "The network failed during the download.";
            case DownloadManager.ERROR_INSUFFICIENT_SPACE:
                return "The device ran out of storage.";
            case DownloadManager.ERROR_TOO_MANY_REDIRECTS:
                return "The server redirected too many times.";
            case DownloadManager.ERROR_UNHANDLED_HTTP_CODE:
                return "The server answered with a status the download manager does not handle.";
            default:
                return "The download failed (reason " + reason + ").";
        }
    }

    private static void fail(Record record, String error) {
        record.state = "failed";
        record.error = error;
    }

    private void tell(Record record) {
        Listener current = listener;
        if (current != null) current.changed(record.toDownload());
    }

    private Record load(String id) {
        return parse(records.getAll().get(id));
    }

    private static Record parse(Object value) {
        if (!(value instanceof String)) return null;
        try {
            return Record.fromJson((String) value);
        } catch (JSONException e) {
            return null;
        }
    }

    private void save(Record record) {
        try {
            records.edit().putString(record.id, record.toJson()).commit();
        } catch (JSONException e) {
            // A record of strings and numbers always serializes.
        }
    }

    /** The id's folder name: its SHA-256 in hex, so no id (`..`, `.`, empty) can reach outside `downloads/`. */
    private static String safe(String id) {
        try {
            byte[] hash = MessageDigest.getInstance("SHA-256").digest(id.getBytes(StandardCharsets.UTF_8));
            StringBuilder hex = new StringBuilder(hash.length * 2);
            for (byte b : hash) hex.append(String.format("%02x", b));
            return hex.toString();
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 is always available", e);
        }
    }

    private static void deleteTree(File file) {
        File[] children = file.listFiles();
        if (children != null) for (File child : children) deleteTree(child);
        // noinspection ResultOfMethodCallIgnored
        file.delete();
    }
}
