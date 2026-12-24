package app.kestack.capacitor.downloads;

import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.content.ComponentName;
import android.content.Context;
import android.content.SharedPreferences;
import android.os.PersistableBundle;
import android.os.SystemClock;
import com.getcapacitor.JSArray;
import java.io.File;
import java.net.URI;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.function.Consumer;

final class Downloads {

    private static final int JOB = "kestack-downloads".hashCode();
    private static final String ASKED_AT = "askedAt";
    private static final int MOST_AT_ONCE = 4;
    private static final long RETRY_AFTER = 10_000;
    private static final long TELL_EVERY = 250;
    private static final long SAVE_EVERY = 1000;

    private static Downloads shared;

    private final Context context;
    private final SharedPreferences saved;
    private final File folder;
    private final Map<String, Record> records = new HashMap<>();
    private final Map<String, Transfer> transfers = new HashMap<>();
    private final ExecutorService threads = Executors.newFixedThreadPool(MOST_AT_ONCE);
    private DownloadJob job;
    private JobParameters jobParameters;
    private Consumer<JSArray> onList;
    private long askedAt;
    private long toldAt;
    private long savedAt;

    static synchronized Downloads shared(Context context) {
        if (shared == null) shared = new Downloads(context.getApplicationContext());
        return shared;
    }

    private Downloads(Context context) {
        this.context = context;
        saved = context.getSharedPreferences("kestack-downloads", Context.MODE_PRIVATE);
        folder = new File(context.getFilesDir(), "kestack-downloads");
        folder.mkdirs();
        for (Object text : saved.getAll().values()) {
            Record record = text instanceof String ? Record.read((String) text) : null;
            if (record != null) records.put(record.id, record);
        }
    }

    synchronized void onList(Consumer<JSArray> listener) {
        onList = listener;
    }

    synchronized void carryOn() {
        if (job == null && hasWanted()) askForJob();
    }

    synchronized boolean jobStarted(DownloadJob started, JobParameters parameters) {
        if (!hasWanted()) return false;
        job = started;
        jobParameters = parameters;
        for (Record record : records.values()) {
            if (record.isWanted() && !transfers.containsKey(record.id)) transfer(record);
        }
        return true;
    }

    synchronized boolean jobStopped(JobParameters parameters) {
        if (job == null || askedAt(parameters) != askedAt(jobParameters)) return false;
        job = null;
        for (Transfer transfer : transfers.values()) transfer.stop();
        transfers.clear();
        return hasWanted();
    }

    synchronized void ended(Transfer transfer) {
        transfers.remove(transfer.record.id, transfer);
        if (records.get(transfer.record.id) != transfer.record) partOf(transfer.record.id).delete();
        if (job == null || !transfers.isEmpty()) return;
        DownloadJob finished = job;
        job = null;
        finished.jobFinished(jobParameters, hasWanted());
    }

    synchronized JSArray list() {
        List<Record> newestFirst = new ArrayList<>(records.values());
        newestFirst.sort((one, other) -> Long.compare(other.startedAt, one.startedAt));
        JSArray list = new JSArray();
        for (Record record : newestFirst) list.put(record.shown());
        return list;
    }

    synchronized void start(String id, String url, String title, String sha256) throws Refusal {
        if (!isWeb(url)) throw new Refusal("Failed", "Not an http(s) address: " + url);
        Record record = records.get(id);
        if (record != null) {
            if (record.isWanted() && url.equals(record.url)) return;
            if (Record.DONE.equals(record.state) && fileOf(record) != null) return;
        } else {
            record = new Record(id, System.currentTimeMillis());
            records.put(id, record);
        }
        record.url = url;
        record.title = title;
        record.sha256 = sha256;
        goOn(record);
    }

    synchronized void pause(String id) throws Refusal {
        Record record = known(id);
        if (!record.isWanted()) return;
        record.state = Record.PAUSED;
        changed(record);
        stop(id);
    }

    synchronized void resume(String id) throws Refusal {
        Record record = known(id);
        if (record.isWanted() || Record.DONE.equals(record.state)) return;
        goOn(record);
    }

