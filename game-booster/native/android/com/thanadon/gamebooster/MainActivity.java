package com.thanadon.gamebooster;

import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
  @Override
  public void onCreate(Bundle savedInstanceState) {
    super.onCreate(savedInstanceState);
    registerPlugin(DeviceToolsPlugin.class);

    // Open Android's special-access screen once when the app starts,
    // if the user has not granted permission to modify system settings.
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && !Settings.System.canWrite(this)) {
      new Handler(Looper.getMainLooper()).postDelayed(() -> {
        if (!isFinishing() && !Settings.System.canWrite(this)) {
          Intent intent = new Intent(
            Settings.ACTION_MANAGE_WRITE_SETTINGS,
            Uri.parse("package:" + getPackageName())
          );
          if (intent.resolveActivity(getPackageManager()) != null) {
            startActivity(intent);
          }
        }
      }, 700);
    }
  }
}
