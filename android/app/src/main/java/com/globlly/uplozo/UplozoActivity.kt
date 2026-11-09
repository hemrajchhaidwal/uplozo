package com.globlly.uplozo

import android.annotation.SuppressLint
import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.provider.OpenableColumns
import android.util.Base64
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.TextView
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.FileProvider
import androidx.webkit.WebViewAssetLoader
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors

/**
 * One screen, two ways in. The page (assets/www/app.html) is the whole interface and the converter; this class
 * gives it what only Android can: the system file picker, reading picked files, and handing the result back.
 *
 * Files never leave the phone: the app has no internet permission, and the page is served from the APK itself
 * through WebViewAssetLoader (https://appassets.androidplatform.net/assets/...). Picked files are streamed to the
 * page at /input/<id>, so even large scans never pass through a JavaScript string.
 */
abstract class UplozoActivity : ComponentActivity() {
    /** "picker" when a form asked for a file (the result goes back to it), "app" when opened from the home screen. */
    abstract val mode: String

    lateinit var web: WebView
    val inputs = ConcurrentHashMap<String, Uri>()
    private var seq = 0
    private val worker = Executors.newSingleThreadExecutor()
    private var pendingPick: String? = null
    private var pendingSave: Pair<String, ByteArray>? = null

    private val openDocs = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { res ->
        val req = pendingPick ?: return@registerForActivityResult
        pendingPick = null
        val uris = mutableListOf<Uri>()
        res.data?.let { d ->
            d.clipData?.let { c -> for (i in 0 until c.itemCount) uris += c.getItemAt(i).uri }
            if (uris.isEmpty()) d.data?.let { uris += it }
        }
        send("picked", JSONObject().put("requestId", req).put("files", JSONArray(uris.map { describe(addInput(it)) })))
    }

