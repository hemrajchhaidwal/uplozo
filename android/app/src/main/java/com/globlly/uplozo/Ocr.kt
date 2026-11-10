package com.globlly.uplozo

import android.content.Context
import android.net.Uri
import com.google.android.gms.tasks.Tasks
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.Text
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.devanagari.DevanagariTextRecognizerOptions
import com.google.mlkit.vision.text.latin.TextRecognizerOptions

/**
 * Reads the text in a screenshot of a form's instructions, on the phone, with Google ML Kit's English and Hindi
 * readers built into the app (works offline, also on phones without Google Play). Runs on a worker thread.
 */
object Ocr {
    private fun lines(t: Text): String = t.textBlocks.joinToString("\n") { b -> b.lines.joinToString("\n") { it.text } }

    fun read(ctx: Context, uri: Uri): String {
        val image = InputImage.fromFilePath(ctx, uri)
        val latin = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
        val latinText = try { lines(Tasks.await(latin.process(image))) } finally { latin.close() }
        // Hindi instructions: the Devanagari reader also reads English, so use it when the picture has Hindi.
        val deva = TextRecognition.getClient(DevanagariTextRecognizerOptions.Builder().build())
        val devaText = try { runCatching { lines(Tasks.await(deva.process(image))) }.getOrDefault("") } finally { deva.close() }
        val hindi = devaText.count { it in 'ऀ'..'ॿ' }
        return if (hindi >= 6) devaText else latinText
    }
}
