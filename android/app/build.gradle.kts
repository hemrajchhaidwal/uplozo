// Uplozo for Android: appears in the system file picker ("Choose file" in Chrome or any app), fixes the file on
// the phone to what the form asks for, and hands it back. The converter is the same JavaScript as the Chrome
// extension, run in a WebView (assets/www, built by ../build-android.mjs); a native path covers photos when the
// phone's WebView is too old.
plugins {
    id("com.android.application")
}

android {
    namespace = "com.globlly.uplozo"
    compileSdk = 36

    defaultConfig {
        applicationId = "com.globlly.uplozo"
        minSdk = 24          // Android 7.0: about 97% of phones in use
        targetSdk = 36
        versionCode = (System.getenv("UPLOZO_VERSION_CODE") ?: "1").toInt()
        versionName = System.getenv("UPLOZO_VERSION") ?: "0.1.0"
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
    }

    signingConfigs {
        // Release signing comes from GitHub secrets (see android/README.md); local builds are debug-signed.
        val ks = System.getenv("UPLOZO_KEYSTORE")
        if (ks != null && file(ks).exists()) {
            create("release") {
                storeFile = file(ks)
                storePassword = System.getenv("UPLOZO_KEYSTORE_PASSWORD")
                keyAlias = System.getenv("UPLOZO_KEY_ALIAS")
                keyPassword = System.getenv("UPLOZO_KEY_PASSWORD")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            signingConfig = signingConfigs.findByName("release") ?: signingConfigs.getByName("debug")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    androidResources {
        // The converter's WebAssembly and models are loaded as they are: never compressed in the APK.
        noCompress += listOf("wasm", "tflite", "bin")
    }

    testOptions { unitTests.isIncludeAndroidResources = true; unitTests.isReturnDefaultValues = true }
}

dependencies {
    implementation("androidx.core:core-ktx:1.17.0")
    implementation("androidx.activity:activity-ktx:1.12.4")
    implementation("androidx.webkit:webkit:1.17.1")
    implementation("androidx.exifinterface:exifinterface:1.4.1")
    testImplementation("junit:junit:4.13.2")
}
