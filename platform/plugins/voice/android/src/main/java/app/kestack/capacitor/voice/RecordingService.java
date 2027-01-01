package app.kestack.capacitor.voice;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.media.AudioFormat;
import android.media.AudioRecord;
import android.media.MediaRecorder;
import android.os.Handler;
import android.os.IBinder;
import android.util.Log;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PluginCall;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;

public final class RecordingService extends Service {

    private static final int RATE = 16000;
    private static final int SYNC_EVERY = RATE * 4;
    private static final int NOTIFICATION = 51;
    private static final String CHANNEL = "kestack-voice";
    private static final String FILE = "file";
    private static final String STOP = "stop";

    private static RecordingService current;
    private static PluginCall pending;

    private final Loudness loudness = new Loudness();
    private File file;
    private AudioRecord microphone;
    private Thread writer;
    private volatile boolean isRunning;
    private volatile boolean isPaused;

    static synchronized void start(Context context, File file, PluginCall call) {
        if (pending != null || current != null) {
            call.reject("Something else is being recorded.", "Busy");
            return;
        }
        pending = call;
        try {
            context.startForegroundService(
                new Intent(context, RecordingService.class).putExtra(FILE, file.getAbsolutePath())
            );
        } catch (RuntimeException error) {
            pending = null;
            throw error;
        }
    }

    static synchronized boolean isRecording(File file) {
        return current != null && file.equals(current.file);
    }

    static synchronized JSObject status(File file) {
        return isRecording(file)
            ? current.loudness.status(current.isPaused ? "Paused" : "Recording")
            : Loudness.status(file.length() / 2, "Stopped", 0, new JSArray());
    }

    static synchronized void pause() throws IOException {
        RecordingService service = active();
        synchronized (service) {
            service.isPaused = true;
            service.microphone.stop();
        }
    }

    static synchronized void resume() throws IOException {
        RecordingService service = active();
        synchronized (service) {
            service.microphone.startRecording();
            service.isPaused = false;
            service.notifyAll();
        }
    }

    static synchronized void stop() {
        if (current != null) current.finish();
    }

    private static RecordingService active() throws IOException {
        if (current == null) throw new IOException("This recording has ended.");
        return current;
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        synchronized (RecordingService.class) {
            if (STOP.equals(intent.getAction())) {
                finish();
                return START_NOT_STICKY;
            }
            PluginCall call = pending;
            pending = null;
            if (call == null) {
                stopSelf();
                return START_NOT_STICKY;
            }
            try {
                startForeground(NOTIFICATION, notification());
                record(new File(intent.getStringExtra(FILE)));
                call.resolve();
            } catch (Exception error) {
                finish();
                call.reject("The microphone could not start.", "Failed", error);
            }
        }
        return START_NOT_STICKY;
    }

    private Notification notification() {
        getSystemService(NotificationManager.class).createNotificationChannel(
            new NotificationChannel(CHANNEL, "Recording", NotificationManager.IMPORTANCE_LOW)
        );
        PendingIntent stop = PendingIntent.getService(
            this, 0, new Intent(this, RecordingService.class).setAction(STOP), PendingIntent.FLAG_IMMUTABLE
        );
        PendingIntent open = PendingIntent.getActivity(
            this, 0, getPackageManager().getLaunchIntentForPackage(getPackageName()), PendingIntent.FLAG_IMMUTABLE
        );
        return new Notification.Builder(this, CHANNEL)
            .setContentTitle(getApplicationInfo().loadLabel(getPackageManager()))
            .setContentText("Recording")
            .setContentIntent(open)
            .setSmallIcon(android.R.drawable.ic_btn_speak_now)
            .setOngoing(true)
            .addAction(new Notification.Action.Builder(null, "Stop", stop).build())
            .build();
    }

    private void record(File sound) throws IOException {
        int least = AudioRecord.getMinBufferSize(RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT);
        microphone = new AudioRecord(
            MediaRecorder.AudioSource.MIC,
            RATE,
            AudioFormat.CHANNEL_IN_MONO,
            AudioFormat.ENCODING_PCM_16BIT,
            Math.max(8192, least)
        );
        if (!sound.createNewFile()) throw new IOException("This recording already exists.");
        microphone.startRecording();
        if (microphone.getRecordingState() != AudioRecord.RECORDSTATE_RECORDING) {
            throw new IOException("The microphone is in use.");
        }
        file = sound;
        current = this;
        isRunning = true;
        writer = new Thread(this::write, CHANNEL);
        writer.start();
    }

    private void write() {
        byte[] sound = new byte[1024];
        try (FileOutputStream out = new FileOutputStream(file, true)) {
            int unsynced = 0;
            while (isRunning) {
                synchronized (this) {
                    while (isPaused && isRunning) wait();
                }
                if (!isRunning) break;
                int count = microphone.read(sound, 0, sound.length);
                if (!isRunning || isPaused) continue;
                if (count < 0) throw new IOException("The microphone stopped.");
                out.write(sound, 0, count);
                loudness.add(sound, count);
                unsynced += count;
                if (unsynced >= SYNC_EVERY) {
                    out.getFD().sync();
                    unsynced = 0;
                }
            }
            out.getFD().sync();
        } catch (Exception error) {
            Log.e(CHANNEL, "A recording was cut short.", error);
            new Handler(getMainLooper()).post(() -> {
                synchronized (RecordingService.class) {
                    if (current == this) finish();
                }
            });
        }
    }

    private void finish() {
        synchronized (this) {
            isRunning = false;
            notifyAll();
        }
        if (microphone != null) {
            if (microphone.getRecordingState() == AudioRecord.RECORDSTATE_RECORDING) microphone.stop();
            try {
                if (writer != null) writer.join();
            } catch (InterruptedException error) {
                Thread.currentThread().interrupt();
            }
            microphone.release();
            microphone = null;
        }
        if (current == this) current = null;
        stopForeground(STOP_FOREGROUND_REMOVE);
        stopSelf();
    }

    @Override
    public void onDestroy() {
        synchronized (RecordingService.class) {
            if (current == this) finish();
        }
        super.onDestroy();
    }
}
