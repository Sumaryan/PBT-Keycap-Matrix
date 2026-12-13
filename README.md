# PBT Keycap Matrix v0.1.2

UI Kit antarmuka web berbasis **HTML5, CSS murni (zero-dependency), dan Vanilla JavaScript** dengan estetika *mechanical keycap* PBT taktil, 4 palet warna terkalibrasi **WCAG 2.2 AA & SC 1.4.11**, serta dukungan cetak laporan A4 dan integrasi **Google Apps Script (HtmlService)**.

## Fitur Utama

- **4 Tema Warna Terkalibrasi WCAG 2.2 AA:** `riso` (Riso Warm), `dolch` (Dolch Slate), `matcha` (Matcha Cream), dan `industrial` (Industrial Blue) dengan audit kontras langsung (**26 pasangan warna × 4 tema = 104 uji lulus**) serta sinkronisasi preferensi lintas tab (`storage` event).
- **Mode Layout & Kerapatan Ganda:** Pengalih instan antara mode **Sasis Bingkai (`framed`)** dan **Layar Penuh (`fullscreen`)**, kerapatan **Nyaman (`comfortable`)** dan **Ringkas (`compact`)**, serta tombol pelat tema siklik langsung di sidebar.
- **7 Modul Workspace (F1–F7):**
  - `F1` Dasbor Utama (KPI, Diagram Batang Keycap 3D, Ring 12-Segmen sinkron, Aktivitas 2-Keping, Matriks Skor sejajar, SLA)
  - `F2` Cek Dokumen (*drag-and-drop*, hash SHA-256, pratinjau foto, rotasi/zoom, watermark rahasia, validasi metadata, *Reset Form*, dan ringkasan kelengkapan verifikasi)
  - `F3` Kalender & Jadwal (matriks bulan penuh, *Range Picker*, navigasi panah keyboard, hapus agenda langsung di tampilan Bulan & Agenda 7 Hari, serta geser `Prev`/`Next` per 7 hari di mode Agenda)
  - `F4` Data & Formulir (tabel responsif + kartu seluler sinkron, *sort* desktop & seluler, aksi massal + Undo, Stepper 3 langkah dengan pemindahan fokus otomatis, *Sticky Save Bar* bebas bertumpuk)
  - `F5` Grafik & Token (Grouped/Stacked/Horizontal/Line Bar, Semi-Gauge, Sparkline, Heatmap 16 pekan SC 1.4.11, Matriks Kehadiran, Audit WCAG 26 pasangan & Swatch Token)
  - `F6` Katalog UI Kit & Template Laporan A4 (isolasi cetak Portrait/Landscape, salin TSV, unduh CSV UTF-8 BOM)
  - `F7` Dokumentasi Sistem & Referensi API Lengkap (**10 metode** `window.KeycapUI`)
- **Katalog Komponen Siap Salin (`katalog.html`):** 15 pola komponen HTML + CSS lengkap ARIA dengan tombol salin satu klik.
- **Siap Produksi & Iframe GAS:** Tanpa bundler/framework, dilengkapi *fallback* `localStorage` dan *clipboard* untuk *sandboxed iframe*.

## Struktur Berkas

```text
├── index.html               # Aplikasi showcase & workspace lengkap (F1–F7)
├── katalog.html             # 15 cuplikan komponen HTML siap salin
├── CHANGELOG.md             # Catatan riwayat perubahan tiap versi
├── LICENSE.txt              # Lisensi MIT
├── css/
│   ├── 01-tokens.css        # Variabel warna, spasi, z-index, tipografi & 4 tema
│   ├── 02-base-layout.css   # Layout sasis, topbar seragam, sidebar sticky, Bento 12-kolom & simulator HP
│   ├── 03-components.css    # Keycap 3D, panel, form, select kustom, tabel, kalender, dialog & toast
│   └── 04-charts-print.css  # Visualisasi data & aturan cetak A4 terisolasi
├── gas-template/
│   └── PANDUAN-GAS.md       # Panduan integrasi Google Apps Script (HtmlService)
└── js/
    └── ui-kit.js            # Logika interaksi Vanilla JS (zero-dependency)
```

## Cara Penggunaan

### 1. Menjalankan Secara Lokal
Buka langsung `index.html` atau `katalog.html` di browser modern, atau jalankan lewat *Live Server* (VS Code).

### 2. Mengatur Tema, Layout & Kerapatan Bawaan
Ubah atribut pada tag `<html>`:

```html
<html lang="id" data-theme="riso" data-density="comfortable" data-layout="framed">
```

- `data-theme`: `riso` | `dolch` | `matcha` | `industrial`
- `data-density`: `comfortable` | `compact`
- `data-layout`: `framed` | `fullscreen`

### 3. Integrasi Google Apps Script (HtmlService)
1. Salin isi `css/01-tokens.css` ke berkas `Tema.html` (dibungkus `<style>...</style>`).
2. Salin isi `css/02-base-layout.css` sampai `css/04-charts-print.css` ke berkas `Gaya.html` (dibungkus `<style>...</style>`).
3. Salin isi `js/ui-kit.js` ke berkas `Skrip.html` (dibungkus `<script>...</script>`).
4. Panggil menggunakan `<?!= include('Tema'); ?>`, `<?!= include('Gaya'); ?>`, dan `<?!= include('Skrip'); ?>` pada `Index.html`. Lihat rincian lengkap di [gas-template/PANDUAN-GAS.md](gas-template/PANDUAN-GAS.md).

## Pintasan Keyboard

| Pintasan | Fungsi |
| :--- | :--- |
| `Ctrl + K` | Buka Palet Perintah Cepat |
| `Alt + 1` s.d. `Alt + 7` | Pindah modul `F1` sampai `F7` |
| `← ↑ ↓ →` | Navigasi tanggal kalender & tab |
| `?` | Tampilkan daftar pintasan |
| `Esc` | Tutup popover (pulihkan fokus), dialog, atau batalkan konfirmasi 2-klik |

## Riwayat Perubahan

Lihat [CHANGELOG.md](CHANGELOG.md) untuk rincian pembaruan versi `v0.1.2`.

## Lisensi

Dirilis di bawah lisensi [MIT](LICENSE.txt).
