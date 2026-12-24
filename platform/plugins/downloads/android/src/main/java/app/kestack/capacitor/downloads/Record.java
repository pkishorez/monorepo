package app.kestack.capacitor.downloads;

import com.getcapacitor.JSObject;
import org.json.JSONException;
import org.json.JSONObject;

final class Record {

    static final String DOWNLOADING = "Downloading";
    static final String PAUSED = "Paused";
    static final String DONE = "Done";
    static final String FAILED = "Failed";

    final String id;
    final long startedAt;
    String url;
    String title;
    String sha256;
    String state = DOWNLOADING;
    long done;
    long total = -1;
    String why;
    String edition;
    String file;

    Record(String id, long startedAt) {
        this.id = id;
        this.startedAt = startedAt;
    }

    boolean isWanted() {
        return DOWNLOADING.equals(state);
    }

    JSObject shown() {
        JSObject json = new JSObject();
        json.put("id", id);
        json.put("url", url);
        json.put("title", title);
        json.put("state", state);
        json.put("done", done);
        json.put("total", total < 0 ? JSONObject.NULL : (Object) total);
        json.put("why", why == null ? JSONObject.NULL : why);
        return json;
    }

    String saved() {
        JSObject json = shown();
        json.put("startedAt", startedAt);
        json.put("sha256", sha256);
        json.put("edition", edition);
        json.put("file", file);
        return json.toString();
    }

    static Record read(String text) {
        try {
            JSONObject json = new JSONObject(text);
            Record record = new Record(json.getString("id"), json.getLong("startedAt"));
            record.url = json.getString("url");
            record.title = json.getString("title");
            record.state = json.getString("state");
            record.done = json.getLong("done");
            record.total = json.isNull("total") ? -1 : json.getLong("total");
            record.why = textIn(json, "why");
            record.sha256 = textIn(json, "sha256");
            record.edition = textIn(json, "edition");
            record.file = textIn(json, "file");
            return record;
        } catch (JSONException e) {
            return null;
        }
    }

    private static String textIn(JSONObject json, String name) {
        return json.isNull(name) ? null : json.optString(name, null);
    }
}
