package app.kestack.capacitor.sharetarget;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.UUID;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Text another app sends with ACTION_SEND, kept in the app's preferences
 * until the page says it took it. The app's manifest lists the SEND
 * intent filter on its main activity.
 */
@CapacitorPlugin(name = "ShareTarget")
public class ShareTargetPlugin extends Plugin {

    private static final String PREFERENCES = "kestack.share-target";
    private static final String KEY = "shares";

    @Override
    public void load() {
        Intent intent = getActivity().getIntent();
        if (receive(intent)) getActivity().setIntent(new Intent(Intent.ACTION_MAIN));
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        receive(intent);
    }

    @PluginMethod
    public void waiting(PluginCall call) {
        JSObject result = new JSObject();
        JSArray shares = new JSArray();
        for (Object share : toArray(all())) shares.put(share);
        result.put("shares", shares);
        call.resolve(result);
    }

    @PluginMethod
    public void taken(PluginCall call) {
        String id = call.getString("id");
        if (id == null) {
            call.reject("An id is needed", "Failed");
            return;
        }
        JSONArray kept = new JSONArray();
        JSONArray shares = all();
        for (int at = 0; at < shares.length(); at++) {
            JSONObject share = shares.optJSONObject(at);
            if (share != null && !id.equals(share.optString("id"))) kept.put(share);
        }
        save(kept);
        call.resolve();
    }

    private boolean receive(Intent intent) {
        if (intent == null || !Intent.ACTION_SEND.equals(intent.getAction())) return false;
        String text = intent.getStringExtra(Intent.EXTRA_TEXT);
        if (text == null || text.trim().isEmpty()) return false;
        try {
            JSONObject share = new JSONObject();
            share.put("id", UUID.randomUUID().toString());
            share.put("text", text);
            share.put("at", System.currentTimeMillis());
            JSONArray shares = all();
            shares.put(share);
            save(shares);
            notifyListeners("received", JSObject.fromJSONObject(share));
        } catch (JSONException ignored) {
            return false;
        }
        return true;
    }

    private SharedPreferences preferences() {
        return getContext().getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE);
    }

    private JSONArray all() {
        try {
            return new JSONArray(preferences().getString(KEY, "[]"));
        } catch (JSONException broken) {
            return new JSONArray();
        }
    }

    private void save(JSONArray shares) {
        preferences().edit().putString(KEY, shares.toString()).commit();
    }

    private static Object[] toArray(JSONArray shares) {
        Object[] out = new Object[shares.length()];
        for (int at = 0; at < shares.length(); at++) {
            try {
                out[at] = JSObject.fromJSONObject(shares.getJSONObject(at));
            } catch (JSONException broken) {
                out[at] = new JSObject();
            }
        }
        return out;
    }
}
