package kr.family.eyeboard;

import android.app.Activity;
import android.content.SharedPreferences;
import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Locale;

public class MainActivity extends Activity {
  private static final String PAGE = "https://raw.githubusercontent.com/vmaooam/eyeboard-page/main/app.html";
  private WebView web;
  private File saved;
  private SharedPreferences prefs;
  private String shown;
  private volatile boolean fresh;
  private TextToSpeech tts;
  // 0 = 준비 중, 1 = 사용 가능, 2 = 한국어 음성 없음
  private volatile int state = 0;
  private volatile String waiting;

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    setVolumeControlStream(android.media.AudioManager.STREAM_MUSIC);
    web = new WebView(this);
    web.getSettings().setJavaScriptEnabled(true);
    web.getSettings().setDomStorageEnabled(true);
    web.getSettings().setTextZoom(100);
    web.addJavascriptInterface(new Voice(), "Native");
    setContentView(web);
    saved = new File(getFilesDir(), "page.html");
    prefs = getPreferences(MODE_PRIVATE);
    load();
    tts = new TextToSpeech(this, status -> runOnUiThread(() -> {
      boolean ok = status == TextToSpeech.SUCCESS && tts.setLanguage(Locale.KOREA) >= TextToSpeech.LANG_AVAILABLE;
      state = ok ? 1 : 2;
      if (ok) {
        tts.setSpeechRate(0.85f);
        String t = waiting;
        if (t != null) tts.speak(t, TextToSpeech.QUEUE_FLUSH, null, "a");
      } else {
        web.evaluateJavascript("window.noVoice&&noVoice()", null);
      }
    }));
  }

  // 앱을 열거나 다시 돌아올 때: 받아둔 새 말판이 있으면 바꾸고, 다음을 위해 또 확인한다
  @Override protected void onStart() {
    super.onStart();
    if (fresh) load();
    new Thread(this::download).start();
  }

  // 받아둔 말판을 띄운다. 지난번에 끝까지 열리지 못했다면 버리고 앱에 든 말판을 쓴다
  private void load() {
    fresh = false;
    shown = null;
    if (prefs.getBoolean("opening", false)) saved.delete();
    boolean own = saved.exists();
    prefs.edit().putBoolean("opening", own).commit();
    try {
      if (own) shown = read(new FileInputStream(saved));
      else shown = read(getAssets().open("index.html"));
    } catch (IOException e) {
      saved.delete();
      web.loadUrl("file:///android_asset/index.html");
      return;
    }
    web.loadDataWithBaseURL("file:///android_asset/", shown, "text/html", "utf-8", null);
  }

  private synchronized void download() {
    HttpURLConnection c = null;
    try {
      c = (HttpURLConnection) new URL(PAGE).openConnection();
      c.setConnectTimeout(15000);
      c.setReadTimeout(15000);
      if (c.getResponseCode() != 200) return;
      String s = read(c.getInputStream());
      // 와이파이 로그인 화면이나 중간에 끊긴 내용은 받지 않는다
      if (!s.contains("Native.ready()") || !s.trim().endsWith("</html>") || s.equals(shown)) return;
      File tmp = new File(getFilesDir(), "page.tmp");
      try (FileOutputStream o = new FileOutputStream(tmp)) { o.write(s.getBytes("UTF-8")); }
      if (tmp.renameTo(saved)) fresh = true;
    } catch (IOException e) {
      // 인터넷이 없으면 지금 말판을 그대로 쓴다
    } finally {
      if (c != null) c.disconnect();
    }
  }

  private static String read(InputStream in) throws IOException {
    try (InputStream i = in) {
      ByteArrayOutputStream o = new ByteArrayOutputStream();
      byte[] b = new byte[8192];
      for (int n; (n = i.read(b)) > 0; ) o.write(b, 0, n);
      return o.toString("UTF-8");
    }
  }

  class Voice {
    @JavascriptInterface public void ready() { prefs.edit().putBoolean("opening", false).commit(); }
    @JavascriptInterface public void speak(String t) {
      if (state == 1) tts.speak(t, TextToSpeech.QUEUE_FLUSH, null, "a");
      else waiting = t;
    }
    @JavascriptInterface public void stop() {
      waiting = null;
      if (state == 1) tts.stop();
    }
    @JavascriptInterface public boolean missing() { return state == 2; }
  }

  // 뒤로 가기: 안쪽 화면이면 처음 화면으로, 처음 화면이면 앱을 나간다
  @Override public void onBackPressed() {
    web.evaluateJavascript("!document.getElementById('home').hidden&&(document.getElementById('home').click(),true)",
      r -> { if (!"true".equals(r)) finish(); });
  }

  @Override protected void onDestroy() {
    tts.shutdown();
    web.destroy();
    super.onDestroy();
  }
}
