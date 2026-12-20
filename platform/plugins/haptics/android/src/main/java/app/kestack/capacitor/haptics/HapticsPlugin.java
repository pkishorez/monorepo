package app.kestack.capacitor.haptics;

import android.content.Context;
import android.os.Build;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONException;

/**
 * Plays a run of taps as crisp clicks: the vibrator's CLICK primitive where the
 * phone has it, and short pulses of set strength where it does not.
 */
@CapacitorPlugin(name = "KestackHaptics")
public class HapticsPlugin extends Plugin {

    private static final int PULSE_MS = 12;

    private static final class Tap {
        final int at;
        final float intensity;

        Tap(int at, float intensity) {
            this.at = at;
            this.intensity = intensity;
        }
    }

    @PluginMethod
    public void play(PluginCall call) {
        List<Tap> taps = new ArrayList<>();
        JSArray given = call.getArray("taps", new JSArray());
        try {
            for (int index = 0; index < given.length(); index++) {
                JSObject tap = JSObject.fromJSONObject(given.getJSONObject(index));
                taps.add(new Tap(tap.getInteger("at", 0), (float) tap.optDouble("intensity", 1)));
            }
        } catch (JSONException error) {
            call.reject(error.getMessage());
            return;
        }
        Vibrator vibrator = vibrator();
        if (vibrator == null || !vibrator.hasVibrator() || taps.isEmpty()) {
            call.resolve();
            return;
        }
        vibrator.vibrate(clicks(vibrator, taps));
        call.resolve();
    }

    private Vibrator vibrator() {
        Context context = getContext();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            VibratorManager manager = (VibratorManager) context.getSystemService(Context.VIBRATOR_MANAGER_SERVICE);
            return manager == null ? null : manager.getDefaultVibrator();
        }
        return (Vibrator) context.getSystemService(Context.VIBRATOR_SERVICE);
    }

    private static VibrationEffect clicks(Vibrator vibrator, List<Tap> taps) {
        if (
            Build.VERSION.SDK_INT >= Build.VERSION_CODES.R &&
            vibrator.areAllPrimitivesSupported(VibrationEffect.Composition.PRIMITIVE_CLICK)
        ) {
            int length = clickLength(vibrator);
            VibrationEffect.Composition composition = VibrationEffect.startComposition();
            int ends = 0;
            for (Tap tap : taps) {
                int wait = Math.max(0, tap.at - ends);
                composition.addPrimitive(VibrationEffect.Composition.PRIMITIVE_CLICK, clamp(tap.intensity), wait);
                ends = Math.max(ends, tap.at) + length;
            }
            return composition.compose();
        }
        long[] timings = new long[taps.size() * 2];
        int[] amplitudes = new int[taps.size() * 2];
        int ends = 0;
        for (int index = 0; index < taps.size(); index++) {
            Tap tap = taps.get(index);
            timings[index * 2] = Math.max(0, tap.at - ends);
            timings[index * 2 + 1] = PULSE_MS;
            amplitudes[index * 2 + 1] = Math.max(1, Math.round(clamp(tap.intensity) * 255));
            ends = Math.max(ends, tap.at) + PULSE_MS;
        }
        return vibrator.hasAmplitudeControl()
            ? VibrationEffect.createWaveform(timings, amplitudes, -1)
            : VibrationEffect.createWaveform(timings, -1);
    }

    private static int clickLength(Vibrator vibrator) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            int[] lengths = vibrator.getPrimitiveDurations(VibrationEffect.Composition.PRIMITIVE_CLICK);
            if (lengths.length > 0 && lengths[0] > 0) return lengths[0];
        }
        return PULSE_MS;
    }

    private static float clamp(float value) {
        return Math.min(1f, Math.max(0f, value));
    }
}
