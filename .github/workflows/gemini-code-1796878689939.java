package com.no12.equalizer;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.media.audiofx.BassBoost;
import android.media.audiofx.DynamicsProcessing;
import android.media.audiofx.Equalizer;
import android.media.audiofx.LoudnessEnhancer;
import android.os.Build;
import android.os.IBinder;

import java.util.HashMap;
import java.util.Map;

public class No12EqService extends Service {

    public static final String CHANNEL_ID = "no12_eq_service_channel";
    private static final int NOTIF_ID = 1201;

    private static final Map<Integer, SessionEffects> activeSessions = new HashMap<>();
    private static int currentSessionId = 0;
    private static String currentPackageName = "Global Mix (ทุกแอป)";

    // พารามิเตอร์ล่าสุดที่ส่งมาจาก UI
    private static boolean eqEnabled = true;
    private static float[] latestFreqs = new float[0];
    private static float[] latestGains = new float[0];
    private static float preampDb = 0f;
    private static float masterGainDb = 0f;
    private static float masterBoostDb = 0f;
    private static float bassBoostDb = 0f;
    private static float midBoostDb = 0f;
    private static float trebleBoostDb = 0f;
    private static boolean subEnabled = false;
    private static float subCutoffHz = 80f;
    private static float subGainDb = 0f;

    private static class SessionEffects {
        DynamicsProcessing dp;
        Equalizer legacyEq;
        BassBoost bassBoost;
        LoudnessEnhancer loudness;
    }

    @Override
    public void onCreate() {
        super.onCreate();
        createNotificationChannel();
        startForeground(NOTIF_ID, buildNotification("กำลังทำงาน: " + currentPackageName));
        attachSession(this, 0, "Global Mix (ทุกแอป)");
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        return START_STICKY;
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    public static synchronized void attachSession(Context ctx, int sessionId, String pkg) {
        if (sessionId < 0) return;
        currentSessionId = sessionId;
        if (pkg != null && !pkg.isEmpty()) {
            currentPackageName = pkg;
        }

        if (!activeSessions.containsKey(sessionId)) {
            SessionEffects fx = createEffectsForSession(sessionId);
            if (fx != null) {
                activeSessions.put(sessionId, fx);
            }
        }
        applyAllParameters();
        updateNotificationText(ctx, "กำลังปรับเสียง: " + currentPackageName);
    }

    public static synchronized void detachSession(int sessionId) {
        if (sessionId == 0) return; // เก็บ Global Session 0 ไว้เสมอ
        SessionEffects fx = activeSessions.remove(sessionId);
        releaseSessionEffects(fx);
        if (currentSessionId == sessionId) {
            currentSessionId = 0;
            currentPackageName = "Global Mix (ทุกแอป)";
        }
    }

    public static synchronized void updateDspState(
            boolean enabled,
            float[] freqs,
            float[] gains,
            float preamp,
            float masterGain,
            float masterBoost,
            float bass,
            float mid,
            float treble,
            boolean subOn,
            float subHz,
            float subDb
    ) {
        eqEnabled = enabled;
        latestFreqs = freqs != null ? freqs.clone() : new float[0];
        latestGains = gains != null ? gains.clone() : new float[0];
        preampDb = preamp;
        masterGainDb = masterGain;
        masterBoostDb = masterBoost;
        bassBoostDb = bass;
        midBoostDb = mid;
        trebleBoostDb = treble;
        subEnabled = subOn;
        subCutoffHz = subHz;
        subGainDb = subDb;

        applyAllParameters();
    }

    public static int getActiveSessionId() {
        return currentSessionId;
    }

    public static String getActivePackageName() {
        return currentPackageName;
    }

    private static SessionEffects createEffectsForSession(int sessionId) {
        SessionEffects fx = new SessionEffects();
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                int bandCount = Math.max(10, latestFreqs.length > 0 ? latestFreqs.length : 31);
                DynamicsProcessing.Config.Builder builder = new DynamicsProcessing.Config.Builder(
                        DynamicsProcessing.VARIANT_FAVOR_FREQUENCY_RESOLUTION,
                        2,
                        true,
                        bandCount,
                        false,
                        0,
                        true,
                        bandCount,
                        true
                );
                DynamicsProcessing.Config config = builder.build();
                fx.dp = new DynamicsProcessing(0, sessionId, config);
                fx.dp.setEnabled(eqEnabled);
            }
        } catch (Throwable ignored) {
            fx.dp = null;
        }

