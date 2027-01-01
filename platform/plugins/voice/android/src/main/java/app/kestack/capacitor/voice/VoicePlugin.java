package app.kestack.capacitor.voice;

import android.Manifest;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.File;
import java.io.IOException;
import java.io.RandomAccessFile;
import java.util.UUID;

@CapacitorPlugin(
    name = "KestackVoice",
    permissions = {
        @Permission(alias = "microphone", strings = { Manifest.permission.RECORD_AUDIO }),
        @Permission(alias = "notification", strings = { Manifest.permission.POST_NOTIFICATIONS })
    }
)
public class VoicePlugin extends Plugin {

    private static final int MOST_AT_ONCE = 480000;

    private interface Work {
        void run() throws Exception;
    }

    private File file(PluginCall call) throws IOException {
        File folder = new File(getContext().getNoBackupFilesDir(), "kestack-voice");
        if (!folder.isDirectory() && !folder.mkdirs()) throw new IOException("There is no room for a recording.");
        return new File(folder, UUID.fromString(call.getString("id", "")) + ".pcm");
    }

    private void answer(PluginCall call, Work work) {
        try {
            work.run();
        } catch (Exception error) {
            call.reject(error.getMessage(), "Failed", error);
        }
    }

    @PluginMethod
    public void start(PluginCall call) {
        if (getPermissionState("microphone") == PermissionState.GRANTED) granted(call);
        else requestPermissionForAliases(new String[] { "microphone", "notification" }, call, "granted");
    }

    @PermissionCallback
    private void granted(PluginCall call) {
        if (getPermissionState("microphone") != PermissionState.GRANTED) {
            call.reject("The microphone is not allowed.", "Refused");
            return;
        }
        answer(call, () -> RecordingService.start(getContext(), file(call), call));
    }

    @PluginMethod
    public void pause(PluginCall call) {
        answer(call, () -> {
            RecordingService.pause();
            call.resolve();
        });
    }

    @PluginMethod
    public void resume(PluginCall call) {
        answer(call, () -> {
            RecordingService.resume();
            call.resolve();
        });
    }

    @PluginMethod
    public void stop(PluginCall call) {
        answer(call, () -> {
            RecordingService.stop();
            call.resolve();
        });
    }

    @PluginMethod
    public void status(PluginCall call) {
        answer(call, () -> call.resolve(RecordingService.status(file(call))));
    }

    @PluginMethod
    public void read(PluginCall call) {
        answer(call, () -> {
            int start = call.getInt("start", -1);
            int length = call.getInt("length", 0);
            if (start < 0 || length < 1 || length > MOST_AT_ONCE) throw new IOException("There is no such sound.");
            byte[] data = new byte[length * 2];
            try (RandomAccessFile sound = new RandomAccessFile(file(call), "r")) {
                sound.seek(start * 2L);
                sound.readFully(data);
            }
            call.resolve(new JSObject().put("data", Base64.encodeToString(data, Base64.NO_WRAP)));
        });
    }

    @PluginMethod
    public void remove(PluginCall call) {
        answer(call, () -> {
            File sound = file(call);
            if (RecordingService.isRecording(sound)) {
                call.reject("Stop the recording first.", "Busy");
                return;
            }
            if (sound.exists() && !sound.delete()) throw new IOException("The recording could not be deleted.");
            call.resolve();
        });
    }
}
