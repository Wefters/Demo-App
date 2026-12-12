package dev.wefter.bridge

import android.Manifest
import android.app.Application
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.graphics.Bitmap
import android.graphics.Canvas
import android.media.MediaPlayer
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.util.Base64
import androidx.core.content.ContextCompat
import java.io.ByteArrayOutputStream
import java.io.File
import org.json.JSONObject

/**
 * Device test plugin for the community plugin features: components, meta-data, queries, resources, a Gradle
 * platform, a local .aar and app lifecycle hooks. The Test Lab page in Demo-App calls each method and shows
 * whether the result is the expected one.
 */
class TestLabPlugin(context: Context, dispatcher: BridgeDispatcher) : WefterPlugin(context, dispatcher) {

    companion object {
        /** Launch hook. Throws (after logging) when Test Lab asked for it, to show the next plugin still runs. */
        fun onApplicationCreate(app: Application) {
            if (TestLabLog.takeThrowFlag(app)) {
                TestLabLog.add(app, "onApplicationCreate", "throwing on purpose (test-lab-order should still log)")
                throw IllegalStateException("Test Lab: intentional launch hook failure")
            }
            TestLabLog.add(app, "onApplicationCreate", "order: first")
        }

        /** Try it: adb shell am send-trim-memory <application id> RUNNING_LOW */
        fun onTrimMemory(app: Application, level: Int) {
            TestLabLog.add(app, "onTrimMemory", "level $level")
        }

        /** Rotate the device or switch dark mode. */
        fun onConfigurationChanged(app: Application, newConfig: Configuration) {
            val orientation = if (newConfig.orientation == Configuration.ORIENTATION_LANDSCAPE) "landscape" else "portrait"
            val night = (newConfig.uiMode and Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES
            TestLabLog.add(app, "onConfigurationChanged", "$orientation, ${if (night) "dark" else "light"} mode")
        }
    }

    private var player: MediaPlayer? = null

    /** The notification permission the service needs on Android 13+ (granted on older versions). */
    @WefterMethod
    fun checkPermissions(payload: JSONObject, callback: (Result<Any>) -> Unit) {
        resolve(callback, JSONObject().put("notifications", notificationState().toString()))
    }

    @WefterMethod
    fun requestPermissions(payload: JSONObject, callback: (Result<Any>) -> Unit) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
            resolve(callback, JSONObject().put("notifications", PermissionState.GRANTED.toString()))
            return
        }
        requestPermissions(listOf(Manifest.permission.POST_NOTIFICATIONS)) { states ->
            val state = states[Manifest.permission.POST_NOTIFICATIONS] ?: PermissionState.DENIED
            resolve(callback, JSONObject().put("notifications", state.toString()))
        }
    }

    private fun notificationState(): PermissionState =
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) PermissionState.GRANTED
            else checkPermissions(listOf(Manifest.permission.POST_NOTIFICATIONS))[Manifest.permission.POST_NOTIFICATIONS]
                    ?: PermissionState.PROMPT

    @WefterMethod
    fun getHookLog(payload: JSONObject, callback: (Result<Any>) -> Unit) {
        resolve(callback, JSONObject().put("entries", TestLabLog.read(context)))
    }

    @WefterMethod
    fun clearHookLog(payload: JSONObject, callback: (Result<Any>) -> Unit) {
        TestLabLog.clear(context)
        resolve(callback)
    }

    @WefterMethod
    fun setThrowOnNextLaunch(payload: JSONObject, callback: (Result<Any>) -> Unit) {
        TestLabLog.setThrowFlag(context, payload.optBoolean("enabled", true))
        resolve(callback)
    }

    /** Values that only exist when plugin.json reached the manifest: app and provider meta-data. */
    @WefterMethod
    fun readDeclaredValues(payload: JSONObject, callback: (Result<Any>) -> Unit) {
        val appInfo = context.packageManager.getApplicationInfo(context.packageName, PackageManager.GET_META_DATA)
        resolve(
                callback,
                JSONObject()
                        .put("appMetaData", appInfo.metaData?.getString("dev.wefter.testlab.API_KEY") ?: JSONObject.NULL)
                        .put("providerMetaData", TestLabProvider.providerNote(context) ?: JSONObject.NULL)
        )
    }

    /** Whether Chrome is visible. On Android 11+ that needs the plugin's <queries> entry. */
    @WefterMethod
    fun canSeeOtherApp(payload: JSONObject, callback: (Result<Any>) -> Unit) {
        val visible = try {
            context.packageManager.getPackageInfo("com.android.chrome", 0)
            true
        } catch (e: PackageManager.NameNotFoundException) {
            false
        }
        resolve(callback, JSONObject().put("target", "com.android.chrome").put("visible", visible))
    }

    /** The plugin's drawable resource, rendered to a PNG data URL. */
    @WefterMethod
    fun getIcon(payload: JSONObject, callback: (Result<Any>) -> Unit) {
        val id = context.resources.getIdentifier("test_lab_icon", "drawable", context.packageName)
        val drawable = if (id != 0) ContextCompat.getDrawable(context, id) else null
        if (drawable == null) {
            reject(callback, "NOT_FOUND", "drawable/test_lab_icon is not in the app")
            return
        }
        val bitmap = Bitmap.createBitmap(96, 96, Bitmap.Config.ARGB_8888)
        drawable.setBounds(0, 0, 96, 96)
        drawable.draw(Canvas(bitmap))
        val png = ByteArrayOutputStream().also { bitmap.compress(Bitmap.CompressFormat.PNG, 100, it) }.toByteArray()
        resolve(callback, JSONObject().put("dataUrl", "data:image/png;base64," + Base64.encodeToString(png, Base64.NO_WRAP)))
    }

    /** Plays the plugin's raw resource. */
    @WefterMethod
    fun playChime(payload: JSONObject, callback: (Result<Any>) -> Unit) {
        val id = context.resources.getIdentifier("test_lab_chime", "raw", context.packageName)
        if (id == 0) {
            reject(callback, "NOT_FOUND", "raw/test_lab_chime is not in the app")
            return
        }
        Handler(Looper.getMainLooper()).post {
            player?.release()
            player = MediaPlayer.create(context, id)?.apply {
                setOnCompletionListener { it.release(); if (player === it) player = null }
                start()
            }
        }
        resolve(callback, JSONObject().put("playing", true))
    }

    /** Starts the foreground service, asking for the notification permission first on Android 13+. */
    @WefterMethod
    fun startService(payload: JSONObject, callback: (Result<Any>) -> Unit) {
        val start = {
            ContextCompat.startForegroundService(context, Intent(context, TestLabService::class.java))
            resolve(callback, JSONObject().put("started", true))
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            requestPermissions(listOf(Manifest.permission.POST_NOTIFICATIONS)) { states ->
                if (states[Manifest.permission.POST_NOTIFICATIONS] == PermissionState.GRANTED) {
                    start()
                } else {
                    reject(callback, "PERMISSION_DENIED", "Allow notifications to see the Test Lab service's notification")
                }
            }
        } else {
            start()
        }
    }

    /** Writes a text file and opens the share sheet with a content:// URI from the shell's WefterFiles. */
    @WefterMethod
    fun shareFile(payload: JSONObject, callback: (Result<Any>) -> Unit) {
        val file = File(WefterFiles.sharedDir(context), "test-lab.txt")
        file.writeText("Shared by the Wefter Test Lab plugin at ${System.currentTimeMillis()}\n")
        val uri = WefterFiles.uriFor(context, file)
        val send = Intent(Intent.ACTION_SEND)
                .setType("text/plain")
                .putExtra(Intent.EXTRA_STREAM, uri)
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        Handler(Looper.getMainLooper()).post {
            appActivity.startActivity(Intent.createChooser(send, "Share test file"))
        }
        resolve(callback, JSONObject().put("uri", uri.toString()))
    }

    /** OkHttp's version: comes from the plugin's Gradle platform (BoM), since the library has none of its own. */
    @WefterMethod
    fun okHttpVersion(payload: JSONObject, callback: (Result<Any>) -> Unit) {
        resolve(callback, JSONObject().put("version", okhttp3.OkHttp.VERSION))
    }

    /** Calls the class inside the plugin's local test-lab-native.aar. */
    @WefterMethod
    fun callAar(payload: JSONObject, callback: (Result<Any>) -> Unit) {
        resolve(callback, JSONObject().put("greeting", dev.wefter.testlab.nativelib.TestLabNative.greeting()))
    }

    @WefterMethod
    fun scheduleBackgroundTask(payload: JSONObject, callback: (Result<Any>) -> Unit) {
        reject(callback, "UNAVAILABLE", "Background tasks (BGTaskScheduler) are iOS only")
    }

    @WefterMethod
    fun startBackgroundDownload(payload: JSONObject, callback: (Result<Any>) -> Unit) {
        reject(callback, "UNAVAILABLE", "Background URL sessions are iOS only")
    }

    override fun onDestroy() {
        player?.release()
        player = null
    }
}
