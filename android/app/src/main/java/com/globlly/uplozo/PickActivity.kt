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
        return super.launchInfo()
            .put("accept", JSONArray(accept))
            .put("multiple", intent?.getBooleanExtra(Intent.EXTRA_ALLOW_MULTIPLE, false) ?: false)
            .put("caller", callingPackage ?: "")
    }
}
