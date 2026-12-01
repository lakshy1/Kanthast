package com.kanthast.school;

import android.graphics.Color;
import android.view.View;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Colours the strips behind the status and navigation bars, so they match the app's theme. */
@CapacitorPlugin(name = "WindowColor")
public class WindowColorPlugin extends Plugin {
  @PluginMethod
  public void set(PluginCall call) {
    String value = call.getString("color", "");
    final int color;
    try {
      color = Color.parseColor(value);
    } catch (IllegalArgumentException e) {
      call.reject("Not a colour: " + value);
      return;
    }
    getActivity().runOnUiThread(() -> {
      getActivity().getWindow().getDecorView().setBackgroundColor(color);
      ((View) getBridge().getWebView().getParent()).setBackgroundColor(color);
      call.resolve();
    });
  }
}
