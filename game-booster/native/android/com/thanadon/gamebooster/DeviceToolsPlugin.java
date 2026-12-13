package com.thanadon.gamebooster;

import android.app.Activity;
import android.app.ActivityManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.provider.Settings;
import android.view.Display;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.BufferedReader;
import java.io.FileReader;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;

@CapacitorPlugin(name = "DeviceTools")
public class DeviceToolsPlugin extends Plugin {
  @PluginMethod public void getDeviceStats(PluginCall call) {
    try {
      JSObject out = new JSObject();
      ActivityManager am = (ActivityManager)getContext().getSystemService(Context.ACTIVITY_SERVICE);
      if (am == null) { call.reject("ไม่สามารถอ่านข้อมูลหน่วยความจำระบบได้"); return; }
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
        if (pm != null) {
          int t = pm.getCurrentThermalStatus();
          String[] names = {"ปกติ","เล็กน้อย","ปานกลาง","รุนแรง","วิกฤต","ฉุกเฉิน"};
          out.put("thermalStatus", t >= 0 && t < names.length ? names[t] : "ไม่ทราบ");
        }
      } else out.put("thermalStatus", "Android รุ่นนี้ไม่รองรับ");
      call.resolve(out);
    } catch (Exception e) { call.reject("อ่านข้อมูลอุปกรณ์ไม่สำเร็จ: " + e.getMessage(), e); }
  }

  private int readMaxCpuMhz() {
    int max = 0;
    for (int i = 0; i < Runtime.getRuntime().availableProcessors(); i++) {
      try (BufferedReader r = new BufferedReader(new FileReader("/sys/devices/system/cpu/cpu" + i + "/cpufreq/cpuinfo_max_freq"))) {
        String v = r.readLine();
        if (v != null) max = Math.max(max, Integer.parseInt(v.trim()) / 1000);
      } catch (Exception ignored) {}
    }
    return max;
  }

  private List<ResolveInfo> getLauncherActivities() {
    Intent intent = new Intent(Intent.ACTION_MAIN);
    intent.addCategory(Intent.CATEGORY_LAUNCHER);
    List<ResolveInfo> apps = getContext().getPackageManager().queryIntentActivities(intent, 0);
    Collections.sort(apps, new Comparator<ResolveInfo>() {
      @Override public int compare(ResolveInfo a, ResolveInfo b) {
        return String.valueOf(a.loadLabel(getContext().getPackageManager())).compareToIgnoreCase(
          String.valueOf(b.loadLabel(getContext().getPackageManager())));
      }
    });
    return apps;
  }

  @PluginMethod public void getLaunchableApps(PluginCall call) {
    try {
      JSArray result = new JSArray();
      PackageManager pm = getContext().getPackageManager();
      for (ResolveInfo info : getLauncherActivities()) {
        String pkg = info.activityInfo.packageName;
        if (getContext().getPackageName().equals(pkg)) continue;
        JSObject item = new JSObject();
        item.put("label", String.valueOf(info.loadLabel(pm)));
        item.put("packageName", pkg);
        result.put(item);
      }
      JSObject out = new JSObject(); out.put("apps", result); call.resolve(out);
    } catch (Exception e) { call.reject("โหลดรายชื่อแอปไม่สำเร็จ: " + e.getMessage(), e); }
  }

  @PluginMethod public void launchApp(PluginCall call) {
    String pkg = call.getString("packageName");
    if (pkg == null || pkg.trim().isEmpty()) { call.reject("กรุณาเลือกแอปก่อน"); return; }
    try {
      Intent launch = getContext().getPackageManager().getLaunchIntentForPackage(pkg);
      if (launch == null) { call.reject("ไม่พบทางเข้าแอปที่เลือก"); return; }
      launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
      getContext().startActivity(launch);
      call.resolve();
    } catch (Exception e) { call.reject("เปิดแอปไม่สำเร็จ: " + e.getMessage(), e); }
  }

  @PluginMethod public void clearBackgroundApps(PluginCall call) {
    try {
      ActivityManager am = (ActivityManager)getContext().getSystemService(Context.ACTIVITY_SERVICE);
      if (am == null) { call.reject("ระบบจัดการหน่วยความจำไม่พร้อม"); return; }
      ActivityManager.MemoryInfo before = new ActivityManager.MemoryInfo();
      am.getMemoryInfo(before);
      int attempted = 0;
      String own = getContext().getPackageName();
      for (ResolveInfo info : getLauncherActivities()) {
        String pkg = info.activityInfo.packageName;
        if (own.equals(pkg)) continue;
        try { am.killBackgroundProcesses(pkg); attempted++; } catch (Exception ignored) {}
      }
      ActivityManager.MemoryInfo after = new ActivityManager.MemoryInfo();
      am.getMemoryInfo(after);
      JSObject out = new JSObject();
      out.put("attemptedApps", attempted);
      out.put("freeBeforeBytes", before.availMem);
      out.put("freeAfterBytes", after.availMem);
      out.put("message", "ส่งคำขอปิดโปรเซสเบื้องหลังแล้ว Android เป็นผู้ตัดสินใจคืน RAM");
      call.resolve(out);
    } catch (Exception e) { call.reject("เคลียร์แอปเบื้องหลังไม่สำเร็จ: " + e.getMessage(), e); }
  }

  @PluginMethod public void requestBrightnessPermission(PluginCall call) {
    if (Build.VERSION.SDK_INT >= 23 && !Settings.System.canWrite(getContext())) {
      Activity activity = getActivity();
      if (activity == null) { call.reject("ไม่พบหน้าต่างแอปสำหรับเปิดหน้าขอสิทธิ์"); return; }
      try {
        Intent i = new Intent(Settings.ACTION_MANAGE_WRITE_SETTINGS, Uri.parse("package:" + getContext().getPackageName()));
        activity.startActivity(i);
        JSObject out = new JSObject(); out.put("granted", false); call.resolve(out);
      } catch (Exception e) { call.reject("เปิดหน้าสิทธิ์แก้ไขการตั้งค่าระบบไม่ได้: " + e.getMessage(), e); }
    } else { JSObject out = new JSObject(); out.put("granted", true); call.resolve(out); }
  }

  @PluginMethod public void checkBrightnessPermission(PluginCall call) {
    JSObject out = new JSObject(); out.put("granted", Build.VERSION.SDK_INT < 23 || Settings.System.canWrite(getContext())); call.resolve(out);
  }

  @PluginMethod public void setBrightness(PluginCall call) {
    if (Build.VERSION.SDK_INT >= 23 && !Settings.System.canWrite(getContext())) { call.reject("กรุณาอนุญาตแก้ไขการตั้งค่าระบบก่อน"); return; }
    Integer rawValue = call.getInt("value");
    int value = Math.max(10, Math.min(100, rawValue == null ? 50 : rawValue));
    try {
      boolean ok = Settings.System.putInt(getContext().getContentResolver(), Settings.System.SCREEN_BRIGHTNESS, Math.round(value * 255f / 100f));
      if (ok) call.resolve(); else call.reject("ระบบไม่ยอมรับการเปลี่ยนความสว่าง");
    } catch (Exception e) { call.reject("ปรับความสว่างไม่สำเร็จ: " + e.getMessage(), e); }
  }

  private void launchSettings(PluginCall call, Intent preferred, Intent fallback) {
    try {
      PackageManager pm = getContext().getPackageManager();
      Intent target = preferred;
      if (target.resolveActivity(pm) == null) target = fallback;
      if (target.resolveActivity(pm) == null) { call.reject("อุปกรณ์นี้ไม่มีหน้าการตั้งค่าที่ร้องขอ"); return; }
      target.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK); getContext().startActivity(target); call.resolve();
    } catch (Exception e) { call.reject("เปิดหน้าการตั้งค่าไม่สำเร็จ: " + e.getMessage(), e); }
  }

  @PluginMethod public void openGameSettings(PluginCall call) {
    String[] packages = {
      "com.samsung.android.game.gamehome",
      "com.samsung.android.game.gametools"
    };
    PackageManager pm = getContext().getPackageManager();
    for (String pkg : packages) {
      try {
        Intent launch = pm.getLaunchIntentForPackage(pkg);
        if (launch != null) {
          launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
          getContext().startActivity(launch);
          JSObject out = new JSObject();
          out.put("openedPackage", pkg);
          out.put("message", "เปิด Samsung Game Launcher / Game Booster แล้ว");
          call.resolve(out);
          return;
        }
      } catch (Exception ignored) {}
    }
    call.reject("ไม่พบ Samsung Game Launcher หรือ Game Booster ที่เปิดได้ในเครื่องนี้");
  }

  @PluginMethod public void openSettings(PluginCall call) {
    String page = call.getString("page", "settings");
    Intent general = new Intent(Settings.ACTION_SETTINGS);
    if ("display".equals(page)) launchSettings(call, new Intent(Settings.ACTION_DISPLAY_SETTINGS), general);
    else if ("apps".equals(page)) launchSettings(call, new Intent(Settings.ACTION_APPLICATION_SETTINGS), general);
    else if ("memory".equals(page)) launchSettings(call, new Intent("android.settings.INTERNAL_STORAGE_SETTINGS"), new Intent(Settings.ACTION_APPLICATION_SETTINGS));
    else if ("game".equals(page)) { call.reject("กรุณาใช้ openGameSettings เพื่อเปิด Game Launcher"); }
    else launchSettings(call, general, general);
  }
}
