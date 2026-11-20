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
import androidx.activity.enableEdgeToEdge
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
        // Status and navigation bars match the page (light or dark), on every Android version.
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)
        web = try { WebView(this) } catch (e: Exception) {
            // No WebView provider (switched off or missing): explain and stop.
            setContentView(TextView(this).apply { setPadding(48, 96, 48, 48); textSize = 17f; text = getString(R.string.no_webview) })
            return
        }
        val loader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .addPathHandler("/input/", { path -> inputResponse(path) })
            .addPathHandler("/recent/", { path -> Recent.file(this, path.substringBefore('/'))?.let { f -> WebResourceResponse(guessMime(Recent.nameOf(f)), null, f.inputStream()) } })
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
            // Only the app's own files: the converter page can never reach the internet (the app has internet
            // permission for its built-in browser only).
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
                loader.shouldInterceptRequest(request.url)
                    ?: WebResourceResponse("text/plain", "utf-8", 403, "Blocked", emptyMap(), java.io.ByteArrayInputStream(ByteArray(0)))
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                val u = request.url
                if (u.host == "appassets.androidplatform.net") return false
                // Links (privacy policy, website) open in the browser, never inside the app; "Not right?" opens email.
                runCatching { startActivity(if (u.scheme == "mailto") Intent(Intent.ACTION_SENDTO, u) else Intent(Intent.ACTION_VIEW, u)) }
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
        val frame = android.widget.FrameLayout(this).apply { setBackgroundColor(getColor(R.color.bg)); addView(web) }
        setContentView(frame)
        keepClearOfSystemBars(frame)
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                web.evaluateJavascript("window.uz && uz.back ? String(uz.back()) : 'false'") { handled ->
                    if (handled != "\"true\"") { setResult(RESULT_CANCELED); finish() }
                }
            }
        })
        if (savedInstanceState != null) web.restoreState(savedInstanceState)
        else web.loadUrl("https://appassets.androidplatform.net/assets/www/app.html")
        if (savedInstanceState == null) worker.execute { publishShareTarget() }
    }

    override fun onSaveInstanceState(outState: Bundle) { super.onSaveInstanceState(outState); if (::web.isInitialized) web.saveState(outState) }
    override fun onDestroy() { worker.shutdownNow(); if (::web.isInitialized) web.destroy(); super.onDestroy() }

    /** Called by the page: everything it needs to know about how it was opened. */
    open fun launchInfo(): JSONObject = JSONObject()
        .put("mode", mode)
        .put("lang", resources.configuration.locales[0].language)
        .put("sdk", android.os.Build.VERSION.SDK_INT)
        .put("app", BuildConfigInfo.version(this))
        .put("camera", packageManager.hasSystemFeature(android.content.pm.PackageManager.FEATURE_CAMERA_ANY))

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

    // ---- taking a photo for the form ------------------------------------------------------------------------------

    private var pendingCamera: Pair<String, Uri>? = null
    private val takePicture = registerForActivityResult(ActivityResultContracts.TakePicture()) { ok ->
        val (req, uri) = pendingCamera ?: return@registerForActivityResult
        pendingCamera = null
        val files = JSONArray()
        if (ok) runCatching { files.put(describe(addInput(uri))) }
        send("picked", JSONObject().put("requestId", req).put("files", files))
    }

    /**
     * "Take photo": the phone's camera app writes the picture into Uplozo's cache (no camera permission needed),
     * and it is then fixed like a picked file. Answers with the "picked" event.
     */
    fun takePhoto(requestId: String) {
        val dir = File(cacheDir, "camera").apply { mkdirs() }
        dir.listFiles()?.forEach { if (System.currentTimeMillis() - it.lastModified() > 86_400_000L) it.delete() }
        val name = "photo-" + java.text.SimpleDateFormat("yyyyMMdd-HHmmss", java.util.Locale.US).format(java.util.Date()) + ".jpg"
        val uri = FileProvider.getUriForFile(this, "$packageName.files", File(dir, name))
        pendingCamera = requestId to uri
        try { takePicture.launch(uri) } catch (e: Exception) {
            pendingCamera = null
            Toast.makeText(this, R.string.no_camera, Toast.LENGTH_SHORT).show()
            send("picked", JSONObject().put("requestId", requestId).put("files", JSONArray()))
        }
    }

    // ---- reading limits from a screenshot, and from copied text ------------------------------------------------

    private var pendingShot: String? = null
    private val pickShot = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { res ->
        val req = pendingShot ?: return@registerForActivityResult
        pendingShot = null
        val uri = res.data?.data ?: return@registerForActivityResult send("ocrDone", JSONObject().put("requestId", req).put("cancelled", true))
        worker.execute {
            val text = runCatching { Ocr.read(this, uri) }.getOrNull()
            runOnUiThread { send("ocrDone", JSONObject().put("requestId", req).put("ok", text != null).put("text", text ?: "")) }
        }
    }

    /** "Read limits from a screenshot": pick a picture (newest first), read its text on the phone. */
    fun readScreenshot(requestId: String) {
        pendingShot = requestId
        val photoPicker = android.os.Build.VERSION.SDK_INT >= 33 ||
            (android.os.Build.VERSION.SDK_INT >= 30 && android.os.ext.SdkExtensions.getExtensionVersion(android.os.Build.VERSION_CODES.R) >= 2)
        val i = if (photoPicker) Intent(android.provider.MediaStore.ACTION_PICK_IMAGES).setType("image/*")
                else Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*")
        try { pickShot.launch(i) } catch (e: ActivityNotFoundException) {
            pickShot.launch(Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*"))
        }
    }

    private var lastClip = 0L
    /**
     * Text the person copied in the last 5 minutes (for example a form's instructions), read once per copy when
     * Uplozo comes to the front. The page only offers it when it contains upload limits; nothing is kept.
     */
    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus && pageReady) checkClipboard()
    }
    @Volatile var pageReady = false
    fun checkClipboard() {
        if (!hasWindowFocus() || !::web.isInitialized || !clipAllowed) return
        val cm = getSystemService(android.content.ClipboardManager::class.java) ?: return
        val d = runCatching { cm.primaryClipDescription }.getOrNull() ?: return
        if (!d.hasMimeType(android.content.ClipDescription.MIMETYPE_TEXT_PLAIN) && !d.hasMimeType(android.content.ClipDescription.MIMETYPE_TEXT_HTML)) return
        val stamp = if (android.os.Build.VERSION.SDK_INT >= 26) d.timestamp else 0L
        if (android.os.Build.VERSION.SDK_INT >= 26 && (stamp <= lastClip || System.currentTimeMillis() - stamp > 5 * 60_000)) return
        lastClip = if (stamp > 0) stamp else System.currentTimeMillis()
        val text = runCatching { cm.primaryClip?.getItemAt(0)?.coerceToText(this)?.toString() }.getOrNull() ?: return
        if (text.length in 8..4000) send("clip", JSONObject().put("text", text))
    }
    /** Set by the page from Settings ("Check copied text for upload limits"). */
    @Volatile var clipAllowed = true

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

    fun share(name: String, mime: String, bytes: ByteArray) = shareMany(listOf(name to bytes), listOf(mime))

    fun shareMany(files: List<Pair<String, ByteArray>>, mimes: List<String>) {
        val uris = ArrayList(files.map { (n, b) -> cacheFile(n, b) })
        val one = uris.size == 1
        val i = Intent(if (one) Intent.ACTION_SEND else Intent.ACTION_SEND_MULTIPLE)
            .setType(if (mimes.distinct().size == 1) mimes[0] else mimes[0].substringBefore('/') + "/*")
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        if (one) i.putExtra(Intent.EXTRA_STREAM, uris[0]) else i.putParcelableArrayListExtra(Intent.EXTRA_STREAM, uris)
        i.clipData = ClipData.newRawUri(null, uris[0]).also { c -> uris.drop(1).forEach { c.addItem(ClipData.Item(it)) } }
        startActivity(Intent.createChooser(i, null))
    }

    // ---- recently fixed files ----------------------------------------------------------------------------------

    fun recentAdd(name: String, bytes: ByteArray): String = Recent.add(this, name, bytes)
    fun recentList(): String = Recent.list(this).toString()
    fun recentDelete(id: String) = Recent.delete(this, id)
    /** Picker: hand a recently fixed file straight to the form. */
    fun recentUse(ids: List<String>) {
        val files = ids.mapNotNull { Recent.file(this, it) }
        if (files.isEmpty()) return
        deliver(files.map { Recent.nameOf(it) to it.readBytes() }, files.map { guessMime(Recent.nameOf(it)) })
    }
    fun recentShare(ids: List<String>) {
        val files = ids.mapNotNull { Recent.file(this, it) }
        if (files.isNotEmpty()) shareMany(files.map { Recent.nameOf(it) to it.readBytes() }, files.map { guessMime(Recent.nameOf(it)) })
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

    /** Android 13+: the system's own "Add Uplozo to quick settings?" question. Answers the page with tileAdded. */
    fun requestAddTile() {
        if (android.os.Build.VERSION.SDK_INT < 33) { send("tileAdded", JSONObject().put("ok", false).put("why", "old")); return }
        val sbm = getSystemService(android.app.StatusBarManager::class.java)
        sbm.requestAddTileService(
            android.content.ComponentName(this, UplozoTile::class.java),
            getString(R.string.tile_label),
            android.graphics.drawable.Icon.createWithResource(this, R.drawable.ic_tile),
            mainExecutor,
        ) { result ->
            // ADDED (2) or ALREADY_ADDED (1) both mean the button is there now.
            val ok = result == android.app.StatusBarManager.TILE_ADD_REQUEST_RESULT_TILE_ADDED ||
                result == android.app.StatusBarManager.TILE_ADD_REQUEST_RESULT_TILE_ALREADY_ADDED
            send("tileAdded", JSONObject().put("ok", ok).put("why", if (ok) "" else "no"))
        }
    }

    /**
     * "Open form in Uplozo" as a direct-share target: Android can then show it in the top row of Chrome's Share
     * sheet (Android 10+), one tap instead of scrolling the app list. Only a label and an icon are published.
     */
    private fun publishShareTarget() = runCatching {
        val sc = androidx.core.content.pm.ShortcutInfoCompat.Builder(this, "open-form")
            .setShortLabel(getString(R.string.br_share_label))
            .setLongLabel(getString(R.string.br_share_label))
            .setIcon(androidx.core.graphics.drawable.IconCompat.createWithResource(this, R.mipmap.ic_launcher))
            .setIntent(Intent(Intent.ACTION_VIEW).setClass(this, BrowserActivity::class.java))
            .setCategories(setOf(SHARE_CATEGORY))
            .setLongLived(true)
            .setExcludedFromSurfaces(androidx.core.content.pm.ShortcutInfoCompat.SURFACE_LAUNCHER) // share sheet only
            .build()
        androidx.core.content.pm.ShortcutManagerCompat.pushDynamicShortcut(this, sc)
    }.onFailure { android.util.Log.w("Uplozo", "share target not published", it) }.onSuccess { android.util.Log.i("Uplozo", "share target published: " + it) }

    /** Events to the page: window.uz.native(name, data). */
    fun send(event: String, data: JSONObject) {
        val js = "window.uz && uz.native(" + JSONObject.quote(event) + "," + data + ")"
        if (::web.isInitialized) web.post { web.evaluateJavascript(js, null) }
    }

    companion object {
        /** Matches the share-target in res/xml/shortcuts.xml. */
        const val SHARE_CATEGORY = "com.globlly.uplozo.category.OPEN_FORM"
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
