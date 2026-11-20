package com.globlly.uplozo

import android.content.Intent
import android.net.Uri
import android.os.Build
import org.json.JSONObject

/** From the home screen (or "Share → Uplozo"): fix a file, then save or share the fixed copy. */
class MainActivity : UplozoActivity() {
    override val mode = "app"

    override fun launchInfo(): JSONObject {
        val info = super.launchInfo()
        if (intent?.action == Intent.ACTION_SEND) {
            val uri: Uri? = if (Build.VERSION.SDK_INT >= 33) intent.getParcelableExtra(Intent.EXTRA_STREAM, Uri::class.java)
                else @Suppress("DEPRECATION") intent.getParcelableExtra(Intent.EXTRA_STREAM)
            if (uri != null) info.put("shared", describe(addInput(uri)))
        }
        // Home-screen shortcuts (press and hold the icon): uplozo://preset/photo, /signature, /pdf.
        intent?.data?.takeIf { it.scheme == "uplozo" && it.host == "preset" }?.lastPathSegment
            ?.takeIf { it in setOf("photo", "sig", "pdf") }?.let { info.put("preset", it) }
        // The quick settings tile (UplozoTile): fixing a file for a form that is open in Chrome or another browser.
        if (intent?.dataString == FROM_TILE) info.put("tile", true)
        info.put("canAddTile", Build.VERSION.SDK_INT >= 33)
        return info
    }

    companion object { const val FROM_TILE = "uplozo://form" }
}
