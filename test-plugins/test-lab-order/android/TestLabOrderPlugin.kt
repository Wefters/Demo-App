package dev.wefter.bridge

import android.app.Application
import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

/**
 * Device test plugin with only an app launch hook. It is listed after `test-lab` in wefter.config.json, so
 * the Test Lab hook log shows that hooks run in config order, and that a `test-lab` hook that throws doesn't
 * stop this one.
 */
class TestLabOrderPlugin(context: Context, dispatcher: BridgeDispatcher) : WefterPlugin(context, dispatcher) {
    companion object {
        /** Runs at launch, after `test-lab`'s hook. */
        fun onApplicationCreate(app: Application) {
            TestLabOrderLog.add(app, "onApplicationCreate", "order: second (listed after test-lab)")
        }
    }
}

/**
 * Appends to the hook log Test Lab shows. Same storage as `test-lab`'s log, kept separate so this plugin
 * works on its own.
 */
object TestLabOrderLog {
    fun add(context: Context, event: String, detail: String) {
        val prefs = context.getSharedPreferences("wefter_test_lab", Context.MODE_PRIVATE)
        val entries = JSONArray(prefs.getString("log", "[]"))
        entries.put(
                JSONObject()
                        .put("time", System.currentTimeMillis())
                        .put("plugin", "test-lab-order")
                        .put("event", event)
                        .put("detail", detail)
        )
        while (entries.length() > 200) entries.remove(0)
        prefs.edit().putString("log", entries.toString()).apply()
    }
}
