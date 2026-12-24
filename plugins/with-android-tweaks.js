/* eslint-disable @typescript-eslint/no-var-requires */
/**
 * Native Android changes that `expo prebuild` would otherwise wipe:
 * navigation bar follows the app's theme, dark splash background, our own icon files, and plain http for AI servers on the user's network.
 */
const { withAndroidColorsNight, withAndroidManifest, withFinalizedMod, withMainActivity } = require('expo/config-plugins');

const IMPORTS = `import android.content.res.Configuration
import android.os.Build
import android.os.Bundle

import androidx.appcompat.app.AppCompatDelegate
import androidx.core.view.WindowCompat
`;

const METHODS = `    super.onCreate(null)
    // The app draws its own background behind the navigation bar
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      window.isNavigationBarContrastEnforced = false
    }
    styleNavigationBar(resources.configuration)
  }

  // The activity handles uiMode itself, so a theme change does not recreate the window
  override fun onConfigurationChanged(newConfig: Configuration) {
    super.onConfigurationChanged(newConfig)
    styleNavigationBar(newConfig)
  }

  // Called when the theme chosen in the app differs from the one of the system
  override fun onNightModeChanged(mode: Int) {
    super.onNightModeChanged(mode)
    styleNavigationBar(resources.configuration)
  }

  private fun styleNavigationBar(config: Configuration) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return
    val night = when (AppCompatDelegate.getDefaultNightMode()) {
      AppCompatDelegate.MODE_NIGHT_YES -> true
      AppCompatDelegate.MODE_NIGHT_NO -> false
      else -> config.uiMode and Configuration.UI_MODE_NIGHT_MASK == Configuration.UI_MODE_NIGHT_YES
    }
    WindowCompat.getInsetsController(window, window.decorView).isAppearanceLightNavigationBars = !night
  }
`;

const replaceOnce = (source, from, to) => {
  if (!source.includes(from)) throw new Error(`with-android-tweaks: MainActivity no longer contains "${from.trim()}"`);
  return source.replace(from, () => to);
};

module.exports = (config, { darkSplash }) => {
  config = withMainActivity(config, (c) => {
    let source = c.modResults.contents.replace(/\r\n/g, '\n');
    if (!source.includes('styleNavigationBar')) {
      source = replaceOnce(source, 'import android.os.Build\nimport android.os.Bundle\n', IMPORTS);
      source = replaceOnce(source, '    super.onCreate(null)\n  }\n', METHODS);
    }
    c.modResults.contents = source;
    return c;
  });
  config = withAndroidManifest(config, (c) => {
    c.modResults.manifest.application[0].$['android:usesCleartextTraffic'] = 'true';
    return c;
  });
  config = withFinalizedMod(config, [
    'android',
    async (c) => {
      await require('../scripts/make-icons').writeAndroid();
      return c;
    },
  ]);
  return withAndroidColorsNight(config, (c) => {
    const colors = (c.modResults.resources.color ?? []).filter((item) => item.$.name !== 'splashscreen_background');
    c.modResults.resources.color = [...colors, { $: { name: 'splashscreen_background' }, _: darkSplash }];
    return c;
  });
};
