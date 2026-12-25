package kr.family.eyeboard;

import android.app.Activity;
import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import java.util.Locale;

public class MainActivity extends Activity {
  private WebView web;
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
    web.loadUrl("file:///android_asset/index.html");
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

  class Voice {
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
