package com.globlly.uplozo

import android.annotation.SuppressLint
import android.app.AlertDialog
import android.app.DownloadManager
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.os.Environment
import android.util.Base64
import android.view.Gravity
import android.view.KeyEvent
import android.view.View
import android.view.ViewGroup
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputMethodManager
import android.webkit.CookieManager
import android.webkit.JavascriptInterface
import android.webkit.SslErrorHandler
import android.webkit.URLUtil
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.ImageButton
import android.widget.LinearLayout
import android.widget.PopupMenu
import android.widget.ProgressBar
import android.widget.TextView
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.SystemBarStyle
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import org.json.JSONArray
import org.json.JSONObject

/**
 * Uplozo's built-in browser: open a form's website here and every "Choose file" is fixed automatically. A small
 * script (assets/inject/page.js, the Chrome extension's own field reader) tells the app the tapped field's limits;
 * the file chooser then opens Uplozo's screen with those limits, and the fixed file goes into the form.
 *
 * Pages load from their own websites as in any browser. Uplozo never sends your files anywhere except to the form
 * you are filling in, and the injected script reads only upload fields and their help text.
 */
class BrowserActivity : ComponentActivity() {
    private lateinit var web: WebView
    private lateinit var address: EditText
    private lateinit var progress: ProgressBar
    private var fileCallback: ValueCallback<Array<Uri>>? = null
    @Volatile private var lastField: Pair<Long, String>? = null
    private val inject by lazy { assets.open("inject/page.js").bufferedReader().use { it.readText() } }

    private val chooser = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { res ->
        val cb = fileCallback ?: return@registerForActivityResult
        fileCallback = null
        val uris = mutableListOf<Uri>()
        if (res.resultCode == RESULT_OK) res.data?.let { d ->
            d.clipData?.let { c -> for (i in 0 until c.itemCount) uris += c.getItemAt(i).uri }
            if (uris.isEmpty()) d.data?.let { uris += it }
        }
        cb.onReceiveValue(if (uris.isEmpty()) null else uris.toTypedArray())
    }

