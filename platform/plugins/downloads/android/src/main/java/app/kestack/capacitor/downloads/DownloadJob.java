package app.kestack.capacitor.downloads;

import android.app.job.JobParameters;
import android.app.job.JobService;

public final class DownloadJob extends JobService {

    @Override
    public boolean onStartJob(JobParameters parameters) {
        return Downloads.shared(this).jobStarted(this, parameters);
    }

    @Override
    public boolean onStopJob(JobParameters parameters) {
        return Downloads.shared(this).jobStopped(parameters);
    }
}
