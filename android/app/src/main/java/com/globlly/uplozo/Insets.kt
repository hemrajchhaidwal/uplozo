package com.globlly.uplozo

import android.view.View
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat

/**
 * Android 15 and newer draw every app behind the status bar and the navigation bar. Keep Uplozo's content clear of
 * them (and of the keyboard and camera cut-outs) on every Android version: `top` gets the status bar's height,
 * `bottom` the navigation bar's or the keyboard's, whichever is taller.
 */
fun keepClearOfSystemBars(root: View, top: View = root, bottom: View = root) {
    ViewCompat.setOnApplyWindowInsetsListener(root) { _, insets ->
        val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
        val ime = insets.getInsets(WindowInsetsCompat.Type.ime())
        top.setPadding(bars.left, bars.top, bars.right, if (top === bottom) maxOf(bars.bottom, ime.bottom) else top.paddingBottom)
        if (top !== bottom) bottom.setPadding(bottom.paddingLeft, bottom.paddingTop, bottom.paddingRight, maxOf(bars.bottom, ime.bottom))
        WindowInsetsCompat.CONSUMED
    }
    ViewCompat.requestApplyInsets(root)
}
