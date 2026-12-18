package fr.fromagerie.jeu;

import android.app.Activity;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Map;

/** Affiche le jeu web contenu dans l'APK, sans jamais passer par Internet. */
public class JeuActivity extends Activity {
    /** Adresse fictive : elle donne au jeu un vrai site sécurisé, donc une sauvegarde stable. */
    private static final String SITE = "https://fromagerie.invalid/";
    private static final Map<String, String> TYPES = Map.of(
        "html", "text/html", "js", "text/javascript", "css", "text/css", "svg", "image/svg+xml",
        "png", "image/png", "woff2", "font/woff2", "webmanifest", "application/manifest+json");
    /** Ferme la fenêtre ouverte dans le jeu. Répond true s'il y en avait une. */
    private static final String FERMER_FENETRE =
        "(()=>{const f=document.querySelector('dialog[open]');f?.close();return !!f})()";

    private WebView page;

    @Override
    protected void onCreate(Bundle etat) {
        super.onCreate(etat);
        page = new WebView(this);
        WebSettings reglages = page.getSettings();
        reglages.setJavaScriptEnabled(true);
        reglages.setDomStorageEnabled(true);
        reglages.setAllowFileAccess(false);
        reglages.setAllowContentAccess(false);
        reglages.setTextZoom(100);
        page.setOverScrollMode(View.OVER_SCROLL_NEVER);
        page.setBackgroundColor(Color.TRANSPARENT);
        page.setWebViewClient(new Fichiers());
        setContentView(cadre());
        page.loadUrl(SITE);
    }

    /** Garde le jeu hors des barres du téléphone et du trou de la caméra. */
    private View cadre() {
        FrameLayout cadre = new FrameLayout(this);
        View bas = new View(this);
        bas.setBackgroundColor(Color.parseColor("#fff8ea"));
        cadre.addView(bas, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, 0, Gravity.BOTTOM));
        cadre.addView(page);
        if (Build.VERSION.SDK_INT < 30) {
            cadre.setFitsSystemWindows(true);
            return cadre;
        }
        getWindow().setDecorFitsSystemWindows(false);
        cadre.setOnApplyWindowInsetsListener((vue, marges) -> {
            android.graphics.Insets m = marges.getInsets(
                WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
            FrameLayout.LayoutParams place = (FrameLayout.LayoutParams) page.getLayoutParams();
            place.setMargins(m.left, m.top, m.right, m.bottom);
            page.setLayoutParams(place);
            bas.getLayoutParams().height = m.bottom;
            bas.requestLayout();
            return WindowInsets.CONSUMED;
        });
        return cadre;
    }

    /** Retour : ferme la fenêtre ouverte, sinon quitte vers l'écran d'accueil sans arrêter le jeu. */
    @Override
    public void onBackPressed() {
        page.evaluateJavascript(FERMER_FENETRE, fermee -> {
            if (!"true".equals(fermee)) moveTaskToBack(true);
        });
    }

    @Override
    protected void onPause() {
        page.onPause(); // le jeu se croit caché : il sauvegarde
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        page.onResume();
    }

    @Override
    protected void onDestroy() {
        page.destroy();
        super.onDestroy();
    }

    /** Sert les fichiers du jeu depuis l'APK, et refuse tout le reste. */
    private final class Fichiers extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView vue, WebResourceRequest demande) {
            String chemin = demande.getUrl().getPath();
            String nom = chemin == null || chemin.length() <= 1 ? "index.html" : chemin.substring(1);
            String type = TYPES.get(nom.substring(nom.lastIndexOf('.') + 1));
            if (demande.getUrl().toString().startsWith(SITE) && type != null) {
                try {
                    return new WebResourceResponse(type, type.startsWith("image/png") || type.startsWith("font") ? null : "utf-8",
                        200, "OK", Map.of("Access-Control-Allow-Origin", "*"), getAssets().open("jeu/" + nom));
                } catch (IOException absent) { /* réponse 404 ci-dessous */ }
            }
            return new WebResourceResponse("text/plain", "utf-8", 404, "Introuvable", Map.of(), new ByteArrayInputStream(new byte[0]));
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView vue, WebResourceRequest demande) {
            return !demande.getUrl().toString().startsWith(SITE);
        }
    }
}
