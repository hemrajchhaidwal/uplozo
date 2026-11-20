package com.globlly.uplozo

import android.app.PendingIntent
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.service.quicksettings.Tile
import android.service.quicksettings.TileService

/**
 * The Uplozo button in quick settings (swipe down from the top of the screen). In the middle of a form in Chrome,
 * one tap opens Uplozo with the file list already open; the fixed file is saved where every file picker shows it
 * first, and "Back to the form" returns to Chrome. Chrome on Android has no extensions, so this is the shortest
 * way in from any browser. No permission is needed.
 */
class UplozoTile : TileService() {
    override fun onStartListening() {
        qsTile?.apply {
            state = Tile.STATE_INACTIVE
            label = getString(R.string.tile_label)
            if (Build.VERSION.SDK_INT >= 29) subtitle = getString(R.string.tile_sub)
            updateTile()
        }
    }

    override fun onClick() {
        val open = Intent(this, MainActivity::class.java)
            .setAction(Intent.ACTION_VIEW)
            .setData(Uri.parse(MainActivity.FROM_TILE))
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK)
        val go = Runnable {
            if (Build.VERSION.SDK_INT >= 34) {
                startActivityAndCollapse(PendingIntent.getActivity(this, 0, open, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT))
            } else {
                startOld(open)
            }
        }
        // On the lock screen, ask to unlock first: the person's files are behind it.
        if (isLocked) unlockAndRun(go) else go.run()
    }

    // Android 7-13 only (the PendingIntent form exists from Android 14).
    @android.annotation.SuppressLint("StartActivityAndCollapseDeprecated")
    @Suppress("DEPRECATION")
    private fun startOld(open: Intent) = startActivityAndCollapse(open)
}
