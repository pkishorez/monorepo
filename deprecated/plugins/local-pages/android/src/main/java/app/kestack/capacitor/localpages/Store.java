package app.kestack.capacitor.localpages;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URI;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.regex.Pattern;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * The pages on disk, at {@code filesDir/local-pages/<name>/}: one folder per
 * version, named for the version's hash, and {@code current.json} naming the
 * one served. {@code current.json} is replaced by an atomic rename, so a failed
 * install leaves the current version as it was. Shared by the plugin and the
 * web view client, which asks from WebView's own threads.
 */
final class Store {

    /** A failure with the code the page sees: Invalid, NotFound, Corrupt or Failed. */
    static final class PageException extends Exception {

        final String code;

        PageException(String code, String message) {
            super(message);
            this.code = code;
        }

        static PageException invalid(String message) {
            return new PageException("Invalid", message);
        }

        static PageException notFound(String name) {
            return new PageException("NotFound", "No page named " + name + " is installed.");
        }

        static PageException corrupt(String message) {
            return new PageException("Corrupt", message);
        }

        static PageException failed(String message) {
            return new PageException("Failed", message);
        }
    }

    /** The installed version of one page. */
    static final class Current {

        final String version;
        final String entry;
        final long installedAt;
        final String folder;

        Current(String version, String entry, long installedAt, String folder) {
            this.version = version;
            this.entry = entry;
            this.installedAt = installedAt;
            this.folder = folder;
        }

        JSONObject toJson() throws JSONException {
            return new JSONObject().put("version", version).put("entry", entry).put("installedAt", installedAt).put("folder", folder);
        }

        static Current fromJson(JSONObject json) throws JSONException {
            return new Current(json.getString("version"), json.getString("entry"), json.getLong("installedAt"), json.getString("folder"));
        }
    }

    private static final class FileEntry {

        final String path;
        final String sha256;
        final long size;

        FileEntry(String path, String sha256, long size) {
            this.path = path;
            this.sha256 = sha256;
            this.size = size;
        }
    }

    private static final class Manifest {

        final String version;
        final String entry;
        final List<FileEntry> files;

        Manifest(String version, String entry, List<FileEntry> files) {
            this.version = version;
            this.entry = entry;
            this.files = files;
        }
    }

    private static final Pattern NAME = Pattern.compile("^[a-z0-9][a-z0-9-]{0,62}$");
    private static final Pattern SHA = Pattern.compile("^[0-9a-f]{64}$");

    private static Store shared;

    final File root;
    private final Map<String, Current> currents = new ConcurrentHashMap<>();
    private final Map<String, Object> locks = new ConcurrentHashMap<>();
    /** The folder the app's own origin serves now: kept on disk until the next launch. */
    private volatile File servedHub;

    Store(File root) {
        this.root = root;
    }

    static synchronized Store shared(File filesDir) {
        if (shared == null) shared = new Store(new File(filesDir, "local-pages"));
        return shared;
    }

    // Names and paths

    static boolean isName(String name) {
        return name != null && NAME.matcher(name).matches();
    }

    /** The parts of a relative path, or null when it could leave its folder. */
    static String[] segments(String path) {
        if (path == null || path.isEmpty() || path.startsWith("/")) return null;
        String[] parts = path.split("/", -1);
        for (String part : parts) {
            if (part.isEmpty() || part.equals(".") || part.equals("..")) return null;
            if (part.contains("\\") || part.contains("\0")) return null;
        }
        return parts;
    }

    File folderOf(String name) {
        return new File(root, name);
    }

    // Reading

    Current current(String name) {
        if (!isName(name)) return null;
        Current known = currents.get(name);
        if (known != null) return known;
        File file = new File(folderOf(name), "current.json");
        if (!file.isFile()) return null;
        try {
            Current read = Current.fromJson(new JSONObject(new String(Files.readAllBytes(file.toPath()), StandardCharsets.UTF_8)));
            currents.put(name, read);
            return read;
        } catch (IOException | JSONException e) {
            return null;
        }
    }

    File dirOf(String name, Current current) {
        return new File(folderOf(name), current.folder);
    }

    List<String> names() {
        String[] found = root.list();
        List<String> names = new ArrayList<>();
        if (found == null) return names;
        Arrays.sort(found);
        for (String name : found) if (isName(name)) names.add(name);
        return names;
    }

