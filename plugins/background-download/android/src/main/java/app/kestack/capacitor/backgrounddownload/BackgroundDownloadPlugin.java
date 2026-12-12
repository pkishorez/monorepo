package app.kestack.capacitor.backgrounddownload;

import android.os.Handler;
import android.os.HandlerThread;
import android.util.Base64;
import com.getcapacitor.Bridge;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.IOException;
import java.io.RandomAccessFile;

/**
 * The BackgroundDownload plugin on Android: DownloadManager runs the
 * downloads, so they go on after the app closes. Progress is polled while
 * JavaScript listens; completion arrives through {@link CompletionReceiver}.
 */
@CapacitorPlugin(name = "BackgroundDownload")
public class BackgroundDownloadPlugin extends Plugin {

    private static final long POLL_MS = 500;

    private Downloads downloads;
    private Handler poller;
    private boolean polling = false;

    @Override
    public void load() {
        downloads = Downloads.get(getContext());
        downloads.setListener((download) -> notifyListeners("change", download));
        HandlerThread thread = new HandlerThread("kestack-background-download-poll");
        thread.start();
        poller = new Handler(thread.getLooper());
        // After a relaunch: bring every record up to date with the system.
        poller.post(downloads::refreshAll);
    }

    @Override
    protected void handleOnDestroy() {
        downloads.setListener(null);
        poller.getLooper().quitSafely();
    }

    @Override
    protected void handleOnResume() {
        poll();
    }

    @Override
    @PluginMethod(returnType = PluginMethod.RETURN_NONE)
    public void addListener(PluginCall call) {
        super.addListener(call);
        poll();
    }

    @PluginMethod
    public void support(PluginCall call) {
        JSObject result = new JSObject();
        result.put("background", true);
        call.resolve(result);
    }

    @PluginMethod
    public void start(PluginCall call) {
        String id = call.getString("id");
        String url = call.getString("url");
        if (id == null || url == null) {
            call.reject("start needs an id and a url.", "Failed");
            return;
        }
        boolean liveStatus = false;
        String liveStatusGroup = null;
        String liveStatusDeepLink = null;
        Object rawLiveStatus = call.getData().opt("liveStatus");
        if (rawLiveStatus instanceof Boolean) {
            liveStatus = (Boolean) rawLiveStatus;
        } else if (rawLiveStatus instanceof org.json.JSONObject) {
            liveStatus = true;
            org.json.JSONObject obj = (org.json.JSONObject) rawLiveStatus;
            liveStatusGroup = obj.optString("group", null);
            liveStatusDeepLink = obj.optString("deepLink", null);
        }
        try {
            Downloads.Record record = downloads.start(
                id,
                url,
                call.getString("title", id),
                call.getObject("headers"),
                liveStatus,
                liveStatusGroup,
                liveStatusDeepLink
            );
            call.resolve(record.toDownload());
            poll();
        } catch (Downloads.Failure failure) {
            call.reject(failure.getMessage(), failure.code);
        }
    }

    @PluginMethod
    public void pause(PluginCall call) {
        try {
            downloads.pause(call.getString("id", ""));
            call.resolve();
        } catch (Downloads.Failure failure) {
            call.reject(failure.getMessage(), failure.code);
        }
    }

    @PluginMethod
    public void resume(PluginCall call) {
        try {
            Downloads.Record record = downloads.resume(call.getString("id", ""));
            call.resolve(record.toDownload());
            poll();
        } catch (Downloads.Failure failure) {
            call.reject(failure.getMessage(), failure.code);
        }
    }

    @PluginMethod
    public void get(PluginCall call) {
        Downloads.Record record = downloads.find(call.getString("id", ""));
        JSObject result = new JSObject();
        result.put("download", record == null ? org.json.JSONObject.NULL : record.toDownload());
        call.resolve(result);
    }

    @PluginMethod
    public void list(PluginCall call) {
        JSArray list = new JSArray();
        for (Downloads.Record record : downloads.all()) list.put(record.toDownload());
        JSObject result = new JSObject();
        result.put("downloads", list);
        call.resolve(result);
    }

    @PluginMethod
    public void cancel(PluginCall call) {
        try {
            downloads.cancel(call.getString("id", ""));
            call.resolve();
        } catch (Downloads.Failure failure) {
            call.reject(failure.getMessage(), failure.code);
        }
    }

    @PluginMethod
    public void remove(PluginCall call) {
        downloads.remove(call.getString("id", ""));
        call.resolve();
    }

    @PluginMethod
    public void src(PluginCall call) {
        try {
            File file = downloads.file(call.getString("id", ""));
            JSObject result = new JSObject();
            // getLocalUrl() is the page's own origin: https://localhost for a
            // bundled app, and the server.url origin when the app loads a live
            // site. Capacitor serves _capacitor_file_ paths on both, and only
            // to sub-resource requests from that origin.
            result.put("url", getBridge().getLocalUrl() + Bridge.CAPACITOR_FILE_START + file.getAbsolutePath());
            call.resolve(result);
        } catch (Downloads.Failure failure) {
            call.reject(failure.getMessage(), failure.code);
        }
    }

    @PluginMethod
    public void read(PluginCall call) {
        String id = call.getString("id", "");
        double offset = call.getData().optDouble("offset", -1);
        int length = call.getData().optInt("length", 0);
        if (offset < 0 || offset != Math.floor(offset) || length < 1) {
            call.reject("read needs a whole offset of 0 or more and a length of 1 or more.", "Failed");
            return;
        }
        try {
            File file = downloads.file(id);
            try (RandomAccessFile input = new RandomAccessFile(file, "r")) {
                long size = input.length();
                long start = Math.min((long) offset, size);
                byte[] bytes = new byte[(int) Math.min(length, size - start)];
                input.seek(start);
                input.readFully(bytes);
                JSObject result = new JSObject();
                result.put("data", Base64.encodeToString(bytes, Base64.NO_WRAP));
                result.put("eof", start + bytes.length >= size);
                call.resolve(result);
            }
        } catch (Downloads.Failure failure) {
            call.reject(failure.getMessage(), failure.code);
        } catch (IOException e) {
            call.reject("Could not read the file of download \"" + id + "\": " + e.getMessage(), "Failed");
        }
    }

    /** Polls progress while JavaScript listens and a download is unfinished. */
    private void poll() {
        if (poller == null) return;
        poller.post(() -> {
            if (polling) return;
            polling = true;
            poller.post(this::tick);
        });
    }

    private void tick() {
        if (!hasListeners("change") || !downloads.refreshAll()) {
            polling = false;
            return;
        }
        poller.postDelayed(this::tick, POLL_MS);
    }
}
