package app.kestack.capacitor.localpages;

import android.app.Activity;
import android.content.SharedPreferences;
import android.os.Handler;
import android.os.Looper;
import android.view.View;
import android.view.ViewGroup;
import android.widget.ImageView;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.util.HashMap;
import java.util.Iterator;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * The LocalPages Capacitor plugin on Android: downloads bundles of web pages,
 * keeps them on disk, serves each at {@code https://<name>.kestack-page.invalid/}
 * through {@link LocalPagesWebViewClient}, and can serve one as the app's own
 * pages at {@code https://kestack-page.invalid}, as the Hub.
 */
@CapacitorPlugin(name = "LocalPages")
public class LocalPagesPlugin extends Plugin {

    /** Where the Hub's name is kept between launches. */
    private static final String PREFS = "LocalPages";
    private static final String HUB = "hub";
    /** Capacitor's own record of the server path, which it reads when it loads the app's page. */
    private static final String CAPACITOR_PREFS = com.getcapacitor.plugin.WebView.WEBVIEW_PREFS_NAME;
    private static final String CAPACITOR_PATH = com.getcapacitor.plugin.WebView.CAP_SERVER_PATH;
    private static final String BUILT_IN = "public";

    /** The longest the launch screen stays over the page, when the page never says it has drawn. */
    private static final long LAUNCH_COVER_AT_MOST_MS = 3000;

    private final ExecutorService installs = Executors.newCachedThreadPool();
    private Store store;
    private View launchCover;

    /**
     * Runs while Capacitor makes the bridge, before the first page loads: the
     * client goes in place of Capacitor's, and the Hub kept from the last launch
     * is written where Capacitor reads its server path, so it is served from the
     * start, and not after an app update, as Capacitor's own rule says.
     */
    @Override
    public void load() {
        store = Store.shared(getContext().getFilesDir());
        bridge.setWebViewClient(new LocalPagesWebViewClient(bridge, store));
        String hub = prefs().getString(HUB, null);
        Store.Current current = hub == null ? null : store.current(hub);
        if (current != null && current.entry.equals("index.html")) {
            File dir = store.dirOf(hub, current);
            capacitorPrefs().edit().putString(CAPACITOR_PATH, dir.getAbsolutePath()).commit();
            store.serveHub(dir);
        }
        store.pruneAll();
        coverWithLaunchScreen();
    }

    /**
     * Keeps the app's launch screen, {@code @drawable/splash}, over the web view
     * until the page calls {@code shown}, so the pages passed on the way never
     * flash. It lifts by itself after {@link #LAUNCH_COVER_AT_MOST_MS}.
     */
    private void coverWithLaunchScreen() {
        Activity activity = getActivity();
        int splash = activity.getResources().getIdentifier("splash", "drawable", activity.getPackageName());
        if (splash == 0) return;
        activity.runOnUiThread(() -> {
            ViewGroup root = activity.findViewById(android.R.id.content);
            if (root == null) return;
            ImageView cover = new ImageView(activity);
            cover.setImageResource(splash);
            cover.setScaleType(ImageView.ScaleType.CENTER_CROP);
            cover.setClickable(true);
            root.addView(cover, new ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
            launchCover = cover;
            new Handler(Looper.getMainLooper()).postDelayed(this::liftLaunchCover, LAUNCH_COVER_AT_MOST_MS);
        });
    }

    private void liftLaunchCover() {
        View cover = launchCover;
        if (cover == null) return;
        launchCover = null;
        cover.animate().alpha(0f).setDuration(200).withEndAction(() -> {
            ViewGroup parent = (ViewGroup) cover.getParent();
            if (parent != null) parent.removeView(cover);
        });
    }

    @PluginMethod
    public void shown(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            liftLaunchCover();
            call.resolve();
        });
    }

    @PluginMethod
    public void support(PluginCall call) {
        JSObject result = new JSObject();
        result.put("available", true);
        call.resolve(result);
    }

    @PluginMethod
    public void install(PluginCall call) {
        String name = call.getString("name", "");
        if (!Store.isName(name)) {
            call.reject(name + " is not a page name: ^[a-z0-9][a-z0-9-]{0,62}$.", "Invalid");
            return;
        }
        String manifestUrl = call.getString("manifestUrl", "");
        if (manifestUrl == null || !(manifestUrl.startsWith("https://") || manifestUrl.startsWith("http://"))) {
            call.reject("install needs an http(s) manifestUrl.", "Invalid");
            return;
        }
        Map<String, String> headers = new HashMap<>();
        JSObject given = call.getObject("headers", new JSObject());
        for (Iterator<String> keys = given.keys(); keys.hasNext();) {
            String key = keys.next();
            String value = given.optString(key, null);
            if (value != null) headers.put(key, value);
        }
        installs.execute(() -> {
            try {
                Object[] done = store.install(name, manifestUrl, headers);
                Store.Current current = (Store.Current) done[0];
                JSObject result = new JSObject();
                result.put("name", name);
                result.put("version", current.version);
                result.put("installedAt", current.installedAt);
                result.put("fresh", (boolean) done[1]);
                call.resolve(result);
            } catch (Store.PageException e) {
                call.reject(e.getMessage(), e.code);
            } catch (RuntimeException e) {
                call.reject(String.valueOf(e.getMessage()), "Failed");
            }
        });
    }

    @PluginMethod
    public void list(PluginCall call) {
        JSArray pages = new JSArray();
        for (String name : store.names()) {
            Store.Current current = store.current(name);
            if (current == null) continue;
            JSObject page = new JSObject();
            page.put("name", name);
            page.put("version", current.version);
            page.put("installedAt", current.installedAt);
            page.put("url", LocalPagesWebViewClient.urlFor(name));
            pages.put(page);
        }
        JSObject result = new JSObject();
        result.put("pages", pages);
        call.resolve(result);
    }

    @PluginMethod
    public void remove(PluginCall call) {
        try {
            store.remove(call.getString("name", ""));
            call.resolve();
        } catch (Store.PageException e) {
            call.reject(e.getMessage(), e.code);
        }
    }

    @PluginMethod
    public void urlFor(PluginCall call) {
        String name = call.getString("name", "");
        if (!Store.isName(name)) {
            call.reject(name + " is not a page name: ^[a-z0-9][a-z0-9-]{0,62}$.", "Invalid");
            return;
        }
        JSObject result = new JSObject();
        result.put("url", LocalPagesWebViewClient.urlFor(name));
        call.resolve(result);
    }

    @PluginMethod
    public void useHub(PluginCall call) {
        String name = call.getString("name", "");
        Store.Current current = store.current(name);
        if (current == null) {
            call.reject("No page named " + name + " is installed.", "NotFound");
            return;
        }
        if (!current.entry.equals("index.html")) {
            call.reject("Capacitor serves index.html at /, so the Hub's entry must be index.html, not " + current.entry + ".", "Invalid");
            return;
        }
        File dir = store.dirOf(name, current);
        prefs().edit().putString(HUB, name).commit();
        capacitorPrefs().edit().putString(CAPACITOR_PATH, dir.getAbsolutePath()).commit();
        store.serveHub(dir);
        call.resolve();
        bridge.setServerBasePath(dir.getAbsolutePath());
    }

    @PluginMethod
    public void resetHub(PluginCall call) {
        prefs().edit().remove(HUB).commit();
        capacitorPrefs().edit().remove(CAPACITOR_PATH).commit();
        store.serveHub(null);
        call.resolve();
        bridge.setServerAssetPath(BUILT_IN);
    }

    private SharedPreferences prefs() {
        return getContext().getSharedPreferences(PREFS, Activity.MODE_PRIVATE);
    }

    private SharedPreferences capacitorPrefs() {
        return getContext().getSharedPreferences(CAPACITOR_PREFS, Activity.MODE_PRIVATE);
    }
}
