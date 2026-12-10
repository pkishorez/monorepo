package app.kestack.capacitor.backgrounddownload;

import android.app.DownloadManager;
import android.content.Context;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.net.Uri;
import android.webkit.URLUtil;
import com.getcapacitor.JSObject;
import java.io.File;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;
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

    synchronized Record start(String id, String url, String title, JSObject headers) throws Failure {
        if (records.contains(id)) {
            throw new Failure("Exists", "A download with id \"" + id + "\" already exists. Remove it first.");
        }
        Uri uri = Uri.parse(url);
        String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase();
        if (!scheme.equals("http") && !scheme.equals("https")) {
            throw new Failure("Failed", "Not an absolute http(s) URL: " + url);
        }
        if (manager == null) throw new Failure("Unsupported", "This device has no download manager.");
        File root = context.getExternalFilesDir("downloads");
        if (root == null) throw new Failure("Unsupported", "This device has no storage for downloads right now.");

        String folder = safe(id);
        deleteTree(new File(root, folder));
        String name = shortened(URLUtil.guessFileName(url, null, null).replace('/', '_'));

        DownloadManager.Request request = new DownloadManager.Request(uri);
        if (headers != null) {
            Iterator<String> names = headers.keys();
            while (names.hasNext()) {
                String header = names.next();
                String value = headers.optString(header, null);
                if (value != null) request.addRequestHeader(header, value);
            }
        }
        request.setTitle(title);
        request.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
        request.setDestinationInExternalFilesDir(context, "downloads", folder + "/" + name);

        Record record = new Record();
        record.id = id;
        record.url = url;
        record.title = title;
        record.state = "queued";
        record.received = 0;
        record.createdAt = System.currentTimeMillis();
        record.path = new File(new File(root, folder), name).getAbsolutePath();
        try {
            record.systemId = manager.enqueue(request);
        } catch (RuntimeException e) {
            throw new Failure("Failed", "The download manager refused the download: " + e.getMessage());
        }
        save(record);
        tell(record);
        return record;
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
        if (record != null && !record.isFinished()) refresh(record);
        return record;
    }

    synchronized List<Record> all() {
        List<Record> all = new ArrayList<>();
        for (Map.Entry<String, ?> entry : records.getAll().entrySet()) {
            Record record = parse(entry.getValue());
            if (record == null) continue;
            if (!record.isFinished()) refresh(record);
            all.add(record);
        }
        all.sort((a, b) -> Long.compare(a.createdAt, b.createdAt));
        return all;
    }

    /** A finished download is left as it is. */
    synchronized void cancel(String id) throws Failure {
        Record record = find(id);
        if (record == null) throw Failure.notFound(id);
        if (record.isFinished()) return;
        record.state = "cancelled";
        record.error = null;
        save(record);
        if (manager != null) manager.remove(record.systemId);
        tell(record);
    }

    synchronized void remove(String id) {
        Record record = load(id);
        if (record == null) return;
        if (manager != null && record.systemId >= 0) manager.remove(record.systemId);
        File root = context.getExternalFilesDir("downloads");
        if (root != null) deleteTree(new File(root, safe(id)));
        records.edit().remove(id).commit();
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
            if (record == null || record.isFinished()) continue;
            refresh(record);
            if (!record.isFinished()) unfinished = true;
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
        String before = record.state + "|" + record.received + "|" + record.total + "|" + record.error;
        if (manager == null) {
            fail(record, "This device has no download manager.");
        } else {
            try (Cursor cursor = manager.query(new DownloadManager.Query().setFilterById(record.systemId))) {
                if (cursor == null || !cursor.moveToFirst()) {
                    fail(record, "The system download manager lost this download (its downloads were cleared). Start it again.");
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
