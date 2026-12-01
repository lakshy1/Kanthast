package com.kanthast.school;

import android.content.pm.ApplicationInfo;
import android.os.Bundle;
import android.view.WindowManager;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
  @Override
  protected void onCreate(Bundle savedInstanceState) {
    registerPlugin(WindowColorPlugin.class);
    super.onCreate(savedInstanceState);
    // Lessons are protected content: release builds block screenshots and screen recording, and blank the
    // app in the recent-apps view. Debug builds stay capturable for testing.
    if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) == 0) {
      getWindow().setFlags(WindowManager.LayoutParams.FLAG_SECURE, WindowManager.LayoutParams.FLAG_SECURE);
    }
  }
}
