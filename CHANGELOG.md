# Changelog

Seluruh perubahan penting pada **PBT Keycap Matrix // RISO KEY** dicatat di berkas ini.

## [0.1.2] - 2026-12-13

### Diperbaiki
- **Topbar Seragam & Responsif Seluler**: Menyeragamkan tinggi keycap topbar (`min-height: 38px`), membungkus tombol utilitas topbar (`Sasis`, notifikasi, tema) ke dalam `.key-well.topbar-tools-well`, merapikan struktur topbar di HP (`<= 720px`) & Simulator HP 396px (susunan 3 baris bersih tanpa *overflow*), merapikan topbar `katalog.html`, serta menambah ruang bawah `.key-well` (`padding: 5px 5px 8px`) agar bibir 3D keycap tidak mepet.
- **Popover Pengaturan Tema & Tampilan**: Menghaluskan ekstrusi `.keycap--sm`, memperluas `gap` grid tema (`10px 8px`), menambahkan pemisah bagian `.theme-pop-sec` dan judul `ALAT & PINTASAN` (`.desktop-only`), serta memperkuat garis tepi swatch warna pada tombol tema aktif gelap.
- **Dialog Profil Pengguna (`dlgProfile`)**: Mengarahkan klik nama pengguna di topbar ke modal profil pengguna baru (avatar online, peran, unit, surel, statistik berkas/SLA/tim) dengan transisi bersih menuju Pratinjau Login dan Keluar Sesi.
- **Tombol `.keycap--ghost` & Formulir F2.2**: Mengubah `.keycap--ghost` menjadi *low-profile PBT keycap* (border `--control-border`, tanpa bayangan cekung permanen), mengganti tombol `Batal` F2.2 menjadi `Reset Form` (mereset metadata & `dataset.prevVal` tanpa menghapus berkas unggahan), serta menambahkan blok *Ringkasan Kelengkapan Verifikasi* agar tinggi F2.1–F2.2 seimbang.
- **Sidebar Kiri (Indikator Tema Siklik)**: Menghapus duplikasi tombol `ESC` di sidebar dan mengganti pelat atas menjadi tombol indikator tema dinamis (`RISO.` / `DOLCH.` / `MATCHA.` / `INDUS.`) yang berganti tema berurutan saat diklik, serta menyinkronkan offset sticky sidebar mode `fullscreen` dengan tinggi aktual topbar via `ResizeObserver` (`--topbar-h`) dan `--z-topbar: 40`.
- **Perbaikan Kritis Mobile & Interaksi**:
  - Membatasi penyembunyian tabel mobile hanya ke `#wsTableScroll` (F4) sehingga Tabel API F7 dan Kartu 13 `katalog.html` tetap tampil di HP & Simulator HP, serta memastikan cetak dari layar sempit tetap merender `#wsTableScroll`.
  - Memperbaiki tombol `Prev` / `Next` di F3 mode *Agenda 7 Hari* agar menggeser rentang `±7` hari, memperbarui label rentang tanggal di header, menonaktifkan `Mode Rentang` saat di mode Agenda, serta menambahkan tombol hapus agenda langsung di panel detail *Month View* dengan pemulihan fokus keyboard.
  - Menaikkan posisi `.save-bar` F4.3 (`bottom` & `z-index: var(--z-float)`) pada `<= 960px` dan Simulator HP agar tidak tertindih `.mobile-keybar`.
  - Menerapkan `.keycap--static` pada tanggal topbar dan sel tanggal bulan lain di F3 untuk menghilangkan perilaku *fake button*.
  - Mengisolasi konten default `dlgDrawer` K6 dari detail baris F4, memindahkan fokus keyboard otomatis saat berpindah langkah di Stepper F4.2, serta menutup 4 celah overlay (`scrollIntoView` + `aria-activedescendant` di Command Palette, `form.reset()` di dialog demo, guard `syncTimer` di `dlgSync`, dan pemulihan fokus saat menutup popover dengan `Esc`).
