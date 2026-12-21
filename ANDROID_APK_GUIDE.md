# Panduan Build APK Android — PiDeck

Proyek ini sudah siap dijalankan sebagai **PWA** (langsung install dari Chrome Android tanpa APK) dan sudah dilengkapi konfigurasi **`capacitor.config.ts`** untuk dibungkus menjadi file **`.apk`** native Android.

## Opsi 1 — Install Langsung di Android (PWA, Paling Cepat)
1. Publish / deploy aplikasi ini ke URL HTTPS.
2. Buka di **Chrome Android**, ketuk tombol **Pasang di HP** di menu **VPS** (atau menu `⋮` → **Pasang aplikasi**).
3. PiDeck langsung terpasang di layar utama dengan ikon resmi dan mode layar penuh (`standalone`).

## Opsi 2 — Bungkus Jadi File `.apk` Native (Capacitor)
Jalankan perintah berikut di komputer lokal (sudah terpasang Node.js 20+, Java 17+, dan Android Studio / Android SDK):

```bash
# 1. Build web asset PiDeck ke folder dist/
npm install
npm run build

# 2. Pasang Capacitor CLI & platform Android
npm install @capacitor/core
npm install -D @capacitor/cli @capacitor/android

# 3. Tambahkan folder proyek Android (menggunakan capacitor.config.ts yang sudah siap)
npx cap add android
npx cap sync android

# 4. Build Debug APK langsung dari terminal
cd android
./gradlew assembleDebug
```

Hasil file APK berada di:
`android/app/build/outputs/apk/debug/app-debug.apk`

Untuk build rilis Play Store atau distribusi pribadi yang ditandatangani, jalankan `npx cap open android` lalu pilih **Build → Generate Signed Bundle / APK**.

## Opsi 3 — Bubblewrap (TWA dari URL HTTPS PWA)
Jika PiDeck sudah live di domain HTTPS sendiri, Anda bisa membungkusnya menjadi APK ringan (<2 MB):

```bash
npx @bubblewrap/cli init --manifest=https://domain-kamu/manifest.webmanifest
npx @bubblewrap/cli build
```
