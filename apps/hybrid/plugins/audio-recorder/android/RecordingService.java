package app.kishore.hybrid;

import android.app.*;
import android.content.Context;
import android.content.Intent;
import android.media.*;
import android.os.IBinder;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PluginCall;
import java.io.*;

public final class RecordingService extends Service {
    private static RecordingService current;
    private static PluginCall pending;
    private File file;
    private AudioRecord mic;
    private Thread writer;
    private volatile boolean running;
    private volatile boolean paused;
    private static final int BLOCK=800;
    private static final int MOST=40;
    private final java.util.ArrayDeque<Double> peaks=new java.util.ArrayDeque<>();
    private long blocks;
    private long frames;
    private int peak;
    private int filled;
    private static final String CHANNEL="recording";

    static synchronized void start(Context context, File file, PluginCall call) {
        if (pending!=null || current!=null) { call.reject("Already recording"); return; }
        pending=call;
        try {
            context.startForegroundService(new Intent(context,RecordingService.class).putExtra("file",file.getName()));
        } catch (RuntimeException e) { pending=null; throw e; }
    }

    static synchronized boolean isActive(File file) {
        return current!=null && file.equals(current.file);
    }

    static synchronized JSObject status(File file) {
        JSObject result=new JSObject();
        JSObject wave=new JSObject();
        RecordingService service=isActive(file)?current:null;
        if (service==null) {
            result.put("frames",file.length()/2);
            result.put("state","stopped");
            wave.put("from",0);
            wave.put("peaks",new JSArray());
        } else synchronized (service.peaks) {
            result.put("frames",service.frames);
            result.put("state",service.paused?"paused":"recording");
            wave.put("from",service.blocks-service.peaks.size());
            wave.put("peaks",new JSArray(service.peaks));
        }
        result.put("wave",wave);
        return result;
    }

    private void heard(byte[] buffer,int count) {
        synchronized (peaks) {
            frames+=count/2;
            for (int i=1;i<count;i+=2) {
                peak=Math.max(peak,Math.abs((buffer[i]<<8)|(buffer[i-1]&255)));
                if (++filled<BLOCK) continue;
                peaks.addLast(peak/32768.0);
                blocks++;
                peak=0;
                filled=0;
                if (peaks.size()>MOST) peaks.removeFirst();
            }
        }
    }

    @Override public IBinder onBind(Intent intent) { return null; }

    @Override public int onStartCommand(Intent intent,int flags,int startId) {
        synchronized (RecordingService.class) {
            if ("stop".equals(intent.getAction())) {
                finish();
                return START_NOT_STICKY;
            }
            PluginCall call=pending;
            pending=null;
            if (call==null) { stopSelf(); return START_NOT_STICKY; }
            try {
                file=new File(getNoBackupFilesDir(),intent.getStringExtra("file"));
                getSystemService(NotificationManager.class).createNotificationChannel(
                    new NotificationChannel(CHANNEL,"Audio recording",NotificationManager.IMPORTANCE_LOW));
                PendingIntent stop=PendingIntent.getService(this,0,new Intent(this,RecordingService.class).setAction("stop"),PendingIntent.FLAG_IMMUTABLE);
                PendingIntent open=PendingIntent.getActivity(this,0,new Intent(this,MainActivity.class),PendingIntent.FLAG_IMMUTABLE);
                startForeground(51,new Notification.Builder(this,CHANNEL)
                    .setContentTitle("Hybrid audio recorder").setContentIntent(open)
                    .setSmallIcon(android.R.drawable.ic_btn_speak_now).setOngoing(true)
                    .addAction(new Notification.Action.Builder(null,"Stop",stop).build()).build());
                int size=AudioRecord.getMinBufferSize(16000,AudioFormat.CHANNEL_IN_MONO,AudioFormat.ENCODING_PCM_16BIT);
                mic=new AudioRecord(MediaRecorder.AudioSource.MIC,16000,AudioFormat.CHANNEL_IN_MONO,
                    AudioFormat.ENCODING_PCM_16BIT,Math.max(8192,size));
                if (!file.createNewFile()) throw new IOException("Recording already exists");
                mic.startRecording();
                if (mic.getRecordingState()!=AudioRecord.RECORDSTATE_RECORDING) throw new IOException("Microphone unavailable");
                current=this;
                running=true;
                writer=new Thread(this::writeAudio,"Hybrid audio");
                writer.start();
                call.resolve();
            } catch (Exception e) {
                finish();
                call.reject("Cannot start microphone",e);
            }
        }
        return START_NOT_STICKY;
    }

    private void writeAudio() {
        byte[] buffer=new byte[1024];
        try (FileOutputStream out=new FileOutputStream(file,true)) {
            int unsynced=0;
            while (running) {
                synchronized (this) { while (paused && running) wait(); }
                if (!running) break;
                int count=mic.read(buffer,0,buffer.length);
                if (!running || paused) continue;
                if (count<0) throw new IOException("Microphone interrupted");
                out.write(buffer,0,count);
                heard(buffer,count);
                unsynced+=count;
                if (unsynced>=64000) { out.getFD().sync(); unsynced=0; }
            }
            out.getFD().sync();
        } catch (Exception e) {
            android.util.Log.e("HybridAudio","Capture interrupted",e);
            new android.os.Handler(getMainLooper()).post(()->{
                synchronized (RecordingService.class) { if (current==this) finish(); }
            });
        }
    }

    static synchronized void control(String action,PluginCall call) {
        RecordingService service=current;
        if (service==null) { call.reject("Recording interrupted"); return; }
        try {
            if ("stop".equals(action)) service.finish();
            else synchronized (service) {
                if ("pause".equals(action)) { service.paused=true; service.mic.stop(); }
                else { service.mic.startRecording(); service.paused=false; service.notifyAll(); }
            }
            call.resolve();
        } catch (Exception e) { call.reject("Recording interrupted",e); }
    }

    private void finish() {
        synchronized (this) { running=false; notifyAll(); }
        if (mic!=null) {
            if (mic.getRecordingState()==AudioRecord.RECORDSTATE_RECORDING) mic.stop();
            try { if (writer!=null) writer.join(); }
            catch (InterruptedException e) { Thread.currentThread().interrupt(); }
            mic.release();
            mic=null;
        }
        if (current==this) current=null;
        stopForeground(STOP_FOREGROUND_REMOVE);
        stopSelf();
    }

    @Override public void onDestroy() {
        synchronized (RecordingService.class) { if (current==this) finish(); }
        super.onDestroy();
    }
}
