# Panduan Pemakaian di Google Apps Script (`HtmlService`) — v0.1.2

Editor **Google Apps Script (GAS)** hanya mendukung daftar berkas datar (tidak bisa membuat folder `css/` atau `js/`). Oleh karena itu, seluruh berkas **PBT Keycap Matrix v0.1.2** dipetakan langsung menjadi **4 berkas HTML + 1 berkas GS** di editor Apps Script tanpa mengubah satu pun nama kelas CSS.

---

## Langkah 1: Buat 5 Berkas di Editor Google Apps Script

Buka proyek Google Apps Script Anda (`script.google.com`), lalu klik ikon **`+`** di samping menu **Files** untuk membuat 5 berkas berikut:

1. **`Code.gs`** *(Script — biasanya sudah ada secara bawaan)*
2. **`Tema.html`** *(HTML — khusus variabel tema & warna)*
3. **`Gaya.html`** *(HTML — khusus tata letak, komponen, grafik & aturan cetak)*
4. **`Skrip.html`** *(HTML — khusus logika interaksi JavaScript)*
5. **`Index.html`** *(HTML — kerangka halaman utama yang menggabungkan semuanya)*

---

## Langkah 2: Isi Berkas `Code.gs`

Hapus semua kode bawaan di `Code.gs`, lalu tempel kode berikut:

```javascript
/**
 * Fungsi utama yang dijalankan saat Web App dibuka.
 */
function doGet() {
  return HtmlService.createTemplateFromFile('Index')
    .evaluate()
    .setTitle('PBT Keycap Matrix — Workspace')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1.0')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/**
 * Fungsi pembantu untuk menyisipkan isi Tema.html, Gaya.html, dan Skrip.html
 * ke dalam Index.html.
 */
function include(namaBerkas) {
  return HtmlService.createHtmlOutputFromFile(namaBerkas).getContent();
}
```

---

## Langkah 3: Isi Berkas `Tema.html`, `Gaya.html`, dan `Skrip.html`

Hapus seluruh kode bawaan (`<!DOCTYPE html>...`) di masing-masing file HTML berikut, lalu ganti dengan struktur pembungkus di bawah ini:

### A. `Tema.html`
```html
<style>
  /* Tempel seluruh isi berkas css/01-tokens.css di sini */
</style>
```

### B. `Gaya.html`
```html
<style>
  /* 1. Tempel seluruh isi berkas css/02-base-layout.css di sini */
  /* 2. Tempel seluruh isi berkas css/03-components.css di bawahnya */
  /* 3. Tempel seluruh isi berkas css/04-charts-print.css di paling bawah */
</style>
```

### C. `Skrip.html`
```html
<script>
  /* Tempel seluruh isi berkas js/ui-kit.js di sini */
</script>
```

---

## Langkah 4: Susun Kerangka Utama di `Index.html`

Di Google Apps Script, tag `<link rel="stylesheet" href="...">` dan `<script src="...">` dari versi web lokal **tidak akan berfungsi**. Sebagai gantinya, gunakan perintah `<?!= include('...'); ?>` untuk memanggil ketiga file yang sudah dibuat pada Langkah 3.

Salin struktur utuh berikut ke **`Index.html`**:

```html
<!DOCTYPE html>
<html lang="id" data-theme="riso" data-density="comfortable" data-layout="framed">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Aplikasi Workspace — PBT Keycap Matrix</title>

  <!-- Font Google (Opsional) -->
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@500;700;800&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">

  <!-- Memanggil CSS dari Tema.html dan Gaya.html -->
  <?!= include('Tema'); ?>
  <?!= include('Gaya'); ?>

  <!-- Pengaturan ukuran kertas dinamis untuk fitur Cetak A4 -->
  <style id="a4PageStyle">@page { size: A4 portrait; margin: 14mm; }</style>
</head>
<body>
  <!-- =====================================================================
       TEMPEL KONTEN APLIKASI ANDA DI SINI
       (Ambil bagian di dalam <body> ... </body> dari index.html,
        termasuk elemen #toastTray dan elemen <dialog> yang dipakai)
       ===================================================================== -->

  <!-- Memanggil logika JavaScript dari Skrip.html (wajib di paling bawah body) -->
  <?!= include('Skrip'); ?>
</body>
</html>
```

---

## Langkah 5: Deploy sebagai Web App

1. Di pojok kanan atas editor Apps Script, klik **Deploy** → **New deployment**.
2. Pada ikon roda gigi (*Select type*), pilih **Web app**.
3. Isi deskripsi (misalnya `v0.1.2`), atur **Execute as** dan **Who has access** sesuai kebutuhan, lalu klik **Deploy**.

---

## Catatan Teknis Aplikasi Turunan & Sandbox Iframe

- **Mengunci 1 Tema Tetap (Aplikasi Turunan):** Jika Anda membuat aplikasi operasional turunan dari UI Kit ini, pilih **1 tema tetap** pada baris pertama `Index.html` (`data-theme="riso"`, `dolch`, `matcha`, atau `industrial`) lalu hapus tombol/popover pengalih tema (`#themePopover`) dan tombol siklik tema sidebar (`#btnSideThemeCycle`) agar antarmuka aplikasi tetap konsisten.
- **Tahan Blokir Sandbox Iframe:** `Skrip.html` (`js/ui-kit.js`) memakai `safeStorage` (*in-memory fallback* jika `localStorage` diblokir iframe) serta `copyTextSafe()` (*fallback* `execCommand('copy')` yang sadar `<dialog>` dan aman di iOS Safari).
- **Keamanan Data & Ekspor:** Seluruh render teks dinamis wajib melalui `escapeHtml()`, dan ekspor CSV/TSV disanitasi via `sanitizeCell()` untuk mencegah *formula injection* (`=`, `+`, `-`, `@`).
