package com.globlly.uplozo

import android.util.Base64
import android.webkit.JavascriptInterface
import org.json.JSONArray
import org.json.JSONObject

/**
 * What the page may ask Android to do. Only the app's own page is ever loaded (no internet, no other origins),
 * and every method acts on files the person picked or on the fixed result.
 */
class Bridge(private val a: UplozoActivity) {
    private fun ui(f: () -> Unit) = a.runOnUiThread(f)
    private fun list(json: String): List<String> = JSONArray(json).let { j -> (0 until j.length()).map { j.getString(it) } }

    @JavascriptInterface fun launchInfo(): String = a.launchInfo().toString()
    @JavascriptInterface fun pick(requestId: String, acceptJson: String, multiple: Boolean) = ui { a.pick(requestId, list(acceptJson), multiple) }
    @JavascriptInterface fun describe(id: String): String = a.describe(id).toString()

    /** Picker mode: the fixed file(s), base64, go back to the form. */
    @JavascriptInterface fun deliver(namesJson: String, mimesJson: String, b64Json: String) = ui {
        val names = list(namesJson); val b64 = list(b64Json)
        a.deliver(names.indices.map { names[it] to Base64.decode(b64[it], Base64.DEFAULT) }, list(mimesJson))
    }
    @JavascriptInterface fun deliverOriginals(idsJson: String) = ui { a.deliverOriginals(list(idsJson)) }
    @JavascriptInterface fun cancel() = ui { a.setResult(android.app.Activity.RESULT_CANCELED); a.finish() }

    @JavascriptInterface fun save(name: String, mime: String, b64: String) = ui { a.save(name, mime, Base64.decode(b64, Base64.DEFAULT)) }
    /** Keep a copy in Pictures/Uplozo or Download/Uplozo; answers with the "kept" event. */
    @JavascriptInterface fun keep(name: String, mime: String, b64: String) = ui { a.keep(name, mime, Base64.decode(b64, Base64.DEFAULT)) }
    @JavascriptInterface fun share(name: String, mime: String, b64: String) = ui { a.share(name, mime, Base64.decode(b64, Base64.DEFAULT)) }
    @JavascriptInterface fun nativeFix(requestId: String, inputId: String, ruleJson: String) = ui { a.nativeFix(requestId, inputId, JSONObject(ruleJson)) }
    @JavascriptInterface fun toast(text: String) = ui { a.toast(text) }
}