    /** The file a page's path names in its current version, or null. */
    File file(String name, String path) {
        Current current = current(name);
        if (current == null) return null;
        String relative = (path == null || path.isEmpty() || path.equals("/")) ? current.entry : path.substring(1);
        String[] parts = segments(relative);
        if (parts == null) return null;
        File dir = dirOf(name, current);
        File file = dir;
        for (String part : parts) file = new File(file, part);
        try {
            if (!file.getCanonicalPath().startsWith(dir.getCanonicalPath() + File.separator)) return null;
        } catch (IOException e) {
            return null;
        }
        return file.isFile() ? file : null;
    }

    // The Hub

    void serveHub(File dir) {
        servedHub = dir;
    }

    boolean isServedHub(String name) {
        File served = servedHub;
        return served != null && served.getParentFile() != null && served.getParentFile().getName().equals(name);
    }

    // Installing

    /** The current version and whether it was downloaded now. One install per name at a time. */
    Object[] install(String name, String manifestUrl, Map<String, String> headers) throws PageException {
        Object lock = locks.computeIfAbsent(name, (key) -> new Object());
        synchronized (lock) {
            return run(name, manifestUrl, headers);
        }
    }

    private Object[] run(String name, String manifestUrl, Map<String, String> headers) throws PageException {
        URL base;
        try {
            base = new URL(manifestUrl);
        } catch (IOException e) {
            throw PageException.invalid("install needs an http(s) manifestUrl.");
        }
        Manifest manifest = manifest(fetch(base, headers), manifestUrl);
        Current current = current(name);
        if (current != null && current.version.equals(manifest.version) && dirOf(name, current).isDirectory()) {
            return new Object[] { current, false };
        }
        File pageDir = folderOf(name);
        File incoming = new File(pageDir, ".incoming-" + UUID.randomUUID());
        try {
            if (!incoming.mkdirs()) throw PageException.failed("Could not make " + incoming);
            download(manifest, base, headers, incoming);
            String folder = hash(manifest.version);
            File target = new File(pageDir, folder);
            if (target.exists()) delete(target);
            if (!incoming.renameTo(target)) throw PageException.failed("Could not move " + name + " into place.");
            Current made = new Current(manifest.version, manifest.entry, System.currentTimeMillis(), folder);
            File temp = new File(pageDir, "current.json.tmp");
            Files.write(temp.toPath(), made.toJson().toString().getBytes(StandardCharsets.UTF_8));
            Files.move(
                temp.toPath(),
                new File(pageDir, "current.json").toPath(),
                StandardCopyOption.ATOMIC_MOVE,
                StandardCopyOption.REPLACE_EXISTING
            );
            currents.put(name, made);
            prune(name);
            return new Object[] { made, true };
        } catch (PageException e) {
            delete(incoming);
            throw e;
        } catch (IOException | JSONException e) {
            delete(incoming);
            throw PageException.failed("Could not install " + name + ": " + e.getMessage());
        }
    }

    private static byte[] fetch(URL url, Map<String, String> headers) throws PageException {
        HttpURLConnection connection = null;
        try {
            connection = (HttpURLConnection) url.openConnection();
            connection.setConnectTimeout(30000);
            connection.setReadTimeout(60000);
            connection.setUseCaches(false);
            for (Map.Entry<String, String> header : headers.entrySet()) connection.setRequestProperty(header.getKey(), header.getValue());
            int status = connection.getResponseCode();
            if (status != 200) throw PageException.failed(url + " answered " + status + ".");
            try (InputStream in = connection.getInputStream()) {
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                byte[] buffer = new byte[64 * 1024];
                int read;
                while ((read = in.read(buffer)) != -1) out.write(buffer, 0, read);
                return out.toByteArray();
            }
        } catch (IOException e) {
            throw PageException.failed("Could not fetch " + url + ": " + e.getMessage());
        } finally {
            if (connection != null) connection.disconnect();
        }
    }

    private static Manifest manifest(byte[] body, String url) throws PageException {
        JSONObject json;
        try {
            json = new JSONObject(new String(body, StandardCharsets.UTF_8));
        } catch (JSONException e) {
            throw PageException.invalid("The manifest at " + url + " is not a JSON object.");
        }
        String version = json.optString("version", "");
        if (version.isEmpty()) throw PageException.invalid("The manifest has no version.");
        String entry = json.optString("entry", "");
        if (segments(entry) == null) throw PageException.invalid("The manifest's entry is not a relative path.");
        JSONArray list = json.optJSONArray("files");
        if (list == null) throw PageException.invalid("The manifest has no files.");
        List<FileEntry> files = new ArrayList<>();
        Set<String> seen = new HashSet<>();
        for (int i = 0; i < list.length(); i++) {
            JSONObject item = list.optJSONObject(i);
            String path = item == null ? null : item.optString("path", null);
            if (segments(path) == null) throw PageException.invalid("The manifest names a file outside its folder: " + path + ".");
            String sha = item.optString("sha256", "").toLowerCase();
            if (!SHA.matcher(sha).matches()) throw PageException.invalid(path + " has no sha256.");
            long size = item.optLong("size", -1);
            if (size < 0) throw PageException.invalid(path + " has no size.");
            if (!seen.add(path)) throw PageException.invalid("The manifest names " + path + " twice.");
            files.add(new FileEntry(path, sha, size));
        }
        if (!seen.contains(entry)) throw PageException.invalid("The manifest's entry " + entry + " is not one of its files.");
        return new Manifest(version, entry, files);
    }

