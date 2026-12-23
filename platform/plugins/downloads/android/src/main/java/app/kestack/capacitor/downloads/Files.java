package app.kestack.capacitor.downloads;

import android.net.Uri;
import android.webkit.MimeTypeMap;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Locale;

final class Files {

    private Files() {}

    static String hash(String text) {
        return hex(sha256().digest(text.getBytes(StandardCharsets.UTF_8)));
    }

    static String hash(File file) throws IOException {
        MessageDigest digest = sha256();
        byte[] part = new byte[1 << 16];
        try (InputStream in = new FileInputStream(file)) {
            for (int size = in.read(part); size >= 0; size = in.read(part)) digest.update(part, 0, size);
        }
        return hex(digest.digest());
    }

    static String endingOf(String url, String type) {
        String path = Uri.parse(url).getPath();
        String name = path == null ? "" : path.substring(path.lastIndexOf('/') + 1);
        String written = name.contains(".") ? name.substring(name.lastIndexOf('.') + 1) : "";
        if (written.matches("[A-Za-z0-9]{1,8}")) return written.toLowerCase(Locale.ROOT);
        String mime = type == null ? null : type.split(";")[0].trim();
        String known = MimeTypeMap.getSingleton().getExtensionFromMimeType(mime);
        return known == null ? "bin" : known;
    }

    static String withoutQuery(String url) {
        return Uri.parse(url).buildUpon().clearQuery().build().toString();
    }

    private static MessageDigest sha256() {
        try {
            return MessageDigest.getInstance("SHA-256");
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    private static String hex(byte[] bytes) {
        StringBuilder text = new StringBuilder();
        for (byte one : bytes) text.append(String.format(Locale.ROOT, "%02x", one));
        return text.toString();
    }
}