        if (fx.dp == null) {
            try {
                fx.legacyEq = new Equalizer(0, sessionId);
                fx.legacyEq.setEnabled(eqEnabled);
            } catch (Throwable ignored) {
            }
        }

        try {
            fx.bassBoost = new BassBoost(0, sessionId);
            fx.bassBoost.setEnabled(eqEnabled);
        } catch (Throwable ignored) {
        }

        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.KITKAT) {
                fx.loudness = new LoudnessEnhancer(sessionId);
                fx.loudness.setEnabled(eqEnabled);
            }
        } catch (Throwable ignored) {
        }

        if (fx.dp == null && fx.legacyEq == null && fx.bassBoost == null && fx.loudness == null) {
            return null;
        }
        return fx;
    }

    private static void applyAllParameters() {
        for (Map.Entry<Integer, SessionEffects> entry : activeSessions.entrySet()) {
            int sid = entry.getKey();
            SessionEffects fx = entry.getValue();
            if (fx == null) continue;

            // หากจำนวนแบนด์เปลี่ยน (เช่น 10 -> 15 -> 31) สร้าง DynamicsProcessing ใหม่ให้ตรงแบนด์
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P && fx.dp != null && latestFreqs.length > 0) {
                try {
                    int currentBands = fx.dp.getConfig().getPreEqBandCount();
                    if (currentBands != latestFreqs.length) {
                        fx.dp.release();
                        DynamicsProcessing.Config config = new DynamicsProcessing.Config.Builder(
                                DynamicsProcessing.VARIANT_FAVOR_FREQUENCY_RESOLUTION,
                                2, true, latestFreqs.length,
                                false, 0,
                                true, latestFreqs.length,
                                true
                        ).build();
                        fx.dp = new DynamicsProcessing(0, sid, config);
                    }
                } catch (Throwable ignored) {
                }
            }

            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P && fx.dp != null) {
                    fx.dp.setEnabled(eqEnabled);
                    if (eqEnabled) {
                        float inputGain = preampDb + masterGainDb;
                        fx.dp.setInputGainAllChannelsTo(inputGain);

                        int count = Math.min(latestFreqs.length, latestGains.length);
                        for (int i = 0; i < count; i++) {
                            float f = latestFreqs[i];
                            float g = latestGains[i];

                            // รวม Tone Boost (Bass / Mid / Treble) และ Subwoofer
                            if (f <= 250f) g += bassBoostDb;
                            else if (f <= 4000f) g += midBoostDb;
                            else g += trebleBoostDb;

                            if (subEnabled && f <= subCutoffHz) {
                                g += subGainDb;
                            }

                            g = Math.max(-24f, Math.min(24f, g));
                            DynamicsProcessing.EqBand band = new DynamicsProcessing.EqBand(true, f, g);
                            fx.dp.setPreEqBandAllChannelsTo(i, band);
                        }

                        // ตั้ง Limiter ป้องกันคลิปปิงเมื่อเปิด Master Boost
                        DynamicsProcessing.Limiter limiter = new DynamicsProcessing.Limiter(
                                true,
                                true,
                                0,
                                1.0f,
                                60.0f,
                                10.0f,
                                -0.3f,
                                masterBoostDb
                        );
                        fx.dp.setLimiterAllChannelsTo(limiter);
                    }
                } else if (fx.legacyEq != null) {
                    fx.legacyEq.setEnabled(eqEnabled);
                    if (eqEnabled && latestFreqs.length > 0) {
                        short bands = fx.legacyEq.getNumberOfBands();
                        short[] range = fx.legacyEq.getBandLevelRange();
                        for (short b = 0; b < bands; b++) {
                            int centerHz = fx.legacyEq.getCenterFreq(b) / 1000;
                            float nearestGain = findNearestGain(centerHz);
                            short levelMb = (short) Math.max(range[0], Math.min(range[1], Math.round(nearestGain * 100)));
                            fx.legacyEq.setBandLevel(b, levelMb);
                        }
                    }
                }
            } catch (Throwable ignored) {
            }

            try {
                if (fx.bassBoost != null) {
                    fx.bassBoost.setEnabled(eqEnabled);
                    float totalBass = Math.max(0f, bassBoostDb + (subEnabled ? subGainDb * 0.6f : 0f));
                    short strength = (short) Math.min(1000, Math.round((totalBass / 15f) * 1000f));
                    if (fx.bassBoost.getStrengthSupported()) {
                        fx.bassBoost.setStrength(strength);
                    }
                }
            } catch (Throwable ignored) {
            }

            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.KITKAT && fx.loudness != null) {
                    fx.loudness.setEnabled(eqEnabled);
                    int targetMb = Math.round((preampDb + masterGainDb + masterBoostDb) * 100f);
                    fx.loudness.setTargetGain(Math.max(-1500, Math.min(2000, targetMb)));
                }
            } catch (Throwable ignored) {
            }
        }
    }

    private static float findNearestGain(int targetHz) {
        if (latestFreqs.length == 0 || latestGains.length == 0) return 0f;
        int bestIdx = 0;
        float bestDiff = Math.abs(latestFreqs[0] - targetHz);
        for (int i = 1; i < latestFreqs.length; i++) {
            float diff = Math.abs(latestFreqs[i] - targetHz);
            if (diff < bestDiff) {
                bestDiff = diff;
                bestIdx = i;
            }
        }
        return latestGains[bestIdx];
    }

    private static void releaseSessionEffects(SessionEffects fx) {
        if (fx == null) return;
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P && fx.dp != null) fx.dp.release();
            if (fx.legacyEq != null) fx.legacyEq.release();
            if (fx.bassBoost != null) fx.bassBoost.release();
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.KITKAT && fx.loudness != null) fx.loudness.release();
        } catch (Throwable ignored) {
        }
    }

    private void createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                    CHANNEL_ID,
                    "No12 Equalizer Global Engine",
                    NotificationManager.IMPORTANCE_LOW
            );
            channel.setDescription("ประมวลผลเสียง EQ 31/15/10 แบนด์สำหรับทุกแอปในอุปกรณ์");
            NotificationManager manager = getSystemService(NotificationManager.class);
            if (manager != null) {
                manager.createNotificationChannel(channel);
            }
        }
    }

    private Notification buildNotification(String contentText) {
        Intent openIntent = new Intent(this, MainActivity.class);
        int flags = Build.VERSION.SDK_INT >= Build.VERSION_CODES.M
                ? PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT
                : PendingIntent.FLAG_UPDATE_CURRENT;
        PendingIntent pendingIntent = PendingIntent.getActivity(this, 0, openIntent, flags);

        Notification.Builder builder = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                ? new Notification.Builder(this, CHANNEL_ID)
                : new Notification.Builder(this);

        return builder
                .setContentTitle("No12 Equalizer • Global DSP")
                .setContentText(contentText)
                .setSmallIcon(android.R.drawable.ic_media_play)
                .setContentIntent(pendingIntent)
                .setOngoing(true)
                .build();
    }

    private static void updateNotificationText(Context ctx, String text) {
        if (ctx == null) return;
        try {
            NotificationManager manager = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
            if (manager != null) {
                Intent openIntent = new Intent(ctx, MainActivity.class);
                int flags = Build.VERSION.SDK_INT >= Build.VERSION_CODES.M
                        ? PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT
                        : PendingIntent.FLAG_UPDATE_CURRENT;
                PendingIntent pendingIntent = PendingIntent.getActivity(ctx, 0, openIntent, flags);

                Notification.Builder builder = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                        ? new Notification.Builder(ctx, CHANNEL_ID)
                        : new Notification.Builder(ctx);

                Notification notif = builder
                        .setContentTitle("No12 Equalizer • Global DSP")
                        .setContentText(text)
                        .setSmallIcon(android.R.drawable.ic_media_play)
                        .setContentIntent(pendingIntent)
                        .setOngoing(true)
                        .build();
                manager.notify(NOTIF_ID, notif);
            }
        } catch (Throwable ignored) {
        }
    }

    @Override
    public void onDestroy() {
        for (SessionEffects fx : activeSessions.values()) {
            releaseSessionEffects(fx);
        }
        activeSessions.clear();
        super.onDestroy();
    }
}