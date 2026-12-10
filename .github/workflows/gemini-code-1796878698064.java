package com.no12.equalizer;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.media.AudioManager;
import android.os.Build;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONException;

@CapacitorPlugin(name = "No12Audio")
public class No12AudioPlugin extends Plugin {

    private AudioManager audioManager;
    private BroadcastReceiver volumeReceiver;

    @Override
    public void load() {
        Context context = getContext();
        audioManager = (AudioManager) context.getSystemService(Context.AUDIO_SERVICE);

        // เริ่ม Foreground Service เพื่อให้ EQ ทำงานข้ามแอปได้ต่อเนื่อง
        Intent serviceIntent = new Intent(context, No12EqService.class);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            context.startForegroundService(serviceIntent);
        } else {
            context.startService(serviceIntent);
        }

        // ดักจับการกดปุ่มเพิ่ม-ลดเสียงข้างตัวเครื่องแบบเรียลไทม์
        volumeReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context ctx, Intent intent) {
                notifyVolumeChanged();
            }
        };
        IntentFilter filter = new IntentFilter("android.media.VOLUME_CHANGED_ACTION");
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            context.registerReceiver(volumeReceiver, filter, Context.RECEIVER_EXPORTED);
        } else {
            context.registerReceiver(volumeReceiver, filter);
        }
    }

    private void notifyVolumeChanged() {
        if (audioManager == null) return;
        int current = audioManager.getStreamVolume(AudioManager.STREAM_MUSIC);
        int max = audioManager.getStreamMaxVolume(AudioManager.STREAM_MUSIC);
        int percent = max > 0 ? Math.round((current * 100f) / max) : 0;

        JSObject data = new JSObject();
        data.put("current", current);
        data.put("max", max);
        data.put("percent", percent);
        notifyListeners("volumeChanged", data);
    }

    @PluginMethod
    public void getDeviceVolume(PluginCall call) {
        if (audioManager == null) {
            call.reject("AudioManager unavailable");
            return;
        }
        int current = audioManager.getStreamVolume(AudioManager.STREAM_MUSIC);
        int max = audioManager.getStreamMaxVolume(AudioManager.STREAM_MUSIC);
        int percent = max > 0 ? Math.round((current * 100f) / max) : 0;

        JSObject ret = new JSObject();
        ret.put("current", current);
        ret.put("max", max);
        ret.put("percent", percent);
        call.resolve(ret);
    }

    @PluginMethod
    public void setDeviceVolume(PluginCall call) {
        if (audioManager == null) {
            call.reject("AudioManager unavailable");
            return;
        }
        int percent = Math.max(0, Math.min(100, call.getInt("percent", 50)));
        int max = audioManager.getStreamMaxVolume(AudioManager.STREAM_MUSIC);
        int targetIndex = Math.round((percent / 100f) * max);
        audioManager.setStreamVolume(AudioManager.STREAM_MUSIC, targetIndex, 0);

        JSObject ret = new JSObject();
        ret.put("percent", percent);
        call.resolve(ret);
    }

    @PluginMethod
    public void syncGlobalDsp(PluginCall call) {
        boolean enabled = call.getBoolean("enabled", true);
        float preamp = call.getFloat("preamp", 0f);
        float masterGain = call.getFloat("masterGain", 0f);
        float masterBoost = call.getFloat("masterBoost", 0f);
        float bass = call.getFloat("bass", 0f);
        float mid = call.getFloat("mid", 0f);
        float treble = call.getFloat("treble", 0f);
        boolean subEnabled = call.getBoolean("subEnabled", false);
        float subCutoff = call.getFloat("subCutoff", 80f);
        float subGain = call.getFloat("subGain", 0f);

        float[] freqs = jsonArrayToFloatArray(call.getArray("freqs"));
        float[] gains = jsonArrayToFloatArray(call.getArray("gains"));

        No12EqService.updateDspState(
                enabled, freqs, gains,
                preamp, masterGain, masterBoost,
                bass, mid, treble,
                subEnabled, subCutoff, subGain
        );

        JSObject ret = new JSObject();
        ret.put("sessionId", No12EqService.getActiveSessionId());
        ret.put("packageName", No12EqService.getActivePackageName());
        call.resolve(ret);
    }

    @PluginMethod
    public void getSessionInfo(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("sessionId", No12EqService.getActiveSessionId());
        ret.put("packageName", No12EqService.getActivePackageName());
        call.resolve(ret);
    }

    private float[] jsonArrayToFloatArray(JSArray arr) {
        if (arr == null) return new float[0];
        float[] out = new float[arr.length()];
        for (int i = 0; i < arr.length(); i++) {
            try {
                out[i] = (float) arr.getDouble(i);
            } catch (JSONException e) {
                out[i] = 0f;
            }
        }
        return out;
    }

    @Override
    protected void handleOnDestroy() {
        if (volumeReceiver != null) {
            try {
                getContext().unregisterReceiver(volumeReceiver);
            } catch (Exception ignored) {
            }
        }
        super.handleOnDestroy();
    }
}