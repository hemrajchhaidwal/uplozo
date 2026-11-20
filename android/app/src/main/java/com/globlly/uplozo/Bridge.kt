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
    /** "Take photo": the camera app's picture comes back as a "picked" event, like a chosen file. */
    @JavascriptInterface fun takePhoto(requestId: String) = ui { a.takePhoto(requestId) }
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
    /** App mode, several fixed files: one Share. */
    @JavascriptInterface fun shareMany(namesJson: String, mimesJson: String, b64Json: String) = ui {
        val names = list(namesJson); val b64 = list(b64Json)
        a.shareMany(names.indices.map { names[it] to Base64.decode(b64[it], Base64.DEFAULT) }, list(mimesJson))
    }

    // Recently fixed files (app-private storage, 30 days, at most 12).
    @JavascriptInterface fun recentAdd(name: String, b64: String): String = a.recentAdd(name, Base64.decode(b64, Base64.DEFAULT))
    @JavascriptInterface fun recentList(): String = a.recentList()
    @JavascriptInterface fun recentDelete(id: String) = a.recentDelete(id)
    @JavascriptInterface fun recentUse(idsJson: String) = ui { a.recentUse(list(idsJson)) }
    @JavascriptInterface fun recentShare(idsJson: String) = ui { a.recentShare(list(idsJson)) }

    /** Pick a screenshot of the form's instructions and read its text on the phone; answers with "ocrDone". */
    @JavascriptInterface fun readScreenshot(requestId: String) = ui { a.readScreenshot(requestId) }
    @JavascriptInterface fun setClipboardCheck(on: Boolean) { a.clipAllowed = on }
    /** The page is listening: look at the clipboard now (and each time Uplozo comes back to the front). */
    @JavascriptInterface fun pageReady() = ui { a.pageReady = true; a.checkClipboard() }

    // Uplozo's browser: open a form's website (empty = ask for the address), the sites opened before, and the
    // limits the person chose for a site's field.
    @JavascriptInterface fun openBrowser(url: String) = ui {
        a.startActivity(android.content.Intent(a, BrowserActivity::class.java).putExtra(BrowserActivity.EXTRA_URL, url.takeIf { it.isNotBlank() }))
    }
    @JavascriptInterface fun recentSites(): String = a.getSharedPreferences("browser", android.content.Context.MODE_PRIVATE).getString("recent", "[]") ?: "[]"
    @JavascriptInterface fun forgetSite(host: String) {
        val p = a.getSharedPreferences("browser", android.content.Context.MODE_PRIVATE)
        val list = JSONArray(p.getString("recent", "[]")); val out = JSONArray()
        for (i in 0 until list.length()) if (list.getJSONObject(i).optString("host") != host) out.put(list.getJSONObject(i))
        p.edit().putString("recent", out.toString()).apply()
    }
    @JavascriptInterface fun rememberSiteRule(host: String, key: String, ruleJson: String) = SiteRules.set(a, host, key, ruleJson)
    /** Settings: sign out of every site opened in Uplozo's browser and forget them. */
    @JavascriptInterface fun clearBrowsing() = ui {
        android.webkit.CookieManager.getInstance().removeAllCookies(null)
        android.webkit.WebStorage.getInstance().deleteAllData()
        android.webkit.WebView(a).apply { clearCache(true); destroy() }
        a.getSharedPreferences("browser", android.content.Context.MODE_PRIVATE).edit().clear().apply()
        SiteRules.clear(a)
    }

    @JavascriptInterface fun nativeFix(requestId: String, inputId: String, ruleJson: String) = ui { a.nativeFix(requestId, inputId, JSONObject(ruleJson)) }
    @JavascriptInterface fun toast(text: String) = ui { a.toast(text) }
    /** Quick settings tile (Android 13+ asks the person); the answer comes back as the page event tileAdded. */
    @JavascriptInterface fun addTile() = ui { a.requestAddTile() }
    /** Opened from the tile: close Uplozo, which brings back the browser with the form. The fixed file is saved. */
    @JavascriptInterface fun backToForm() = ui { a.finish() }
}
