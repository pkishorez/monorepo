package app.kestack.capacitor.downloads;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "KestackDownloads")
public class DownloadsPlugin extends Plugin {

    private interface Work {
        void run() throws Refusal;
    }

    private Downloads downloads;

    @Override
    public void load() {
        downloads = Downloads.shared(getContext());
        downloads.onList((list) -> notifyListeners("list", new JSObject().put("downloads", list)));
    }

    @Override
    protected void handleOnResume() {
        downloads.carryOn();
    }

    @Override
    protected void handleOnDestroy() {
        downloads.onList(null);
    }

    @PluginMethod
    public void start(PluginCall call) {
        String id = call.getString("id");
        String url = call.getString("url");
        if (id == null || url == null) {
            call.reject("A download needs an id and a url.", "Failed");
            return;
        }
        answer(call, () -> downloads.start(id, url, call.getString("title", id), call.getString("sha256")));
    }

    @PluginMethod
    public void pause(PluginCall call) {
        answer(call, () -> downloads.pause(call.getString("id", "")));
    }

    @PluginMethod
    public void resume(PluginCall call) {
        answer(call, () -> downloads.resume(call.getString("id", "")));
    }

    @PluginMethod
    public void remove(PluginCall call) {
        answer(call, () -> downloads.remove(call.getString("id", "")));
    }

    @PluginMethod
    public void list(PluginCall call) {
        call.resolve(new JSObject().put("downloads", downloads.list()));
    }

    @PluginMethod
    public void url(PluginCall call) {
        try {
            String path = downloads.file(call.getString("id", "")).getAbsolutePath();
            call.resolve(new JSObject().put("url", getBridge().getLocalUrl() + "/_capacitor_file_" + path));
        } catch (Refusal refusal) {
            call.reject(refusal.getMessage(), refusal.code);
        }
    }

    private void answer(PluginCall call, Work work) {
        try {
            work.run();
            call.resolve();
        } catch (Refusal refusal) {
            call.reject(refusal.getMessage(), refusal.code);
        }
    }
}