    /** Fetches every file, six at a time, checks its size and SHA-256, and writes it under {@code dir}. */
    private static void download(Manifest manifest, URL base, Map<String, String> headers, File dir) throws PageException {
        ExecutorService pool = Executors.newFixedThreadPool(6);
        try {
            List<Future<Void>> pending = new ArrayList<>();
            for (FileEntry file : manifest.files) {
                pending.add(
                    pool.submit(() -> {
                        fetchFile(file, base, headers, dir);
                        return null;
                    })
                );
            }
            for (Future<Void> each : pending) {
                try {
                    each.get();
                } catch (ExecutionException e) {
                    if (e.getCause() instanceof PageException) throw (PageException) e.getCause();
                    throw PageException.failed(String.valueOf(e.getCause()));
                } catch (InterruptedException e) {
                    Thread.currentThread().interrupt();
                    throw PageException.failed("Interrupted.");
                }
            }
        } finally {
            pool.shutdownNow();
        }
    }

    private static void fetchFile(FileEntry file, URL base, Map<String, String> headers, File dir) throws PageException {
        URL url;
        try {
            URI relative = new URI(null, null, file.path, null);
            url = base.toURI().resolve(relative).toURL();
        } catch (Exception e) {
            throw PageException.invalid(file.path + " is not a URL path.");
        }
        byte[] data = fetch(url, headers);
        if (data.length != file.size) throw PageException.corrupt(file.path + " is " + data.length + " bytes, not " + file.size + ".");
        if (!hex(sha256(data)).equals(file.sha256)) throw PageException.corrupt(file.path + " does not match its sha256.");
        File target = dir;
        for (String part : file.path.split("/")) target = new File(target, part);
        File parent = target.getParentFile();
        if (parent != null && !parent.isDirectory() && !parent.mkdirs()) throw PageException.failed("Could not make " + parent);
        try (OutputStream out = new FileOutputStream(target)) {
            out.write(data);
        } catch (IOException e) {
            throw PageException.failed("Could not write " + file.path + ": " + e.getMessage());
        }
    }

    private static byte[] sha256(byte[] data) {
        try {
            return MessageDigest.getInstance("SHA-256").digest(data);
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    static String hex(byte[] bytes) {
        StringBuilder out = new StringBuilder();
        for (byte b : bytes) out.append(String.format("%02x", b));
        return out.toString();
    }

    static String hash(String version) {
        return hex(sha256(version.getBytes(StandardCharsets.UTF_8))).substring(0, 32);
    }

    // Removing

    void remove(String name) throws PageException {
        if (!isName(name)) throw PageException.invalid(name + " is not a page name.");
        if (current(name) == null) throw PageException.notFound(name);
        if (isServedHub(name)) throw PageException.invalid(name + " is the Hub the app serves now: reset the Hub first.");
        currents.remove(name);
        delete(folderOf(name));
    }

    /** Deletes every folder of a page but its current version and the Hub being served. */
    void prune(String name) {
        Current current = current(name);
        if (current == null) return;
        File pageDir = folderOf(name);
        File served = servedHub;
        String[] found = pageDir.list();
        if (found == null) return;
        for (String item : found) {
            if (item.equals("current.json") || item.equals(current.folder)) continue;
            File each = new File(pageDir, item);
            if (served != null && each.getAbsolutePath().equals(served.getAbsolutePath())) continue;
            delete(each);
        }
    }

    /** At launch: nothing is installing, and nothing is served yet. */
    void pruneAll() {
        for (String name : names()) {
            if (current(name) == null) delete(folderOf(name));
            else prune(name);
        }
    }

    static void delete(File file) {
        File[] children = file.listFiles();
        if (children != null) for (File child : children) delete(child);
        file.delete();
    }
}
