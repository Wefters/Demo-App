package dev.wefter.bridge

import android.content.ComponentName
import android.content.ContentProvider
import android.content.ContentValues
import android.content.pm.PackageManager
import android.database.Cursor
import android.net.Uri

/**
 * A provider declared in plugin.json (android.manifestEntries). Android creates providers before
 * Application.onCreate, so its log line comes first. It serves no data; it reads its own `metaData` from
 * plugin.json to prove that reached the manifest.
 */
class TestLabProvider : ContentProvider() {
    override fun onCreate(): Boolean {
        val context = context ?: return false
        TestLabLog.add(context, "provider.onCreate", "meta-data: ${providerNote(context)}")
        return true
    }

    override fun query(uri: Uri, projection: Array<out String>?, selection: String?, selectionArgs: Array<out String>?, sortOrder: String?): Cursor? = null
    override fun getType(uri: Uri): String? = null
    override fun insert(uri: Uri, values: ContentValues?): Uri? = null
    override fun delete(uri: Uri, selection: String?, selectionArgs: Array<out String>?): Int = 0
    override fun update(uri: Uri, values: ContentValues?, selection: String?, selectionArgs: Array<out String>?): Int = 0

    companion object {
        /** The provider's `dev.wefter.testlab.PROVIDER_NOTE` meta-data, or null when it is missing. */
        fun providerNote(context: android.content.Context): String? {
            val info = context.packageManager.getProviderInfo(
                    ComponentName(context, TestLabProvider::class.java),
                    PackageManager.GET_META_DATA
            )
            return info.metaData?.getString("dev.wefter.testlab.PROVIDER_NOTE")
        }
    }
}