    synchronized void remove(String id) {
        Record record = records.remove(id);
        if (record == null) return;
        saved.edit().remove(id).commit();
        partOf(id).delete();
        File file = fileOf(record);
        if (file != null) file.delete();
        stop(id);
        tell();
    }

    synchronized File file(String id) throws Refusal {
        Record record = known(id);
        if (!Record.DONE.equals(record.state)) {
            throw new Refusal("NotDone", "\"" + id + "\" is not downloaded yet.");
        }
        File file = fileOf(record);
        if (file == null) throw new Refusal("NotFound", "The file of \"" + id + "\" is gone.");
        return file;
    }

    synchronized boolean isWanted(Record record) {
        return records.get(record.id) == record && record.isWanted();
    }

    synchronized void began(Record record, long done, long total, String edition) {
        if (!isWanted(record)) return;
        record.done = done;
        record.total = total;
        record.edition = edition;
        changed(record);
    }

    synchronized void progressed(Record record, long done) {
        if (!isWanted(record)) return;
        record.done = done;
        if (record.total >= 0 && done > record.total) record.total = -1;
        long now = SystemClock.elapsedRealtime();
        if (now - savedAt > SAVE_EVERY) {
            savedAt = now;
            saved.edit().putString(record.id, record.saved()).apply();
        }
        if (now - toldAt > TELL_EVERY) tell();
    }

    synchronized void failed(Record record, String why) {
        if (!isWanted(record)) return;
        record.state = Record.FAILED;
        record.why = why;
        changed(record);
    }

    synchronized void finished(Record record, String ending) {
        if (!isWanted(record)) return;
        File part = partOf(record.id);
        File file = new File(folder, Files.hash(record.id) + "." + ending);
        long size = part.length();
        if (!part.renameTo(file)) {
            failed(record, "The file could not be saved.");
            return;
        }
        record.file = file.getName();
        record.state = Record.DONE;
        record.url = Files.withoutQuery(record.url);
        record.done = size;
        record.total = size;
        changed(record);
    }

    File partOf(String id) {
        return new File(folder, Files.hash(id) + ".part");
    }

    private void goOn(Record record) {
        record.state = Record.DOWNLOADING;
        record.why = null;
        changed(record);
        if (job == null) askForJob();
        else transfer(record);
    }

    private boolean hasWanted() {
        for (Record record : records.values()) if (record.isWanted()) return true;
        return false;
    }

    private void transfer(Record record) {
        stop(record.id);
        Transfer transfer = new Transfer(context, this, record);
        transfers.put(record.id, transfer);
        threads.execute(transfer);
    }

    private void stop(String id) {
        Transfer transfer = transfers.get(id);
        if (transfer != null) transfer.stop();
    }

    private void askForJob() {
        askedAt = Math.max(askedAt + 1, System.currentTimeMillis());
        PersistableBundle extras = new PersistableBundle();
        extras.putLong(ASKED_AT, askedAt);
        JobInfo asked = new JobInfo.Builder(JOB, new ComponentName(context, DownloadJob.class))
            .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
            .setBackoffCriteria(RETRY_AFTER, JobInfo.BACKOFF_POLICY_LINEAR)
            .setPersisted(true)
            .setExtras(extras)
            .build();
        context.getSystemService(JobScheduler.class).schedule(asked);
    }

    private static long askedAt(JobParameters parameters) {
        return parameters.getExtras().getLong(ASKED_AT);
    }

    private Record known(String id) throws Refusal {
        Record record = records.get(id);
        if (record == null) throw Refusal.missing(id);
        return record;
    }

    private File fileOf(Record record) {
        File file = record.file == null ? null : new File(folder, record.file);
        return file != null && file.exists() ? file : null;
    }

    private void changed(Record record) {
        saved.edit().putString(record.id, record.saved()).commit();
        tell();
    }

    private void tell() {
        toldAt = SystemClock.elapsedRealtime();
        if (onList != null) onList.accept(list());
    }

    private static boolean isWeb(String url) {
        try {
            String scheme = URI.create(url).getScheme();
            return "http".equalsIgnoreCase(scheme) || "https".equalsIgnoreCase(scheme);
        } catch (IllegalArgumentException e) {
            return false;
        }
    }
}
