package com.no12.equalizer;

import android.content.Context;
import android.media.AudioManager;
import android.media.audiofx.BassBoost;
import android.media.audiofx.Equalizer;
import android.media.audiofx.LoudnessEnhancer;
import android.os.Build;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "No12Audio")
public class No12AudioPlugin extends Plugin {

    private AudioManager audioManager;
    private Equalizer systemEqualizer;
    private BassBoost bassBoost;
    private LoudnessEnhancer loudnessEnhancer;

    @Override
    public void load() {
        Context context = getContext();
        audioManager = (AudioManager) context.getSystemService(Context.AUDIO_SERVICE);
        initAudioEffects(0); // 0 = Global output mix (ขึ้นอยู่กับสิทธิ์/รุ่นของ Android)
    }

    private void initAudioEffects(int audioSessionId) {
        try {
            releaseEffects();
            systemEqualizer = new Equalizer(0, audioSessionId);
            systemEqualizer.setEnabled(true);

            bassBoost = new BassBoost(0, audioSessionId);
            bassBoost.setEnabled(true);

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.KITKAT) {
                loudnessEnhancer = new LoudnessEnhancer(audioSessionId);
                loudnessEnhancer.setEnabled(true);
            }
        } catch (Exception e) {
            // อุปกรณ์บางรุ่นบล็อก session 0 จะสลับไปใช้ Web Audio DSP ในแอปแทนอัตโนมัติ
        }
    }

    private void releaseEffects() {
        try {
            if (systemEqualizer != null) {
                systemEqualizer.release();
                systemEqualizer = null;
            }
            if (bassBoost != null) {
                bassBoost.release();
                bassBoost = null;
            }
            if (loudnessEnhancer != null) {
                loudnessEnhancer.release();
                loudnessEnhancer = null;
            }
        } catch (Exception ignored) {
        }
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
        int percent = call.getInt("percent", 50);
        percent = Math.max(0, Math.min(100, percent));

        int max = audioManager.getStreamMaxVolume(AudioManager.STREAM_MUSIC);
        int targetIndex = Math.round((percent / 100f) * max);
        audioManager.setStreamVolume(AudioManager.STREAM_MUSIC, targetIndex, 0);

        JSObject ret = new JSObject();
        ret.put("percent", percent);
        call.resolve(ret);
    }

    @PluginMethod
    public void setBassBoost(PluginCall call) {
        int strength = call.getInt("strength", 0); // 0 - 1000
        strength = Math.max(0, Math.min(1000, strength));
        try {
            if (bassBoost != null && bassBoost.getStrengthSupported()) {
                bassBoost.setStrength((short) strength);
            }
            call.resolve();
        } catch (Exception e) {
            call.resolve();
        }
    }

    @PluginMethod
    public void setLoudnessGain(PluginCall call) {
        int gainMb = call.getInt("gainMb", 0); // millibels (เช่น 1000 = +10 dB)
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.KITKAT && loudnessEnhancer != null) {
                loudnessEnhancer.setTargetGain(gainMb);
            }
            call.resolve();
        } catch (Exception e) {
            call.resolve();
        }
    }

    @Override
    protected void handleOnDestroy() {
        releaseEffects();
        super.handleOnDestroy();
    }
}