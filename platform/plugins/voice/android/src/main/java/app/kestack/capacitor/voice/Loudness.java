package app.kestack.capacitor.voice;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import java.util.ArrayDeque;

final class Loudness {

    private static final int BLOCK = 800;
    private static final int MOST = 40;

    private final ArrayDeque<Double> peaks = new ArrayDeque<>();
    private long frames;
    private long blocks;
    private int peak;
    private int filled;

    synchronized void add(byte[] sound, int count) {
        frames += count / 2;
        for (int i = 1; i < count; i += 2) {
            peak = Math.max(peak, Math.abs((sound[i] << 8) | (sound[i - 1] & 255)));
            if (++filled < BLOCK) continue;
            peaks.addLast(peak / 32768.0);
            blocks++;
            peak = 0;
            filled = 0;
            if (peaks.size() > MOST) peaks.removeFirst();
        }
    }

    synchronized JSObject status(String state) {
        return status(frames, state, blocks - peaks.size(), new JSArray(peaks));
    }

    static JSObject status(long frames, String state, long from, JSArray peaks) {
        return new JSObject()
            .put("frames", frames)
            .put("state", state)
            .put("wave", new JSObject().put("from", from).put("peaks", peaks));
    }
}
