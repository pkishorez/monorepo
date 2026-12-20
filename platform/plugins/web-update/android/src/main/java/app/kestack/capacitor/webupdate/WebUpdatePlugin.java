package app.kestack.capacitor.webupdate;

import android.app.Activity;
import android.content.SharedPreferences;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginConfig;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.InputStream;
import java.net.URL;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.HashMap;
import java.util.Iterator;
import java.util.Locale;
import java.util.Map;
import java.util.TimeZone;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONArray;
import org.json.JSONObject;

@CapacitorPlugin(name = "KestackWebUpdate")
public class WebUpdatePlugin extends Plugin {

    private static final String PREFS = "CapWebViewSettings";
    private static final String SERVER_PATH = "serverBasePath";

    private final ExecutorService calls = Executors.newCachedThreadPool();
    private Updater updater;

    private SharedPreferences prefs() {
        return getContext().getSharedPreferences(PREFS, Activity.MODE_PRIVATE);
    }

    private File served() {
        String path = getBridge().getServerBasePath();
        if (path == null || updater == null) return null;
        File folder = new File(path);
        return folder.getAbsolutePath().startsWith(updater.folder.getAbsolutePath()) ? folder : null;
    }

    private Manifest running() throws WebUpdateException {
        File folder = served();
        try {
            if (folder != null) {
                try (InputStream in = new java.io.FileInputStream(new File(folder, Manifest.FILE))) {
                    return new Manifest(Updater.read(in));
                }
            }
            try (InputStream in = getContext().getAssets().open("public/" + Manifest.FILE)) {
                return new Manifest(Updater.read(in));
            }
        } catch (java.io.IOException error) {
            throw new WebUpdateException("The app's website has no manifest.");
        }
    }

    @Override
    public void load() {
        PluginConfig config = getBridge().getConfig().getPluginConfiguration("Kestack");
        Map<String, String> carried = new HashMap<>();
        JSONObject plugins = config.getObject("plugins");
        if (plugins != null) {
            Iterator<String> names = plugins.keys();
            while (names.hasNext()) {
                String name = names.next();
                carried.put(name, plugins.optString(name));
            }
        }
        URL site = null;
        try {
            String url = config.getString("url");
            if (url != null) site = new URL(url);
        } catch (Exception ignored) {}
        File folder = new File(getContext().getFilesDir(), "web-update");
        folder.mkdirs();
        updater = new Updater(
            folder,
            site,
            carried,
            new Updater.Host() {
                @Override
                public Manifest running() throws WebUpdateException {
                    return WebUpdatePlugin.this.running();
                }

                @Override
                public void persist(File kept) {
                    prefs().edit().putString(SERVER_PATH, kept.getAbsolutePath()).apply();
                }

                @Override
                public void say(JSObject status) {
                    notifyListeners("status", status);
                }
            }
        );
        String persisted = prefs().getString(SERVER_PATH, "");
        updater.keepOnly(persisted == null || persisted.isEmpty() ? null : new File(persisted).getName());
        calls.execute(() -> {
            try {
                updater.check();
            } catch (WebUpdateException ignored) {}
        });
    }

    @PluginMethod
    public void current(PluginCall call) {
        calls.execute(() -> {
            try {
                Manifest manifest = running();
                File folder = served();
                JSObject answer = new JSObject();
                answer.put("id", manifest.version);
                answer.put("builtAt", manifest.builtAt);
                answer.put("downloadedAt", folder == null ? JSONObject.NULL : iso(new File(folder, Manifest.FILE).lastModified()));
                JSONArray files = new JSONArray();
                for (Manifest.Entry file : manifest.files) {
                    JSObject each = new JSObject();
                    each.put("path", file.path);
                    each.put("bytes", file.bytes);
                    files.put(each);
                }
                answer.put("files", files);
                call.resolve(answer);
            } catch (WebUpdateException error) {
                call.reject(error.getMessage());
            }
        });
    }

    @PluginMethod
    public void check(PluginCall call) {
        calls.execute(() -> {
            try {
                call.resolve(updater.check());
            } catch (WebUpdateException error) {
                call.reject(error.getMessage());
            }
        });
    }

    @PluginMethod
    public void switchToNew(PluginCall call) {
        try {
            File folder = updater.takeReady();
            getBridge().getLocalServer().hostFiles(folder.getAbsolutePath());
            getBridge().getWebView().post(() -> getBridge().getWebView().reload());
            call.resolve();
        } catch (WebUpdateException error) {
            call.reject(error.getMessage());
        }
    }

    @PluginMethod
    public void status(PluginCall call) {
        call.resolve(updater.status());
    }

    private static String iso(long millis) {
        SimpleDateFormat format = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.ROOT);
        format.setTimeZone(TimeZone.getTimeZone("UTC"));
        return format.format(new Date(millis));
    }
}
