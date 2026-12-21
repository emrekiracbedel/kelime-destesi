package com.kelimedestesi.oyun;

import android.app.Activity;
import android.content.Context;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.window.OnBackInvokedDispatcher;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;

/** Oyunu paketin içindeki web dosyalarından açar. İnternete hiç çıkmaz. */
public class OyunActivity extends Activity {
    // Kayıtlar (localStorage) bu adrese bağlıdır: değişirse oyuncuların ilerlemesi kaybolur.
    private static final String KOK = "https://appassets.androidplatform.net/";

    // Geri tuşu: pencere açıksa kapatır, oyundaysa mola menüsünü açar, ana sayfadaysa 0 döner.
    private static final String GERI = "(()=>{const q=s=>document.querySelector(s),p=q('#pencere');"
            + "if(p.open){if(p.dispatchEvent(new Event('cancel',{cancelable:true})))p.close();return 1}"
            + "if(q('#ev').hidden){q('#bMenu').click();return 1}return 0})()";

    private WebView web;

    @Override
    protected void onCreate(Bundle durum) {
        super.onCreate(durum);
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.cuha));
        web.setOverScrollMode(WebView.OVER_SCROLL_NEVER);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setTextZoom(100); // kart yazıları kart genişliğine göre ölçülür
        web.getSettings().setAllowFileAccess(false);
        web.getSettings().setAllowContentAccess(false);
        web.addJavascriptInterface(new Titresim(), "AndroidTitre");
        web.setWebViewClient(new Dosyalar());

        FrameLayout kap = new FrameLayout(this);
        kap.setBackgroundColor(getColor(R.color.cuha));
        kap.addView(web);
        if (Build.VERSION.SDK_INT >= 30) { // içerik durum ve gezinme çubuklarının altında kalmasın
            getWindow().setDecorFitsSystemWindows(false);
            kap.setOnApplyWindowInsetsListener((v, i) -> {
                Insets b = i.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                v.setPadding(b.left, b.top, b.right, b.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        setContentView(kap);
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::geri);
        }
        web.loadUrl(KOK + "index.html");
    }

    private void geri() {
        web.evaluateJavascript(GERI, s -> { if (!"1".equals(s)) moveTaskToBack(true); });
    }

    @Override
    @SuppressWarnings({"deprecation", "GestureBackNavigation"})
    public void onBackPressed() { geri(); } // Android 12 ve öncesi; sonrası için yukarıdaki geri çağrısı var

    @Override
    protected void onPause() { web.onPause(); super.onPause(); }

    @Override
    protected void onResume() { super.onResume(); web.onResume(); }

    @Override
    protected void onDestroy() { web.destroy(); super.onDestroy(); }

    private class Dosyalar extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest istek) {
            String yol = istek.getUrl().getPath();
            if (!istek.getUrl().toString().startsWith(KOK) || yol == null || yol.contains("..")) return yok();
            try {
                InputStream d = getAssets().open("Web" + yol);
                return new WebResourceResponse(yol.endsWith(".js") ? "text/javascript" : "text/html", "utf-8", d);
            } catch (IOException e) {
                return yok();
            }
        }

        private WebResourceResponse yok() {
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null, new ByteArrayInputStream(new byte[0]));
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest istek) {
            Uri u = istek.getUrl();
            return !u.toString().startsWith(KOK);
        }

        @Override
        public void onPageFinished(WebView v, String adres) { // oyun.js titreşimi bu kanaldan ister
            v.evaluateJavascript("window.webkit={messageHandlers:{titre:{postMessage:t=>AndroidTitre.titre(t)}}}", null);
        }
    }

    private class Titresim {
        @JavascriptInterface
        @SuppressWarnings("deprecation")
        public void titre(String tur) {
            Vibrator t = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
            if (t == null || !t.hasVibrator()) return;
            long[] ritim = "hata".equals(tur) ? new long[]{0, 30, 60, 30} : "basari".equals(tur) ? new long[]{0, 20, 50, 40} : new long[]{0, 12};
            if (Build.VERSION.SDK_INT >= 26) t.vibrate(VibrationEffect.createWaveform(ritim, -1));
            else t.vibrate(ritim, -1);
        }
    }
}
