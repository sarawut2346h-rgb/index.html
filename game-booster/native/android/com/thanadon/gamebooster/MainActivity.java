package com.thanadon.gamebooster;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
  @Override
  public void onCreate(Bundle savedInstanceState) {
    // Capacitor must know every custom plugin BEFORE BridgeActivity creates
    // the WebView bridge. Registering after super.onCreate leaves JS calls
    // unresolved and all DeviceTools functions appear unavailable.
    registerPlugin(DeviceToolsPlugin.class);
    super.onCreate(savedInstanceState);
  }
}
