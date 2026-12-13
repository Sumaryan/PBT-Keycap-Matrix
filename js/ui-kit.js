/* ============================================================================
   UI-KIT.JS — Mesin Interaksi PBT Keycap Matrix // RISO KEY v0.1.2 (Vanilla JS)
   ----------------------------------------------------------------------------
   Zero-dependency, aman dijalankan langsung via file:// maupun di dalam
   iframe Google Apps Script (HtmlService) dengan in-memory storage fallback.
   ============================================================================ */

(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  /* =========================================================================
     0. UTILITAS DASAR (STORAGE AMAN, SANITASI, CLIPBOARD, LIVE ANNOUNCER)
     ========================================================================= */
  const memStore = new Map();
  const safeStorage = {
    get(key, fallback) {
      try {
        const val = window.localStorage.getItem(key);
        return val !== null ? val : (memStore.has(key) ? memStore.get(key) : fallback);
      } catch (_) {
        return memStore.has(key) ? memStore.get(key) : fallback;
      }
    },
    set(key, val) {
      memStore.set(key, String(val));
      try { window.localStorage.setItem(key, String(val)); } catch (_) {}
    }
  };

  const escapeHtml = (str) => String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

  /* Sanitasi sel CSV/TSV untuk mencegah Formula Injection (=, +, -, @) */
  const sanitizeCell = (val, isTsv = false) => {
    let s = String(val ?? '').replace(/\r?\n/g, ' ').trim();
    if (isTsv) s = s.replace(/\t+/g, ' ');
    return /^[=+\-@]/.test(s) ? `'${s}` : s;
  };

  /* Pengumuman aksesibel (Screen Reader Live Region) */
  let liveRegion = null;
  let liveTimer = 0;
  const announce = (msg) => {
    if (!liveRegion) {
      liveRegion = document.createElement('div');
      liveRegion.className = 'sr-only';
      liveRegion.setAttribute('role', 'status');
      liveRegion.setAttribute('aria-live', 'polite');
      document.body.appendChild(liveRegion);
    }
    liveRegion.textContent = '';
    clearTimeout(liveTimer);
    liveTimer = setTimeout(() => { liveRegion.textContent = String(msg ?? ''); }, 60);
  };

  /* Salin teks aman untuk browser modern, iOS Safari & iframe GAS sandbox */
  const copyTextSafe = (text) => {
    const str = String(text ?? '');
    const prevFocus = document.activeElement;
    const host = document.querySelector('dialog.key-dialog[open]') || document.body;
    const ta = document.createElement('textarea');
    ta.value = str;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;opacity:0;top:0;left:0;width:2em;height:2em;font-size:16px';
    host.appendChild(ta);
    ta.focus({ preventScroll: true });
    ta.select();
    ta.setSelectionRange(0, str.length);
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (_) {}
    ta.remove();
    if (!ok && navigator.clipboard && navigator.clipboard.writeText) {
      try {
        navigator.clipboard.writeText(str).catch(() => {});
        ok = true;
      } catch (_) {}
    }
    try { prevFocus?.focus?.({ preventScroll: true }); } catch (_) {}
    return ok;
  };

  const notifyCopy = (ok, title, successMsg) => {
    if (ok) {
      showToast(title, successMsg);
    } else {
      showToast('GAGAL MENYALIN', 'Browser atau iframe memblokir akses papan klip. Salin teks secara manual.', { urgent: true });
    }
  };

  const downloadCsv = (rows, filename) => {
    const csv = rows
      .map((r) => r.map((v) => `"${sanitizeCell(v).replace(/"/g, '""')}"`).join(','))
      .join('\r\n');
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  /* Helper error inline aksesibel pada form */
  const setFieldError = (inputEl, errEl, msg) => {
    if (!inputEl || !errEl) return;
    if (msg) {
      errEl.textContent = msg;
      errEl.classList.remove('hidden');
      inputEl.setAttribute('aria-invalid', 'true');
      if (errEl.id) inputEl.setAttribute('aria-describedby', errEl.id);
    } else {
      errEl.textContent = '';
      errEl.classList.add('hidden');
      inputEl.removeAttribute('aria-invalid');
      if (errEl.id && inputEl.getAttribute('aria-describedby') === errEl.id) {
        inputEl.removeAttribute('aria-describedby');
      }
    }
  };

  /* Utilitas Tanggal Deterministik (Tanpa Pergeseran Zona Waktu UTC) */
  const MONTHS_ID = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
  ];
  const MON3_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const DAYS_ID = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];

  const DateUtil = {
    pad2: (n) => (n < 10 ? `0${n}` : String(n)),
    daysInMonth: (y, m) => (
      m === 2
        ? ((y % 4 === 0 && y % 100 !== 0) || y % 400 === 0 ? 29 : 28)
        : ([4, 6, 9, 11].includes(m) ? 30 : 31)
    ),
    format(y, m, d) {
      return `${String(y).padStart(4, '0')}-${this.pad2(m)}-${this.pad2(d)}`;
    },
    parse(iso) {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
      if (!m) return null;
      const y = Number(m[1]);
      const mo = Number(m[2]);
      const d = Number(m[3]);
      if (mo < 1 || mo > 12 || d < 1 || d > this.daysInMonth(y, mo)) return null;
      return { y, m: mo, d };
    },
    toDays(y, m, d) {
      const yy = y - (m <= 2 ? 1 : 0);
      const era = Math.floor(yy / 400);
      const yoe = yy - era * 400;
      const doy = Math.floor((153 * (m + (m > 2 ? -3 : 9)) + 2) / 5) + d - 1;
      return era * 146097 + yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy - 719468;
    },
    fromDays(z) {
      const zz = z + 719468;
      const era = Math.floor(zz / 146097);
      const doe = zz - era * 146097;
      const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365);
      const y = yoe + era * 400;
      const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
      const mp = Math.floor((5 * doy + 2) / 153);
      const d = doy - Math.floor((153 * mp + 2) / 5) + 1;
      const m = mp + (mp < 10 ? 3 : -9);
      return this.format(y + (m <= 2 ? 1 : 0), m, d);
    },
    addDays(iso, n) {
      const p = this.parse(iso);
      return p ? this.fromDays(this.toDays(p.y, p.m, p.d) + n) : null;
    },
    diffDays(a, b) {
      const pa = this.parse(a);
      const pb = this.parse(b);
      if (!pa || !pb) return null;
      return this.toDays(pa.y, pa.m, pa.d) - this.toDays(pb.y, pb.m, pb.d);
    },
    dow(iso) {
      const p = this.parse(iso);
      if (!p) return null;
      const v = this.toDays(p.y, p.m, p.d);
      return (((v + 3) % 7) + 7) % 7 + 1; /* 1=Sen .. 7=Min */
    },
    weekStart(iso) {
      const d = this.dow(iso);
      return d === null ? null : this.addDays(iso, -(d - 1));
    },
    weekEnd(iso) {
      const d = this.dow(iso);
      return d === null ? null : this.addDays(iso, 7 - d);
    },
    addMonths(iso, n) {
      const p = this.parse(iso);
      if (!p) return null;
      const total = p.y * 12 + (p.m - 1) + n;
      const y = Math.floor(total / 12);
      const m = total - y * 12 + 1;
      return this.format(y, m, Math.min(p.d, this.daysInMonth(y, m)));
    },
    label(iso, long = true) {
      const p = this.parse(iso);
      if (!p) return '';
      const w = this.dow(iso) - 1;
      return long
        ? `${DAYS_ID[w]}, ${p.d} ${MONTHS_ID[p.m - 1]} ${p.y}`
        : `${p.d} ${MON3_ID[p.m - 1]} ${p.y}`;
    },
    rangeShort(startIso, endIso) {
      const ps = this.parse(startIso);
      const pe = this.parse(endIso);
      if (!ps || !pe) return '';
      if (ps.y === pe.y) {
        return `${ps.d} ${MON3_ID[ps.m - 1]} – ${pe.d} ${MON3_ID[pe.m - 1]} ${pe.y}`;
      }
      return `${ps.d} ${MON3_ID[ps.m - 1]} ${ps.y} – ${pe.d} ${MON3_ID[pe.m - 1]} ${pe.y}`;
    },
    monthLabel(y, m) {
      return `${MONTHS_ID[m - 1]} ${y}`;
    }
  };

  /* =========================================================================
     1. NOTIFIKASI TOAST TOP-LAYER (JEDA HOVER/FOKUS & UNDO ANTI DOUBLE-CLICK)
     ========================================================================= */
  const promoteToastLayer = (tray, forceRepromote = false) => {
    if (!tray || typeof tray.showPopover !== 'function') return;
    try {
      if (forceRepromote && tray.matches(':popover-open')) {
        tray.hidePopover();
        tray.showPopover();
      } else if (!tray.matches(':popover-open')) {
        tray.showPopover();
      }
    } catch (_) {}
  };

  const showToast = (title, message, opts = {}) => {
    const tray = $('#toastTray');
    if (!tray) return null;

    /* Jaga maks. 3 toast; prioritaskan mempertahankan toast ber-Undo */
    while (tray.children.length >= 3) {
      const evict = Array.from(tray.children).find((el) => !el.hasAttribute('data-has-undo')) || tray.firstElementChild;
      evict?.remove();
    }

    const hasUndo = Boolean(opts.undoLabel && typeof opts.onUndo === 'function');
    const duration = opts.duration || (hasUndo ? 5500 : 3800);

    const item = document.createElement('div');
    item.className = 'toast-cap';
    if (hasUndo) item.setAttribute('data-has-undo', '1');
    item.setAttribute('role', opts.urgent ? 'alert' : 'status');

    const textWrap = document.createElement('div');
    const b = document.createElement('strong');
    b.textContent = title;
    const span = document.createElement('span');
    span.textContent = message;
    textWrap.append(b, span);

    const actions = document.createElement('div');
    actions.className = 'toast-actions';

    let timer = 0;
    let closed = false;
    let remaining = duration;
    let startedAt = Date.now();
    let isHovered = false;
    let isFocused = false;

    const removeToast = () => {
      if (closed || !item.parentNode) return;
      closed = true;
      clearTimeout(timer);
      item.style.pointerEvents = 'none';
      item.remove();
      if (!tray.children.length && typeof tray.hidePopover === 'function') {
        try { if (tray.matches(':popover-open')) tray.hidePopover(); } catch (_) {}
      }
    };

    const pause = () => {
      if (closed || !timer) return;
      clearTimeout(timer);
      timer = 0;
      remaining = Math.max(400, remaining - (Date.now() - startedAt));
    };

    const resume = () => {
      if (closed || duration <= 0 || timer || isHovered || isFocused) return;
      startedAt = Date.now();
      timer = setTimeout(removeToast, remaining);
    };

    if (hasUndo) {
      const undoBtn = document.createElement('button');
      undoBtn.type = 'button';
      undoBtn.className = 'keycap keycap--xs keycap--warn';
      undoBtn.textContent = opts.undoLabel;
      undoBtn.addEventListener('click', () => {
        if (closed) return;
        removeToast();
        try { opts.onUndo(); } catch (_) {}
      });
      actions.appendChild(undoBtn);
    }

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'keycap keycap--xs';
    closeBtn.textContent = '×';
    closeBtn.setAttribute('aria-label', 'Tutup notifikasi');
    closeBtn.addEventListener('click', removeToast);
    actions.appendChild(closeBtn);

    const prog = document.createElement('div');
    prog.className = 'toast-progress';
    prog.style.setProperty('--toast-dur', `${duration}ms`);

    item.append(textWrap, actions, prog);
    item.addEventListener('mouseenter', () => { isHovered = true; pause(); });
    item.addEventListener('mouseleave', () => { isHovered = false; resume(); });
    item.addEventListener('focusin', () => { isFocused = true; pause(); });
    item.addEventListener('focusout', (e) => {
      if (item.contains(e.relatedTarget)) return;
      isFocused = false;
      resume();
    });

    tray.appendChild(item);
    promoteToastLayer(tray, false);
    resume();
    return { close: removeToast };
  };

  /* =========================================================================
     2. AUDIT KONTRAS WCAG 2.2 AA & SC 1.4.11 (26 PASANGAN LANGSUNG) + SWATCH
     ========================================================================= */
  const parseCssColor = (raw) => {
    if (!raw) return null;
    const v = raw.trim();
    if (v.startsWith('#')) {
      let hex = v.slice(1);
      if (hex.length === 3) hex = hex.split('').map((c) => c + c).join('');
      if (hex.length !== 6) return null;
      return [
        parseInt(hex.slice(0, 2), 16),
        parseInt(hex.slice(2, 4), 16),
        parseInt(hex.slice(4, 6), 16)
      ];
    }
    const m = v.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
    return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
  };

  const relLuminance = ([r, g, b]) => {
    const lin = [r, g, b].map((c) => {
      const s = c / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
  };

  const contrastRatio = (c1, c2) => {
    const rgb1 = parseCssColor(c1);
    const rgb2 = parseCssColor(c2);
    if (!rgb1 || !rgb2) return null;
    const l1 = relLuminance(rgb1);
    const l2 = relLuminance(rgb2);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  };

  const AUDIT_PAIRS = [
    { label: 'Teks Utama / Kartu', fg: '--ink', bg: '--cap-surface', min: 4.5 },
    { label: 'Teks Redup / Kartu', fg: '--muted', bg: '--cap-surface', min: 4.5 },
    { label: 'Teks Redup / Well', fg: '--muted', bg: '--well-bg', min: 4.5 },
    { label: 'Placeholder / Input', fg: '--muted', bg: '--input-bg', min: 4.5 },
    { label: 'Teks Tombol Gelap', fg: '--cap-dark-ink', bg: '--cap-dark-surface', min: 4.5 },
    { label: 'Teks Redup Gelap (Hover)', fg: '--cap-dark-muted', bg: '--cap-dark-hover-top', min: 4.5 },
    { label: 'Aksen ESC (Atas Hover)', fg: '--cap-esc-ink', bg: '--cap-esc-hover-top', min: 4.5 },
    { label: 'Aksen ESC (Inti)', fg: '--cap-esc-ink', bg: '--cap-esc-surface', min: 4.5 },
    { label: 'Semantik Sukses', fg: '--st-ok-ink', bg: '--st-ok-bg', min: 4.5 },
    { label: 'Semantik Info', fg: '--st-info-ink', bg: '--st-info-bg', min: 4.5 },
    { label: 'Semantik Peringatan', fg: '--st-warn-ink', bg: '--st-warn-bg', min: 4.5 },
    { label: 'Semantik Bahaya', fg: '--st-err-ink', bg: '--st-err-bg', min: 4.5 },
    { label: 'Tombol Sukses 3D', fg: '--cap-ok-ink', bg: '--cap-ok-top', min: 4.5 },
    { label: 'Tombol Info 3D', fg: '--cap-info-ink', bg: '--cap-info-top', min: 4.5 },
    { label: 'Tombol Peringatan 3D', fg: '--cap-warn-ink', bg: '--cap-warn-surface', min: 4.5 },
    { label: 'Tombol Bahaya 3D', fg: '--cap-danger-ink', bg: '--cap-danger-top', min: 4.5 },
    { label: 'Batas Kontrol / Well', fg: '--control-border', bg: '--well-bg', min: 3.0 },
    { label: 'Batas Sel Heatmap / Kartu', fg: '--control-border', bg: '--cap-surface', min: 3.0 },
    { label: 'Batas Tombol Ghost / Tint', fg: '--control-border', bg: '--cap-tint', min: 3.0 },
    { label: 'Cincin Fokus / Kartu', fg: '--focus-ring', bg: '--cap-surface', min: 3.0 },
    { label: 'Cincin Fokus / Well', fg: '--focus-ring', bg: '--well-bg', min: 3.0 },
    { label: 'Cincin Fokus Gelap', fg: '--focus-ring-dark', bg: '--cap-dark-surface', min: 3.0 },
    { label: 'Isian Grafik OK / Well', fg: '--st-ok-fill', bg: '--well-bg', min: 3.0 },
    { label: 'Isian Grafik Warn / Well', fg: '--st-warn-fill', bg: '--well-bg', min: 3.0 },
    { label: 'Dot Kalender OK (Gelap)', fg: '--cal-dot-ok-dark', bg: '--cap-dark-hover-top', min: 3.0 },
    { label: 'Dot Kalender Err (Gelap)', fg: '--cal-dot-err-dark', bg: '--cap-dark-hover-top', min: 3.0 }
  ];

  const resolveToken = (cs, val) => (val.startsWith('--') ? cs.getPropertyValue(val).trim() : val);

  const renderWcagAudit = () => {
    const host = $('#wcagAuditHost');
    if (!host) return;
    const cs = getComputedStyle(document.documentElement);
    let passCount = 0;

    host.innerHTML = AUDIT_PAIRS.map((p) => {
      const fg = resolveToken(cs, p.fg);
      const bg = resolveToken(cs, p.bg);
      const ratio = contrastRatio(fg, bg);
      const ratioTxt = ratio ? `${ratio.toFixed(2).replace('.', ',')}:1` : '—';
      const pass = ratio !== null && ratio >= p.min;
      if (pass) passCount++;
      const grade = !ratio ? 'N/A' : (ratio >= 7 ? 'AAA' : (pass ? (p.min === 3.0 ? 'AA UI' : 'AA') : 'GAGAL'));
      return `
        <div class="audit-card">
          <div class="audit-sample" style="color:${escapeHtml(fg)};background:${escapeHtml(bg)}">Aa</div>
          <div class="audit-meta">
            <strong>${escapeHtml(p.label)}</strong>
            <div class="audit-min">Min ${String(p.min).replace('.', ',')}:1</div>
          </div>
          <span class="audit-ratio ${pass ? 'audit-ratio--ok' : 'audit-ratio--no'}">${escapeHtml(ratioTxt)} ${grade}</span>
        </div>
      `;
    }).join('');

    const badge = $('#wcagSummaryBadge');
    if (badge) {
      badge.textContent = `${passCount}/${AUDIT_PAIRS.length} LULUS AA`;
      badge.className = `key-badge ${passCount === AUDIT_PAIRS.length ? 'key-badge--ok' : 'key-badge--err'}`;
    }
  };

  const TOKEN_SWATCHES = [
    ['--bg-chassis', 'Sasis'],
    ['--well-bg', 'Well Cekung'],
    ['--cap-surface', 'Keycap Terang'],
    ['--cap-tint', 'Panel Tint'],
    ['--cap-dark-surface', 'Keycap Gelap'],
    ['--cap-esc-surface', 'Aksen ESC'],
    ['--ink', 'Tinta Utama'],
    ['--muted', 'Tinta Redup'],
    ['--st-ok-fill', 'Semantik OK'],
    ['--st-info-fill', 'Semantik Info'],
    ['--st-warn-fill', 'Semantik Warn'],
    ['--st-err-fill', 'Semantik Bahaya']
  ];

  const renderTokenSwatches = () => {
    const host = $('#tokenSwatchHost');
    if (!host) return;
    const cs = getComputedStyle(document.documentElement);
    host.innerHTML = TOKEN_SWATCHES.map(([tok, label]) => {
      const hex = cs.getPropertyValue(tok).trim();
      return `
        <button type="button" class="token-swatch" data-copy-raw="${escapeHtml(tok)}" title="Klik untuk salin ${escapeHtml(tok)}">
          <i style="background:${escapeHtml(hex)}"></i>
          <div>
            <span class="token-swatch-name">${escapeHtml(label)}</span>
            <span class="token-swatch-var">${escapeHtml(tok)}</span>
            <span class="token-swatch-hex">${escapeHtml(hex)}</span>
          </div>
        </button>
      `;
    }).join('');
  };

  /* =========================================================================
     3. PENGALIH TEMA, KERAPATAN, LAYOUT & SIMULATOR HP (+ SYNC ANTAR-TAB)
     ========================================================================= */
  const THEME_ORDER = ['riso', 'dolch', 'matcha', 'industrial'];
  const THEME_META = {
    riso:       { name: 'Riso Warm',       code: 'RISO.',   idx: '01/04', hex: '#a83f25' },
    dolch:      { name: 'Dolch Slate',     code: 'DOLCH.',  idx: '02/04', hex: '#0c6860' },
    matcha:     { name: 'Matcha Cream',    code: 'MATCHA.', idx: '03/04', hex: '#9c460c' },
    industrial: { name: 'Industrial Blue', code: 'INDUS.',  idx: '04/04', hex: '#1d4ed8' }
  };

  const applyTheme = (theme, notify = false, persist = true) => {
    const valid = THEME_META[theme] ? theme : 'riso';
    const meta = THEME_META[valid];
    document.documentElement.setAttribute('data-theme', valid);
    $('#metaThemeColor')?.setAttribute('content', meta.hex);
    if (persist) safeStorage.set('pbt_keycap_theme', valid);

    $$('[data-set-theme]').forEach((btn) => {
      const on = btn.getAttribute('data-set-theme') === valid;
      if (btn.classList.contains('keycap')) btn.classList.toggle('keycap--active', on);
      btn.setAttribute('aria-pressed', String(on));
    });

    const sideCode = $('#sideThemeCode');
    if (sideCode) sideCode.textContent = meta.code;
    const sideBadge = $('#sideThemeBadge');
    if (sideBadge) sideBadge.textContent = meta.idx;
    const sideBtn = $('#btnSideThemeCycle');
    if (sideBtn) {
      sideBtn.setAttribute('aria-label', `Tema aktif ${meta.name} (${meta.idx}). Klik untuk berpindah ke tema berikutnya`);
    }

    renderWcagAudit();
    renderTokenSwatches();
    if (notify) showToast('TEMA AKTIF', `Palet diubah ke ${meta.name}.`);
  };

  const applyDensity = (density, notify = false, persist = true) => {
    const valid = density === 'compact' ? 'compact' : 'comfortable';
    document.documentElement.setAttribute('data-density', valid);
    if (persist) safeStorage.set('pbt_keycap_density', valid);
    $$('[data-set-density]').forEach((btn) => {
      const on = btn.getAttribute('data-set-density') === valid;
      btn.classList.toggle('keycap--active', on);
      btn.setAttribute('aria-pressed', String(on));
    });
    if (notify) showToast('KERAPATAN', `Mode tampilan: ${valid === 'compact' ? 'Ringkas' : 'Nyaman'}.`);
  };

  const applyLayout = (layout, notify = false, persist = true) => {
    const valid = layout === 'fullscreen' ? 'fullscreen' : 'framed';
    document.documentElement.setAttribute('data-layout', valid);
    if (persist) safeStorage.set('pbt_keycap_layout', valid);
    $$('[data-set-layout]').forEach((btn) => {
      const on = btn.getAttribute('data-set-layout') === valid;
      btn.classList.toggle('keycap--active', on);
      btn.setAttribute('aria-pressed', String(on));
    });
    const quickBtn = $('#btnQuickLayout');
    if (quickBtn) {
      quickBtn.setAttribute('aria-pressed', String(valid === 'fullscreen'));
      const lbl = quickBtn.querySelector('[data-layout-label]');
      if (lbl) lbl.textContent = valid === 'fullscreen' ? 'Layar Penuh' : 'Sasis';
    }
    syncTopbarHeight();
    if (notify) {
      showToast('MODE LAYOUT', valid === 'fullscreen' ? 'Layar penuh (edge-to-edge) aktif.' : 'Mode sasis bingkai klasik aktif.');
    }
  };

  const toggleMobileSim = (forceVal) => {
    const next = typeof forceVal === 'boolean' ? forceVal : !document.body.classList.contains('mobile-sim');
    document.body.classList.toggle('mobile-sim', next);
    $$('[data-toggle-mobile-sim]').forEach((btn) => {
      btn.classList.toggle('keycap--active', next);
      btn.setAttribute('aria-pressed', String(next));
    });
    syncTopbarHeight();
    showToast('SIMULATOR HP', next ? 'Pratinjau bingkai 396px diaktifkan.' : 'Kembali ke tampilan desktop normal.');
  };

  /* Sinkronkan tinggi aktual .topbar ke variabel --topbar-h untuk sidebar sticky fullscreen */
  const syncTopbarHeight = () => {
    const tb = $('.topbar');
    if (!tb) return;
    const h = Math.ceil(tb.getBoundingClientRect().height);
    if (h > 0) document.documentElement.style.setProperty('--topbar-h', `${h}px`);
  };

  /* =========================================================================
     4. NAVIGASI SPA (F1–F7) DENGAN HISTORY PUSHSTATE & CLEANUP OVERLAY
     ========================================================================= */
  const PAGE_TITLES = {
    dasbor: 'DASBOR UTAMA',
    dokumen: 'CEK DOKUMEN',
    kalender: 'KALENDER & JADWAL',
    workspace: 'DATA & FORMULIR',
    grafik: 'GRAFIK & TOKEN',
    uikit: 'KATALOG UI KIT',
    dokumentasi: 'DOKUMENTASI'
  };

  let currentRoute = 'dasbor';

  const closeAllPopovers = (restoreFocus = false) => {
    let triggerToFocus = null;
    if (!$('#themePopover')?.classList.contains('hidden')) triggerToFocus = $('#btnToggleThemePop');
    else if (!$('#notifPopover')?.classList.contains('hidden')) triggerToFocus = $('#btnToggleNotif');

    ['themePopover', 'notifPopover'].forEach((id) => {
      $(`#${id}`)?.classList.add('hidden');
    });
    $('#btnToggleThemePop')?.setAttribute('aria-expanded', 'false');
    $('#btnToggleNotif')?.setAttribute('aria-expanded', 'false');

    if (restoreFocus && triggerToFocus) {
      triggerToFocus.focus();
    }
    return Boolean(triggerToFocus);
  };

  const goPage = (route, opts = {}) => {
    if (!PAGE_TITLES[route]) return;
    const sections = $$('[data-page]');
    if (!sections.length) return;

    currentRoute = route;
    closeAllPopovers(false);
    document.body.classList.remove('print-a4-only');

    sections.forEach((sec) => {
      sec.classList.toggle('hidden', sec.getAttribute('data-page') !== route);
    });

    $$('[data-route]').forEach((btn) => {
      const active = btn.getAttribute('data-route') === route;
      btn.classList.toggle('is-active', active);
      if (active) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    });

    const mobMore = $('#btnMobileMore');
    if (mobMore) {
      const inMore = ['kalender', 'grafik', 'dokumentasi'].includes(route);
      mobMore.classList.toggle('is-active', inMore);
    }

    const crumb = $('#crumbCurrent');
    if (crumb) crumb.textContent = PAGE_TITLES[route];
    document.title = `${PAGE_TITLES[route]} — PBT Keycap Matrix v0.1.2`;

    /* Sinkronkan visibilitas bulk bar F4 */
    if (route !== 'workspace') {
      $('#wsBulkBar')?.classList.add('hidden');
    } else {
      syncBulkBar();
    }

    if (route === 'grafik') {
      renderWcagAudit();
      renderTokenSwatches();
    }

    if (opts.pushHistory !== false && window.location.hash !== `#${route}`) {
      try {
        if (opts.replace) window.history.replaceState({ route }, '', `#${route}`);
        else window.history.pushState({ route }, '', `#${route}`);
      } catch (_) {}
    }

    if (opts.scroll !== false) {
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (document.body.classList.contains('mobile-sim')) {
        const ch = $('.chassis');
        if (ch) ch.scrollTop = 0;
      } else {
        window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
      }
    }

    if (opts.announce !== false) {
      announce(`Halaman ${PAGE_TITLES[route]} dibuka.`);
    }
  };

  /* =========================================================================
     5. PANEL 05: DIAGRAM BATANG 3D + RING 12-SEGMEN SINKRON & DEMO STATE F5
     ========================================================================= */
  const BAR_DATASETS = {
    '7d': {
      labels: ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'],
      values: [78, 86, 84, 93, 91, 96, 94],
      ringPct: '92%',
      okPct: 68, warnPct: 24, errPct: 8,
      segs: { ok: 8, warn: 3, err: 1 }
    },
    '6m': {
      labels: ['Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'],
      values: [74, 81, 85, 89, 92, 95],
      ringPct: '92%',
      okPct: 75, warnPct: 17, errPct: 8,
      segs: { ok: 9, warn: 2, err: 1 }
    }
  };

  const renderKeyBarDataset = (rangeKey) => {
    const ds = BAR_DATASETS[rangeKey];
    const chartEl = $('#keybarChart');
    const labelsEl = $('#keybarLabels');
    if (!ds || !chartEl || !labelsEl) return;

    chartEl.style.setProperty('--cols', String(ds.labels.length));
    labelsEl.style.setProperty('--cols', String(ds.labels.length));
    chartEl.setAttribute('aria-label', `Diagram batang capaian (${rangeKey === '7d' ? '7 hari' : '6 bulan'})`);

    chartEl.innerHTML = ds.values.map((val, i) => `
      <div class="keybar-col" title="${escapeHtml(ds.labels[i])}: ${val}%">
        <span class="keybar-val">${val}</span>
        <div class="keybar-pillar" style="--val:${val}">
          <span class="keybar-top" aria-hidden="true"></span>
        </div>
      </div>
    `).join('');

    labelsEl.innerHTML = ds.labels.map((lb) => `<span>${escapeHtml(lb)}</span>`).join('');

    const ringVal = $('#ringCenterPct');
    if (ringVal) ringVal.textContent = ds.ringPct;
    if ($('#legendOk')) $('#legendOk').textContent = `Selesai: ${ds.okPct}%`;
    if ($('#legendWarn')) $('#legendWarn').textContent = `Berjalan: ${ds.warnPct}%`;
    if ($('#legendErr')) $('#legendErr').textContent = `Revisi: ${ds.errPct}%`;

    const ringSvg = $('#ringGaugeSvg');
    if (ringSvg) {
      const segs = $$('.ring-seg', ringSvg);
      segs.forEach((rect, idx) => {
        rect.classList.remove('ring-seg--ok', 'ring-seg--warn', 'ring-seg--err');
        if (idx < ds.segs.ok) rect.classList.add('ring-seg--ok');
        else if (idx < ds.segs.ok + ds.segs.warn) rect.classList.add('ring-seg--warn');
        else rect.classList.add('ring-seg--err');
      });
      ringSvg.closest('.ring-gauge')?.setAttribute(
        'aria-label',
        `Cincin capaian ${ds.ringPct}: Selesai ${ds.okPct}%, Berjalan ${ds.warnPct}%, Revisi ${ds.errPct}%`
      );
    }
  };

  const setChartState = (state) => {
    const host = $('#chartStateHost');
    if (!host) return;
    $$('[data-chart-state]').forEach((b) => {
      const on = b.getAttribute('data-chart-state') === state;
      b.classList.toggle('keycap--active', on);
      b.setAttribute('aria-pressed', String(on));
    });

    if (state === 'normal') {
      host.innerHTML = `
        <div class="hbar-list">
          <div><div class="hbar-head"><span>Unit A — Operasional</span><span class="mono">94%</span></div><div class="hbar-track"><div class="hbar-fill" style="width:94%"></div></div></div>
          <div><div class="hbar-head"><span>Unit B — Keuangan</span><span class="mono">88%</span></div><div class="hbar-track"><div class="hbar-fill hbar-fill--info" style="width:88%"></div></div></div>
          <div><div class="hbar-head"><span>Unit C — TI</span><span class="mono">76%</span></div><div class="hbar-track"><div class="hbar-fill hbar-fill--warn" style="width:76%"></div></div></div>
        </div>`;
    } else if (state === 'empty') {
      host.innerHTML = `
        <div class="empty-box" role="status">
          <h3>Belum ada catatan untuk periode ini</h3>
          <p>Ubah rentang tanggal atau tambahkan data baru untuk mulai menampilkan grafik.</p>
          <button type="button" class="keycap keycap--sm keycap--info" data-chart-state="normal">Muat Data Contoh</button>
        </div>`;
    } else if (state === 'error') {
      host.innerHTML = `
        <div class="key-alert key-alert--err flex-between" role="alert">
          <div><strong>GAGAL MEMUAT DATA</strong> — Koneksi ke sumber data terputus sementara (kode 503).</div>
          <button type="button" class="keycap keycap--xs keycap--danger" data-chart-state="normal">Coba Lagi</button>
        </div>`;
    } else if (state === 'skeleton') {
      host.innerHTML = `
        <div class="stack-sm" aria-busy="true" aria-label="Memuat grafik">
          <div class="skeleton-bar" style="height:22px;width:45%"></div>
          <div class="skeleton-bar" style="height:34px"></div>
          <div class="skeleton-bar" style="height:34px;width:82%"></div>
        </div>`;
    }
  };

  /* =========================================================================
     6. VERIFIKASI DOKUMEN (F2) — DROPZONE, SHA-256, FOTO, RESET & CHECKLIST
     ========================================================================= */
  const DOC_DEFAULTS = {
    no: 'ARS/2026/0142',
    title: 'Ringkasan Rekapitulasi Layanan Triwulan IV (Contoh)',
    unit: 'Unit B — Keuangan'
  };
  const docState = { page: 1, total: 3, rot: 0, zoom: 100, imgUrl: null, hasUpload: false };

  const clearDocImagePreview = () => {
    if (docState.imgUrl) {
      try { URL.revokeObjectURL(docState.imgUrl); } catch (_) {}
      docState.imgUrl = null;
    }
    const imgEl = $('#docSheetImg');
    if (imgEl) {
      imgEl.removeAttribute('src');
      imgEl.classList.add('hidden');
    }
  };

  const syncDocChecklist = () => {
    const noNum = Boolean($('#chkDocNoNum')?.checked);
    const hasNo = noNum || Boolean($('#docNo')?.value.trim());
    const hasTitle = Boolean($('#docTitle')?.value.trim());
    const isSecret = Boolean($('#chkDocSecret')?.checked);
    const unitShort = ($('#docUnit')?.value || DOC_DEFAULTS.unit).split('—')[0].trim();

    const elMeta = $('#docChkMeta');
    if (elMeta) {
      const ok = hasNo && hasTitle;
      elMeta.textContent = ok ? 'LENGKAP' : 'BELUM LENGKAP';
      elMeta.className = `key-badge ${ok ? 'key-badge--ok' : 'key-badge--warn'}`;
    }
    const elHash = $('#docChkHash');
    if (elHash) {
      elHash.textContent = docState.hasUpload ? 'SHA-256 BARU' : 'TERVERIFIKASI';
      elHash.className = 'key-badge key-badge--ok';
    }
    const elSecret = $('#docChkSecret');
    if (elSecret) {
      elSecret.textContent = isSecret ? 'RAHASIA' : 'UMUM';
      elSecret.className = `key-badge ${isSecret ? 'key-badge--err' : 'key-badge--info'}`;
    }
    const elUnit = $('#docChkUnit');
    if (elUnit) {
      elUnit.textContent = unitShort;
    }
  };

  const syncDocPreview = () => {
    const inner = $('#docSheetInner');
    if ($('#docPageLabel')) $('#docPageLabel').textContent = `Hal ${docState.page}/${docState.total}`;
    if ($('#docZoomLabel')) $('#docZoomLabel').textContent = `${docState.zoom}%`;
    if ($('#docSheetPage')) $('#docSheetPage').textContent = `Halaman ${docState.page} dari ${docState.total}`;
    if ($('#docSheetNo')) {
      $('#docSheetNo').textContent = $('#chkDocNoNum')?.checked
        ? 'TANPA NOMOR'
        : ($('#docNo')?.value.trim() || DOC_DEFAULTS.no);
    }
    if ($('#docSheetTitle')) {
      $('#docSheetTitle').textContent = $('#docTitle')?.value.trim() || DOC_DEFAULTS.title;
    }
    if ($('#docSheetUnit') && $('#docUnit')) {
      $('#docSheetUnit').textContent = $('#docUnit').value;
    }
    if (inner) {
      inner.style.transform = `scale(${docState.zoom / 100}) rotate(${docState.rot}deg)`;
    }
    syncDocChecklist();
  };

  const resetDocVerifyForm = () => {
    const noInp = $('#docNo');
    const titleInp = $('#docTitle');
    const unitSel = $('#docUnit');
    const chkSecret = $('#chkDocSecret');
    const chkNoNum = $('#chkDocNoNum');

    if (chkNoNum) chkNoNum.checked = false;
    if (chkSecret) chkSecret.checked = false;
    $('#docWatermark')?.classList.add('hidden');
    if (noInp) {
      noInp.disabled = false;
      noInp.value = DOC_DEFAULTS.no;
      delete noInp.dataset.prevVal;
    }
    if (titleInp) titleInp.value = DOC_DEFAULTS.title;
    if (unitSel) unitSel.value = DOC_DEFAULTS.unit;

    setFieldError(noInp, $('#errDocNo'), '');
    setFieldError(titleInp, $('#errDocTitle'), '');
    syncDocPreview();
    showToast('FORMULIR DIRESET', 'Metadata verifikasi dikembalikan ke nilai bawaan.');
  };

  const handleDocFile = async (file) => {
    if (!file) return;
    const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
    const isImg = /^image\/(png|jpeg|webp)$/i.test(file.type);
    if (!isPdf && !isImg) {
      showToast('FORMAT DITOLAK', 'Pilih berkas PDF, PNG, JPG, atau WEBP.', { urgent: true });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showToast('BERKAS TERLALU BESAR', 'Ukuran maksimal berkas pratinjau adalah 5 MB.', { urgent: true });
      return;
    }

    const kb = Math.max(1, Math.round(file.size / 1024));
    if ($('#docFileMeta')) $('#docFileMeta').textContent = `${file.name} (${kb} KB)`;
    docState.hasUpload = true;

    if (isImg) {
      clearDocImagePreview();
      const imgEl = $('#docSheetImg');
      if (imgEl) {
        docState.imgUrl = URL.createObjectURL(file);
        imgEl.src = docState.imgUrl;
        imgEl.alt = `Pratinjau foto ${file.name}`;
        imgEl.classList.remove('hidden');
      }
    } else {
      clearDocImagePreview();
    }

    /* Hitung SHA-256 nyata jika Web Crypto tersedia */
    if ($('#docShaHash')) {
      try {
        if (window.crypto?.subtle && file.arrayBuffer) {
          const buf = await file.arrayBuffer();
          const digest = await window.crypto.subtle.digest('SHA-256', buf);
          const hex = Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
          $('#docShaHash').textContent = `${hex.slice(0, 12)}...${hex.slice(-8)}`;
        }
      } catch (_) {}
    }

    const attList = $('#docAttList');
    if (attList) {
      const ext = isImg ? 'IMG' : 'PDF';
      const row = document.createElement('div');
      row.className = 'att-row';
      row.innerHTML = `
        <span><strong class="mono">[${ext}]</strong> ${escapeHtml(file.name)} (${kb} KB)</span>
        <button type="button" class="keycap keycap--xs" data-toast="Lampiran ${escapeHtml(file.name)} siap diperiksa.">Buka</button>
      `;
      attList.prepend(row);
    }

    syncDocChecklist();
    showToast('BERKAS DIMUAT', `${file.name} (${kb} KB) terverifikasi SHA-256.`);
  };

  /* =========================================================================
     7. KALENDER MATRIKS BULAN PENUH, RANGE PICKER & AGENDA 7 HARI (F3)
     ========================================================================= */
  const calState = {
    todayIso: '2026-12-12',
    year: 2026,
    month: 12,
    selectedIso: '2026-12-12',
    filterCat: 'ALL',
    viewMode: 'month',
    rangeMode: false,
    rangeAnchor: null,
    range: null,
    events: [
      { id: 'ev1', date: '2026-12-01', time: '09:00', cat: 'rapat',    title: 'Rapat Koordinasi Awal Bulan',     meta: 'Unit A — Budi Santoso' },
      { id: 'ev2', date: '2026-12-03', time: '13:30', cat: 'tinjauan', title: 'Tinjauan Arsip Unit TI',          meta: 'Unit C — Dimas Pratama' },
      { id: 'ev3', date: '2026-12-07', time: '10:00', cat: 'rapat',    title: 'Sinkronisasi Tim Layanan',        meta: 'Unit D — Nadia Kusuma' },
      { id: 'ev4', date: '2026-12-09', time: '16:00', cat: 'tenggat',  title: 'Tenggat Laporan Keuangan',        meta: 'Unit B — Sari Wulandari' },
      { id: 'ev5', date: '2026-12-12', time: '09:00', cat: 'rapat',    title: 'Evaluasi Mingguan Lintas Unit',   meta: 'Ruang Rapat Daring — Budi Santoso' },
      { id: 'ev6', date: '2026-12-12', time: '16:00', cat: 'tenggat',  title: 'Batas Akhir Verifikasi 150 Berkas', meta: 'Unit B — Sari Wulandari' },
      { id: 'ev7', date: '2026-12-14', time: '10:30', cat: 'tinjauan', title: 'Tinjauan Kinerja Unit A–E',       meta: 'Rekap Q4 — Nadia Kusuma' },
      { id: 'ev8', date: '2026-12-18', time: '15:00', cat: 'tenggat',  title: 'Tenggat Arsip Digital Bulanan',   meta: 'Unit C — Dimas Pratama' },
      { id: 'ev9', date: '2026-12-22', time: '11:00', cat: 'rapat',    title: 'Finalisasi Target 2027',          meta: 'Unit E — Raka Wijaya' }
    ]
  };

  const CAL_CAT_META = {
    rapat:    { label: 'RAPAT',    badge: 'key-badge--ok',   dot: 'cal-dot' },
    tenggat:  { label: 'TENGGAT',  badge: 'key-badge--err',  dot: 'cal-dot cal-dot--err' },
    tinjauan: { label: 'TINJAUAN', badge: 'key-badge--warn', dot: 'cal-dot cal-dot--warn' }
  };

  const getFilteredCalEvents = () => (
    calState.events
      .filter((ev) => calState.filterCat === 'ALL' || ev.cat === calState.filterCat)
      .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time))
  );

  const renderCalendar = (focusIso = null) => {
    const grid = $('#calGrid');
    const agendaHost = $('#calAgendaList');
    if (!grid) return;

    const endAgendaIso = DateUtil.addDays(calState.selectedIso, 6);
    const isAgenda = calState.viewMode === 'agenda';

    const lbl = $('#calMonthLabel');
    if (lbl) {
      lbl.textContent = isAgenda
        ? DateUtil.rangeShort(calState.selectedIso, endAgendaIso).toUpperCase()
        : DateUtil.monthLabel(calState.year, calState.month).toUpperCase();
    }

    const btnPrev = $('#btnCalPrev');
    const btnNext = $('#btnCalNext');
    const btnRange = $('#btnCalRangeMode');
    if (btnPrev) btnPrev.setAttribute('aria-label', isAgenda ? '7 hari sebelumnya' : 'Bulan sebelumnya');
    if (btnNext) btnNext.setAttribute('aria-label', isAgenda ? '7 hari berikutnya' : 'Bulan berikutnya');
    if (btnRange) btnRange.disabled = isAgenda;

    const navCount = $('#navCalCount');
    if (navCount) navCount.textContent = `[${calState.events.length}]`;

    const firstIso = DateUtil.format(calState.year, calState.month, 1);
    const leadOffset = DateUtil.dow(firstIso) - 1;
    const startIso = DateUtil.addDays(firstIso, -leadOffset);
    const monthPrefix = firstIso.slice(0, 7);
    const filtered = getFilteredCalEvents();

    const activeTabIso = calState.selectedIso.startsWith(monthPrefix)
      ? calState.selectedIso
      : (calState.todayIso.startsWith(monthPrefix) ? calState.todayIso : firstIso);

    let cellsHtml = '';
    for (let i = 0; i < 42; i++) {
      const iso = DateUtil.addDays(startIso, i);
      const inMonth = iso.startsWith(monthPrefix);
      const dayNum = Number(iso.slice(8));
      const dow = DateUtil.dow(iso);
      const dayEvs = filtered.filter((ev) => ev.date === iso);

      if (!inMonth) {
        cellsHtml += `<div class="keycap keycap--static cal-key cal-key--muted" aria-hidden="true">${dayNum}</div>`;
        continue;
      }

      const isToday = iso === calState.todayIso;
      const isSelected = calState.rangeMode
        ? (iso === calState.rangeAnchor || iso === calState.range?.start || iso === calState.range?.end)
        : (iso === calState.selectedIso);
      const inRange = calState.rangeMode && calState.range && iso > calState.range.start && iso < calState.range.end;

      const cls = [
        'keycap',
        'cal-key',
        dow >= 6 ? 'cal-key--weekend' : '',
        isToday ? 'cal-key--today' : '',
        isSelected ? 'cal-key--selected' : '',
        inRange ? 'cal-key--in-range' : ''
      ].filter(Boolean).join(' ');

      const dotsHtml = dayEvs.length
        ? `<span class="cal-dot-row">${dayEvs.slice(0, 3).map((ev) => `<i class="${CAL_CAT_META[ev.cat]?.dot || 'cal-dot'}"></i>`).join('')}</span>`
        : '';

      const ariaLbl = `${DateUtil.label(iso, true)}${dayEvs.length ? `, ${dayEvs.length} agenda` : ''}`;
      cellsHtml += `
        <button type="button" class="${cls}" data-cal-iso="${iso}" tabindex="${iso === activeTabIso ? '0' : '-1'}" aria-label="${escapeHtml(ariaLbl)}" aria-pressed="${String(isSelected)}">
          <span>${dayNum}</span>
          ${dotsHtml}
        </button>
      `;
    }
    grid.innerHTML = cellsHtml;

    /* Detail hari terpilih (lengkap dengan hapus agenda langsung di Month View) atau Mode Rentang */
    const detailEl = $('#calSelectedDetail');
    if (detailEl) {
      if (calState.rangeMode) {
        if (calState.rangeAnchor) {
          detailEl.innerHTML = `<strong>Mode Rentang:</strong> Mulai <strong>${escapeHtml(DateUtil.label(calState.rangeAnchor, false))}</strong> — klik tanggal akhir (atau tekan Esc untuk batal).`;
        } else if (calState.range) {
          const days = DateUtil.diffDays(calState.range.end, calState.range.start) + 1;
          detailEl.innerHTML = `<strong>Rentang Terpilih:</strong> ${escapeHtml(DateUtil.label(calState.range.start, false))} s.d. ${escapeHtml(DateUtil.label(calState.range.end, false))} (${days} hari).`;
        } else {
          detailEl.innerHTML = '<strong>Mode Rentang Aktif:</strong> Klik tanggal awal lalu tanggal akhir pada matriks.';
        }
      } else {
        const dayEvs = filtered.filter((ev) => ev.date === calState.selectedIso);
        const headHtml = `
          <div class="cal-detail-head">
            <strong>${escapeHtml(DateUtil.label(calState.selectedIso, true))}</strong>
            <span class="key-badge ${dayEvs.length ? 'key-badge--info' : ''}">${dayEvs.length} AGENDA</span>
          </div>`;

        if (!dayEvs.length) {
          detailEl.innerHTML = `${headHtml}<div class="text-xs text-muted">Tidak ada agenda pada tanggal ini. Klik <strong>+ Agenda</strong> untuk menambahkan jadwal.</div>`;
        } else {
          const itemsHtml = dayEvs.map((ev) => {
            const cm = CAL_CAT_META[ev.cat] || CAL_CAT_META.rapat;
            return `
              <div class="cal-detail-item">
                <div class="cal-detail-info">
                  <strong><span class="mono">${escapeHtml(ev.time)}</span> — ${escapeHtml(ev.title)}</strong>
                  <span>${escapeHtml(ev.meta)}</span>
                </div>
                <div class="keycap-group">
                  <span class="key-badge ${cm.badge}">${cm.label}</span>
                  <button type="button" class="keycap keycap--xs keycap--danger" data-cal-del="${escapeHtml(ev.id)}" data-cal-ctx="month" aria-label="Hapus agenda ${escapeHtml(ev.title)}">&times;</button>
                </div>
              </div>
            `;
          }).join('');
          detailEl.innerHTML = `${headHtml}<div class="cal-detail-list">${itemsHtml}</div>`;
        }
      }
    }

    /* Render Agenda 7 Hari dari tanggal terpilih */
    if (agendaHost) {
      const list = filtered.filter((ev) => ev.date >= calState.selectedIso && ev.date <= endAgendaIso);
      if (!list.length) {
        agendaHost.innerHTML = `
          <div class="empty-box">
            <h3>Tidak ada agenda pada rentang ${escapeHtml(DateUtil.rangeShort(calState.selectedIso, endAgendaIso))}</h3>
            <p>Gunakan tombol Prev / Next untuk berpindah pekan, ubah kategori filter, atau tambahkan agenda baru.</p>
          </div>`;
      } else {
        agendaHost.innerHTML = list.map((ev) => {
          const cm = CAL_CAT_META[ev.cat] || CAL_CAT_META.rapat;
          return `
            <div class="key-well activity-row">
              <div class="act-time-cap">${escapeHtml(DateUtil.label(ev.date, false))}<small>${escapeHtml(ev.time)}</small></div>
              <div class="act-body-cap">
                <div class="act-body-text">
                  <strong>${escapeHtml(ev.title)}</strong>
                  <p>${escapeHtml(ev.meta)}</p>
                </div>
                <div class="keycap-group">
                  <span class="key-badge ${cm.badge}">${cm.label}</span>
                  <button type="button" class="keycap keycap--xs keycap--danger" data-cal-del="${escapeHtml(ev.id)}" data-cal-ctx="agenda" aria-label="Hapus agenda ${escapeHtml(ev.title)}">&times;</button>
                </div>
              </div>
            </div>
          `;
        }).join('');
      }
    }

    if (focusIso) {
      grid.querySelector(`[data-cal-iso="${focusIso}"]`)?.focus();
    }
  };

  /* =========================================================================
     8. TABEL, KARTU SELULER SINKRON (SORT & FOKUS), BULK ACTION & STEPPER (F4)
     ========================================================================= */
  const STATUS_BADGE = {
    AKTIF: 'key-badge--ok',
    PROSES: 'key-badge--info',
    MENUNGGU: 'key-badge--warn',
    REVISI: 'key-badge--err'
  };

  const wsState = {
    records: [
      { code: 'K-01', name: 'Budi Santoso',   unit: 'Unit A', unitLabel: 'Unit A — Operasional', role: 'Koordinator',    status: 'AKTIF' },
      { code: 'K-02', name: 'Sari Wulandari', unit: 'Unit B', unitLabel: 'Unit B — Keuangan',    role: 'Verifikator',    status: 'AKTIF' },
      { code: 'K-03', name: 'Dimas Pratama',  unit: 'Unit C', unitLabel: 'Unit C — TI',          role: 'Arsitek Data',   status: 'PROSES' },
      { code: 'K-04', name: 'Nadia Kusuma',   unit: 'Unit D', unitLabel: 'Unit D — Layanan',     role: 'Analis Layanan', status: 'MENUNGGU' },
      { code: 'K-05', name: 'Raka Wijaya',    unit: 'Unit E', unitLabel: 'Unit E — Perencanaan', role: 'Perencana',      status: 'AKTIF' }
    ],
    selectedCodes: new Set(),
    sortKey: 'code',
    sortDir: 'asc',
    nextSeq: 6
  };

  const getFilteredWsRecords = () => {
    const q = ($('#wsSearch')?.value || '').trim().toLowerCase();
    const unit = $('#wsUnitFilter')?.value || 'ALL';
    const status = $('#wsStatusFilter')?.value || 'ALL';

    const list = wsState.records.filter((r) => {
      const hay = `${r.code} ${r.name} ${r.unit} ${r.unitLabel} ${r.role} ${r.status}`.toLowerCase();
      return (!q || hay.includes(q)) && (unit === 'ALL' || r.unit === unit) && (status === 'ALL' || r.status === status);
    });

    const mult = wsState.sortDir === 'desc' ? -1 : 1;
    return list.sort((a, b) => String(a[wsState.sortKey]).localeCompare(String(b[wsState.sortKey]), 'id') * mult);
  };

  const syncBulkBar = () => {
    const visibleCodes = new Set(getFilteredWsRecords().map((r) => r.code));
    /* Buang pilihan yang tidak lagi terlihat akibat filter */
    for (const code of Array.from(wsState.selectedCodes)) {
      if (!visibleCodes.has(code)) wsState.selectedCodes.delete(code);
    }

    const totalVis = visibleCodes.size;
    const count = wsState.selectedCodes.size;
    const bar = $('#wsBulkBar');
    const cnt = $('#wsBulkCount');

    if (cnt) cnt.textContent = `${count} dipilih`;
    if (bar) bar.classList.toggle('hidden', count === 0 || currentRoute !== 'workspace');

    ['wsSelectAll', 'wsMobSelectAll'].forEach((id) => {
      const box = $(`#${id}`);
      if (!box) return;
      box.checked = totalVis > 0 && count === totalVis;
      box.indeterminate = count > 0 && count < totalVis;
    });
  };

  const renderWorkspaceTable = (focusSelector = null) => {
    const tbody = $('#wsTableBody');
    const mobHost = $('#wsMobileCards');
    const emptyHost = $('#wsEmptyHost');
    const tableScroll = $('#wsTableScroll');
    if (!tbody || !mobHost) return;

    const list = getFilteredWsRecords();
    const countBadge = $('#wsRecordCount');
    if (countBadge) countBadge.textContent = `${list.length} ENTRI`;

    if (!list.length) {
      tbody.innerHTML = '';
      mobHost.innerHTML = '';
      tableScroll?.classList.add('hidden');
      emptyHost?.classList.remove('hidden');
      syncBulkBar();
      return;
    }

    tableScroll?.classList.remove('hidden');
    emptyHost?.classList.add('hidden');

    tbody.innerHTML = list.map((r) => {
      const checked = wsState.selectedCodes.has(r.code);
      const badgeCls = STATUS_BADGE[r.status] || 'key-badge--ok';
      return `
        <tr class="${checked ? 'is-selected' : ''}">
          <td class="col-chk">
            <input type="checkbox" class="row-chk ws-row-check" data-ws-code="${escapeHtml(r.code)}" data-ws-ctx="desk" ${checked ? 'checked' : ''} aria-label="Pilih ${escapeHtml(r.name)}">
          </td>
          <td class="mono">${escapeHtml(r.code)}</td>
          <td><strong>${escapeHtml(r.name)}</strong></td>
          <td>${escapeHtml(r.unit)}</td>
          <td>${escapeHtml(r.role)}</td>
          <td><span class="key-badge ${badgeCls}">${escapeHtml(r.status)}</span></td>
          <td>
            <button type="button" class="keycap keycap--xs" data-open-drawer-code="${escapeHtml(r.code)}">Detail</button>
          </td>
        </tr>
      `;
    }).join('');

    const curSortVal = `${wsState.sortKey}:${wsState.sortDir}`;
    mobHost.innerHTML = `
      <div class="mobile-select-bar">
        <label><input id="wsMobSelectAll" class="row-chk" type="checkbox"> Pilih semua (${list.length})</label>
        <select id="wsMobSort" class="well-select mobile-sort-select" aria-label="Urutkan daftar anggota">
          <option value="code:asc" ${curSortVal === 'code:asc' ? 'selected' : ''}>Urut: Kode (A–Z)</option>
          <option value="code:desc" ${curSortVal === 'code:desc' ? 'selected' : ''}>Urut: Kode (Z–A)</option>
          <option value="name:asc" ${curSortVal === 'name:asc' ? 'selected' : ''}>Urut: Nama (A–Z)</option>
          <option value="name:desc" ${curSortVal === 'name:desc' ? 'selected' : ''}>Urut: Nama (Z–A)</option>
          <option value="unit:asc" ${curSortVal === 'unit:asc' ? 'selected' : ''}>Urut: Unit (A–Z)</option>
          <option value="status:asc" ${curSortVal === 'status:asc' ? 'selected' : ''}>Urut: Status (A–Z)</option>
        </select>
      </div>
      ${list.map((r) => {
        const checked = wsState.selectedCodes.has(r.code);
        const badgeCls = STATUS_BADGE[r.status] || 'key-badge--ok';
        return `
          <div class="record-card ${checked ? 'is-selected' : ''}">
            <div class="record-card-head">
              <label>
                <input type="checkbox" class="row-chk ws-row-check" data-ws-code="${escapeHtml(r.code)}" data-ws-ctx="mob" ${checked ? 'checked' : ''} aria-label="Pilih ${escapeHtml(r.name)}">
                <strong>${escapeHtml(r.name)}</strong>
              </label>
              <span class="key-badge ${badgeCls}">${escapeHtml(r.status)}</span>
            </div>
            <div class="record-card-meta">${escapeHtml(r.code)} • ${escapeHtml(r.unit)} • ${escapeHtml(r.role)}</div>
            <button type="button" class="keycap keycap--xs" data-open-drawer-code="${escapeHtml(r.code)}">Buka Detail Drawer</button>
          </div>
        `;
      }).join('')}
    `;

    /* Perbarui atribut aria-sort pada header */
    $$('[data-ws-sort]').forEach((btn) => {
      const key = btn.getAttribute('data-ws-sort');
      const on = key === wsState.sortKey;
      btn.closest('th')?.setAttribute('aria-sort', on ? (wsState.sortDir === 'asc' ? 'ascending' : 'descending') : 'none');
      const arrow = btn.querySelector('.sort-ind');
      if (arrow) arrow.textContent = on ? (wsState.sortDir === 'asc' ? '▲' : '▼') : '↕';
    });

    syncBulkBar();

    if (focusSelector) {
      $(focusSelector)?.focus({ preventScroll: true });
    }
  };

  /* Stepper 3 Langkah dengan Validasi, Ringkasan Dinamis & Fokus Keyboard */
  let currentStep = 1;
  const updateStepperSummary = () => {
    const sum = $('#stepSummary');
    if (!sum) return;
    const nama = ($('#stepNama')?.value || '').trim() || '—';
    const unitSel = $('#stepUnit');
    const unitTxt = unitSel?.options[unitSel.selectedIndex]?.text || 'Unit A';
    const peran = ($('#stepPeran')?.value || '').trim() || 'Staf Analis';
    sum.innerHTML = `
      <div class="stepper-sum-cell"><small>NAMA ANGGOTA</small><strong>${escapeHtml(nama)}</strong></div>
      <div class="stepper-sum-cell"><small>UNIT PENUGASAN</small><strong>${escapeHtml(unitTxt)}</strong></div>
      <div class="stepper-sum-cell"><small>PERAN KERJA</small><strong>${escapeHtml(peran)}</strong></div>
    `;
  };

  const setStepperStep = (step, moveFocus = true) => {
    if (step > 1) {
      const namaInp = $('#stepNama');
      const errEl = $('#errStepNama');
      if (namaInp && !namaInp.value.trim()) {
        setFieldError(namaInp, errEl, 'Nama anggota wajib diisi sebelum melanjutkan.');
        namaInp.focus();
        return false;
      }
      setFieldError(namaInp, errEl, '');
    }

    currentStep = Math.max(1, Math.min(3, step));
    $$('[data-step-pane]').forEach((pane) => {
      pane.classList.toggle('hidden', Number(pane.getAttribute('data-step-pane')) !== currentStep);
    });
    $$('[data-step-ind]').forEach((btn) => {
      const n = Number(btn.getAttribute('data-step-ind'));
      btn.classList.toggle('is-active', n === currentStep);
      btn.classList.toggle('is-done', n < currentStep);
      if (n === currentStep) btn.setAttribute('aria-current', 'step');
      else btn.removeAttribute('aria-current');
    });

    if (currentStep === 3) updateStepperSummary();

    if (moveFocus) {
      const targetFocus = currentStep === 1
        ? $('#stepNama')
        : (currentStep === 2 ? $('#stepUnit') : $('#btnStepperSubmit'));
      targetFocus?.focus({ preventScroll: true });
      announce(`Langkah ${currentStep} dari 3 aktif.`);
    }
    return true;
  };

  /* =========================================================================
     9. TEMPLATE LAPORAN A4 (F6) — ORIENTASI DINAMIS, CETAK, TSV & CSV
     ========================================================================= */
  const syncA4Report = () => {
    const period = $('#a4Period')?.value || 'Desember 2026';
    const orient = $('#a4Orientation')?.value || 'portrait';
    const note = $('#a4Note')?.value || 'Seluruh angka merupakan data contoh untuk pratinjau cetak.';

    if ($('#a4PeriodOut')) $('#a4PeriodOut').textContent = period;
    if ($('#a4NoteOut')) $('#a4NoteOut').textContent = note;
    $('#a4Sheet')?.classList.toggle('is-landscape', orient === 'landscape');
    if ($('#a4PageStyle')) {
      $('#a4PageStyle').textContent = `@page { size: A4 ${orient === 'landscape' ? 'landscape' : 'portrait'}; margin: 14mm; }`;
    }
  };

  const getA4TableRows = () => {
    const table = $('#a4Table');
    if (!table) return [];
    return $$('tr', table).map((tr) =>
      $$('th, td', tr).map((cell) => sanitizeCell(cell.textContent))
    );
  };

  /* =========================================================================
     10. MANAJER DIALOG <dialog> NATIVE (DRAG-SAFE, SCROLL LOCK & TOP-LAYER)
     ========================================================================= */
  let defaultDrawerTitle = 'DETAIL PANEL GESER (DRAWER)';
  let defaultDrawerHtml = '';
  let syncTimer = 0;

  const resetDrawerToDefault = () => {
    const titleEl = $('#dlgDrawerTitle');
    const bodyEl = $('#drawerBody');
    if (titleEl) titleEl.textContent = defaultDrawerTitle;
    if (bodyEl && defaultDrawerHtml) bodyEl.innerHTML = defaultDrawerHtml;
  };

  const openDialog = (id, returnFocusEl = null) => {
    const dlg = $(`#${id}`);
    if (!dlg) return;
    dlg._prevFocus = returnFocusEl || document.activeElement;
    if (typeof dlg.showModal === 'function') {
      if (!dlg.open) dlg.showModal();
    } else {
      dlg.setAttribute('open', '');
      dlg.setAttribute('role', 'dialog');
      dlg.setAttribute('aria-modal', 'true');
    }
    document.documentElement.classList.add('dialog-lock');

    /* Pastikan toast tetap di puncak Top Layer bila ada toast aktif */
    const tray = $('#toastTray');
    if (tray?.children.length) promoteToastLayer(tray, true);

    if (id === 'dlgCommand') {
      resetCommandPalette();
      setTimeout(() => $('#cmdInput')?.focus(), 30);
    } else if (id === 'dlgAddEvent') {
      const dateInp = $('#evDate');
      if (dateInp) dateInp.value = calState.selectedIso;
      setFieldError($('#evDate'), $('#errEvDate'), '');
      setFieldError($('#evTitle'), $('#errEvTitle'), '');
      setTimeout(() => $('#evTitle')?.focus(), 30);
    }
  };

  const closeDialog = (id, skipRestoreFocus = false) => {
    const dlg = $(`#${id}`);
    if (!dlg) return;
    dlg._skipRestoreFocus = skipRestoreFocus;
    if (typeof dlg.close === 'function' && dlg.open) {
      dlg.close();
    } else if (dlg.hasAttribute('open')) {
      dlg.removeAttribute('open');
      dlg.dispatchEvent(new Event('close'));
    }
  };

  /* Command Palette Keyboard Navigation, scrollIntoView & Reset */
  let cmdIndex = 0;
  const getVisibleCmdItems = () => $$('#cmdList [data-cmd-item]:not(.hidden)');

  const syncCmdHighlight = (shouldScroll = false) => {
    const items = getVisibleCmdItems();
    const inp = $('#cmdInput');
    if (!items.length) {
      $('#cmdEmpty')?.classList.remove('hidden');
      inp?.removeAttribute('aria-activedescendant');
      return;
    }
    $('#cmdEmpty')?.classList.add('hidden');
    cmdIndex = ((cmdIndex % items.length) + items.length) % items.length;
    items.forEach((btn, i) => {
      const on = i === cmdIndex;
      btn.classList.toggle('is-selected', on);
      if (on && btn.id && inp) inp.setAttribute('aria-activedescendant', btn.id);
    });
    if (shouldScroll) {
      items[cmdIndex]?.scrollIntoView({ block: 'nearest' });
    }
  };

  const resetCommandPalette = () => {
    const inp = $('#cmdInput');
    if (inp) inp.value = '';
    $$('#cmdList [data-cmd-item]').forEach((b, idx) => {
      if (!b.id) b.id = `cmdItem_${idx}`;
      b.classList.remove('hidden');
    });
    cmdIndex = 0;
    syncCmdHighlight(false);
    const list = $('#cmdList');
    if (list) list.scrollTop = 0;
  };

  /* Disarm helper untuk tombol Konfirmasi 2-Klik */
  const disarmTwoClick = (btn) => {
    if (!btn || btn.getAttribute('data-armed') !== '1') return;
    clearTimeout(Number(btn.dataset.armTimer || 0));
    btn.removeAttribute('data-armed');
    btn.textContent = btn.getAttribute('data-idle-label') || 'Hapus Arsip Contoh (2-Klik)';
  };

  /* Helper aktifkan tab + roving tabindex */
  const activateTab = (tabBtn, focus = false) => {
    const group = tabBtn.closest('[data-tabs]');
    const targetId = tabBtn.getAttribute('data-tab-btn');
    if (!group) return;
    $$('[data-tab-btn]', group).forEach((b) => {
      const on = b === tabBtn;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-selected', String(on));
      b.setAttribute('tabindex', on ? '0' : '-1');
    });
    $$('[data-tab-pane]', group).forEach((pane) => {
      pane.classList.toggle('hidden', pane.getAttribute('data-tab-pane') !== targetId);
    });
    if (focus) tabBtn.focus();
  };

  /* =========================================================================
     INISIALISASI DOM READY
     ========================================================================= */
  document.addEventListener('DOMContentLoaded', () => {
    /* Simpan konten bawaan Drawer K6 agar terisolasi dari detail baris F4 */
    if ($('#dlgDrawerTitle')) defaultDrawerTitle = $('#dlgDrawerTitle').textContent.trim();
    if ($('#drawerBody')) defaultDrawerHtml = $('#drawerBody').innerHTML;

    applyTheme(safeStorage.get('pbt_keycap_theme', 'riso'), false, false);
    applyDensity(safeStorage.get('pbt_keycap_density', 'comfortable'), false, false);
    applyLayout(safeStorage.get('pbt_keycap_layout', 'framed'), false, false);

    /* Sinkronkan tinggi topbar dinamis untuk sticky sidebar fullscreen */
    syncTopbarHeight();
    const topbarEl = $('.topbar');
    if (topbarEl && typeof ResizeObserver === 'function') {
      new ResizeObserver(syncTopbarHeight).observe(topbarEl);
    }
    window.addEventListener('resize', syncTopbarHeight, { passive: true });

    /* Sinkronkan preferensi tema/kerapatan/layout antar-tab */
    window.addEventListener('storage', (e) => {
      if (e.key === 'pbt_keycap_theme' && e.newValue) applyTheme(e.newValue, false, false);
      if (e.key === 'pbt_keycap_density' && e.newValue) applyDensity(e.newValue, false, false);
      if (e.key === 'pbt_keycap_layout' && e.newValue) applyLayout(e.newValue, false, false);
    });

    const initHash = window.location.hash.replace(/^#/, '');
    if (PAGE_TITLES[initHash]) {
      goPage(initHash, { pushHistory: false, announce: false, scroll: false });
    } else if ($$('[data-page]').length) {
      goPage('dasbor', { pushHistory: false, announce: false, scroll: false });
    }

    renderKeyBarDataset('7d');
    setChartState('normal');
    syncDocPreview();
    renderCalendar();
    renderWorkspaceTable();
    syncA4Report();

    /* Riwayat Browser (Back / Forward termasuk kembali ke URL tanpa hash) */
    const onHashOrPop = () => {
      const raw = window.location.hash.replace(/^#/, '');
      if (raw === 'mainWorkspace' || raw === 'katalogMain') return;
      const target = raw === '' ? 'dasbor' : raw;
      if (PAGE_TITLES[target] && target !== currentRoute) {
        goPage(target, { pushHistory: false });
      }
    };
    window.addEventListener('popstate', onHashOrPop);
    window.addEventListener('hashchange', onHashOrPop);

    /* Dialog Native: backdrop drag-safe, kunci dlgSync, lepas scroll lock & pemulihan fokus */
    $$('dialog.key-dialog').forEach((dlg) => {
      let downOnBackdrop = false;
      dlg.addEventListener('pointerdown', (e) => {
        downOnBackdrop = e.target === dlg;
      });
      dlg.addEventListener('click', (e) => {
        if (downOnBackdrop && e.target === dlg && dlg.getAttribute('data-non-dismissible') !== 'true') {
          closeDialog(dlg.id);
        }
        downOnBackdrop = false;
      });
      dlg.addEventListener('cancel', (e) => {
        if (dlg.getAttribute('data-non-dismissible') === 'true') e.preventDefault();
      });
      dlg.addEventListener('close', () => {
        if (dlg.id === 'dlgSync') {
          clearTimeout(syncTimer);
          syncTimer = 0;
        }
        if (!document.querySelector('dialog.key-dialog[open]')) {
          document.documentElement.classList.remove('dialog-lock');
        }
        const skip = dlg._skipRestoreFocus;
        dlg._skipRestoreFocus = false;
        if (!skip) {
          try { dlg._prevFocus?.focus?.(); } catch (_) {}
        }
      });
    });

    /* Pelat Tema Siklik Sidebar (Opsi A) */
    $('#btnSideThemeCycle')?.addEventListener('click', () => {
      const cur = document.documentElement.getAttribute('data-theme') || 'riso';
      const idx = THEME_ORDER.indexOf(cur);
      const next = THEME_ORDER[(idx + 1) % THEME_ORDER.length];
      applyTheme(next, true, true);
    });

    /* Delegasi Klik Global */
    document.addEventListener('click', (e) => {
      /* 1. Tutup dialog + tetap jalankan data-toast jika ada keduanya */
      const closeDlgBtn = e.target.closest('[data-close-dialog]');
      if (closeDlgBtn) {
        closeDialog(closeDlgBtn.getAttribute('data-close-dialog'));
        const toastMsg = closeDlgBtn.getAttribute('data-toast');
        if (toastMsg) showToast('NOTIFIKASI', toastMsg);
        return;
      }

      const routeBtn = e.target.closest('[data-route]');
      if (routeBtn) {
        goPage(routeBtn.getAttribute('data-route'));
        if ($('#dlgCommand')?.open) closeDialog('dlgCommand');
        if ($('#dlgMobileMore')?.open) closeDialog('dlgMobileMore');
        return;
      }

      const gotoBtn = e.target.closest('[data-goto]');
      if (gotoBtn) {
        goPage(gotoBtn.getAttribute('data-goto'));
        if ($('#dlgCommand')?.open) closeDialog('dlgCommand');
        return;
      }

      const themeBtn = e.target.closest('[data-set-theme]');
      if (themeBtn) {
        applyTheme(themeBtn.getAttribute('data-set-theme'), true, true);
        if ($('#dlgCommand')?.open) closeDialog('dlgCommand');
        return;
      }

      const densBtn = e.target.closest('[data-set-density]');
      if (densBtn) {
        applyDensity(densBtn.getAttribute('data-set-density'), true, true);
        if ($('#dlgCommand')?.open) closeDialog('dlgCommand');
        return;
      }

      const layoutBtn = e.target.closest('[data-set-layout]');
      if (layoutBtn) {
        applyLayout(layoutBtn.getAttribute('data-set-layout'), true, true);
        if ($('#dlgCommand')?.open) closeDialog('dlgCommand');
        return;
      }

      if (e.target.closest('#btnQuickLayout')) {
        const cur = document.documentElement.getAttribute('data-layout');
        applyLayout(cur === 'fullscreen' ? 'framed' : 'fullscreen', true, true);
        return;
      }

      if (e.target.closest('[data-toggle-mobile-sim]')) {
        toggleMobileSim();
        if ($('#dlgCommand')?.open) closeDialog('dlgCommand');
        return;
      }

      const rangeBtn = e.target.closest('[data-bar-range]');
      if (rangeBtn) {
        const key = rangeBtn.getAttribute('data-bar-range');
        $$('[data-bar-range]').forEach((b) => {
          const on = b === rangeBtn;
          b.classList.toggle('keycap--active', on);
          b.setAttribute('aria-pressed', String(on));
        });
        renderKeyBarDataset(key);
        return;
      }

      const chartStateBtn = e.target.closest('[data-chart-state]');
      if (chartStateBtn) {
        setChartState(chartStateBtn.getAttribute('data-chart-state'));
        return;
      }

      const openDlgBtn = e.target.closest('[data-open-dialog]');
      if (openDlgBtn) {
        const id = openDlgBtn.getAttribute('data-open-dialog');
        closeAllPopovers(false);
        const parentDlg = openDlgBtn.closest('dialog.key-dialog[open]');
        let returnFocus = openDlgBtn;
        if (parentDlg && parentDlg.id !== id) {
          returnFocus = parentDlg._prevFocus || null;
          closeDialog(parentDlg.id, true);
        }
        if (id === 'dlgDrawer') {
          resetDrawerToDefault();
        }
        openDialog(id, returnFocus);
        return;
      }

      const toastBtn = e.target.closest('[data-toast]');
      if (toastBtn) {
        showToast('NOTIFIKASI', toastBtn.getAttribute('data-toast'));
        return;
      }

      const copyBtn = e.target.closest('[data-copy-target]');
      if (copyBtn) {
        const target = $(copyBtn.getAttribute('data-copy-target'));
        if (target) {
          const ok = copyTextSafe(target.textContent.trim());
          notifyCopy(ok, 'DISALIN', 'Potongan kode HTML disalin ke papan klip.');
        }
        return;
      }

      const copyRawBtn = e.target.closest('[data-copy-raw]');
      if (copyRawBtn) {
        const raw = copyRawBtn.getAttribute('data-copy-raw');
        const ok = copyTextSafe(raw);
        notifyCopy(ok, 'TOKEN DISALIN', `${raw} disalin ke papan klip.`);
        return;
      }

      const copyInputBtn = e.target.closest('[data-copy-input]');
      if (copyInputBtn) {
        const inp = $(copyInputBtn.getAttribute('data-copy-input'));
        if (inp) {
          const ok = copyTextSafe(inp.value);
          notifyCopy(ok, 'DISALIN', 'Teks dari kolom disalin ke papan klip.');
        }
        return;
      }

      /* Tabs Interaktif */
      const tabBtn = e.target.closest('[data-tab-btn]');
      if (tabBtn) {
        activateTab(tabBtn, false);
        return;
      }

      /* Accordion Interaktif */
      const accBtn = e.target.closest('[data-acc-btn]');
      if (accBtn) {
        const item = accBtn.closest('.acc-item');
        if (item) {
          const open = !item.classList.contains('is-open');
          item.classList.toggle('is-open', open);
          accBtn.setAttribute('aria-expanded', String(open));
        }
        return;
      }

      /* Choice Cards */
      const choiceCard = e.target.closest('[data-choice-card]');
      if (choiceCard) {
        const grp = choiceCard.closest('[data-choice-group]');
        if (grp) {
          $$('[data-choice-card]', grp).forEach((c) => {
            const on = c === choiceCard;
            c.classList.toggle('is-selected', on);
            c.setAttribute('aria-pressed', String(on));
            const dot = c.querySelector('span:last-child');
            if (dot) dot.textContent = on ? '●' : '○';
          });
        }
        return;
      }

      /* Hapus Chip Tag */
      const rmChip = e.target.closest('[data-remove-chip]');
      if (rmChip) {
        rmChip.closest('.tag-chip')?.remove();
        $('#tagInput')?.focus();
        return;
      }

      /* Konfirmasi 2-Klik Inline */
      const twoClick = e.target.closest('[data-two-click]');
      if (twoClick) {
        if (twoClick.getAttribute('data-armed') === '1') {
          disarmTwoClick(twoClick);
          showToast('DIKONFIRMASI', twoClick.getAttribute('data-two-click') || 'Tindakan berisiko dijalankan.');
        } else {
          if (!twoClick.getAttribute('data-idle-label')) {
            twoClick.setAttribute('data-idle-label', twoClick.textContent.trim());
          }
          twoClick.setAttribute('data-armed', '1');
          twoClick.textContent = 'Klik lagi untuk konfirmasi (3,5 dtk)';
          announce('Tekan sekali lagi untuk mengonfirmasi penghapusan.');
          twoClick.dataset.armTimer = String(setTimeout(() => disarmTwoClick(twoClick), 3500));
        }
        return;
      }

      /* Kalender F3: Filter, View, Pilih Tanggal & Hapus Agenda (Bulan & Agenda) */
      const calCat = e.target.closest('[data-cal-cat]');
      if (calCat) {
        calState.filterCat = calCat.getAttribute('data-cal-cat');
        $$('[data-cal-cat]').forEach((b) => {
          const on = b === calCat;
          b.classList.toggle('keycap--active', on);
          b.setAttribute('aria-pressed', String(on));
        });
        renderCalendar();
        return;
      }

      const calView = e.target.closest('[data-cal-view]');
      if (calView) {
        calState.viewMode = calView.getAttribute('data-cal-view');
        $$('[data-cal-view]').forEach((b) => {
          const on = b === calView;
          b.classList.toggle('keycap--active', on);
          b.setAttribute('aria-pressed', String(on));
        });
        $('#calMonthView')?.classList.toggle('hidden', calState.viewMode !== 'month');
        $('#calAgendaView')?.classList.toggle('hidden', calState.viewMode !== 'agenda');
        renderCalendar();
        return;
      }

      const calDay = e.target.closest('[data-cal-iso]');
      if (calDay) {
        const iso = calDay.getAttribute('data-cal-iso');
        calState.selectedIso = iso;
        if (calState.rangeMode) {
          if (!calState.rangeAnchor) {
            calState.rangeAnchor = iso;
            calState.range = null;
          } else {
            const start = calState.rangeAnchor <= iso ? calState.rangeAnchor : iso;
            const end = calState.rangeAnchor <= iso ? iso : calState.rangeAnchor;
            calState.range = { start, end };
            calState.rangeAnchor = null;
            const days = DateUtil.diffDays(end, start) + 1;
            showToast('RENTANG TANGGAL', `${DateUtil.label(start, false)} – ${DateUtil.label(end, false)} (${days} hari).`);
          }
        }
        renderCalendar(iso);
        return;
      }

      const calDel = e.target.closest('[data-cal-del]');
      if (calDel) {
        const id = calDel.getAttribute('data-cal-del');
        const ctx = calDel.getAttribute('data-cal-ctx') || 'agenda';
        const idx = calState.events.findIndex((ev) => ev.id === id);
        if (idx >= 0) {
          const removed = calState.events[idx];
          calState.events.splice(idx, 1);
          renderCalendar();
          announce(`Agenda ${removed.title} dihapus.`);

          /* Pulihkan fokus keyboard agar tidak jatuh ke <body> */
          const container = ctx === 'month' ? $('#calSelectedDetail') : $('#calAgendaList');
          const nextDel = container?.querySelector('[data-cal-del]');
          if (nextDel) {
            nextDel.focus();
          } else if (ctx === 'month') {
            $(`#calGrid [data-cal-iso="${calState.selectedIso}"]`)?.focus();
          } else {
            $('#btnCalToday')?.focus();
          }

          showToast('AGENDA DIHAPUS', `"${removed.title}" dihapus.`, {
            undoLabel: 'Urungkan',
            onUndo: () => {
              calState.events.splice(idx, 0, removed);
              renderCalendar();
              showToast('DIPULIHKAN', `"${removed.title}" dikembalikan.`);
            }
          });
        }
        return;
      }

      /* F4: Sort Header Tabel */
      const sortBtn = e.target.closest('[data-ws-sort]');
      if (sortBtn) {
        const key = sortBtn.getAttribute('data-ws-sort');
        if (wsState.sortKey === key) {
          wsState.sortDir = wsState.sortDir === 'asc' ? 'desc' : 'asc';
        } else {
          wsState.sortKey = key;
          wsState.sortDir = 'asc';
        }
        renderWorkspaceTable();
        return;
      }

      /* F4: Buka Drawer Detail Baris (judul & isi khusus baris, terisolasi dari K6) */
      const drawerBtn = e.target.closest('[data-open-drawer-code]');
      if (drawerBtn) {
        const code = drawerBtn.getAttribute('data-open-drawer-code');
        const rec = wsState.records.find((r) => r.code === code);
        const titleEl = $('#dlgDrawerTitle');
        const body = $('#drawerBody');
        if (rec && body) {
          if (titleEl) titleEl.textContent = `DETAIL ANGGOTA — ${rec.code}`;
          const initials = rec.name.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase();
          const bCls = STATUS_BADGE[rec.status] || 'key-badge--ok';
          body.innerHTML = `
            <div class="profile-card mb-3">
              <div class="profile-banner"></div>
              <div class="profile-body">
                <div class="profile-top">
                  <div class="avatar avatar--lg avatar--esc">${escapeHtml(initials)}</div>
                  <span class="key-badge ${bCls}">${escapeHtml(rec.status)}</span>
                </div>
                <strong>${escapeHtml(rec.name)}</strong>
                <div class="text-xs text-muted">${escapeHtml(rec.role)} • ${escapeHtml(rec.unitLabel)}</div>
                <div class="mt-2"><span class="key-badge">${escapeHtml(rec.code)}</span></div>
              </div>
            </div>
            <div class="key-alert key-alert--info">
              <div><strong>Inspeksi Panel Samping:</strong> Data anggota ini disinkronkan antara tabel desktop, kartu seluler, dan aksi massal.</div>
            </div>`;
        }
        openDialog('dlgDrawer', drawerBtn);
        return;
      }

      /* F4: Stepper Navigasi */
      const stepInd = e.target.closest('[data-step-ind]');
      if (stepInd) {
        setStepperStep(Number(stepInd.getAttribute('data-step-ind')), true);
        return;
      }
      if (e.target.closest('[data-step-next]')) { setStepperStep(currentStep + 1, true); return; }
      if (e.target.closest('[data-step-prev]')) { setStepperStep(currentStep - 1, true); return; }

      /* Tutup popover jika klik di luar .pop-wrap */
      if (!e.target.closest('.pop-wrap')) {
        closeAllPopovers(false);
      }
    });

    /* Disarm 2-klik saat fokus berpindah */
    document.addEventListener('focusout', (e) => {
      const armed = e.target.closest?.('[data-armed="1"]');
      if (armed) disarmTwoClick(armed);
    });

    /* Popover Tema & Notifikasi */
    $('#btnToggleThemePop')?.addEventListener('click', (e) => {
      e.stopPropagation();
      const pop = $('#themePopover');
      if (!pop) return;
      const willShow = pop.classList.contains('hidden');
      closeAllPopovers(false);
      pop.classList.toggle('hidden', !willShow);
      e.currentTarget.setAttribute('aria-expanded', String(willShow));
    });

    $('#btnToggleNotif')?.addEventListener('click', (e) => {
      e.stopPropagation();
      const pop = $('#notifPopover');
      if (!pop) return;
      const willShow = pop.classList.contains('hidden');
      closeAllPopovers(false);
      pop.classList.toggle('hidden', !willShow);
      e.currentTarget.setAttribute('aria-expanded', String(willShow));
    });

    $('#btnMarkAllRead')?.addEventListener('click', () => {
      $('#notifDot')?.classList.add('hidden');
      $$('#notifList .notif-item').forEach((el) => el.classList.add('is-read'));
      showToast('NOTIFIKASI', 'Semua pemberitahuan ditandai sudah dibaca.');
    });

    /* F2: Kontrol Dokumen, Dropzone, Reset Form & Validasi Form */
    $('#btnDocPrev')?.addEventListener('click', () => {
      docState.page = docState.page > 1 ? docState.page - 1 : docState.total;
      syncDocPreview();
    });
    $('#btnDocNext')?.addEventListener('click', () => {
      docState.page = docState.page < docState.total ? docState.page + 1 : 1;
      syncDocPreview();
    });
    $('#btnDocRotLeft')?.addEventListener('click', () => {
      docState.rot = (docState.rot - 90) % 360;
      syncDocPreview();
    });
    $('#btnDocRotate')?.addEventListener('click', () => {
      docState.rot = (docState.rot + 90) % 360;
      syncDocPreview();
    });
    $('#btnDocZoomOut')?.addEventListener('click', () => {
      docState.zoom = Math.max(70, docState.zoom - 15);
      syncDocPreview();
    });
    $('#btnDocZoomIn')?.addEventListener('click', () => {
      docState.zoom = Math.min(130, docState.zoom + 15);
      syncDocPreview();
    });
    $('#btnDocResetView')?.addEventListener('click', () => {
      docState.page = 1;
      docState.rot = 0;
      docState.zoom = 100;
      syncDocPreview();
    });
    $('#btnDocResetForm')?.addEventListener('click', resetDocVerifyForm);

    const docDz = $('#docDropzone');
    const docInp = $('#docFileInput');
    $('#btnDocBrowse')?.addEventListener('click', () => docInp?.click());
    docInp?.addEventListener('change', (e) => {
      const f = e.target.files?.[0];
      if (f) handleDocFile(f);
      e.target.value = '';
    });
    if (docDz) {
      ['dragenter', 'dragover'].forEach((ev) => docDz.addEventListener(ev, (e) => {
        e.preventDefault();
        docDz.classList.add('is-dragover');
      }));
      ['dragleave', 'drop'].forEach((ev) => docDz.addEventListener(ev, (e) => {
        e.preventDefault();
        docDz.classList.remove('is-dragover');
      }));
      docDz.addEventListener('drop', (e) => {
        const f = e.dataTransfer?.files?.[0];
        if (f) handleDocFile(f);
      });
    }

    ['docNo', 'docTitle', 'docUnit'].forEach((id) => {
      $(`#${id}`)?.addEventListener('input', () => {
        if (id === 'docNo') setFieldError($('#docNo'), $('#errDocNo'), '');
        if (id === 'docTitle') setFieldError($('#docTitle'), $('#errDocTitle'), '');
        syncDocPreview();
      });
      $(`#${id}`)?.addEventListener('change', syncDocPreview);
    });

    $('#chkDocSecret')?.addEventListener('change', (e) => {
      $('#docWatermark')?.classList.toggle('hidden', !e.target.checked);
      syncDocChecklist();
    });
    $('#chkDocNoNum')?.addEventListener('change', (e) => {
      const inp = $('#docNo');
      if (!inp) return;
      inp.disabled = e.target.checked;
      if (e.target.checked) {
        inp.dataset.prevVal = inp.value;
        inp.value = '(Tanpa Nomor)';
        setFieldError(inp, $('#errDocNo'), '');
      } else {
        inp.value = inp.dataset.prevVal || DOC_DEFAULTS.no;
      }
      syncDocPreview();
    });
    $('#btnDocSample')?.addEventListener('click', () => {
      clearDocImagePreview();
      if ($('#chkDocNoNum')) $('#chkDocNoNum').checked = false;
      if ($('#docNo')) {
        $('#docNo').disabled = false;
        $('#docNo').value = 'ARS/2026/0289';
        delete $('#docNo').dataset.prevVal;
      }
      if ($('#docTitle')) $('#docTitle').value = 'Berita Acara Evaluasi Layanan Triwulan IV (Contoh)';
      if ($('#docUnit')) $('#docUnit').value = 'Unit C — Teknologi Informasi';
      setFieldError($('#docNo'), $('#errDocNo'), '');
      setFieldError($('#docTitle'), $('#errDocTitle'), '');
      syncDocPreview();
      showToast('DATA SAMPEL', 'Kolom metadata diisi otomatis dengan data contoh.');
    });
    $('#docVerifyForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const noNum = $('#chkDocNoNum')?.checked;
      const noInp = $('#docNo');
      const titleInp = $('#docTitle');
      let valid = true;
      if (!noNum && !noInp?.value.trim()) {
        setFieldError(noInp, $('#errDocNo'), 'Nomor dokumen wajib diisi kecuali opsi Tanpa Nomor aktif.');
        noInp?.focus();
        valid = false;
      }
      if (!titleInp?.value.trim()) {
        setFieldError(titleInp, $('#errDocTitle'), 'Judul atau perihal berkas wajib diisi.');
        if (valid) titleInp?.focus();
        valid = false;
      }
      if (!valid) return;
      showToast('TERVERIFIKASI', `Berkas ${noNum ? 'tanpa nomor' : noInp.value.trim()} berhasil disetujui & diarsipkan.`);
    });

    /* F3: Navigasi Bulan / 7 Hari Agenda, Mode Rentang, Keyboard Grid & Tambah Agenda */
    $('#btnCalPrev')?.addEventListener('click', () => {
      if (calState.viewMode === 'agenda') {
        const shifted = DateUtil.addDays(calState.selectedIso, -7);
        const p = DateUtil.parse(shifted);
        if (p) {
          calState.selectedIso = shifted;
          calState.year = p.y;
          calState.month = p.m;
        }
      } else {
        calState.month--;
        if (calState.month < 1) { calState.month = 12; calState.year--; }
      }
      renderCalendar();
    });
    $('#btnCalNext')?.addEventListener('click', () => {
      if (calState.viewMode === 'agenda') {
        const shifted = DateUtil.addDays(calState.selectedIso, 7);
        const p = DateUtil.parse(shifted);
        if (p) {
          calState.selectedIso = shifted;
          calState.year = p.y;
          calState.month = p.m;
        }
      } else {
        calState.month++;
        if (calState.month > 12) { calState.month = 1; calState.year++; }
      }
      renderCalendar();
    });
    $('#btnCalToday')?.addEventListener('click', () => {
      const p = DateUtil.parse(calState.todayIso);
      calState.year = p.y;
      calState.month = p.m;
      calState.selectedIso = calState.todayIso;
      renderCalendar(calState.viewMode === 'month' ? calState.todayIso : null);
    });
    $('#btnCalRangeMode')?.addEventListener('click', (e) => {
      if (calState.viewMode === 'agenda') return;
      calState.rangeMode = !calState.rangeMode;
      calState.rangeAnchor = null;
      calState.range = null;
      e.currentTarget.classList.toggle('keycap--active', calState.rangeMode);
      e.currentTarget.setAttribute('aria-pressed', String(calState.rangeMode));
      renderCalendar();
    });
    $('#calGrid')?.addEventListener('keydown', (e) => {
      const btn = e.target.closest('[data-cal-iso]');
      if (!btn) return;
      const curIso = btn.getAttribute('data-cal-iso');
      if (e.key === 'Escape' && calState.rangeMode && calState.rangeAnchor) {
        e.preventDefault();
        calState.rangeAnchor = null;
        renderCalendar(curIso);
        announce('Pemilihan rentang tanggal dibatalkan.');
        return;
      }
      let nextIso = null;
      if (e.key === 'ArrowLeft') nextIso = DateUtil.addDays(curIso, -1);
      else if (e.key === 'ArrowRight') nextIso = DateUtil.addDays(curIso, 1);
      else if (e.key === 'ArrowUp') nextIso = DateUtil.addDays(curIso, -7);
      else if (e.key === 'ArrowDown') nextIso = DateUtil.addDays(curIso, 7);
      else if (e.key === 'Home') nextIso = DateUtil.weekStart(curIso);
      else if (e.key === 'End') nextIso = DateUtil.weekEnd(curIso);
      else if (e.key === 'PageUp') nextIso = DateUtil.addMonths(curIso, e.shiftKey ? -12 : -1);
      else if (e.key === 'PageDown') nextIso = DateUtil.addMonths(curIso, e.shiftKey ? 12 : 1);
      else return;
      if (!nextIso) return;
      e.preventDefault();
      const p = DateUtil.parse(nextIso);
      calState.year = p.y;
      calState.month = p.m;
      calState.selectedIso = nextIso;
      renderCalendar(nextIso);
    });
    $('#evDate')?.addEventListener('input', () => setFieldError($('#evDate'), $('#errEvDate'), ''));
    $('#evTitle')?.addEventListener('input', () => setFieldError($('#evTitle'), $('#errEvTitle'), ''));
    $('#formAddEvent')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const dateInp = $('#evDate');
      const titleInp = $('#evTitle');
      const dateVal = dateInp?.value || '';
      const title = (titleInp?.value || '').trim();
      const time = $('#evTime')?.value || '09:00';
      const cat = $('#evCat')?.value || 'rapat';
      const meta = ($('#evMeta')?.value || '').trim() || 'Ruang Koordinasi';

      let valid = true;
      const parsedDate = DateUtil.parse(dateVal);
      if (!parsedDate) {
        setFieldError(dateInp, $('#errEvDate'), 'Pilih tanggal agenda yang valid.');
        dateInp?.focus();
        valid = false;
      } else {
        setFieldError(dateInp, $('#errEvDate'), '');
      }
      if (!title) {
        setFieldError(titleInp, $('#errEvTitle'), 'Judul agenda wajib diisi.');
        if (valid) titleInp?.focus();
        valid = false;
      } else {
        setFieldError(titleInp, $('#errEvTitle'), '');
      }
      if (!valid) return;

      calState.events.push({
        id: `ev_${Date.now()}`,
        date: dateVal,
        time,
        cat,
        title,
        meta
      });
      calState.year = parsedDate.y;
      calState.month = parsedDate.m;
      calState.selectedIso = dateVal;
      e.target.reset();
      if ($('#evTime')) $('#evTime').value = '09:00';
      closeDialog('dlgAddEvent');
      renderCalendar();
      showToast('AGENDA TERSIMPAN', `"${title}" ditambahkan pada ${DateUtil.label(dateVal, false)}.`);
    });

    /* F4: Filter, Checkbox (Pemulihan Fokus), Sort Seluler, Bulk Action & Stepper */
    $('#wsSearch')?.addEventListener('input', () => renderWorkspaceTable());
    $('#wsUnitFilter')?.addEventListener('change', () => renderWorkspaceTable());
    $('#wsStatusFilter')?.addEventListener('change', () => renderWorkspaceTable());
    $('#btnWsReset')?.addEventListener('click', () => {
      if ($('#wsSearch')) $('#wsSearch').value = '';
      if ($('#wsUnitFilter')) $('#wsUnitFilter').value = 'ALL';
      if ($('#wsStatusFilter')) $('#wsStatusFilter').value = 'ALL';
      wsState.sortKey = 'code';
      wsState.sortDir = 'asc';
      renderWorkspaceTable();
    });

    document.addEventListener('change', (e) => {
      if (e.target.matches('#wsSelectAll, #wsMobSelectAll')) {
        const targetId = e.target.id;
        const vis = getFilteredWsRecords();
        vis.forEach((r) => {
          if (e.target.checked) wsState.selectedCodes.add(r.code);
          else wsState.selectedCodes.delete(r.code);
        });
        renderWorkspaceTable(`#${targetId}`);
        return;
      }
      if (e.target.matches('.ws-row-check')) {
        const code = e.target.getAttribute('data-ws-code');
        const ctx = e.target.getAttribute('data-ws-ctx') || 'desk';
        if (e.target.checked) wsState.selectedCodes.add(code);
        else wsState.selectedCodes.delete(code);
        renderWorkspaceTable(`.ws-row-check[data-ws-code="${code}"][data-ws-ctx="${ctx}"]`);
        return;
      }
      if (e.target.matches('#wsMobSort')) {
        const [k, d] = String(e.target.value || 'code:asc').split(':');
        if (k && d) {
          wsState.sortKey = k;
          wsState.sortDir = d;
          renderWorkspaceTable('#wsMobSort');
        }
      }
    });

    $('#btnBulkClear')?.addEventListener('click', () => {
      wsState.selectedCodes.clear();
      renderWorkspaceTable();
    });

    $('#btnBulkApprove')?.addEventListener('click', () => {
      const codes = Array.from(wsState.selectedCodes);
      if (!codes.length) return;
      const snapshot = codes.map((code) => {
        const rec = wsState.records.find((r) => r.code === code);
        return { code, prevStatus: rec?.status };
      });
      codes.forEach((code) => {
        const rec = wsState.records.find((r) => r.code === code);
        if (rec) rec.status = 'AKTIF';
      });
      wsState.selectedCodes.clear();
      renderWorkspaceTable();
      showToast('AKSI MASSAL', `${codes.length} anggota diperbarui menjadi AKTIF.`, {
        undoLabel: 'Urungkan',
        onUndo: () => {
          snapshot.forEach(({ code, prevStatus }) => {
            const rec = wsState.records.find((r) => r.code === code);
            if (rec && prevStatus) rec.status = prevStatus;
          });
          renderWorkspaceTable();
          showToast('DIURUNGKAN', 'Status anggota dikembalikan ke kondisi semula.');
        }
      });
    });

    $('#btnBulkCsv')?.addEventListener('click', () => {
      const rows = [['Kode', 'Nama', 'Unit', 'Peran', 'Status']];
      wsState.records.forEach((r) => {
        if (wsState.selectedCodes.has(r.code)) {
          rows.push([r.code, r.name, r.unit, r.role, r.status]);
        }
      });
      if (rows.length > 1) {
        downloadCsv(rows, 'ekspor-pilihan-contoh.csv');
        showToast('CSV DIUNDUH', `${rows.length - 1} baris terpilih diekspor ke CSV.`);
      }
    });

    $('#stepNama')?.addEventListener('input', () => {
      if ($('#stepNama').value.trim()) setFieldError($('#stepNama'), $('#errStepNama'), '');
    });

    $('#stepperForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      /* Cegah Enter di Langkah 1/2 langsung submit sebelum konfirmasi */
      if (currentStep < 3) {
        setStepperStep(currentStep + 1, true);
        return;
      }
      const nama = ($('#stepNama')?.value || '').trim();
      if (!nama) {
        setStepperStep(1, true);
        return;
      }
      const unitSel = $('#stepUnit');
      const unit = unitSel?.value || 'Unit A';
      const unitLabel = unitSel?.options[unitSel.selectedIndex]?.text || unit;
      const role = ($('#stepPeran')?.value || '').trim() || 'Staf Analis';
      const code = `K-${String(wsState.nextSeq++).padStart(2, '0')}`;

      wsState.records.unshift({ code, name: nama, unit, unitLabel, role, status: 'AKTIF' });
      renderWorkspaceTable();
      e.target.reset();
      setStepperStep(1, true);
      showToast('USULAN TERSIMPAN', `${nama} (${code}) ditambahkan ke tabel & kartu seluler.`);
    });

    /* F4.3: Sticky Dirty-State Save Bar (Deteksi perubahan nyata & bebas reload saat Enter) */
    const bentoForm = $('#bentoConfigForm');
    if (bentoForm) {
      let savedSnapshot = {
        title: $('#cfgTitle')?.value || '',
        sla: Boolean($('#cfgSla')?.checked),
        lock: Boolean($('#cfgLock')?.checked)
      };
      const syncDirtyBar = () => {
        const isDirty = (
          ($('#cfgTitle')?.value || '') !== savedSnapshot.title ||
          Boolean($('#cfgSla')?.checked) !== savedSnapshot.sla ||
          Boolean($('#cfgLock')?.checked) !== savedSnapshot.lock
        );
        $('#bentoSaveBar')?.classList.toggle('hidden', !isDirty);
      };
      const saveConfig = () => {
        savedSnapshot = {
          title: $('#cfgTitle')?.value || '',
          sla: Boolean($('#cfgSla')?.checked),
          lock: Boolean($('#cfgLock')?.checked)
        };
        $('#bentoSaveBar')?.classList.add('hidden');
        showToast('KONFIGURASI DISIMPAN', 'Perubahan pengaturan workspace berhasil disimpan.');
      };
      bentoForm.addEventListener('submit', (e) => {
        e.preventDefault();
        saveConfig();
      });
      bentoForm.addEventListener('input', syncDirtyBar);
      bentoForm.addEventListener('change', syncDirtyBar);
      $('#btnBentoSave')?.addEventListener('click', saveConfig);
      $('#btnBentoReset')?.addEventListener('click', () => {
        if ($('#cfgTitle')) $('#cfgTitle').value = savedSnapshot.title;
        if ($('#cfgSla')) $('#cfgSla').checked = savedSnapshot.sla;
        if ($('#cfgLock')) $('#cfgLock').checked = savedSnapshot.lock;
        $('#bentoSaveBar')?.classList.add('hidden');
        showToast('DIBATALKAN', 'Perubahan yang belum disimpan dikembalikan.');
      });
    }

    /* F6: Tag Input, Range Slider, Skeleton Guard, Toast Undo & Sync Modal */
    $('#tagInput')?.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      const val = e.target.value.trim();
      if (!val) return;
      const host = $('#tagList');
      if (host) {
        const chip = document.createElement('span');
        chip.className = 'tag-chip';
        chip.innerHTML = `${escapeHtml(val)} <button type="button" data-remove-chip aria-label="Hapus label ${escapeHtml(val)}">&times;</button>`;
        host.insertBefore(chip, e.target);
      }
      e.target.value = '';
    });

    $('#demoRange')?.addEventListener('input', (e) => {
      if ($('#demoRangeVal')) $('#demoRangeVal').textContent = `${e.target.value}%`;
    });

    $('#btnDemoSkeleton')?.addEventListener('click', (e) => {
      const btn = e.currentTarget;
      const host = $('#skeletonDemoHost');
      if (!host || btn.disabled) return;
      if (!host.dataset.origHtml) host.dataset.origHtml = host.innerHTML;
      btn.disabled = true;
      host.innerHTML = `
        <div class="stack-sm" aria-busy="true">
          <div class="skeleton-bar" style="height:18px;width:55%"></div>
          <div class="skeleton-bar" style="height:18px;width:90%"></div>
          <div class="skeleton-bar" style="height:36px"></div>
        </div>`;
      setTimeout(() => {
        host.innerHTML = host.dataset.origHtml;
        btn.disabled = false;
        showToast('SELESAI MEMUAT', 'Konten selesai dirender dari skeleton.');
      }, 1400);
    });

    $('#btnDemoToastUndo')?.addEventListener('click', () => {
      showToast('ARSIP DIPINDAHKAN', '1 berkas contoh dipindah ke folder Arsip.', {
        undoLabel: 'Urungkan',
        onUndo: () => showToast('DIPULIHKAN', 'Berkas contoh dikembalikan ke daftar aktif.')
      });
    });

    $('#btnOpenSync')?.addEventListener('click', (e) => {
      if ($('#dlgSync')?.open) return;
      clearTimeout(syncTimer);
      openDialog('dlgSync', e.currentTarget);
      syncTimer = setTimeout(() => {
        syncTimer = 0;
        closeDialog('dlgSync');
        showToast('SINKRONISASI SELESAI', 'Seluruh data contoh telah diselaraskan.');
      }, 1300);
    });

    /* F6: Kontrol Laporan A4 (Isolasi Cetak Tanpa Timer Prematur) */
    $('#a4Period')?.addEventListener('change', syncA4Report);
    $('#a4Orientation')?.addEventListener('change', syncA4Report);
    $('#a4Note')?.addEventListener('input', syncA4Report);

    $('#btnPrintA4')?.addEventListener('click', () => {
      syncA4Report();
      document.body.classList.add('print-a4-only');
      let cleaned = false;
      const mql = window.matchMedia?.('print');
      const cleanup = () => {
        if (cleaned) return;
        cleaned = true;
        document.body.classList.remove('print-a4-only');
        window.removeEventListener('afterprint', cleanup);
        window.removeEventListener('focus', onFocusReturn);
        mql?.removeEventListener?.('change', onMqlChange);
      };
      const onMqlChange = (ev) => { if (!ev.matches) cleanup(); };
      const onFocusReturn = () => setTimeout(cleanup, 250);

      window.addEventListener('afterprint', cleanup, { once: true });
      mql?.addEventListener?.('change', onMqlChange);
      window.print();
      window.addEventListener('focus', onFocusReturn, { once: true });
    });

    $('#btnCopyTsvA4')?.addEventListener('click', () => {
      const tsv = getA4TableRows()
        .map((r) => r.map((c) => sanitizeCell(c, true)).join('\t'))
        .join('\n');
      const ok = copyTextSafe(tsv);
      notifyCopy(ok, 'TSV DISALIN', 'Tabel laporan siap ditempel langsung ke Google Sheets / Excel.');
    });

    $('#btnDownloadCsvA4')?.addEventListener('click', () => {
      downloadCsv(getA4TableRows(), 'laporan-kinerja-contoh.csv');
      showToast('CSV DIUNDUH', 'Berkas CSV (UTF-8 BOM) berhasil diunduh.');
    });

    /* Command Palette: Filter & Keyboard Navigasi + scrollIntoView */
    $('#cmdInput')?.addEventListener('input', (e) => {
      const q = e.target.value.trim().toLowerCase();
      $$('#cmdList [data-cmd-item]').forEach((btn) => {
        btn.classList.toggle('hidden', Boolean(q && !btn.textContent.toLowerCase().includes(q)));
      });
      cmdIndex = 0;
      syncCmdHighlight(false);
    });

    $('#cmdInput')?.addEventListener('keydown', (e) => {
      const items = getVisibleCmdItems();
      if (!items.length) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        cmdIndex++;
        syncCmdHighlight(true);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        cmdIndex--;
        syncCmdHighlight(true);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        items[cmdIndex]?.click();
      }
    });

    /* Simulasi Form Dialog (Login / Asisten) + Reset Input Pasca-Submit */
    $$('[data-demo-form]').forEach((form) => {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const msg = form.getAttribute('data-demo-form') || 'Data contoh berhasil disimpan.';
        form.reset();
        const parentDlg = form.closest('dialog');
        if (parentDlg) closeDialog(parentDlg.id);
        showToast('BERHASIL', msg);
      });
    });

    /* Pintasan Keyboard Global (Aman di index.html maupun katalog.html) */
    document.addEventListener('keydown', (e) => {
      const activeTab = document.activeElement?.closest('[data-tab-btn]');
      if (activeTab && ['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) {
        e.preventDefault();
        const group = activeTab.closest('[data-tabs]');
        const tabs = $$('[data-tab-btn]', group);
        let idx = tabs.indexOf(activeTab);
        if (e.key === 'ArrowRight') idx = (idx + 1) % tabs.length;
        else if (e.key === 'ArrowLeft') idx = (idx - 1 + tabs.length) % tabs.length;
        else if (e.key === 'Home') idx = 0;
        else if (e.key === 'End') idx = tabs.length - 1;
        activateTab(tabs[idx], true);
        return;
      }

      if (e.key === 'Escape') {
        closeAllPopovers(true);
        const armed = $('[data-armed="1"]');
        if (armed) disarmTwoClick(armed);
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        if ($('#dlgCommand')) {
          e.preventDefault();
          openDialog('dlgCommand');
        }
        return;
      }

      const ROUTE_ORDER = ['dasbor', 'dokumen', 'kalender', 'workspace', 'grafik', 'uikit', 'dokumentasi'];
      if (e.altKey && e.key >= '1' && e.key <= '7' && $$('[data-page]').length) {
        e.preventDefault();
        goPage(ROUTE_ORDER[Number(e.key) - 1]);
        return;
      }

      const active = document.activeElement;
      const tag = active?.tagName;
      if (
        e.key === '?' &&
        $('#dlgShortcuts') &&
        tag !== 'INPUT' &&
        tag !== 'TEXTAREA' &&
        tag !== 'SELECT' &&
        !active?.isContentEditable
      ) {
        e.preventDefault();
        openDialog('dlgShortcuts');
      }
    });
  });

  window.KeycapUI = {
    applyTheme,
    applyDensity,
    applyLayout,
    toggleMobileSim,
    goPage,
    showToast,
    openDialog,
    closeDialog,
    renderWcagAudit,
    copyTextSafe
  };
})();
