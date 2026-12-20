package app.kestack.capacitor.localpages;

import android.net.Uri;
import android.webkit.MimeTypeMap;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeWebViewClient;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

/**
 * Capacitor's own web view client, which also serves
 * {@code https://<name>.kestack-page.invalid/<path>} from the current version of
 * the page {@code <name>}: each name is a host, so each page is an origin of its
 * own. {@code /} is the manifest's entry. Anything else that is not a file of that
 * version, or that could leave its folder, is a 404. The query string never
 * changes which file is served. Every other request goes to Capacitor, as before.
 */
class LocalPagesWebViewClient extends BridgeWebViewClient {

    /** The parent of every page's host, and the app's own hostname in Capacitor's config. {@code .invalid} never resolves, so no request leaves the device. */
    static final String HOST = "kestack-page.invalid";

    private static final Map<String, String> TYPES = new HashMap<>();

    static {
        TYPES.put("html", "text/html");
        TYPES.put("htm", "text/html");
        TYPES.put("js", "text/javascript");
        TYPES.put("mjs", "text/javascript");
        TYPES.put("css", "text/css");
        TYPES.put("json", "application/json");
        TYPES.put("map", "application/json");
        TYPES.put("webmanifest", "application/manifest+json");
        TYPES.put("txt", "text/plain");
        TYPES.put("xml", "application/xml");
        TYPES.put("svg", "image/svg+xml");
        TYPES.put("png", "image/png");
        TYPES.put("jpg", "image/jpeg");
        TYPES.put("jpeg", "image/jpeg");
        TYPES.put("gif", "image/gif");
        TYPES.put("webp", "image/webp");
        TYPES.put("avif", "image/avif");
        TYPES.put("ico", "image/x-icon");
        TYPES.put("woff", "font/woff");
        TYPES.put("woff2", "font/woff2");
        TYPES.put("ttf", "font/ttf");
        TYPES.put("otf", "font/otf");
        TYPES.put("wasm", "application/wasm");
        TYPES.put("mp3", "audio/mpeg");
        TYPES.put("mp4", "video/mp4");
        TYPES.put("webm", "video/webm");
    }

    private final Store store;

    LocalPagesWebViewClient(Bridge bridge, Store store) {
        super(bridge);
        this.store = store;
    }

    static String urlFor(String name) {
        return "https://" + name + "." + HOST + "/";
    }

    /** The page a URL's host names, or null when it is not a local page. */
    static String nameOf(Uri url) {
        String host = url.getHost();
        if (!"https".equals(url.getScheme()) || host == null) return null;
        host = host.toLowerCase(Locale.ROOT);
        String suffix = "." + HOST;
        if (!host.endsWith(suffix)) return null;
        String name = host.substring(0, host.length() - suffix.length());
        return Store.isName(name) ? name : null;
    }

    @Override
    public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
        Uri url = request.getUrl();
        String name = nameOf(url);
        if (name == null) {
            return "https".equals(url.getScheme()) && url.getHost() != null && url.getHost().endsWith("." + HOST)
                ? notFound()
                : super.shouldInterceptRequest(view, request);
        }
        return serve(name, url);
    }

    @Override
    public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
        if (nameOf(request.getUrl()) != null) return false;
        return super.shouldOverrideUrlLoading(view, request);
    }

    private WebResourceResponse serve(String name, Uri url) {
        String raw = url.getEncodedPath() == null ? "" : url.getEncodedPath().toLowerCase(Locale.ROOT);
        // An encoded slash or backslash is a path part pretending to be two.
        if (raw.contains("%2f") || raw.contains("%5c") || raw.contains("%00")) return notFound();
        File file = store.file(name, url.getPath());
        if (file == null) return notFound();
        try {
            return response(200, "OK", typeOf(file.getName()), new FileInputStream(file), file.length());
        } catch (IOException e) {
            return notFound();
        }
    }

    private static WebResourceResponse notFound() {
        byte[] body = "Not found".getBytes(StandardCharsets.UTF_8);
        return response(404, "Not Found", "text/plain", new ByteArrayInputStream(body), body.length);
    }

    private static WebResourceResponse response(int status, String reason, String type, java.io.InputStream body, long length) {
        Map<String, String> headers = new HashMap<>();
        headers.put("Cache-Control", "no-cache");
        headers.put("Content-Length", String.valueOf(length));
        String encoding = type.startsWith("text/") || type.endsWith("json") || type.endsWith("xml") ? "utf-8" : null;
        return new WebResourceResponse(type, encoding, status, reason, headers, body);
    }

    static String typeOf(String fileName) {
        int dot = fileName.lastIndexOf('.');
        String ext = dot < 0 ? "" : fileName.substring(dot + 1).toLowerCase(Locale.ROOT);
        String known = TYPES.get(ext);
        if (known != null) return known;
        String guessed = MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext);
        return guessed != null ? guessed : "application/octet-stream";
    }
}
