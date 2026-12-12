package dev.wefter.bridge

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/**
 * A receiver declared in plugin.json for BOOT_COMPLETED. Test it without rebooting:
 * adb shell am broadcast -a android.intent.action.BOOT_COMPLETED -p <application id>
 */
class TestLabBootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        TestLabLog.add(context, "bootReceiver", intent.action ?: "no action")
    }
}
