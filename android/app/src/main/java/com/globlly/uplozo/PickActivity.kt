package com.globlly.uplozo

import android.content.Intent
import org.json.JSONArray
import org.json.JSONObject

/**
 * Chosen in the system file picker when a website (Chrome's "Choose file") or an app asks for a file.
 * The form's accepted types come with the request; the fixed file goes back as the result.
 */
class PickActivity : UplozoActivity() {
    override val mode = "picker"

    override fun launchInfo(): JSONObject {
        val types = mutableListOf<String>()
        intent?.type?.let { types += it }
        intent?.getStringArrayExtra(Intent.EXTRA_MIME_TYPES)?.let { types += it }
        val accept = types.filter { it != "*/*" }.distinct()
        val info = super.launchInfo()
            .put("accept", JSONArray(accept))
            .put("multiple", intent?.getBooleanExtra(Intent.EXTRA_ALLOW_MULTIPLE, false) ?: false)
            .put("caller", callingPackage ?: "")
        // Opened by Uplozo's own browser: the site, the upload field's limits read from the page, and limits the
        // person chose for that field before.
        // A form field that asks for the camera (capture attribute): open the camera straight away.
        if (intent?.getBooleanExtra(EXTRA_CAPTURE, false) == true) info.put("capture", true)
        val site = intent?.getStringExtra(EXTRA_SITE)
        if (!site.isNullOrEmpty()) {
            info.put("site", site)
            val field = intent?.getStringExtra(EXTRA_FIELD)?.let { runCatching { JSONObject(it) }.getOrNull() }
            if (field != null) {
                info.put("field", field)
                SiteRules.get(this, site, field.optString("key"))?.let { info.put("saved", it) }
            }
        }
        return info
    }

    companion object {
        const val EXTRA_SITE = "com.globlly.uplozo.SITE"
        const val EXTRA_FIELD = "com.globlly.uplozo.FIELD"
        const val EXTRA_CAPTURE = "com.globlly.uplozo.CAPTURE"
    }
}

/** Limits the person chose for a site's upload field, used next time (like "saved rules" in the extension). */
object SiteRules {
    private fun prefs(c: android.content.Context) = c.getSharedPreferences("site-rules", android.content.Context.MODE_PRIVATE)
    private fun k(host: String, key: String) = host.removePrefix("www.").lowercase() + "|" + key.lowercase().take(80)
    fun get(c: android.content.Context, host: String, key: String): JSONObject? = prefs(c).getString(k(host, key), null)?.let { runCatching { JSONObject(it) }.getOrNull() }
    fun set(c: android.content.Context, host: String, key: String, rule: String) {
        if (rule.length > 4000) return
        val p = prefs(c)
        if (p.all.size > 200) p.edit().clear().apply()
        p.edit().putString(k(host, key), rule).apply()
    }
    fun clear(c: android.content.Context) = prefs(c).edit().clear().apply()
}
