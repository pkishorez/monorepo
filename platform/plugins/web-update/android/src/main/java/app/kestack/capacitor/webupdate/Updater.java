package app.kestack.capacitor.webupdate;

import com.getcapacitor.JSObject;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

final class Updater {

    interface Host {
        Manifest running() throws WebUpdateException;
        void persist(File folder);
        void say(JSObject status);
    }

    final File folder;
    private final URL site;
    private final Map<String, String> carried;
    private final Host host;
    private final ExecutorService work = Executors.newSingleThreadExecutor();
    private JSObject status = state("Idle");
    private File ready;

    Updater(File folder, URL site, Map<String, String> carried, Host host) {
        this.folder = folder;
        this.site = site;
        this.carried = carried;
        this.host = host;
    }

    static JSObject state(String state) {
        JSObject status = new JSObject();
        status.put("state", state);
        return status;
    }

    private static JSObject state(String state, String version) {
        JSObject status = state(state);
        status.put("version", version);
        return status;
    }

    synchronized JSObject status() {
        return status;
    }

    private synchronized void say(JSObject next) {
        status = next;
        host.say(next);
    }

    void keepOnly(String name) {
        File[] found = folder.listFiles();
        if (found == null) return;
        for (File item : found) {
            if (!item.getName().equals(name)) remove(item);
        }
    }

    synchronized File takeReady() throws WebUpdateException {
        if (ready == null) throw new WebUpdateException("No new version is downloaded.");
        File taken = ready;
        ready = null;
        say(state("Idle"));
        return taken;
    }

    synchronized JSObject check() throws WebUpdateException {
        if ("Downloading".equals(status.getString("state"))) {
            return state("Downloading", status.getString("version"));
        }
        if (site == null) throw new WebUpdateException("The app names no website to update from.");
        JSObject before = status;
        say(state("Checking"));
        Manifest manifest;
        try {
            manifest = new Manifest(fetch(new URL(site, "/" + Manifest.FILE)));
        } catch (Exception error) {
            say(before);
            throw new WebUpdateException("The website could not be reached.");
        }
        String version = manifest.version;
        String running = null;
        try {
            running = host.running().version;
        } catch (WebUpdateException ignored) {}
        if (version.equals(running)) {
            say(state("Idle"));
            return state("Latest");
        }
        if (!Manifest.fits(carried, manifest.plugins)) {
            say(state("NeedsNewerApp", version));
            return state("NeedsNewerApp", version);
        }
        if (ready != null && ready.getName().equals(version)) {
            say(state("Downloaded", version));
            return state("Downloaded", version);
        }
        progress(version, 0, manifest.files.size());
        work.execute(() -> download(manifest));
        return state("Downloading", version);
    }

    private void progress(String version, int done, int total) {
        JSObject status = state("Downloading", version);
        status.put("done", done);
        status.put("total", total);
        say(status);
    }

    private void download(Manifest manifest) {
        String version = manifest.version;
        File into = new File(folder, version + ".incoming");
        File target = new File(folder, version);
        int total = manifest.files.size();
        ExecutorService files = Executors.newFixedThreadPool(6);
        try {
            remove(into);
            List<Future<?>> saving = new ArrayList<>();
            for (Manifest.Entry file : manifest.files) {
                saving.add(files.submit(() -> {
                    save(file, into);
                    return null;
                }));
            }
            int done = 0;
            for (Future<?> each : saving) {
                each.get();
                progress(version, ++done, total);
            }
            write(new File(into, Manifest.FILE), manifest.raw);
            Files.copy(place(manifest.entry, into).toPath(), new File(into, "index.html").toPath(), StandardCopyOption.REPLACE_EXISTING);
            remove(target);
            if (!into.renameTo(target)) throw new IOException("The new version could not be kept.");
            host.persist(target);
            synchronized (this) {
                ready = target;
            }
            say(state("Downloaded", version));
        } catch (Exception error) {
            remove(into);
            Throwable cause = error.getCause() instanceof WebUpdateException ? error.getCause() : error;
            JSObject failed = state("Failed");
            failed.put(
                "why",
                cause instanceof WebUpdateException ? cause.getMessage() : "The new version stopped downloading."
            );
            say(failed);
        } finally {
            files.shutdownNow();
        }
    }

    private void save(Manifest.Entry file, File into) throws Exception {
        byte[] data = fetch(new URL(site, file.path));
        String sha = hex(MessageDigest.getInstance("SHA-256").digest(data));
        if (data.length != file.bytes || !sha.equals(file.sha256)) {
            throw new WebUpdateException(file.path + " is not the file the manifest names.");
        }
        write(place(file.path, into), data);
    }

    static File place(String path, File folder) {
        return new File(folder, path.substring(1));
    }

    private static void write(File file, byte[] data) throws IOException {
        File parent = file.getParentFile();
        if (parent != null && !parent.isDirectory() && !parent.mkdirs()) {
            throw new IOException("Could not make " + parent);
        }
        try (FileOutputStream out = new FileOutputStream(file)) {
            out.write(data);
        }
    }

    private static byte[] fetch(URL url) throws IOException, WebUpdateException {
        HttpURLConnection connection = (HttpURLConnection) url.openConnection();
        connection.setUseCaches(false);
        connection.setConnectTimeout(60000);
        connection.setReadTimeout(60000);
        try {
            int code = connection.getResponseCode();
            if (code != 200) throw new WebUpdateException(url + " answered " + code + ".");
            try (InputStream in = connection.getInputStream()) {
                return read(in);
            }
        } finally {
            connection.disconnect();
        }
    }

    static byte[] read(InputStream in) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buffer = new byte[16384];
        int count;
        while ((count = in.read(buffer)) != -1) out.write(buffer, 0, count);
        return out.toByteArray();
    }

    private static String hex(byte[] digest) {
        StringBuilder text = new StringBuilder();
        for (byte each : digest) text.append(String.format("%02x", each));
        return text.toString();
    }

    static void remove(File file) {
        File[] inside = file.listFiles();
        if (inside != null) for (File each : inside) remove(each);
        file.delete();
    }
}
