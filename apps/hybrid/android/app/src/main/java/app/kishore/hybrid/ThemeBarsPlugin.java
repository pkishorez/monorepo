package app.kishore.hybrid;

import android.view.View;
import android.view.Window;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/*
 * Paints the status and navigation bars in the page's theme. The page sends
 * its background and whether it is dark on every switch. The background
 * fills what shows behind the bars, and the bars' icons turn light on a dark
 * page and dark on a light one. Without this, Android colours them from the
 * system's theme, which the app's own toggle does not change.
 */
@CapacitorPlugin(name = "ThemeBars")
public class ThemeBarsPlugin extends Plugin {

    @PluginMethod
    public void paint(PluginCall call) {
        Integer background = call.getInt("background");
        boolean dark = Boolean.TRUE.equals(call.getBoolean("dark", false));
        getActivity().runOnUiThread(() -> {
            Window window = getActivity().getWindow();
            View decor = window.getDecorView();
            if (background != null) decor.setBackgroundColor(background);
            WindowInsetsControllerCompat bars = WindowCompat.getInsetsController(window, decor);
            bars.setAppearanceLightStatusBars(!dark);
            bars.setAppearanceLightNavigationBars(!dark);
            call.resolve();
        });
    }
}
