package dev.wefter.bridge

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

/**
 * The hook log Test Lab shows: one line per native entry point that ran (launch hooks, the provider, the boot
 * receiver, the service, trim memory, configuration changes). Kept in SharedPreferences because most of
 * these run when no page is open.
 */
object TestLabLog {
    private const val PREFS = "wefter_test_lab"
    private const val KEY = "log"
    private const val MAX_ENTRIES = 200

    fun add(context: Context, event: String, detail: String = "") {
        val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val entries = JSONArray(prefs.getString(KEY, "[]"))
        entries.put(
                JSONObject()
                        .put("time", System.currentTimeMillis())
                        .put("plugin", "test-lab")
                        .put("event", event)
                        .put("detail", detail)
        )
        while (entries.length() > MAX_ENTRIES) entries.remove(0)
        // commit, not apply: a hook may throw right after logging, and the line must survive.
        prefs.edit().putString(KEY, entries.toString()).commit()
    }

    fun read(context: Context): JSONArray =
            JSONArray(context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY, "[]"))

    fun clear(context: Context) {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().remove(KEY).commit()
    }

    /** Whether the next launch hook should throw, for the "a throwing hook doesn't stop the others" check. */
    fun takeThrowFlag(context: Context): Boolean {
        val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val flag = prefs.getBoolean("throwOnNextLaunch", false)
        if (flag) prefs.edit().putBoolean("throwOnNextLaunch", false).commit()
        return flag
    }

    fun setThrowFlag(context: Context, value: Boolean) {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putBoolean("throwOnNextLaunch", value).commit()
    }
}
