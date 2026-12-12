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