package app.kestack.capacitor.backgrounddownload;

import android.app.DownloadManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/**
 * Hears DOWNLOAD_COMPLETE, even while the app is closed, and records the end
 * of the download right away. The broadcast only names a download; its
 * outcome is always read back from DownloadManager.
 */
public class CompletionReceiver extends BroadcastReceiver {

    @Override
    public void onReceive(Context context, Intent intent) {
        if (!DownloadManager.ACTION_DOWNLOAD_COMPLETE.equals(intent.getAction())) return;
        long systemId = intent.getLongExtra(DownloadManager.EXTRA_DOWNLOAD_ID, -1);
        if (systemId < 0) return;
        PendingResult pending = goAsync();
        Downloads downloads = Downloads.get(context);
        new Thread(() -> {
            try {
                downloads.completed(systemId);
            } finally {
                pending.finish();
            }
        }, "kestack-background-download-complete").start();
    }
}