    private val createDoc = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { res ->
        val (_, bytes) = pendingSave ?: return@registerForActivityResult
        pendingSave = null
        val uri = res.data?.data
        val ok = uri != null && runCatching { contentResolver.openOutputStream(uri)!!.use { it.write(bytes) } }.isSuccess
        send("saved", JSONObject().put("ok", ok))
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        web = try { WebView(this) } catch (e: Exception) {
            // No WebView provider (switched off or missing): explain and stop.
            setContentView(TextView(this).apply { setPadding(48, 96, 48, 48); textSize = 17f; text = getString(R.string.no_webview) })
            return
        }
        val loader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .addPathHandler("/input/", { path -> inputResponse(path) })
            .build()
        web.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = false
            allowContentAccess = false
            mediaPlaybackRequiresUserGesture = true
            textZoom = 100
        }
        web.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
                loader.shouldInterceptRequest(request.url)
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                val u = request.url
                if (u.host == "appassets.androidplatform.net") return false
                // Links (privacy policy, website) open in the browser, never inside the app.
                runCatching { startActivity(Intent(Intent.ACTION_VIEW, u)) }
                return true
            }
            // A very large PDF can make Android stop the page to free memory. Start the screen again instead of
            // letting the whole app close; the person's original file is never touched.
            @androidx.annotation.RequiresApi(26)
            override fun onRenderProcessGone(view: WebView, detail: android.webkit.RenderProcessGoneDetail): Boolean {
                (view.parent as? android.view.ViewGroup)?.removeView(view)
                android.widget.Toast.makeText(this@UplozoActivity, R.string.page_restarted, android.widget.Toast.LENGTH_LONG).show()
                recreate()
                return true
            }
        }
        web.addJavascriptInterface(Bridge(this), "UplozoAndroid")
        setContentView(web)
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                web.evaluateJavascript("window.uz && uz.back ? String(uz.back()) : 'false'") { handled ->
                    if (handled != "\"true\"") { setResult(RESULT_CANCELED); finish() }
                }
            }
        })
        if (savedInstanceState != null) web.restoreState(savedInstanceState)
        else web.loadUrl("https://appassets.androidplatform.net/assets/www/app.html")
    }

    override fun onSaveInstanceState(outState: Bundle) { super.onSaveInstanceState(outState); if (::web.isInitialized) web.saveState(outState) }
    override fun onDestroy() { worker.shutdownNow(); if (::web.isInitialized) web.destroy(); super.onDestroy() }

    /** Called by the page: everything it needs to know about how it was opened. */
    open fun launchInfo(): JSONObject = JSONObject()
        .put("mode", mode)
        .put("lang", resources.configuration.locales[0].language)
        .put("sdk", android.os.Build.VERSION.SDK_INT)
        .put("app", BuildConfigInfo.version(this))

    // ---- files picked by the person ----------------------------------------------------------------------------

    fun addInput(uri: Uri): String { val id = "f" + (++seq) + "-" + System.nanoTime().toString(36); inputs[id] = uri; return id }

    fun describe(id: String): JSONObject {
        val uri = inputs[id]!!
        var name = "file"; var size = -1L
        runCatching {
            contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE), null, null, null)?.use { c ->
                if (c.moveToFirst()) { if (!c.isNull(0)) name = c.getString(0); if (!c.isNull(1)) size = c.getLong(1) }
            }
        }
        return JSONObject().put("id", id).put("name", name).put("size", size).put("mime", contentResolver.getType(uri) ?: guessMime(name))
    }

    private fun inputResponse(path: String): WebResourceResponse? {
        val uri = inputs[path.substringBefore('/')] ?: return null
        val stream = runCatching { contentResolver.openInputStream(uri) }.getOrNull() ?: return null
        return WebResourceResponse(contentResolver.getType(uri) ?: "application/octet-stream", null, stream)
    }

    fun pick(requestId: String, accept: List<String>, multiple: Boolean) {
        pendingPick = requestId
        val i = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = if (accept.size == 1) accept[0] else "*/*"
            if (accept.size > 1) putExtra(Intent.EXTRA_MIME_TYPES, accept.toTypedArray())
            putExtra(Intent.EXTRA_ALLOW_MULTIPLE, multiple)
        }
        try { openDocs.launch(i) } catch (e: ActivityNotFoundException) {
            // Very old or stripped phones without the system document picker.
            try { openDocs.launch(Intent(Intent.ACTION_GET_CONTENT).setType(i.type).addCategory(Intent.CATEGORY_OPENABLE).putExtra(Intent.EXTRA_ALLOW_MULTIPLE, multiple)) }
            catch (e2: ActivityNotFoundException) { pendingPick = null; send("picked", JSONObject().put("requestId", requestId).put("files", JSONArray()).put("error", "noPicker")) }
        }
    }

    // ---- results -----------------------------------------------------------------------------------------------

    /** A fixed file in the app's cache, shared read-only through the FileProvider. */
    fun cacheFile(name: String, bytes: ByteArray): Uri {
        val dir = File(cacheDir, "fixed").apply { mkdirs() }
        dir.listFiles()?.forEach { if (System.currentTimeMillis() - it.lastModified() > 3_600_000) it.delete() }
        val f = File(dir, safeName(name)); f.writeBytes(bytes)
        return FileProvider.getUriForFile(this, "$packageName.files", f)
    }

    /** Picker mode: hand the file(s) to the form that asked, and close. */
    fun deliver(files: List<Pair<String, ByteArray>>, mimes: List<String>) {
        val uris = files.map { (n, b) -> cacheFile(n, b) }
        val data = Intent().apply {
            // setDataAndType: setting the type on its own would clear the file's address.
            setDataAndType(uris[0], mimes.firstOrNull())
            clipData = ClipData.newRawUri(null, uris[0]).also { c -> uris.drop(1).forEach { c.addItem(ClipData.Item(it)) } }
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        setResult(RESULT_OK, data); finish()
    }

    fun deliverOriginals(ids: List<String>) {
        val files = ids.mapNotNull { id -> inputs[id]?.let { u -> describe(id).getString("name") to (contentResolver.openInputStream(u)?.use { it.readBytes() } ?: return@mapNotNull null) } }
        if (files.isEmpty()) { setResult(RESULT_CANCELED); finish(); return }
        deliver(files, ids.map { describe(it).getString("mime") })
    }

    fun save(name: String, mime: String, bytes: ByteArray) {
        pendingSave = name to bytes
        createDoc.launch(Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(mime).putExtra(Intent.EXTRA_TITLE, safeName(name)))
    }

    // ---- keeping a copy where every file picker looks first --------------------------------------------------------

    private var pendingKeep: Triple<String, String, ByteArray>? = null
    private val askStorage = registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        val (n, m, b) = pendingKeep ?: return@registerForActivityResult
        pendingKeep = null
        if (granted) keepCopy(n, m, b) else send("kept", JSONObject().put("ok", false).put("why", "denied"))
    }

    /**
     * Saves the fixed file to Pictures/Uplozo (pictures) or Download/Uplozo (PDFs and documents), so it is the newest
     * file in the phone's photo picker and under "Recent" in any form's file picker. Android 10+ needs no permission;
     * Android 7-9 asks once for storage access.
     */
    fun keepCopy(name: String, mime: String, bytes: ByteArray) {
        val isPic = mime.startsWith("image/")
        val file = safeName(name)
        worker.execute {
            val where = runCatching {
                if (android.os.Build.VERSION.SDK_INT >= 29) {
                    val v = android.content.ContentValues().apply {
                        put(android.provider.MediaStore.MediaColumns.DISPLAY_NAME, file)
                        put(android.provider.MediaStore.MediaColumns.MIME_TYPE, mime)
                        put(android.provider.MediaStore.MediaColumns.RELATIVE_PATH, (if (isPic) android.os.Environment.DIRECTORY_PICTURES else android.os.Environment.DIRECTORY_DOWNLOADS) + "/Uplozo")
                        put(android.provider.MediaStore.MediaColumns.IS_PENDING, 1)
                    }
                    val col = if (isPic) android.provider.MediaStore.Images.Media.getContentUri(android.provider.MediaStore.VOLUME_EXTERNAL_PRIMARY)
                              else android.provider.MediaStore.Downloads.getContentUri(android.provider.MediaStore.VOLUME_EXTERNAL_PRIMARY)
                    val uri = contentResolver.insert(col, v)!!
                    contentResolver.openOutputStream(uri)!!.use { it.write(bytes) }
                    v.clear(); v.put(android.provider.MediaStore.MediaColumns.IS_PENDING, 0)
                    contentResolver.update(uri, v, null, null)
                } else {
                    @Suppress("DEPRECATION")
                    val dir = File(android.os.Environment.getExternalStoragePublicDirectory(if (isPic) android.os.Environment.DIRECTORY_PICTURES else android.os.Environment.DIRECTORY_DOWNLOADS), "Uplozo").apply { mkdirs() }
                    var f = File(dir, file); var i = 1
                    while (f.exists()) f = File(dir, file.substringBeforeLast('.') + " (" + (i++) + ")." + file.substringAfterLast('.', "jpg"))
                    f.writeBytes(bytes)
                    android.media.MediaScannerConnection.scanFile(this, arrayOf(f.path), arrayOf(mime), null)
                }
                if (isPic) "pictures" else "downloads"
            }.getOrNull()
            runOnUiThread { send("kept", JSONObject().put("ok", where != null).put("where", where ?: "")) }
        }
    }

    fun keep(name: String, mime: String, bytes: ByteArray) {
        if (android.os.Build.VERSION.SDK_INT < 29 &&
            checkSelfPermission(android.Manifest.permission.WRITE_EXTERNAL_STORAGE) != android.content.pm.PackageManager.PERMISSION_GRANTED) {
            pendingKeep = Triple(name, mime, bytes)
            askStorage.launch(android.Manifest.permission.WRITE_EXTERNAL_STORAGE)
        } else keepCopy(name, mime, bytes)
    }

    fun share(name: String, mime: String, bytes: ByteArray) {
        val uri = cacheFile(name, bytes)
        val i = Intent(Intent.ACTION_SEND).setType(mime).putExtra(Intent.EXTRA_STREAM, uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        startActivity(Intent.createChooser(i, null))
    }

    /** Photos on phones whose WebView can't run the converter: Android's own decoder and JPEG encoder. */
    fun nativeFix(requestId: String, inputId: String, rule: JSONObject) {
        val uri = inputs[inputId] ?: return send("nativeDone", JSONObject().put("requestId", requestId).put("ok", false))
        worker.execute {
            val out = runCatching { NativeImage.fix(this, uri, rule) }.getOrElse { NativeImage.Result.fail("exception") }
            val j = JSONObject().put("requestId", requestId).put("ok", out.ok).put("code", out.code)
            if (out.ok) j.put("b64", Base64.encodeToString(out.bytes, Base64.NO_WRAP)).put("mime", out.mime).put("w", out.w).put("h", out.h).put("quality", out.quality)
            runOnUiThread { send("nativeDone", j) }
        }
    }

    fun toast(text: String) = Toast.makeText(this, text, Toast.LENGTH_SHORT).show()

    /** Events to the page: window.uz.native(name, data). */
    fun send(event: String, data: JSONObject) {
        val js = "window.uz && uz.native(" + JSONObject.quote(event) + "," + data + ")"
        if (::web.isInitialized) web.post { web.evaluateJavascript(js, null) }
    }

    companion object {
        fun safeName(n: String) = n.replace(Regex("[^A-Za-z0-9._ -]"), "_").take(80).ifBlank { "file" }
        fun guessMime(name: String): String = when (name.substringAfterLast('.', "").lowercase()) {
            "jpg", "jpeg" -> "image/jpeg"; "png" -> "image/png"; "webp" -> "image/webp"; "heic", "heif" -> "image/heic"
            "pdf" -> "application/pdf"
            "docx" -> "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            "xlsx" -> "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            else -> "application/octet-stream"
        }
    }
}

object BuildConfigInfo {
    fun version(a: android.content.Context): String = runCatching { a.packageManager.getPackageInfo(a.packageName, 0).versionName ?: "" }.getOrDefault("")
}
