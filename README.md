# PBT Keycap Matrix v0.1.1

UI Kit antarmuka web berbasis **HTML5, CSS murni (zero-dependency), dan Vanilla JavaScript** dengan estetika *mechanical keycap* PBT taktil, 4 palet warna terkalibrasi **WCAG 2.2 AA & SC 1.4.11**, serta dukungan cetak laporan A4 dan integrasi **Google Apps Script (HtmlService)**.

## Fitur Utama

- **4 Tema Warna Terkalibrasi WCAG 2.2 AA:** `riso` (Riso Warm), `dolch` (Dolch Slate), `matcha` (Matcha Cream), dan `industrial` (Industrial Blue) dengan audit kontras langsung (**24 pasangan warna**).
- **Mode Layout & Kerapatan Ganda:** Pengalih instan antara mode **Sasis Bingkai (`framed`)** dan **Layar Penuh (`fullscreen`)**, serta kerapatan **Nyaman (`comfortable`)** dan **Ringkas (`compact`)**.
- **7 Modul Workspace (F1–F7):**
  - `F1` Dasbor Utama (KPI, Diagram Batang Keycap 3D, Ring 12-Segmen, Aktivitas 2-Keping, Matriks Skor, SLA)
  - `F2` Cek Dokumen (*drag-and-drop*, hash SHA-256, pratinjau foto, rotasi/zoom, watermark rahasia, validasi metadata)
  - `F3` Kalender & Jadwal (matriks bulan penuh, *Range Picker*, navigasi panah keyboard, Agenda 7 Hari)
  - `F4` Data & Formulir (tabel responsif + kartu seluler sinkron, *sort* desktop & seluler, aksi massal + Undo, Stepper 3 langkah, *Sticky Save Bar*)
  - `F5` Grafik & Token (Grouped/Stacked/Horizontal/Line Bar, Semi-Gauge, Sparkline, Heatmap 16 pekan, Matriks Kehadiran, Audit WCAG 24 pasangan & Swatch Token)
  - `F6` Katalog UI Kit & Template Laporan A4 (isolasi cetak Portrait/Landscape, salin TSV, unduh CSV UTF-8 BOM)
  - `F7` Dokumentasi Sistem & Referensi API (`window.KeycapUI`)
- **Katalog Komponen Siap Salin (`katalog.html`):** 15 pola komponen HTML + CSS dengan tombol salin satu klik.
- **Siap Produksi & Iframe GAS:** Tanpa bundler/framework, dilengkapi *fallback* `localStorage` dan *clipboard* untuk *sandboxed iframe*.

## Struktur Berkas

```text
├── index.html               # Aplikasi showcase & workspace lengkap (F1–F7)
├── katalog.html             # 15 cuplikan komponen HTML siap salin
├── CHANGELOG.md             # Catatan riwayat perubahan tiap versi
├── LICENSE.txt              # Lisensi MIT
├── css/
│   ├── 01-tokens.css        # Variabel warna, spasi, tipografi & 4 tema
│   ├── 02-base-layout.css   # Layout sasis, topbar, sidebar sticky, Bento 12-kolom & simulator HP
│   ├── 03-components.css    # Keycap 3D, panel, form, tabel, kalender, dialog & toast
│   └── 04-charts-print.css  # Visualisasi data & aturan cetak A4 terisolasi
├── gas-template/            # Panduan & templat integrasi Google Apps Script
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
1. Salin isi `css/01-tokens.css` sampai `css/04-charts-print.css` ke berkas `Gaya.html` (dibungkus `<style>...</style>`).
2. Salin isi `js/ui-kit.js` ke berkas `Skrip.html` (dibungkus `<script>...</script>`).
3. Panggil menggunakan `<?!= include('Gaya'); ?>` dan `<?!= include('Skrip'); ?>` pada `Index.html`.

## Pintasan Keyboard

| Pintasan | Fungsi |
| :--- | :--- |
| `Ctrl + K` | Buka Palet Perintah Cepat |
| `Alt + 1` s.d. `Alt + 7` | Pindah modul `F1` sampai `F7` |
| `← ↑ ↓ →` | Navigasi tanggal kalender & tab |
| `?` | Tampilkan daftar pintasan |
| `Esc` | Tutup popover, dialog, atau batalkan konfirmasi 2-klik |

## Riwayat Perubahan

Lihat [CHANGELOG.md](CHANGELOG.md) untuk rincian pembaruan versi `v0.1.1`.

## Lisensi

Dirilis di bawah lisensi [MIT](LICENSE.txt).