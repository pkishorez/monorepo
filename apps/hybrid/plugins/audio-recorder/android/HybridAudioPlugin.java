package app.kishore.hybrid;

import android.Manifest;
import android.util.Base64;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.File;
import java.io.RandomAccessFile;
import java.util.UUID;

@CapacitorPlugin(name="HybridAudio", permissions={
    @Permission(alias="mic", strings={Manifest.permission.RECORD_AUDIO})
})
public class HybridAudioPlugin extends Plugin {
    private File file(PluginCall call) {
        return new File(getContext().getNoBackupFilesDir(), UUID.fromString(call.getString("id")) + ".pcm");
    }

    @PluginMethod public void start(PluginCall call) {
        if (getPermissionState("mic") == PermissionState.GRANTED) granted(call);
        else requestPermissionForAlias("mic", call, "granted");
    }

    @PermissionCallback private void granted(PluginCall call) {
        if (getPermissionState("mic") != PermissionState.GRANTED) {
            call.reject("Microphone permission denied");
            return;
        }
        try {
            RecordingService.start(getContext(), file(call), call);
        } catch (Exception error) { call.reject(error.getMessage(), error); }
    }

    @PluginMethod public void pause(PluginCall call) { RecordingService.control("pause",call); }
    @PluginMethod public void resume(PluginCall call) { RecordingService.control("resume",call); }
    @PluginMethod public void stop(PluginCall call) { RecordingService.control("stop",call); }

    @PluginMethod public void status(PluginCall call) {
        try { call.resolve(RecordingService.status(file(call))); }
        catch (Exception e) { call.reject("Cannot read recording",e); }
    }

    @PluginMethod public void read(PluginCall call) {
        try (RandomAccessFile audio=new RandomAccessFile(file(call),"r")) {
            int frames=call.getInt("length",0);
            if (frames<1 || frames>480000) throw new IllegalArgumentException("Invalid range");
            byte[] data=new byte[frames*2];
            audio.seek(call.getInt("start",0)*2L);
            audio.readFully(data);
            JSObject result=new JSObject();
            result.put("data",Base64.encodeToString(data,Base64.NO_WRAP));
            call.resolve(result);
        } catch (Exception e) { call.reject("Cannot load audio",e); }
    }

    @PluginMethod public void remove(PluginCall call) {
        try {
            File audio=file(call);
            if (RecordingService.isActive(audio) || (audio.exists() && !audio.delete())) call.reject("Cannot delete recording");
            else call.resolve();
        } catch (Exception e) { call.reject("Cannot delete recording",e); }
    }
}
