# Methods the web page calls through the JavaScript bridge must keep their names.
-keepclassmembers class com.globlly.uplozo.Bridge { @android.webkit.JavascriptInterface <methods>; }
