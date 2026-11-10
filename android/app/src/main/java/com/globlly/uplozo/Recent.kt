package com.globlly.uplozo

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.io.File

/**
 * Recently fixed files, to use again in the next form (the same photo goes into many forms). Kept only inside
 * the app's private storage: no other app can read them, they are never backed up, and they are deleted after
 * 30 days, when there are more than 12, or with "Clear" on the home screen.
 */
object Recent {
    private const val MAX = 12
    private const val DAYS = 30L

    private fun dir(c: Context) = File(c.filesDir, "recent").apply { mkdirs() }

    private fun prune(c: Context) {
        val now = System.currentTimeMillis()
        val all = dir(c).listFiles()?.sortedByDescending { it.lastModified() } ?: return
        all.forEachIndexed { i, f -> if (i >= MAX || now - f.lastModified() > DAYS * 86_400_000L) f.delete() }
    }

    /** Stored as "<id>__<name>", so the name the form sees stays the same. */
    fun add(c: Context, name: String, bytes: ByteArray): String {
        val id = System.currentTimeMillis().toString(36) + (100..999).random()
        File(dir(c), id + "__" + UplozoActivity.safeName(name)).writeBytes(bytes)
        prune(c)
        return id
    }

    fun file(c: Context, id: String): File? =
        if (!Regex("^[a-z0-9]{6,20}$").matches(id)) null else dir(c).listFiles()?.firstOrNull { it.name.startsWith(id + "__") }

    fun nameOf(f: File) = f.name.substringAfter("__")

    fun list(c: Context): JSONArray {
        prune(c)
        val out = JSONArray()
        dir(c).listFiles()?.sortedByDescending { it.lastModified() }?.forEach { f ->
            out.put(JSONObject().put("id", f.name.substringBefore("__")).put("name", nameOf(f)).put("size", f.length())
                .put("mime", UplozoActivity.guessMime(nameOf(f))).put("time", f.lastModified()))
        }
        return out
    }

    fun delete(c: Context, id: String) { if (id == "all") dir(c).listFiles()?.forEach { it.delete() } else file(c, id)?.delete() }
}
