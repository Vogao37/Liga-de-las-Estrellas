package es.ligaestrellas.juego;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.DialogInterface;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.JsResult;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.OutputStream;

/** Ventana única que muestra el juego (carpeta assets/www). No pide permisos ni usa internet. */
public class MainActivity extends Activity {
    private static final String BASE = "https://juego.local/";
    private WebView web;
    private ValueCallback<Uri[]> foto;
    private byte[] partida;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        web = new WebView(this);
        web.setBackgroundColor(0xFF040D22);
        setContentView(web);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100);
        s.setAllowFileAccess(false);
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                String u = r.getUrl().toString();
                if (u.startsWith(BASE)) {
                    String f = r.getUrl().getPath().substring(1);
                    String tipo = f.endsWith(".html") ? "text/html" : f.endsWith(".css") ? "text/css"
                            : f.endsWith(".js") ? "application/javascript"
                            : f.endsWith(".webp") ? "image/webp" : f.endsWith(".ogg") ? "audio/ogg" : f.endsWith(".woff2") ? "font/woff2" : "application/octet-stream";
                    try {
                        return new WebResourceResponse(tipo, "utf-8", getAssets().open("www/" + f));
                    } catch (IOException e) { /* no existe: respuesta vacía */ }
                }
                return new WebResourceResponse("text/plain", "utf-8", new ByteArrayInputStream(new byte[0]));
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView v, String url) {
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            /** Foto de un jugador: abre el selector del sistema, que no necesita permisos. */
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> res, FileChooserParams p) {
                if (foto != null) foto.onReceiveValue(null);
                foto = res;
                String[] t = p.getAcceptTypes();
                String q = t != null && t.length > 0 ? t[0] : "";
                boolean audio = q.startsWith("audio");
                Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE)
                        .setType(q.startsWith("image") ? "image/*" : "*/*") // las partidas (.pcf) no tienen tipo propio
                        .putExtra(Intent.EXTRA_ALLOW_MULTIPLE, p.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE);
                if (audio) i.putExtra(Intent.EXTRA_MIME_TYPES, new String[] {"audio/*", "application/ogg", "video/mp4"});
                try {
                    startActivityForResult(i, 1);
                } catch (ActivityNotFoundException e) {
                    foto = null;
                    return false;
                }
                return true;
            }

            @Override
            public boolean onJsConfirm(WebView v, String url, String msg, final JsResult res) {
                new AlertDialog.Builder(MainActivity.this).setMessage(msg)
                        .setPositiveButton("Sí", new DialogInterface.OnClickListener() {
                            public void onClick(DialogInterface d, int w) { res.confirm(); }
                        })
                        .setNegativeButton("No", new DialogInterface.OnClickListener() {
                            public void onClick(DialogInterface d, int w) { res.cancel(); }
                        })
                        .setOnCancelListener(new DialogInterface.OnCancelListener() {
                            public void onCancel(DialogInterface d) { res.cancel(); }
                        }).show();
                return true;
            }
        });
        web.addJavascriptInterface(new Movil(), "Movil");
        web.loadUrl(BASE + "index.html");
    }

    /** Lo único que el juego pide al móvil: guardar una partida en el archivo que elija el usuario. */
    private class Movil {
        @JavascriptInterface
        public void guarda(final String nombre, final String base64) {
            runOnUiThread(new Runnable() {
                public void run() {
                    partida = Base64.decode(base64, Base64.DEFAULT);
                    try {
                        startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                                .setType("application/octet-stream").putExtra(Intent.EXTRA_TITLE, nombre), 2);
                    } catch (ActivityNotFoundException e) {
                        avisa("No hay dónde guardar el archivo.");
                    }
                }
            });
        }
    }

    private void avisa(String t) {
        Toast.makeText(this, t, Toast.LENGTH_LONG).show();
    }

    @Override
    protected void onActivityResult(int cod, int res, Intent d) {
        if (cod == 1 && foto != null) {
            Uri[] u = null;
            if (res == RESULT_OK && d != null && d.getClipData() != null) { // varios archivos a la vez
                u = new Uri[d.getClipData().getItemCount()];
                for (int i = 0; i < u.length; i++) u[i] = d.getClipData().getItemAt(i).getUri();
            } else if (res == RESULT_OK && d != null && d.getData() != null) u = new Uri[] {d.getData()};
            foto.onReceiveValue(u);
            foto = null;
        }
        if (cod == 2 && partida != null) {
            if (res == RESULT_OK && d != null && d.getData() != null) {
                try {
                    OutputStream o = getContentResolver().openOutputStream(d.getData());
                    o.write(partida);
                    o.close();
                    avisa("Partida guardada.");
                } catch (IOException | RuntimeException e) {
                    avisa("No se ha podido guardar la partida.");
                }
            }
            partida = null;
        }
    }

    @Override
    public void onBackPressed() {
        web.evaluateJavascript("window.atras ? atras() : false", new ValueCallback<String>() {
            public void onReceiveValue(String v) {
                if (!"true".equals(v)) finish();
            }
        });
    }

    @Override
    protected void onPause() {
        web.evaluateJavascript("window.enPausa && enPausa(true)", null);
        web.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
        web.evaluateJavascript("window.enPausa && enPausa(false)", null);
    }

    @Override
    protected void onDestroy() {
        web.destroy();
        super.onDestroy();
    }
}
