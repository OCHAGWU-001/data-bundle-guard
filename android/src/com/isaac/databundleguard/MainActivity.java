package com.isaac.databundleguard;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.provider.Settings;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/** OCHAGWU Data Bundle Guard — offline WebView app by Isaac Ochagwu Ijachi.
 *  The only native bridge opens Android's own settings screens
 *  (Usage access / Data usage). It reads no usage data and the app
 *  declares no permissions. */
public class MainActivity extends Activity {
    private WebView web;

    public class GuardBridge {
        @JavascriptInterface
        public void openUsageAccessSettings() {
            openSettings(Settings.ACTION_USAGE_ACCESS_SETTINGS);
        }

        @JavascriptInterface
        public void openDataUsageSettings() {
            // ACTION_DATA_USAGE_SETTINGS is not public on every version;
            // the action string is stable, with a safe fallback.
            if (!openSettings("android.settings.DATA_USAGE_SETTINGS")) {
                openSettings(Settings.ACTION_SETTINGS);
            }
        }

        private boolean openSettings(String action) {
            try {
                Intent intent = new Intent(action);
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(intent);
                return true;
            } catch (Exception e) {
                return false;
            }
        }
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true); // offline local storage for bundle + log
        s.setAllowFileAccess(true);
        web.setWebViewClient(new WebViewClient());
        web.addJavascriptInterface(new GuardBridge(), "AndroidGuard");
        setContentView(web);
        web.loadUrl("file:///android_asset/index.html");
    }

    @Override
    public void onBackPressed() {
        if (web != null && web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }
}
