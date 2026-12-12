package app.kestack.capacitor.backgroundsync;

import android.content.Context;
import androidx.annotation.Nullable;
import com.getcapacitor.JSObject;
import java.io.File;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Jobs as one JSON file in the app's files dir, shared by the plugin and the worker,
 * plus the retry policy every platform follows.
 */
final class JobStore {

    static final int MAX_ATTEMPTS = 10;

    /** Hears every job written; set by the plugin while it is loaded. */
    interface Listener {
        void changed(JSONObject job);
    }

    interface Change {
        /** The new job, or null to leave it. */
        @Nullable
        JSONObject apply(JSONObject job) throws JSONException;
    }

    @Nullable
    static volatile Listener listener;

    @Nullable
    private static Map<String, JSONObject> jobs;

    private JobStore() {}

    /** Adds a new pending job; false when the id is taken. */
    static synchronized boolean add(Context context, JSONObject job) {
        Map<String, JSONObject> all = load(context);
        String id = job.optString("id");
        if (all.containsKey(id)) return false;
        all.put(id, job);
        save(context);
        announce(job);
        return true;
    }

    @Nullable
    static synchronized JSONObject get(Context context, String id) {
        JSONObject job = load(context).get(id);
        return job == null ? null : copy(job);
    }

    /** Every job, oldest first. */
    static synchronized List<JSONObject> all(Context context) {
        List<JSONObject> list = new ArrayList<>();
        for (JSONObject job : load(context).values()) list.add(copy(job));
        list.sort((a, b) -> {
            int byAge = Long.compare(a.optLong("createdAt"), b.optLong("createdAt"));
            return byAge != 0 ? byAge : a.optString("id").compareTo(b.optString("id"));
        });
        return list;
    }

    /** Reads and writes one job atomically; null when the job is gone or unchanged. */
    @Nullable
    static synchronized JSONObject update(Context context, String id, Change change) {
        Map<String, JSONObject> all = load(context);
        JSONObject current = all.get(id);
        if (current == null) return null;
        try {
            JSONObject next = change.apply(copy(current));
            if (next == null) return null;
            all.put(id, next);
            save(context);
            announce(next);
            return copy(next);
        } catch (JSONException e) {
            return null;
        }
    }

    static synchronized void remove(Context context, String id) {
        if (load(context).remove(id) != null) save(context);
    }

    static boolean isOpen(JSONObject job) {
        String state = job.optString("state");
        return state.equals("pending") || state.equals("sending");
    }

    /** The job for JavaScript, without `nextAt`. */
    static JSObject toJS(JSONObject job) {
        JSObject js = new JSObject();
        for (Iterator<String> keys = job.keys(); keys.hasNext(); ) {
            String key = keys.next();
            if (!key.equals("nextAt")) js.put(key, job.opt(key));
        }
        return js;
    }

    // Policy

    /** "sent" for 2xx; "retry" for no response, 408, 429 and 5xx; "failed" otherwise. */
    static String classify(@Nullable Integer status) {
        if (status == null) return "retry";
        if (status >= 200 && status < 300) return "sent";
        if (status == 408 || status == 429 || status >= 500) return "retry";
        return "failed";
    }

    /** 1s, 2s, 4s, ... capped at 5 minutes, after `attempts` tries. */
    static long backoff(int attempts) {
        return Math.min(1000L << Math.min(Math.max(0, attempts - 1), 20), 300_000L);
    }

    /** The job after one try ended with `status` (null: no response) at `now`. */
    static JSONObject settle(JSONObject job, @Nullable Integer status, @Nullable String error, long now)
        throws JSONException {
        int attempts = job.optInt("attempts") + 1;
        String kind = classify(status);
        job.put("attempts", attempts);
        job.put("status", status == null ? JSONObject.NULL : status);
        String message = error != null ? error : status == null ? "No response" : "HTTP " + status;
        if (kind.equals("sent")) {
            job.put("state", "sent");
            job.put("error", JSONObject.NULL);
            job.put("sentAt", now);
        } else if (kind.equals("retry") && attempts < MAX_ATTEMPTS) {
            job.put("state", "pending");
            job.put("error", message);
            job.put("nextAt", now + backoff(attempts));
        } else {
            job.put("state", "failed");
            job.put("error", message);
        }
        return job;
    }

    // Storage

    private static Map<String, JSONObject> load(Context context) {
        if (jobs != null) return jobs;
        jobs = new LinkedHashMap<>();
        File file = file(context);
        if (file.exists()) {
            try {
                JSONArray saved = new JSONArray(new String(Files.readAllBytes(file.toPath()), StandardCharsets.UTF_8));
                for (int i = 0; i < saved.length(); i++) {
                    JSONObject job = saved.getJSONObject(i);
                    jobs.put(job.getString("id"), job);
                }
            } catch (Exception e) {
                // An unreadable file is left in place for inspection; start empty rather than crash.
            }
        }
        return jobs;
    }

    /** Writes to a temporary file and renames it, so a crash never leaves half a file. */
    private static void save(Context context) {
        if (jobs == null) return;
        JSONArray array = new JSONArray();
        for (JSONObject job : jobs.values()) array.put(job);
        File file = file(context);
        File temp = new File(file.getParentFile(), file.getName() + ".tmp");
        try (FileOutputStream out = new FileOutputStream(temp)) {
            out.write(array.toString().getBytes(StandardCharsets.UTF_8));
            out.getFD().sync();
        } catch (Exception e) {
            return;
        }
        if (!temp.renameTo(file)) {
            temp.delete();
        }
    }

    private static File file(Context context) {
        File folder = new File(context.getApplicationContext().getFilesDir(), "kestack-background-sync");
        if (!folder.exists()) folder.mkdirs();
        return new File(folder, "jobs.json");
    }

    private static JSONObject copy(JSONObject job) {
        try {
            return new JSONObject(job.toString());
        } catch (JSONException e) {
            return new JSONObject();
        }
    }

    private static void announce(JSONObject job) {
        Listener current = listener;
        if (current != null) current.changed(copy(job));
    }
}
