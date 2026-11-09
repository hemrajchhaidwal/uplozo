package com.globlly.uplozo

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.ImageDecoder
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.Rect
import android.net.Uri
import android.os.Build
import androidx.exifinterface.media.ExifInterface
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt
import kotlin.math.sqrt

/**
 * The fallback for phones whose WebView can't run the converter: photos and signatures fixed with Android's own
 * decoder (HEIC on Android 9+) and JPEG/PNG encoder. Same rule shape as the page:
 * {types:[mime], sizeKB:{min,max}, pixels:{width,height,mode:'exact'|'max'|'min'}}.
 */
object NativeImage {
    class Result(val ok: Boolean, val bytes: ByteArray = ByteArray(0), val mime: String = "", val w: Int = 0, val h: Int = 0, val quality: Int = 0, val code: String = "") {
        companion object { fun fail(code: String) = Result(false, code = code) }
    }

    fun fix(ctx: Context, uri: Uri, rule: JSONObject): Result {
        val src = decode(ctx, uri) ?: return Result.fail("decode")
        val types = rule.optJSONArray("types")?.let { a -> (0 until a.length()).map { a.getString(it) } } ?: emptyList()
        val png = types.isNotEmpty() && types.all { it == "image/png" }
        val kb = rule.optJSONObject("sizeKB")
        val minB = kb?.optDouble("min", Double.NaN)?.takeIf { !it.isNaN() }?.let { (it * 1024).toInt() }
        val maxB = kb?.optDouble("max", Double.NaN)?.takeIf { !it.isNaN() }?.let { (it * 1024).toInt() }
        val px = rule.optJSONObject("pixels")
        var bmp = plan(src, px, maxB)
        if (bmp !== src) src.recycle()
        val exact = px?.optString("mode") == "exact"
        repeat(10) {
            val enc = if (png) encodePng(bmp, maxB) else encodeJpeg(bmp, minB, maxB)
            if (enc != null) return Result(true, enc.first, if (png) "image/png" else "image/jpeg", bmp.width, bmp.height, enc.second)
            if (exact || bmp.width < 64 || bmp.height < 64) return Result.fail("tooBig")
            val next = Bitmap.createScaledBitmap(bmp, (bmp.width * 0.85).roundToInt(), (bmp.height * 0.85).roundToInt(), true)
            bmp.recycle(); bmp = next
        }
        return Result.fail("tooBig")
    }

