package app.kestack.capacitor.backgroundsync;

import android.content.Context;
import androidx.annotation.NonNull;
import androidx.work.BackoffPolicy;
import androidx.work.Constraints;
import androidx.work.Data;
import androidx.work.ExistingWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.OneTimeWorkRequest;
import androidx.work.WorkInfo;
import androidx.work.WorkManager;
import androidx.work.WorkRequest;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.Iterator;
import java.util.List;
import java.util.concurrent.TimeUnit;
import org.json.JSONObject;

/**
 * Sends one job. Each job is its own unique work, run only while connected;
 * a retryable result hands the job back to WorkManager's exponential backoff.
 */
public class SyncWorker extends Worker {

    private static final String TAG = "kestack-background-sync";

    public SyncWorker(@NonNull Context context, @NonNull WorkerParameters params) {
        super(context, params);
    }

    /** Queues the job's work; `policy` KEEP leaves work already queued or running alone. */
    static void schedule(Context context, String id, ExistingWorkPolicy policy, long delayMs) {
        OneTimeWorkRequest request = new OneTimeWorkRequest.Builder(SyncWorker.class)
            .setConstraints(new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
            .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, WorkRequest.MIN_BACKOFF_MILLIS, TimeUnit.MILLISECONDS)
            .setInitialDelay(Math.max(0, delayMs), TimeUnit.MILLISECONDS)
            .setInputData(new Data.Builder().putString("id", id).build())
            .addTag(TAG)
            .build();
        WorkManager.getInstance(context).enqueueUniqueWork(workName(id), policy, request);
    }

    static void cancel(Context context, String id) {
        WorkManager.getInstance(context).cancelUniqueWork(workName(id));
    }

    /** Whether the job's work is running now, or queued to run; blocks, so call off the main thread. */
    static boolean[] runningOrQueued(Context context, String id) {
        boolean running = false;
        boolean queued = false;
        try {
            List<WorkInfo> infos = WorkManager.getInstance(context).getWorkInfosForUniqueWork(workName(id)).get();
            for (WorkInfo info : infos) {
                if (info.getState() == WorkInfo.State.RUNNING) running = true;
                if (info.getState() == WorkInfo.State.ENQUEUED || info.getState() == WorkInfo.State.BLOCKED) queued = true;
            }
        } catch (Exception e) {
            // Unknown: treat as neither, so KEEP scheduling still guards against duplicates.
        }
        return new boolean[] { running, queued };
    }

    private static String workName(String id) {
        return TAG + ":" + id;
    }

    @NonNull
    @Override
    public Result doWork() {
        Context context = getApplicationContext();
        String id = getInputData().getString("id");
        if (id == null) return Result.success();
        JSONObject sending = JobStore.update(context, id, (job) -> JobStore.isOpen(job) ? job.put("state", "sending") : null);
        if (sending == null) {
            // Removed, or already sent or failed.
            return Result.success();
        }
        Integer status = null;
        String error = null;
        try {
            status = send(sending);
        } catch (Exception e) {
            error = e.getMessage() != null ? e.getMessage() : e.getClass().getSimpleName();
        }
        final Integer finalStatus = status;
        final String finalError = error;
        JSONObject settled = JobStore.update(context, id, (job) ->
            job.optString("state").equals("sending") ? JobStore.settle(job, finalStatus, finalError, System.currentTimeMillis()) : null
        );
        if (settled != null && settled.optString("state").equals("pending")) {
            return Result.retry();
        }
        return Result.success();
    }

    private static int send(JSONObject job) throws Exception {
        HttpURLConnection connection = (HttpURLConnection) URI.create(job.getString("url")).toURL().openConnection();
        try {
            connection.setConnectTimeout(30_000);
            connection.setReadTimeout(60_000);
            connection.setInstanceFollowRedirects(true);
            connection.setRequestMethod(job.getString("method"));
            JSONObject headers = job.optJSONObject("headers");
            if (headers != null) {
                for (Iterator<String> names = headers.keys(); names.hasNext(); ) {
                    String name = names.next();
                    connection.setRequestProperty(name, headers.optString(name));
                }
            }
            connection.setRequestProperty("Idempotency-Key", job.getString("id"));
            if (!job.isNull("body")) {
                byte[] body = job.getString("body").getBytes(StandardCharsets.UTF_8);
                connection.setDoOutput(true);
                connection.setFixedLengthStreamingMode(body.length);
                try (OutputStream out = connection.getOutputStream()) {
                    out.write(body);
                }
            }
            int status = connection.getResponseCode();
            // Read the reply so the connection can be reused; its content is not kept.
            try (InputStream in = status >= 400 ? connection.getErrorStream() : connection.getInputStream()) {
                if (in != null) {
                    byte[] buffer = new byte[8192];
                    while (in.read(buffer) != -1) {}
                }
            } catch (Exception ignored) {}
            return status;
        } finally {
            connection.disconnect();
        }
    }
}