- **Konsistensi Data, Kontras WCAG 2.2 AA / SC 1.4.11 & Dokumentasi**:
  - Menyelaraskan nilai pusat Ring Gauge `6m` di Panel 05 ke `92%` (`75% + 17%`) dan menyeragamkan 4 segmen dasar pada Unit D di Panel 07 agar garis ambang sejajar.
  - Mengganti border `.hm-cell` ke `--control-border` (>= 5,21:1), memperluas audit WCAG T1 F5 menjadi **26/26 pasangan LULUS AA**, menambahkan panah chevron kustom pada `.well-select` (dengan *fallback* `forced-colors`), melengkapi tabel API F7 menjadi **10/10 metode** `window.KeycapUI`, menambahkan sinkronisasi lintas tab (`storage` event), serta melengkapi atribut ARIA pada cuplikan `#snip08` di `katalog.html`.

## [0.1.1] - 2026-12-12

### Diperbaiki
- **Sidebar Sticky Desktop**: Menjadikan `.sidebar` sticky dalam tinggi viewport (`max-height: calc(100dvh - ...)`), menghapus dorongan `margin-top: auto` pada `.side-dock`, serta memadatkan tombol navigasi sehingga seluruh menu F1–F7 hingga *Keluar Sesi* langsung terlihat tanpa perlu menggulir halaman.
- **Kontras WCAG 2.2 AA & SC 1.4.11**:
  - Mengembalikan cincin fokus `.sidebar` ke `--focus-ring` agar lulus kontras >= 3,26:1 di atas `--well-bg` pada keempat tema.
  - Menambahkan token dot kalender terang (`--cal-dot-*-dark`, >= 4,25:1) saat sel kalender aktif/terpilih gelap.
  - Menetapkan `::placeholder { color: var(--muted); opacity: 1; }` (>= 8,98:1) dan memperluas panel audit langsung **T1** di F5 menjadi **24/24 pasangan LULUS AA**.
- **Aksesibilitas & Navigasi Keyboard**:
  - Menambahkan `<h1>` sr-only untuk F2–F7, menyelaraskan level heading F6, melengkapi `aria-label` tombol ikon/dialog, `scope="col"`/`scope="row"`, `tabindex="0"` pada wadah gulir horizontal, serta atribut penuh ARIA Tabs (`aria-controls`, `role="tabpanel"`, *roving tabindex*, tombol `Home`/`End`).
  - Mempertahankan fokus keyboard saat mencentang checkbox tabel F4 dan menambahkan kunci gulir latar (`html.dialog-lock`) saat `<dialog>` terbuka.
- **Bug Fungsional & Edge Case**:
  - Menahan tombol `Enter` di Langkah 1–2 Stepper F4 agar lanjut ke langkah berikutnya dan tidak langsung submit.
  - Memperbaiki tombol Back browser saat kembali ke URL tanpa hash, sinkronisasi `document.title`, dan auto-scroll ke atas.
  - Menambahkan input tanggal (`#evDate`) dan validasi inline di dialog tambah agenda F3, serta pintasan `Home`/`End`/`Esc` (batal anchor rentang) di grid kalender.
  - Membandingkan kondisi aktual form F4.3 terhadap *snapshot* agar Dirty Save Bar otomatis menghilang saat nilai dikembalikan ke semula.
  - Menampilkan pratinjau gambar langsung pada Dropzone F2 (dengan pembersihan `URL.revokeObjectURL`) dan memperbaiki *overflow* atas `.doc-stage` saat zoom (`place-items: safe center`).
  - Memeriksa nilai balik `copyTextSafe()` sebelum menampilkan toast sukses, menjaga pintasan global (`Ctrl+K`/`?`) agar tidak membajak browser di `katalog.html`, serta mengganti timer cetak A4 1,5 detik dengan `afterprint` + `matchMedia('print')`.
- **Responsivitas, Simulator HP 396px & Cetak**:
  - Memindahkan gaya `.mob-key` ke level dasar, menyelaraskan spesifisitas `html body.mobile-sim` terhadap mode `fullscreen`, menata offset toast/bulk bar di tablet & Simulator HP, serta menambahkan kontrol urutkan (`#wsMobSort`) aktif pada tampilan seluler F4.
  - Mengoreksi busur SVG Semi-Gauge G4 87%, memperbaiki keterbacaan `.panel-cap--dark` saat cetak, membungkus tooltip hover di `@media (hover: hover)`, melengkapi pratinjau langsung di `katalog.html`, dan menyelaraskan seluruh penanda versi ke `v0.1.1`.
