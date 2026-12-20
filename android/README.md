# Luma PDF for Android

[Download Luma PDF 1.0.0 for Android](https://github.com/sultdark/LumaPDF/raw/68e1c63cf2e5aef79b282a0537384406fab213fc/LumaPDF-1.0.0-Android.apk) · [SHA-256 checksum](https://github.com/sultdark/LumaPDF/raw/68e1c63cf2e5aef79b282a0537384406fab213fc/LumaPDF-1.0.0-Android.apk.sha256)

For Samsung Galaxy phones and tablets and other Android devices running Android 10 or later with an up-to-date Android System WebView. The APK includes all reader assets and requests no Android permissions. You can read, search and annotate documents offline.

<p align="center">
  <img src="../docs/android-reader.png" width="30%" alt="Cream reading mode with line numbers">
  <img src="../docs/android-modes.png" width="30%" alt="Seven reading modes and the dimming slider">
  <img src="../docs/android-notes.png" width="30%" alt="Page and passage notes with PDF export">
</p>

## Install and read

1. Download the signed APK on your phone. Open **My Files → Downloads**, tap the APK and choose **Install**. This build is distributed directly through GitHub. Device policies may restrict installations from outside an app store.
2. Launch **Luma PDF**. Tap **Open PDF** to select a document, or use **Open with** or **Share** from another app that provides a PDF.
3. Pinch to zoom. Tap **Aa** to change the reading mode. Use **Normal** to inspect charts in their original colors. The three-dot menu has rotation, page fit, focus mode and a switch for line numbers.
4. Tap a line number or long-press words to write a note. Tap **Save**. Use **Notes → + Page note** for a scan or a diagram. In **Notes**, tap a page reference to return to the passage.
5. Choose **Save PDF with notes** to create a separate copy. Open it in Luma PDF on Android or Windows to continue editing. Choose **Save Markdown** for a text backup or a protected document.

## Files and privacy

Android's document picker grants access to the selected document. A storage provider you choose may use its own network connection. Luma has no internet permission and never uploads your PDFs. Notes, quotes and preferences are stored locally in WebView storage, including notes on password-protected PDFs. Clearing app data or uninstalling can erase them. Export important notes first.

Files are limited to 128 MiB. Image-heavy files may exceed available memory sooner, particularly during export. Search, line numbering and text notes need a PDF text layer. Luma does not perform OCR. Notes do not sync automatically across devices.

## Build from the repository root

Use Python 3.10+, Java 17 and Android SDK Platform 36 with Build Tools 36.0.0. Set `JAVA_HOME` and `ANDROID_HOME` to the JDK and SDK folders. The build downloads the pinned PDF.js and pdf-lib distributions from [deps.py](../deps.py) when absent. [Third-party notices](../docs/BUILD.md#components) are included with the libraries. The Android build uses the system WebView.

```powershell
python -m pip install requests reportlab
python android/build.py
```

By default this produces an unsigned APK under `android/out`. For a personal Windows build, run the following command.

```powershell
.\android\sign-windows.ps1
```

The script generates a certificate on first use and reuses it on subsequent builds. It stores the key under `%LOCALAPPDATA%\LumaPDF\AndroidSigning` and protects the password with Windows DPAPI. Keep a secure backup of the keystore and its password for future updates. The protected password file is tied to the Windows account. Never commit signing material. A different signing certificate cannot install an update over the distributed APK.

For an existing keystore, set `LUMA_KEYSTORE`, `LUMA_KEY_ALIAS` and `LUMA_STORE_PASS` in the build environment and run `python android/build.py`. The build verifies the signature and checks ZIP alignment. Increment the version code in [AndroidManifest.xml](AndroidManifest.xml) before releasing an update.

## Test

```powershell
python -m pip install playwright pypdf
python -m playwright install chromium
python android/test_mobile.py android/out/LumaPDF-1.0.0-Android.apk
```

The test runs the packaged reader in touch-enabled Chromium with a simulated Android message channel. It covers portrait and landscape layouts, palettes, search, zoom, navigation, notes, PDF and Markdown export, and reopening an annotated copy. These screenshots show the test viewport. Device testing should also cover the system file picker, keyboard, Back gesture, rotation, opening from other apps and saving to local storage.

The signed APK has SHA-256 `5e812770ec2b778226cdf1400231c073c8461b5fc372f6dce402d4a7275513d1`.

The signing certificate has SHA-256 `ce26b8c593ab1f7055988082ce342f687dacd927b4b3630a26d574347d81cb8a`.
