package io.github.sultdark.lumapdf;

import android.app.Activity;
import android.content.*;
import android.content.res.AssetManager;
import android.database.Cursor;
import android.graphics.Insets;
import android.net.Uri;
import android.os.*;
import android.provider.OpenableColumns;
import android.util.Base64;
import android.view.*;
import android.webkit.*;
import android.widget.FrameLayout;
import android.widget.Toast;
import org.json.*;
import java.io.*;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicReference;

/** Offline WebView host. The site, worker and fonts all ship in the APK. */
public final class ReaderActivity extends Activity {
    private static final String ORIGIN = "https://appassets.androidplatform.net";
    private static final String HOME = ORIGIN + "/index.html";
    private static final int OPEN = 10, CREATE = 11;
    private static final long MAX_DOCUMENT = 128L * 1024 * 1024;
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private final AtomicReference<Document> available = new AtomicReference<>();
    private WebView web;
    private WebMessagePort port;
    private boolean ready, saving;
    private Uri pending, current;
    // Access the output stream only on the serial I/O executor.
    private OutputStream output;

    private static final class Document {
        final String path = "/incoming/" + UUID.randomUUID();
        final Uri uri;
        Document(Uri uri) { this.uri = uri; }
    }

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(0xff1b2126);
        web = new WebView(this);
        web.setBackgroundColor(0xff171c20);
        root.addView(web, new FrameLayout.LayoutParams(-1, -1));
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener((v, insets) -> {
                Insets pad = insets.getInsets(WindowInsets.Type.systemBars()
                        | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(pad.left, pad.top, pad.right, pad.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        setContentView(root);
        WebSettings settings = web.getSettings();
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setSupportZoom(false); // The PDF viewer handles pinch and re-renders text.
        settings.setTextZoom(100);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView w, WebResourceRequest r) {
                return true; // Never navigate away from the bundled reader.
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView w, WebResourceRequest r) {
                return serve(r);
            }
            @Override public void onPageFinished(WebView w, String url) {
                if (!HOME.equals(url) || port != null) return;
                WebMessagePort[] pair = w.createWebMessageChannel();
                port = pair[0];
                port.setWebMessageCallback(new WebMessagePort.WebMessageCallback() {
                    @Override public void onMessage(WebMessagePort p, WebMessage message) {
                        receive(message.getData());
                    }
                });
                w.postWebMessage(new WebMessage("luma", new WebMessagePort[]{pair[1]}), Uri.parse(ORIGIN));
            }
        });
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::back);
        }
        pending = state == null ? fromIntent(getIntent()) : state.getParcelable("document");
        web.loadUrl(HOME);
    }

    private static String mime(String path) {
        if (path.endsWith(".js") || path.endsWith(".mjs")) return "text/javascript";
        if (path.endsWith(".css")) return "text/css";
        if (path.endsWith(".html")) return "text/html";
        if (path.endsWith(".wasm")) return "application/wasm";
        if (path.endsWith(".svg")) return "image/svg+xml";
        if (path.endsWith(".pdf")) return "application/pdf";
        String found = MimeTypeMap.getSingleton().getMimeTypeFromExtension(
                MimeTypeMap.getFileExtensionFromUrl(path));
        return found == null ? "application/octet-stream" : found;
    }

    private WebResourceResponse serve(WebResourceRequest r) {
        Uri u = r.getUrl();
        String path = u.getPath();
        try {
            if ("GET".equals(r.getMethod()) && "https".equals(u.getScheme()) &&
                    "appassets.androidplatform.net".equals(u.getAuthority()) &&
                    path != null && path.startsWith("/") && !path.contains("..") && !path.contains("\\")) {
                Document d = available.get();
                InputStream stream;
                String type;
                if (d != null && d.path.equals(path) && available.compareAndSet(d, null)) {
                    stream = getContentResolver().openInputStream(d.uri);
                    type = "application/pdf";
                } else {
                    stream = getAssets().open(path.substring(1), AssetManager.ACCESS_STREAMING);
                    type = mime(path);
                }
                if (stream != null) {
                    Map<String,String> headers = new HashMap<>();
                    headers.put("Cache-Control", "no-store");
                    headers.put("X-Content-Type-Options", "nosniff");
                    return new WebResourceResponse(type, type.startsWith("text/") ? "UTF-8" : null,
                            200, "OK", headers, stream);
                }
            }
        } catch (IOException | RuntimeException ignored) { }
        return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found",
                Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
    }

    private static Uri fromIntent(Intent intent) {
        Uri uri = null;
        if (Intent.ACTION_VIEW.equals(intent.getAction())) uri = intent.getData();
        if (Intent.ACTION_SEND.equals(intent.getAction())) {
            Object value = intent.getParcelableExtra(Intent.EXTRA_STREAM);
            if (value instanceof Uri) uri = (Uri)value;
        }
        return uri != null && "content".equals(uri.getScheme()) ? uri : null;
    }

    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        Uri uri = fromIntent(intent);
        if (uri == null) return;
        if (ready) open(uri); else pending = uri;
    }
    @Override protected void onSaveInstanceState(Bundle state) {
        state.putParcelable("document", current != null ? current : pending);
        super.onSaveInstanceState(state);
    }

    private void open(Uri uri) {
        io.execute(() -> {
            String name = "Document.pdf";
            try (Cursor c = getContentResolver().query(uri, new String[]{
                    OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE}, null, null, null)) {
                if (c != null && c.moveToFirst()) {
                    int title = c.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                    int size = c.getColumnIndex(OpenableColumns.SIZE);
                    if (title >= 0 && !c.isNull(title)) name = c.getString(title);
                    if (size >= 0 && !c.isNull(size) && c.getLong(size) > MAX_DOCUMENT) {
                        send("oversize"); return;
                    }
                }
            } catch (RuntimeException ignored) { /* Some providers expose only a stream. */ }
            String label = name.substring(0, Math.min(256, name.length()));
            Document doc = new Document(uri);
            runOnUiThread(() -> {
                current = uri;
                available.set(doc);
                send("open", doc.path, label);
            });
        });
    }

    // Only the top-level page on our exact HTTPS origin receives this channel.
    private void send(String... values) {
        runOnUiThread(() -> {
            if (port == null || isDestroyed()) return;
            JSONArray msg = new JSONArray();
            for (String value : values) msg.put(value);
            port.postMessage(new WebMessage(msg.toString()));
        });
    }
    private void receive(String data) {
        try {
            JSONArray a = new JSONArray(data);
            switch (a.getString(0)) {
                case "ready":
                    ready = true;
                    if (pending == null) send("sample"); else open(pending);
                    pending = null;
                    break;
                case "pick":
                    startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT)
                            .addCategory(Intent.CATEGORY_OPENABLE).setType("application/pdf"), OPEN);
                    break;
                case "save":
                    if (saving) return;
                    boolean pdf = "pdf".equals(a.getString(1));
                    String name = a.getString(2).replaceAll("[\\p{Cntrl}/\\\\:*?\"<>|]", "_");
                    name = name.substring(0, Math.min(100, name.length())) + (pdf ? "-notes.pdf" : "-notes.md");
                    saving = true;
                    startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT)
                            .addCategory(Intent.CATEGORY_OPENABLE)
                            .setType(pdf ? "application/pdf" : "text/markdown")
                            .putExtra(Intent.EXTRA_TITLE, name), CREATE);
                    break;
                case "part":
                    if (saving) writeChunk(a.getString(1), a.getBoolean(2));
                    break;
                case "copy":
                    getSystemService(ClipboardManager.class).setPrimaryClip(
                            ClipData.newPlainText("Luma PDF notes", a.getString(1)));
                    if (Build.VERSION.SDK_INT < 33)
                        Toast.makeText(this, "Notes copied", Toast.LENGTH_SHORT).show();
                    break;
                case "leave": finish(); break;
            }
        } catch (RuntimeException | JSONException e) {
            if (saving) finishSave("error"); else send("error");
        }
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        Uri uri = result == RESULT_OK && data != null ? data.getData() : null;
        if (uri == null || !"content".equals(uri.getScheme())) {
            if (request == CREATE) finishSave("cancel");
            return;
        }
        if (request == OPEN) open(uri);
        if (request == CREATE && saving) {
            if (uri.equals(current)) { finishSave("error"); return; }
            io.execute(() -> {
                try {
                    output = getContentResolver().openOutputStream(uri, "wt");
                    if (output == null) throw new IOException();
                    send("next");
                } catch (IOException | RuntimeException e) { finishSave("error"); }
            });
        }
    }
    private void writeChunk(String part, boolean last) {
        io.execute(() -> {
            try {
                if (output == null || part.length() > 262144) throw new IOException();
                output.write(Base64.decode(part, Base64.NO_WRAP));
                if (!last) { send("next"); return; }
                output.close();
                output = null;
                finishSave("saved");
            } catch (IOException | RuntimeException e) {
                closeOutput();
                finishSave("error");
            }
        });
    }
    private void closeOutput() {
        try { if (output != null) output.close(); } catch (IOException ignored) { }
        output = null;
    }
    private void finishSave(String event) {
        runOnUiThread(() -> { saving = false; send(event); });
    }
    private void back() {
        if (ready) send("back"); else finish();
    }
    @Override public void onBackPressed() { back(); }
    @Override protected void onDestroy() {
        if (port != null) { port.close(); port = null; }
        io.execute(this::closeOutput);
        io.shutdown();
        ((ViewGroup)web.getParent()).removeView(web);
        web.destroy();
        super.onDestroy();
    }
}
