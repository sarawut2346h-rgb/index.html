package com.thanadon.gamebooster;

import android.app.Activity;
import android.app.ActivityManager;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.provider.Settings;
import android.view.Display;
import android.view.WindowManager;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.BufferedReader;
import java.io.FileReader;

@CapacitorPlugin(name = "DeviceTools")
public class DeviceToolsPlugin extends Plugin {
  @PluginMethod public void getDeviceStats(PluginCall call) {
    JSObject out = new JSObject();
    ActivityManager am = (ActivityManager)getContext().getSystemService(Context.ACTIVITY_SERVICE);
    ActivityManager.MemoryInfo mi = new ActivityManager.MemoryInfo();
    am.getMemoryInfo(mi);
    out.put("totalRamBytes", mi.totalMem);
    out.put("availableRamBytes", mi.availMem);
    out.put("cpuCores", Runtime.getRuntime().availableProcessors());
    int maxMhz = readMaxCpuMhz();
    if (maxMhz > 0) out.put("cpuMaxMhz", maxMhz);
    Activity a = getActivity();
    if (a != null) {
      Display d = a.getWindowManager().getDefaultDisplay();
      out.put("refreshRate", Math.round(d.getRefreshRate()));
    }
    if (Build.VERSION.SDK_INT >= 29) {
      PowerManager pm = (PowerManager)getContext().getSystemService(Context.POWER_SERVICE);
      int t = pm.getCurrentThermalStatus();
      String[] names = {"ปกติ","เล็กน้อย","ปานกลาง","รุนแรง","วิกฤต","ฉุกเฉิน"};
      out.put("thermalStatus", t >= 0 && t < names.length ? names[t] : "ไม่ทราบ");
    } else out.put("thermalStatus", "Android รุ่นนี้ไม่รองรับ");
    call.resolve(out);
  }

  private int readMaxCpuMhz() {
    int max = 0;
    for (int i = 0; i < Runtime.getRuntime().availableProcessors(); i++) {
      try {
        BufferedReader r = new BufferedReader(new FileReader("/sys/devices/system/cpu/cpu" + i + "/cpufreq/cpuinfo_max_freq"));
        String v = r.readLine(); r.close();
        if (v != null) max = Math.max(max, Integer.parseInt(v.trim()) / 1000);
      } catch (Exception ignored) {}
    }
    return max;
  }

  @PluginMethod public void requestBrightnessPermission(PluginCall call) {
    if (Build.VERSION.SDK_INT >= 23 && !Settings.System.canWrite(getContext())) {
      Intent i = new Intent(Settings.ACTION_MANAGE_WRITE_SETTINGS, Uri.parse("package:" + getContext().getPackageName()));
      getActivity().startActivity(i);
      JSObject out = new JSObject(); out.put("granted", false); call.resolve(out);
    } else {
      JSObject out = new JSObject(); out.put("granted", true); call.resolve(out);
    }
  }

  @PluginMethod public void checkBrightnessPermission(PluginCall call) {
    JSObject out = new JSObject();
    out.put("granted", Build.VERSION.SDK_INT < 23 || Settings.System.canWrite(getContext()));
    call.resolve(out);
  }

  @PluginMethod public void setBrightness(PluginCall call) {
    if (Build.VERSION.SDK_INT >= 23 && !Settings.System.canWrite(getContext())) {
      call.reject("กรุณาอนุญาตแก้ไขการตั้งค่าระบบก่อน");
      return;
    }
    Integer rawValue = call.getInt("value");
    int value = rawValue == null ? 50 : rawValue;
    value = Math.max(10, Math.min(100, value));
    boolean ok = Settings.System.putInt(getContext().getContentResolver(), Settings.System.SCREEN_BRIGHTNESS, Math.round(value * 255f / 100f));
    if (ok) call.resolve(); else call.reject("ไม่สามารถปรับความสว่างได้");
  }

  @PluginMethod public void openSettings(PluginCall call) {
    String page = call.getString("page");
    if (page == null) page = "settings";
    Intent i = new Intent(Settings.ACTION_SETTINGS);
    if ("display".equals(page)) i = new Intent(Settings.ACTION_DISPLAY_SETTINGS);
    else if ("apps".equals(page)) i = new Intent(Settings.ACTION_APPLICATION_SETTINGS);
    else if ("memory".equals(page)) i = new Intent(Settings.ACTION_APPLICATION_SETTINGS);
    else if ("game".equals(page) && Build.VERSION.SDK_INT >= 31) {
      try { i = new Intent("android.settings.GAME_SETTINGS"); } catch (Exception ignored) {}
    }
    i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
    getContext().startActivity(i);
    call.resolve();
  }
}
