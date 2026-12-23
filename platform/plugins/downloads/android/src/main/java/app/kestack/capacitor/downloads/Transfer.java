package app.kestack.capacitor.downloads;

import android.content.Context;
import android.net.ConnectivityManager;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.io.RandomAccessFile;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.ConcurrentHashMap;

final class Transfer implements Runnable {

    private static final int MOST_TRIES = 5;
    private static final int TIMEOUT = 30_000;
    private static final ConcurrentHashMap<String, Object> LOCKS = new ConcurrentHashMap<>();

    final Record record;
    private final Context context;
    private final Downloads downloads;
    private volatile HttpURLConnection connection;
    private volatile boolean isStopped;

    Transfer(Context context, Downloads downloads, Record record) {
        this.context = context;
        this.downloads = downloads;
        this.record = record;
    }

    @Override
    public void run() {
        synchronized (LOCKS.computeIfAbsent(record.id, (key) -> new Object())) {
            try {
                carryOn(downloads.partOf(record.id));
            } catch (RuntimeException e) {
                downloads.failed(record, e.toString());
            } finally {
                downloads.ended(this);
            }
        }
    }

    void stop() {
        isStopped = true;
        HttpURLConnection open = connection;
        if (open != null) new Thread(open::disconnect).start();
    }

    private void carryOn(File part) {
        int tries = 0;
        while (goesOn()) {
            long before = part.length();
            try {
                transfer(part);
                return;
            } catch (IOException e) {
                if (!goesOn() || !hasNetwork()) return;
                tries = part.length() > before ? 1 : tries + 1;
                if (tries > MOST_TRIES) {
                    downloads.failed(record, e.getMessage() == null ? e.toString() : e.getMessage());
                    return;
                }
                if (!waited(1000L << (tries - 1))) return;
            }
        }
    }

    private void transfer(File part) throws IOException {
        long at = part.length();
        if (at > 0 && at == record.total) {
            finish(part, null);
            return;
        }
        HttpURLConnection open = (HttpURLConnection) new URL(record.url).openConnection();
        connection = open;
        try {
            open.setConnectTimeout(TIMEOUT);
            open.setReadTimeout(TIMEOUT);
            open.setUseCaches(false);
            open.setRequestProperty("Accept-Encoding", "identity");
            if (at > 0) {
                open.setRequestProperty("Range", "bytes=" + at + "-");
                if (record.edition != null) open.setRequestProperty("If-Range", record.edition);
            }
            int status = open.getResponseCode();
            if (status == 416 && at > 0) {
                part.delete();
                throw new IOException("The file changed on the server.");
            }
            if (status < 200 || status >= 300) {
                if (goesOn()) downloads.failed(record, "HTTP " + status);
                return;
            }
            if (status != 206) at = 0;
            long length = open.getContentLengthLong();
            downloads.began(record, at, length < 0 ? -1 : at + length, editionOf(open));
            save(open.getInputStream(), part, at);
            if (goesOn()) finish(part, open.getContentType());
        } finally {
            connection = null;
            open.disconnect();
        }
    }

    private void save(InputStream in, File part, long from) throws IOException {
        long at = from;
        byte[] bytes = new byte[1 << 16];
        try (RandomAccessFile out = new RandomAccessFile(part, "rw")) {
            out.setLength(at);
            out.seek(at);
            for (int size = in.read(bytes); size >= 0; size = in.read(bytes)) {
                if (!goesOn()) return;
                out.write(bytes, 0, size);
                at += size;
                downloads.progressed(record, at);
            }
        }
        if (record.total >= 0 && at < record.total) throw new IOException("The connection was cut.");
    }

    private void finish(File part, String type) throws IOException {
        if (record.sha256 != null && !record.sha256.equals(Files.hash(part))) {
            part.delete();
            downloads.began(record, 0, -1, null);
            downloads.failed(record, "The file is not the one that was expected.");
            return;
        }
        downloads.finished(record, Files.endingOf(record.url, type));
    }

    private boolean goesOn() {
        return !isStopped && downloads.isWanted(record);
    }

    private boolean hasNetwork() {
        ConnectivityManager manager = context.getSystemService(ConnectivityManager.class);
        return manager != null && manager.getActiveNetwork() != null;
    }

    private boolean waited(long milliseconds) {
        try {
            Thread.sleep(milliseconds);
            return true;
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return false;
        }
    }

    private static String editionOf(HttpURLConnection open) {
        String etag = open.getHeaderField("ETag");
        return etag != null && !etag.startsWith("W/") ? etag : open.getHeaderField("Last-Modified");
    }
}
