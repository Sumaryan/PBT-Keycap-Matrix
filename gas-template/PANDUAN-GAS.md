# Panduan Pemakaian di Google Apps Script (`HtmlService`)

Karena editor **Google Apps Script (GAS)** hanya mendukung daftar berkas datar (tanpa subfolder `css/` atau `js/`), seluruh berkas UI kit ini dirancang agar dapat dipetakan 1-ke-1 ke berkas `.html` di GAS tanpa mengubah satu pun nama kelas CSS.

---

## 1. Pemetaan Berkas Web → Google Apps Script

Buat 4 berkas HTML berikut di editor Apps Script Anda:

| Berkas di Proyek Web | Berkas di Google Apps Script | Pembungkus Tag |
| --- | --- | --- |
| `css/01-tokens.css` | `Tema.html` | `<style> ... </style>` |
| `css/02-base-layout.css` + `03-components.css` + `04-charts-print.css` | `Gaya.html` | `<style> ... </style>` |
| `js/ui-kit.js` | `Skrip.html` | `<script> ... </script>` |
| `index.html` | `Index.html` | Ganti `<link>` & `<script>` dengan `include()` |

---

## 2. Contoh `Code.gs`

Salin kode berikut ke `Code.gs`:

```javascript
/**
 * Menyajikan halaman web utama PBT Keycap Matrix.
 */
function doGet() {
  return HtmlService.createTemplateFromFile('Index')
    .evaluate()
    .setTitle('PBT Keycap Matrix — Workspace')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1.0')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/**
 * Helper untuk menyisipkan berkas Tema.html, Gaya.html, dan Skrip.html.
 */
function include(namaBerkas) {
  return HtmlService.createHtmlOutputFromFile(namaBerkas).getContent();
}
```

---

## 3. Contoh Pemanggilan di `Index.html`

Di dalam `Index.html` pada Apps Script, ganti tag `<link rel="stylesheet">` dan `<script src="...">` menjadi:

```html
<!DOCTYPE html>
<html lang="id" data-theme="riso" data-density="comfortable">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <?!= include('Tema'); ?>
  <?!= include('Gaya'); ?>
</head>
<body>
  <!-- Tempel isi <body> dari index.html di sini -->

  <?!= include('Skrip'); ?>
</body>
</html>
```

> **Catatan Iframe GAS:**
> `js/ui-kit.js` sudah menggunakan `safeStorage` (pembungkus `try/catch` dengan fallback memori) serta fallback penyalinan teks `execCommand('copy')`, sehingga pengalih tema, kerapatan, dan tombol salin tetap berjalan aman di dalam iframe `HtmlService` maupun Google Sites.
