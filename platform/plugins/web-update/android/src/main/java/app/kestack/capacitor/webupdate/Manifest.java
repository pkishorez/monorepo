package app.kestack.capacitor.webupdate;

import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.Iterator;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;
import org.json.JSONArray;
import org.json.JSONObject;

final class Manifest {

    static final String FILE = "__manifest.json";

    private static final Pattern NAME = Pattern.compile("^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$");

    static final class Entry {

        final String path;
        final String sha256;
        final long bytes;

        Entry(String path, String sha256, long bytes) {
            this.path = path;
            this.sha256 = sha256;
            this.bytes = bytes;
        }
    }

    final String version;
    final String builtAt;
    final String entry;
    final List<Entry> files = new ArrayList<>();
    final Map<String, String> plugins = new HashMap<>();
    final byte[] raw;

    Manifest(byte[] raw) throws WebUpdateException {
        this.raw = raw;
        try {
            JSONObject json = new JSONObject(new String(raw, StandardCharsets.UTF_8));
            version = json.getString("version");
            builtAt = json.getString("builtAt");
            entry = json.getString("entry");
            JSONArray list = json.getJSONArray("files");
            for (int at = 0; at < list.length(); at++) {
                JSONObject item = list.getJSONObject(at);
                files.add(new Entry(item.getString("path"), item.getString("sha256").toLowerCase(), item.getLong("bytes")));
            }
            JSONObject needed = json.optJSONObject("plugins");
            if (needed != null) {
                Iterator<String> names = needed.keys();
                while (names.hasNext()) {
                    String name = names.next();
                    plugins.put(name, needed.optString(name));
                }
            }
        } catch (Exception error) {
            throw new WebUpdateException("The website's manifest cannot be read.");
        }
        if (!NAME.matcher(version).matches() || !isPath(entry)) {
            throw new WebUpdateException("The website's manifest cannot be read.");
        }
        boolean opens = false;
        for (Entry file : files) {
            if (!isPath(file.path)) throw new WebUpdateException("The website's manifest names a file it cannot hold.");
            if (file.path.equals(entry)) opens = true;
        }
        if (!opens) throw new WebUpdateException("The website's manifest opens a file it does not list.");
    }

    static boolean isPath(String path) {
        if (!path.startsWith("/") || path.length() == 1) return false;
        for (String part : path.substring(1).split("/", -1)) {
            if (part.isEmpty() || part.equals(".") || part.equals("..") || part.contains("\\") || part.contains("\0")) return false;
        }
        return true;
    }

    static boolean fits(Map<String, String> carried, Map<String, String> needed) {
        for (Map.Entry<String, String> plugin : needed.entrySet()) {
            String has = carried.get(plugin.getKey());
            if (has == null) continue;
            int[] app = parts(has);
            int[] site = parts(plugin.getValue());
            if (app == null || site == null) {
                if (!has.equals(plugin.getValue())) return false;
                continue;
            }
            if (app[0] != site[0] || app[1] < site[1]) return false;
        }
        return true;
    }

    private static int[] parts(String version) {
        String[] pieces = version.split("\\.", -1);
        if (pieces.length < 3) return null;
        try {
            return new int[] { Integer.parseInt(pieces[0]), Integer.parseInt(pieces[1]) };
        } catch (NumberFormatException error) {
            return null;
        }
    }
}
