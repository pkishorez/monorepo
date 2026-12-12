package app.kestack.capacitor.backgroundsync;

import android.content.Context;
import android.net.Uri;
import androidx.work.ExistingWorkPolicy;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.Arrays;
import java.util.Iterator;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONObject;

/** The BackgroundSync Capacitor plugin on Android: a durable HTTP outbox over WorkManager. */
@CapacitorPlugin(name = "BackgroundSync")
public class BackgroundSyncPlugin extends Plugin {

    private static final List<String> METHODS = Arrays.asList("POST", "PUT", "PATCH", "DELETE");

    /** WorkManager lookups block, so they run here. */
    private final ExecutorService executor = Executors.newSingleThreadExecutor();

    private final JobStore.Listener listener = (job) -> notifyListeners("change", JobStore.toJS(job));

    @Override
    public void load() {
        JobStore.listener = listener;
        executor.execute(() -> recover(getContext()));
    }

    @Override
    protected void handleOnDestroy() {
        // A newer instance may already have taken over.
        if (JobStore.listener == listener) JobStore.listener = null;
        executor.shutdown();
    }

    @PluginMethod
    public void support(PluginCall call) {
        JSObject result = new JSObject();
        result.put("background", true);
        call.resolve(result);
    }

    @PluginMethod
    public void enqueue(PluginCall call) {
        String id = call.getString("id", "");
        String url = call.getString("url", "");
        String method = call.getString("method", "POST");
        if (id == null || id.isEmpty()) {
            call.reject("A job needs a non-empty id", "Failed");
            return;
        }
        if (!METHODS.contains(method)) {
            call.reject("Unsupported method " + method, "Failed");
            return;
        }
        Uri parsed = Uri.parse(url);
        if (parsed.getScheme() == null || parsed.getHost() == null) {
            call.reject("Not an absolute URL: " + url, "Failed");
            return;
        }
        try {
            JSONObject headers = new JSONObject();
            JSObject given = call.getObject("headers", new JSObject());
            for (Iterator<String> names = given.keys(); names.hasNext(); ) {
                String name = names.next();
                Object value = given.opt(name);
                if (value instanceof String) headers.put(name, value);
            }
            String body = call.getString("body");
            JSONObject job = new JSONObject();
            job.put("id", id);
            job.put("url", url);
            job.put("method", method);
            job.put("headers", headers);
            job.put("body", body == null ? JSONObject.NULL : body);
            job.put("state", "pending");
            job.put("attempts", 0);
            job.put("status", JSONObject.NULL);
            job.put("error", JSONObject.NULL);
            job.put("createdAt", System.currentTimeMillis());
            job.put("sentAt", JSONObject.NULL);
            job.put("nextAt", 0);
            if (!JobStore.add(getContext(), job)) {
                call.reject("Job " + id + " already exists", "Exists");
                return;
            }
            SyncWorker.schedule(getContext(), id, ExistingWorkPolicy.KEEP, 0);
            call.resolve(JobStore.toJS(job));
        } catch (Exception e) {
            call.reject(e.getMessage() != null ? e.getMessage() : "Could not enqueue", "Failed");
        }
    }

    @PluginMethod
    public void get(PluginCall call) {
        JSONObject job = JobStore.get(getContext(), call.getString("id", ""));
        JSObject result = new JSObject();
        result.put("job", job == null ? JSONObject.NULL : JobStore.toJS(job));
        call.resolve(result);
    }

    @PluginMethod
    public void list(PluginCall call) {
        JSArray jobs = new JSArray();
        for (JSONObject job : JobStore.all(getContext())) jobs.put(JobStore.toJS(job));
        JSObject result = new JSObject();
        result.put("jobs", jobs);
        call.resolve(result);
    }

    @PluginMethod
    public void remove(PluginCall call) {
        String id = call.getString("id", "");
        SyncWorker.cancel(getContext(), id);
        JobStore.remove(getContext(), id);
        call.resolve();
    }

    /** Tries every pending job now: work waiting out a backoff is replaced by work that runs at once. */
    @PluginMethod
    public void flush(PluginCall call) {
        Context context = getContext();
        executor.execute(() -> {
            for (JSONObject job : JobStore.all(context)) {
                if (!job.optString("state").equals("pending")) continue;
                String id = job.optString("id");
                boolean running = SyncWorker.runningOrQueued(context, id)[0];
                SyncWorker.schedule(context, id, running ? ExistingWorkPolicy.KEEP : ExistingWorkPolicy.REPLACE, 0);
            }
            call.resolve();
        });
    }

    /**
     * After a crash or kill: a job left `sending` with no running work goes back to
     * `pending`, and every open job gets its work again (KEEP: never a second copy).
     */
    private static void recover(Context context) {
        long now = System.currentTimeMillis();
        for (JSONObject job : JobStore.all(context)) {
            if (!JobStore.isOpen(job)) continue;
            String id = job.optString("id");
            boolean[] work = SyncWorker.runningOrQueued(context, id);
            if (work[0]) continue;
            if (job.optString("state").equals("sending")) {
                JobStore.update(context, id, (current) -> current.optString("state").equals("sending") ? current.put("state", "pending") : null);
            }
            if (!work[1]) {
                SyncWorker.schedule(context, id, ExistingWorkPolicy.KEEP, job.optLong("nextAt") - now);
            }
        }
    }
}