    /** Decodes at most ~16 MP, upright (EXIF orientation applied), on white (no transparency in a JPEG). */
    private fun decode(ctx: Context, uri: Uri): Bitmap? {
        val cr = ctx.contentResolver
        if (Build.VERSION.SDK_INT >= 28) {
            runCatching {
                return ImageDecoder.decodeBitmap(ImageDecoder.createSource(cr, uri)) { d, info, _ ->
                    val s = info.size; val area = s.width.toLong() * s.height
                    if (area > 16_000_000) { val k = sqrt(16_000_000.0 / area); d.setTargetSize((s.width * k).toInt(), (s.height * k).toInt()) }
                    d.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
                }.let { flatten(it) }
            }
        }
        val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        cr.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, bounds) }
        if (bounds.outWidth <= 0) return null
        var sample = 1
        while (bounds.outWidth.toLong() / sample * (bounds.outHeight / sample) > 16_000_000) sample *= 2
        val raw = cr.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, BitmapFactory.Options().apply { inSampleSize = sample }) } ?: return null
        val rot = runCatching { cr.openInputStream(uri)?.use { ExifInterface(it).rotationDegrees } ?: 0 }.getOrDefault(0)
        val up = if (rot != 0) Bitmap.createBitmap(raw, 0, 0, raw.width, raw.height, Matrix().apply { postRotate(rot.toFloat()) }, true).also { if (it !== raw) raw.recycle() } else raw
        return flatten(up)
    }

    private fun flatten(b: Bitmap): Bitmap {
        val out = Bitmap.createBitmap(b.width, b.height, Bitmap.Config.ARGB_8888)
        Canvas(out).apply { drawColor(Color.WHITE); drawBitmap(b, 0f, 0f, null) }
        if (out !== b) b.recycle()
        return out
    }

    /** Target size: exact (centre crop to the shape, then scale), max, min, or a size that suits the KB limit. */
    fun target(w: Int, h: Int, px: JSONObject?, maxB: Int?): IntArray {
        val pw = px?.optInt("width", 0) ?: 0; val ph = px?.optInt("height", 0) ?: 0
        return when {
            pw > 0 && ph > 0 && px?.optString("mode") == "exact" -> intArrayOf(pw, ph)
            pw > 0 && ph > 0 && px?.optString("mode") == "max" -> { val s = min(1.0, min(pw.toDouble() / w, ph.toDouble() / h)); intArrayOf(max(1, (w * s).roundToInt()), max(1, (h * s).roundToInt())) }
            pw > 0 && ph > 0 && px?.optString("mode") == "min" -> { val s = max(1.0, max(pw.toDouble() / w, ph.toDouble() / h)); intArrayOf((w * s).roundToInt(), (h * s).roundToInt()) }
            maxB != null -> { val budget = maxB / 0.3; val s = min(1.0, sqrt(budget / (w.toDouble() * h))); intArrayOf(max(64, (w * s).roundToInt()), max(64, (h * s).roundToInt())) }
            else -> intArrayOf(w, h)
        }
    }

    private fun plan(src: Bitmap, px: JSONObject?, maxB: Int?): Bitmap {
        val (tw, th) = target(src.width, src.height, px, maxB).let { it[0] to it[1] }
        if (tw == src.width && th == src.height) return src
        var crop = Rect(0, 0, src.width, src.height)
        if (px?.optString("mode") == "exact") {
            val want = tw.toDouble() / th; val have = src.width.toDouble() / src.height
            crop = if (have > want) { val cw = (src.height * want).roundToInt(); Rect((src.width - cw) / 2, 0, (src.width - cw) / 2 + cw, src.height) }
                   else { val ch = (src.width / want).roundToInt(); Rect(0, (src.height - ch) / 2, src.width, (src.height - ch) / 2 + ch) }
        }
        val out = Bitmap.createBitmap(tw, th, Bitmap.Config.ARGB_8888)
        Canvas(out).apply { drawColor(Color.WHITE); drawBitmap(src, crop, Rect(0, 0, tw, th), Paint(Paint.FILTER_BITMAP_FLAG)) }
        return out
    }

    /** Best JPEG quality inside the KB range; padded up to the minimum with a comment segment if needed. */
    private fun encodeJpeg(b: Bitmap, minB: Int?, maxB: Int?): Pair<ByteArray, Int>? {
        fun jpg(q: Int) = ByteArrayOutputStream().also { b.compress(Bitmap.CompressFormat.JPEG, q, it) }.toByteArray()
        val top = jpg(92)
        if (maxB == null || top.size <= maxB) return pad(top, minB) to 92
        var lo = 20; var hi = 92; var best: Pair<ByteArray, Int>? = null
        while (lo <= hi) { val q = (lo + hi) / 2; val o = jpg(q); if (o.size <= maxB) { best = o to q; lo = q + 1 } else hi = q - 1 }
        return best?.let { pad(it.first, minB) to it.second }
    }

    private fun encodePng(b: Bitmap, maxB: Int?): Pair<ByteArray, Int>? {
        val o = ByteArrayOutputStream().also { b.compress(Bitmap.CompressFormat.PNG, 100, it) }.toByteArray()
        return if (maxB == null || o.size <= maxB) o to 100 else null
    }

    /** JPEG padding: COM (0xFFFE) segments after the JFIF header; pixels are unchanged. */
    fun pad(jpeg: ByteArray, minB: Int?): ByteArray {
        if (minB == null || jpeg.size >= minB) return jpeg
        var need = minB - jpeg.size
        val at = if (jpeg.size > 4 && jpeg[2] == 0xFF.toByte() && jpeg[3] == 0xE0.toByte()) 4 + ((jpeg[4].toInt() and 0xFF) shl 8 or (jpeg[5].toInt() and 0xFF)) else 2
        val out = ByteArrayOutputStream()
        out.write(jpeg, 0, at)
        while (need > 0) {
            val body = min(65533, max(1, need - 4))
            out.write(0xFF); out.write(0xFE); out.write((body + 2) shr 8); out.write((body + 2) and 0xFF)
            repeat(body) { out.write(0x20) }
            need -= body + 4
        }
        out.write(jpeg, at, jpeg.size - at)
        return out.toByteArray()
    }
}