    /** What the page script may call: report the tapped upload field, and save a file the page made (blob:). */
    inner class PageBridge {
        @JavascriptInterface fun field(json: String) { if (json.length < 20_000) lastField = System.currentTimeMillis() to json }
        @JavascriptInterface fun saveBlob(b64: String, name: String, mime: String) = runOnUiThread { saveDownload(Base64.decode(b64, Base64.DEFAULT), name, mime) }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        // Green bar behind light status-bar icons; the page area runs down to the navigation bar.
        enableEdgeToEdge(statusBarStyle = SystemBarStyle.dark(Color.parseColor("#0B6E63")))
        super.onCreate(savedInstanceState)
        web = try { WebView(this) } catch (e: Exception) {
            setContentView(TextView(this).apply { setPadding(48, 96, 48, 48); textSize = 17f; text = getString(R.string.no_webview) }); return
        }
        setContentView(layout())
        web.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            allowFileAccess = false
            allowContentAccess = true   // the fixed file is handed to the page as a content:// address
            loadWithOverviewMode = true
            useWideViewPort = true
            builtInZoomControls = true
            displayZoomControls = false
            mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE // some government sites still mix http images
            setSupportMultipleWindows(false) // pop-up pages open in place; Back returns
        }
        CookieManager.getInstance().setAcceptCookie(true)
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, true) // payment and login pages in frames
        web.addJavascriptInterface(PageBridge(), "UplozoPage")
        // The field reader runs in every page and frame from the start; old WebViews get it after each page loads.
        var early = false
        if (WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
            WebViewCompat.addDocumentStartJavaScript(web, inject, setOf("*")); early = true
        }

        web.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean = handleSpecial(request.url)
            override fun onPageStarted(view: WebView, url: String?, favicon: android.graphics.Bitmap?) {
                showUrl(url); progress.visibility = View.VISIBLE
            }
            override fun onPageFinished(view: WebView, url: String?) {
                showUrl(url); progress.visibility = View.GONE
                if (!early) view.evaluateJavascript(inject, null) // old WebView: main page only, after it loads
                if (url != null && url.startsWith("http")) remember(url, view.title)
            }
            override fun onReceivedSslError(view: WebView, handler: SslErrorHandler, error: android.net.http.SslError) {
                handler.cancel() // never accept a broken certificate on a page where documents are uploaded
                Toast.makeText(this@BrowserActivity, R.string.br_ssl, Toast.LENGTH_LONG).show()
            }
            @androidx.annotation.RequiresApi(26)
            override fun onRenderProcessGone(view: WebView, detail: android.webkit.RenderProcessGoneDetail): Boolean {
                (view.parent as? ViewGroup)?.removeView(view)
                Toast.makeText(this@BrowserActivity, R.string.page_restarted, Toast.LENGTH_LONG).show()
                recreate(); return true
            }
        }
        web.webChromeClient = object : WebChromeClient() {
            override fun onProgressChanged(view: WebView, p: Int) { progress.progress = p }
            override fun onShowFileChooser(view: WebView, cb: ValueCallback<Array<Uri>>, params: FileChooserParams): Boolean {
                fileCallback?.onReceiveValue(null)
                fileCallback = cb
                // The field the person just tapped (reported a moment ago by the page script).
                val field = lastField?.takeIf { System.currentTimeMillis() - it.first < 5000 }?.second
                lastField = null
                val types = mimes(params.acceptTypes)
                val i = Intent(this@BrowserActivity, PickActivity::class.java)
                    .setType(if (types.size == 1) types[0] else "*/*")
                    .putExtra(Intent.EXTRA_MIME_TYPES, types.toTypedArray())
                    .putExtra(Intent.EXTRA_ALLOW_MULTIPLE, params.mode == FileChooserParams.MODE_OPEN_MULTIPLE)
                    .putExtra(PickActivity.EXTRA_SITE, Uri.parse(web.url ?: "").host ?: "")
                    .putExtra(PickActivity.EXTRA_CAPTURE, params.isCaptureEnabled)
                if (field != null) i.putExtra(PickActivity.EXTRA_FIELD, field)
                return try { chooser.launch(i); true } catch (e: Exception) { fileCallback = null; false }
            }
        }
        web.setDownloadListener { url, ua, disposition, mime, _ -> download(url, ua, disposition, mime) }

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() { if (web.canGoBack()) web.goBack() else finish() }
        })
        if (savedInstanceState != null) web.restoreState(savedInstanceState)
        else startUrl(intent)?.let { open(it) } ?: run { address.requestFocus(); showKeyboard() }
    }

    override fun onNewIntent(intent: Intent) { super.onNewIntent(intent); startUrl(intent)?.let { open(it) } }
    override fun onSaveInstanceState(outState: Bundle) { super.onSaveInstanceState(outState); if (::web.isInitialized) web.saveState(outState) }
    override fun onDestroy() { if (::web.isInitialized) web.destroy(); super.onDestroy() }

    /** A link shared from another app ("Share → Uplozo"), or given by Uplozo's home screen. */
    private fun startUrl(i: Intent?): String? {
        i ?: return null
        i.getStringExtra(EXTRA_URL)?.let { return it }
        if (i.action == Intent.ACTION_SEND) return Regex("https?://\\S+").find(i.getStringExtra(Intent.EXTRA_TEXT) ?: "")?.value
        if (i.action == Intent.ACTION_VIEW) return i.dataString
        return null
    }

    private fun open(text: String) {
        val t = text.trim()
        if (t.isEmpty()) return
        val url = when {
            Regex("^https?://", RegexOption.IGNORE_CASE).containsMatchIn(t) -> t
            !t.contains(' ') && t.contains('.') -> "https://$t"
            else -> "https://www.google.com/search?q=" + Uri.encode(t)
        }
        web.loadUrl(url)
        web.requestFocus()
        hideKeyboard()
    }

    /** Links the browser should not open itself: payment apps, phone, mail, Google sign-in. */
    private fun handleSpecial(u: Uri): Boolean {
        val scheme = u.scheme ?: return false
        if (scheme == "http" || scheme == "https") {
            if (u.host == "accounts.google.com" && (u.path ?: "").contains("signin", true)) { googleSignIn(u); return true }
            return false
        }
        val i = if (scheme == "intent") runCatching { Intent.parseUri(u.toString(), Intent.URI_INTENT_SCHEME) }.getOrNull() else Intent(Intent.ACTION_VIEW, u)
        if (i == null) return true
        i.addCategory(Intent.CATEGORY_BROWSABLE); i.component = null; i.selector = null
        try { startActivity(i) } catch (e: Exception) {
            val fallback = i.getStringExtra("browser_fallback_url")
            if (fallback != null) web.loadUrl(fallback) else Toast.makeText(this, R.string.br_no_app, Toast.LENGTH_SHORT).show()
        }
        return true
    }

    private fun googleSignIn(u: Uri) {
        AlertDialog.Builder(this).setTitle(R.string.br_google_title).setMessage(R.string.br_google_text)
            .setPositiveButton(R.string.br_open_chrome) { _, _ -> openOutside(web.url ?: u.toString()) }
            .setNegativeButton(R.string.br_stay, null).show()
    }

    private fun openOutside(url: String) = runCatching { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)).addCategory(Intent.CATEGORY_BROWSABLE)) }

    // ---- downloads (application forms, receipts, admit cards) ---------------------------------------------------

    private fun download(url: String, ua: String?, disposition: String?, mime: String?) {
        if (url.startsWith("blob:") || url.startsWith("data:")) {
            // Made by the page itself: read it inside the page and hand it over.
            val name = URLUtil.guessFileName(url, disposition, mime)
            web.evaluateJavascript("""(async()=>{try{const b=await (await fetch(${JSONObject.quote(url)})).blob();const r=new FileReader();r.onload=()=>UplozoPage.saveBlob(String(r.result).split(',')[1],${JSONObject.quote(name)},b.type||${JSONObject.quote(mime ?: "")});r.readAsDataURL(b)}catch(e){}})()""", null)
            return
        }
        try {
            val name = URLUtil.guessFileName(url, disposition, mime)
            val r = DownloadManager.Request(Uri.parse(url))
                .setMimeType(mime)
                .addRequestHeader("Cookie", CookieManager.getInstance().getCookie(url) ?: "")
                .addRequestHeader("User-Agent", ua ?: web.settings.userAgentString)
                .setTitle(name)
                .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
            // Android 7-9 without storage access: Uplozo's own folder (the download notification opens it).
            if (android.os.Build.VERSION.SDK_INT >= 29 || checkSelfPermission(android.Manifest.permission.WRITE_EXTERNAL_STORAGE) == android.content.pm.PackageManager.PERMISSION_GRANTED)
                r.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, name)
            else r.setDestinationInExternalFilesDir(this, Environment.DIRECTORY_DOWNLOADS, name)
            getSystemService(DownloadManager::class.java).enqueue(r)
            Toast.makeText(this, getString(R.string.br_downloading, name), Toast.LENGTH_SHORT).show()
        } catch (e: Exception) { openOutside(url) }
    }

    private fun saveDownload(bytes: ByteArray, name: String, mime: String) {
        val ok = runCatching {
            if (android.os.Build.VERSION.SDK_INT >= 29) {
                val v = android.content.ContentValues().apply {
                    put(android.provider.MediaStore.MediaColumns.DISPLAY_NAME, UplozoActivity.safeName(name))
                    put(android.provider.MediaStore.MediaColumns.MIME_TYPE, mime.ifBlank { UplozoActivity.guessMime(name) })
                    put(android.provider.MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS)
                }
                val uri = contentResolver.insert(android.provider.MediaStore.Downloads.getContentUri(android.provider.MediaStore.VOLUME_EXTERNAL_PRIMARY), v)!!
                contentResolver.openOutputStream(uri)!!.use { it.write(bytes) }
            } else {
                @Suppress("DEPRECATION")
                java.io.File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS), UplozoActivity.safeName(name)).writeBytes(bytes)
            }
        }.isSuccess
        Toast.makeText(this, if (ok) getString(R.string.br_saved, name) else getString(R.string.br_save_failed), Toast.LENGTH_SHORT).show()
    }

    // ---- recent sites (shown on Uplozo's home screen) -------------------------------------------------------------

    private fun remember(url: String, title: String?) {
        val prefs = getSharedPreferences("browser", MODE_PRIVATE)
        val host = Uri.parse(url).host ?: return
        val list = JSONArray(prefs.getString("recent", "[]"))
        val out = JSONArray().put(JSONObject().put("url", url).put("host", host).put("title", (title ?: host).take(80)).put("time", System.currentTimeMillis()))
        for (i in 0 until list.length()) { val o = list.getJSONObject(i); if (o.optString("host") != host && out.length() < 8) out.put(o) }
        prefs.edit().putString("recent", out.toString()).apply()
    }

    // ---- the bar at the top ------------------------------------------------------------------------------------------

    private fun dp(v: Int) = (v * resources.displayMetrics.density).toInt()

    private fun layout(): View {
        val brand = Color.parseColor("#0B6E63")
        val root = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setBackgroundColor(brand) }
        val bar = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL; setPadding(dp(4), dp(4), dp(4), dp(4)); setBackgroundColor(brand) }
        val close = ImageButton(this).apply {
            setImageResource(R.drawable.ic_br_close); setBackgroundColor(Color.TRANSPARENT); contentDescription = getString(R.string.br_close)
            setOnClickListener { finish() }
        }
        address = EditText(this).apply {
            setSingleLine(); textSize = 15f; hint = getString(R.string.br_hint); setTextColor(Color.parseColor("#14211F"))
            setHintTextColor(Color.parseColor("#6B7A76")); setPadding(dp(12), dp(8), dp(12), dp(8))
            background = android.graphics.drawable.GradientDrawable().apply { setColor(Color.WHITE); cornerRadius = dp(20).toFloat() }
            imeOptions = EditorInfo.IME_ACTION_GO; inputType = android.text.InputType.TYPE_TEXT_VARIATION_URI or android.text.InputType.TYPE_CLASS_TEXT
            setSelectAllOnFocus(true)
            setOnEditorActionListener { _, a, e -> if (a == EditorInfo.IME_ACTION_GO || e?.keyCode == KeyEvent.KEYCODE_ENTER) { open(text.toString()); true } else false }
            contentDescription = getString(R.string.br_hint)
        }
        val menu = ImageButton(this).apply {
            setImageResource(R.drawable.ic_br_more); setBackgroundColor(Color.TRANSPARENT); contentDescription = getString(R.string.br_menu)
            setOnClickListener { v -> showMenu(v) }
        }
        bar.addView(close, LinearLayout.LayoutParams(dp(48), dp(48)))
        bar.addView(address, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        bar.addView(menu, LinearLayout.LayoutParams(dp(48), dp(48)))
        progress = ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal).apply { max = 100; visibility = View.GONE }
        val tip = TextView(this).apply {
            // Sent from Chrome's Share menu: the person's Chrome login doesn't come along, so say it once.
            text = if (intent?.action == Intent.ACTION_SEND) getString(R.string.br_tip) + " " + getString(R.string.br_tip_login) else getString(R.string.br_tip); textSize = 13f; setPadding(dp(16), dp(8), dp(16), dp(8))
            setBackgroundColor(Color.parseColor("#E3F1EE")); setTextColor(Color.parseColor("#0B4F47"))
        }
        root.addView(bar, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
        root.addView(progress, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(3)))
        root.addView(tip, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
        val page = FrameLayout(this).apply { setBackgroundColor(Color.WHITE); addView(web) }
        root.addView(page, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f))
        keepClearOfSystemBars(root, top = root, bottom = page)
        return root
    }

    private fun showUrl(url: String?) { if (url != null && !address.hasFocus()) address.setText(url) }

    private fun showMenu(anchor: View) {
        val m = PopupMenu(this, anchor)
        m.menu.add(0, 1, 0, R.string.br_reload); m.menu.add(0, 2, 0, R.string.br_open_chrome)
        m.menu.add(0, 3, 0, R.string.br_copy); m.menu.add(0, 4, 0, R.string.br_close)
        m.setOnMenuItemClickListener {
            when (it.itemId) {
                1 -> web.reload()
                2 -> web.url?.let { u -> openOutside(u) }
                3 -> getSystemService(ClipboardManager::class.java)?.setPrimaryClip(ClipData.newPlainText("link", web.url ?: ""))
                4 -> finish()
            }
            true
        }
        m.show()
    }

    private fun showKeyboard() = address.post { getSystemService(InputMethodManager::class.java)?.showSoftInput(address, 0) }
    private fun hideKeyboard() = getSystemService(InputMethodManager::class.java)?.hideSoftInputFromWindow(address.windowToken, 0)

    companion object {
        const val EXTRA_URL = "com.globlly.uplozo.URL"

        // The page's accept list (for example "image/jpeg" or ".pdf") as MIME types for the picker.
        fun mimes(accept: Array<String>?): List<String> {
            val out = linkedSetOf<String>()
            accept?.flatMap { it.split(',') }?.map { it.trim().lowercase() }?.filter { it.isNotEmpty() }?.forEach { a ->
                out += if (a.startsWith(".")) UplozoActivity.guessMime("x$a").takeIf { m -> m != "application/octet-stream" } ?: "*/*"
                       else if (a == "image/jpg") "image/jpeg" else a
            }
            return if (out.isEmpty() || "*/*" in out) listOf("*/*") else out.toList()
        }
    }
}
