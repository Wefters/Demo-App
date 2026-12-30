package dev.wefter.bridge

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat

/**
 * A foreground service (type dataSync) declared in plugin.json. It shows a notification with the plugin's
 * own drawable as the small icon, logs, and stops itself after 10 seconds.
 */
class TestLabService : Service() {
    private val handler = Handler(Looper.getMainLooper())

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val manager = getSystemService(NotificationManager::class.java)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            manager.createNotificationChannel(
                    NotificationChannel(CHANNEL, "Test Lab", NotificationManager.IMPORTANCE_LOW)
            )
        }
        val icon = resources.getIdentifier("test_lab_icon", "drawable", packageName)
        val notification = NotificationCompat.Builder(this, CHANNEL)
                .setSmallIcon(if (icon != 0) icon else android.R.drawable.stat_notify_sync)
                .setContentTitle("Test Lab service")
                .setContentText("Running for 10 seconds (plugin icon: ${if (icon != 0) "yes" else "missing"})")
                .setOngoing(true)
                .build()
        val type = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC else 0
        ServiceCompat.startForeground(this, NOTIFICATION_ID, notification, type)
        TestLabLog.add(this, "service.start", "foreground, type dataSync")
        handler.postDelayed({
            TestLabLog.add(this, "service.stop", "after 10 seconds")
            ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE)
            stopSelf()
        }, 10_000)
        return START_NOT_STICKY
    }

    private companion object {
        const val CHANNEL = "wefter_test_lab"
        const val NOTIFICATION_ID = 7301
    }
}
