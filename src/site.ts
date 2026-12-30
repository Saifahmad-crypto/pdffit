import './styles.css';
import { createFocusTrap } from './focus-trap';
import {
  LANGUAGES,
  applyTranslations,
  getLang,
  initI18n,
  onLanguageChange,
  setLang,
  t,
} from './i18n';
import type { LangCode } from './i18n';
import { TOOL_KEYWORDS } from './tool-keywords';

function isDark(): boolean {
  return document.documentElement.dataset.theme === 'dark';
}

function updateThemeLabel(): void {
  const toggle = document.getElementById('theme-toggle');
  if (!toggle) return;
  toggle.setAttribute('aria-label', isDark() ? t('theme.toLight') : t('theme.toDark'));
  toggle.setAttribute('aria-pressed', String(isDark()));
}

function updateThemeColor(): void {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (meta) meta.content = isDark() ? '#0a0a0a' : '#fafafa';
}

function setupTheme(): void {
  const toggle = document.getElementById('theme-toggle');
  updateThemeLabel();
  updateThemeColor();
  toggle?.addEventListener('click', () => {
    const next = isDark() ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem('pdffit-theme', next);
    } catch {
      // Storage can be unavailable (for example in strict private modes).
    }
    updateThemeLabel();
    updateThemeColor();
  });
}

function setupLanguage(): void {
  const select = document.getElementById('lang-select') as HTMLSelectElement | null;
  if (!select) return;
  for (const language of LANGUAGES) {
    const option = document.createElement('option');
    option.value = language.code;
    option.textContent = language.label;
    select.append(option);
  }
  select.value = getLang();
  select.addEventListener('change', () => setLang(select.value as LangCode));
  onLanguageChange(() => {
    select.value = getLang();
    updateThemeLabel();
  });
}

function closeNavMenus(except?: HTMLElement): void {
  for (const dropdown of document.querySelectorAll<HTMLElement>('.nav-dropdown')) {
    if (dropdown === except) continue;
    dropdown.querySelector('.nav-dropdown-menu')?.classList.remove('show');
    dropdown.querySelector('.nav-dropdown-trigger')?.setAttribute('aria-expanded', 'false');
  }
}

function setupActiveNav(): void {
  const nav = document.getElementById('site-nav');
  if (!nav) return;
  const page = document.body.dataset.page ?? 'home';

  for (const element of nav.querySelectorAll<HTMLElement>('.nav-link, .nav-dropdown-trigger')) {
    element.classList.remove('active');
    element.removeAttribute('aria-current');
  }

  const path = location.pathname.replace(/\.html$/, '');
  const examRoutes = /\/(exam-presets|hi-exam-presets|ssc-photo-resizer|upsc-photo-resizer|neet-photo-resizer|jee-photo-resizer|cuet-photo-resizer|gate-photo-resizer)$/;
  const imageRoutes = /\/(image-compressor|hi-image-compressor|image-editor|passport-photo-sheet|hi-passport-photo-sheet|batch-image-converter|signature-bg-remover)$/;

  let active: HTMLElement | null = null;
  if (examRoutes.test(path)) {
    active = nav.querySelector<HTMLElement>('.nav-link[href="./exam-presets"]');
  } else if (imageRoutes.test(path)) {
    const triggers = nav.querySelectorAll<HTMLElement>('.nav-dropdown-trigger');
    active = triggers[1] ?? triggers[0] ?? null;
  } else {
    const selectors: Record<string, string> = {
      home: '.nav-link[href="./"]',
      tools: '.nav-dropdown-trigger',
      about: '.nav-link[href="./about.html"]',
      privacy: '.nav-link[href="./privacy.html"]',
      terms: '.nav-link[href="./terms.html"]',
      contact: '.nav-link[href="./contact.html"]',
      faq: '.nav-link[href="./faq.html"]',
    };
    const selector = selectors[page];
    active = selector ? nav.querySelector<HTMLElement>(selector) : null;
  }
  if (!active) return;
  active.classList.add('active');
  if (active.tagName === 'A') active.setAttribute('aria-current', 'page');
}

function setupDropdowns(): void {
  const dropdowns = Array.from(document.querySelectorAll<HTMLElement>('.nav-dropdown'));
  if (!dropdowns.length) return;

  const closeAll = (except?: HTMLElement) => closeNavMenus(except);

  for (const dropdown of dropdowns) {
    const trigger = dropdown.querySelector<HTMLElement>('.nav-dropdown-trigger');
    const menu = dropdown.querySelector<HTMLElement>('.nav-dropdown-menu');
    if (!trigger || !menu) continue;

    const items = () =>
      Array.from(menu.querySelectorAll<HTMLElement>('.nav-dropdown-item'));

    const hoverQuery = window.matchMedia('(hover: hover) and (pointer: fine)');
    let closeTimer: number | undefined;
    let openedByHover = false;

    const openMenu = () => {
      closeAll(dropdown);
      menu.classList.add('show');
      trigger.setAttribute('aria-expanded', 'true');
    };

    trigger.addEventListener('click', (event) => {
      event.stopPropagation();
      // A mouse click right after hover-opening should keep the menu open.
      if (openedByHover && menu.classList.contains('show')) {
        openedByHover = false;
        return;
      }
      const willOpen = !menu.classList.contains('show');
      closeAll(dropdown);
      menu.classList.toggle('show', willOpen);
      trigger.setAttribute('aria-expanded', String(willOpen));
    });

    // Keyboard support: ArrowDown opens the menu and focuses the first item.
    trigger.addEventListener('keydown', (event) => {
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
      event.preventDefault();
      openMenu();
      const list = items();
      const target = event.key === 'ArrowDown' ? list[0] : list[list.length - 1];
      target?.focus();
    });

    menu.addEventListener('keydown', (event) => {
      const list = items();
      const index = list.indexOf(document.activeElement as HTMLElement);
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        list[(index + 1) % list.length]?.focus();
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        list[(index - 1 + list.length) % list.length]?.focus();
      } else if (event.key === 'Home') {
        event.preventDefault();
        list[0]?.focus();
      } else if (event.key === 'End') {
        event.preventDefault();
        list[list.length - 1]?.focus();
      } else if (event.key === 'Escape') {
        event.preventDefault();
        closeAll();
        trigger.focus();
      }
    });

    menu.addEventListener('click', (event) => {
      if ((event.target as HTMLElement).closest('.nav-dropdown-item')) {
        closeAll();
      }
    });

    // Open on hover for mouse users so the menu is discoverable without a click.
    dropdown.addEventListener('mouseenter', () => {
      if (!hoverQuery.matches) return;
      if (closeTimer !== undefined) {
        window.clearTimeout(closeTimer);
        closeTimer = undefined;
      }
      openMenu();
      openedByHover = true;
    });

    dropdown.addEventListener('mouseleave', () => {
      if (!hoverQuery.matches) return;
      openedByHover = false;
      closeTimer = window.setTimeout(() => {
        menu.classList.remove('show');
        trigger.setAttribute('aria-expanded', 'false');
        closeTimer = undefined;
      }, 120);
    });
  }

  document.addEventListener('click', (event) => {
    const target = event.target as Node;
    if (!dropdowns.some((dropdown) => dropdown.contains(target))) {
      closeAll();
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeAll();
  });
}

function setupMobileNav(): void {
  const toggle = document.getElementById('nav-toggle');
  const nav = document.getElementById('site-nav');
  if (!toggle || !nav) return;

  const setOpen = (open: boolean, restoreFocus = false) => {
    nav.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', String(open));
    if (!open) {
      closeNavMenus();
      if (restoreFocus) toggle.focus();
    }
  };

  toggle.addEventListener('click', () => {
    setOpen(!nav.classList.contains('open'));
  });

  nav.addEventListener('click', (event) => {
    if ((event.target as HTMLElement).closest('a')) setOpen(false);
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && nav.classList.contains('open')) {
      event.preventDefault();
      setOpen(false, true);
    }
  });

  const desktop = window.matchMedia('(min-width: 721px)');
  desktop.addEventListener('change', (event) => {
    if (event.matches) setOpen(false);
  });
}

function setupShortcuts(): void {
  // The home page ships its own dialog and wires it from main.ts.
  if (document.getElementById('shortcut-backdrop')) return;
  const button = document.getElementById('shortcut-btn');
  if (!button) return;

  document.body.insertAdjacentHTML(
    'beforeend',
    `
    <div class="shortcut-backdrop hidden" id="shortcut-backdrop">
      <div class="shortcut-dialog" role="dialog" aria-modal="true" aria-labelledby="shortcut-title">
        <div class="shortcut-head">
          <h2 id="shortcut-title" data-i18n="shortcuts.title">Keyboard shortcuts</h2>
          <button class="icon-btn" id="shortcut-close" type="button" aria-label="Close" data-i18n-attr="aria-label:shortcuts.closeAria">
            <svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="m4 4 8 8M12 4l-8 8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" /></svg>
          </button>
        </div>
        <dl class="shortcut-list">
          <div class="shortcut-row">
            <dt class="shortcut-keys"><kbd data-mod-key>Ctrl</kbd><kbd>O</kbd></dt>
            <dd data-i18n="shortcuts.open">Open a file</dd>
          </div>
          <div class="shortcut-row">
            <dt class="shortcut-keys"><kbd data-mod-key>Ctrl</kbd><kbd>Enter</kbd></dt>
            <dd data-i18n="shortcuts.compress">Compress</dd>
          </div>
          <div class="shortcut-row">
            <dt class="shortcut-keys"><kbd data-mod-key>Ctrl</kbd><kbd>S</kbd></dt>
            <dd data-i18n="shortcuts.download">Download result</dd>
          </div>
          <div class="shortcut-row">
            <dt class="shortcut-keys"><kbd>←</kbd><kbd>→</kbd></dt>
            <dd data-i18n="shortcuts.pages">Preview pages</dd>
          </div>
          <div class="shortcut-row">
            <dt class="shortcut-keys"><kbd>Esc</kbd></dt>
            <dd data-i18n="shortcuts.esc">Close or start over</dd>
          </div>
          <div class="shortcut-row">
            <dt class="shortcut-keys"><kbd>?</kbd></dt>
            <dd data-i18n="shortcuts.help">Show shortcuts</dd>
          </div>
        </dl>
        <p class="shortcut-hint" data-i18n="shortcuts.hint">Press ? anytime</p>
      </div>
    </div>`,
  );
  applyTranslations(document);

  const backdrop = document.getElementById('shortcut-backdrop') as HTMLElement;
  const closeButton = document.getElementById('shortcut-close') as HTMLButtonElement;
  const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  document
    .querySelectorAll<HTMLElement>('[data-mod-key]')
    .forEach((element) => {
      element.textContent = isMac ? '⌘' : 'Ctrl';
    });

  const trap = createFocusTrap(backdrop);
  const isOpen = () => !backdrop.classList.contains('hidden');
  const open = () => {
    backdrop.classList.remove('hidden');
    document.body.classList.add('has-dialog');
    trap.activate();
    closeButton.focus();
  };
  const close = (restoreFocus = true) => {
    if (!isOpen()) return;
    backdrop.classList.add('hidden');
    document.body.classList.remove('has-dialog');
    trap.deactivate();
    if (restoreFocus) button.focus();
  };

  button.addEventListener('click', open);
  closeButton.addEventListener('click', () => close());
  backdrop.addEventListener('click', (event) => {
    if (event.target === backdrop) close();
  });

  document.addEventListener('keydown', (event) => {
    const target = event.target as HTMLElement;
    const typing = target.matches('input, select, textarea') || target.isContentEditable;
    if (event.key === 'Escape' && isOpen()) {
      event.preventDefault();
      close();
      return;
    }
    if (
      !typing &&
      !event.ctrlKey &&
      !event.metaKey &&
      (event.key === '?' || (event.key === '/' && event.shiftKey))
    ) {
      event.preventDefault();
      if (isOpen()) close(false);
      else open();
    }
  });
}

function updateTitle(): void {
  const page = document.body.dataset.page ?? 'home';
  const key = `meta.${page}.title`;
  const translated = t(key);
  if (translated !== key) document.title = translated;
}

function registerServiceWorker(): void {
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      void navigator.serviceWorker.register('./sw.js').catch(() => {
        // Registration can fail in restricted contexts; ignore silently.
      });
    });
  }
}

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function setupInstallButton(): void {
  const button = document.getElementById('install-btn');
  if (!button) return;
  let prompt: InstallPromptEvent | null = null;
  const isIos = /iPhone|iPad|iPod/.test(navigator.userAgent);
  const standalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as { standalone?: boolean }).standalone === true;

  // iOS Safari has no install prompt event, so show a manual hint instead.
  if (isIos && !standalone) {
    button.classList.remove('hidden');
    button.setAttribute('aria-label', 'Add PDFFit to Home Screen');
  }

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    prompt = event as InstallPromptEvent;
    button.classList.remove('hidden');
  });
  button.addEventListener('click', () => {
    if (prompt) {
      void prompt.prompt();
      void prompt.userChoice.finally(() => {
        prompt = null;
        button.classList.add('hidden');
      });
      return;
    }
    if (isIos) {
      const tip = document.getElementById('ios-install-tip');
      tip?.classList.toggle('hidden');
    }
  });
  window.addEventListener('appinstalled', () => {
    prompt = null;
    button.classList.add('hidden');
  });
}

function setupCommandPalette(): void {
  const paletteKeywords = (item: { href?: string }): string => {
    const href = item.href;
    if (!href) return '';
    const hash = /#(\w+)/.exec(href);
    const raw = hash ? hash[1] : href.replace(/^\.\//, '');
    const candidates = [
      raw,
      raw.replace(/-pdf$/, ''),
      raw.replace(/-/g, ''),
      raw.replace(/-pdf$/, '').replace(/-/g, ''),
    ];
    for (const candidate of candidates) {
      const found = TOOL_KEYWORDS[candidate];
      if (found) return found;
    }
    return '';
  };
  const items = [
    { label: 'Compress PDF (Home)', href: './' },
    { label: 'Merge PDFs', href: './tools.html#merge' },
    { label: 'Split PDF', href: './tools.html#split' },
    { label: 'Page Manager', href: './tools.html#pages' },
    { label: 'Images to PDF', href: './tools.html#img2pdf' },
    { label: 'PDF to Images', href: './tools.html#pdf2img' },
    { label: 'Image Compressor', href: './tools.html#imgcompress' },
    { label: 'Rotate PDF', href: './tools.html#rotate' },
    { label: 'Extract Pages', href: './tools.html#extract' },
    { label: 'Header & Footer', href: './tools.html#headerfooter' },
    { label: 'Crop & Resize', href: './tools.html#crop' },
    { label: 'N-up Pages', href: './tools.html#nup' },
    { label: 'PDF to Text', href: './tools.html#pdf2text' },
    { label: 'PDF to Long Image', href: './tools.html#pdf2long' },
    { label: 'OCR (Scanned PDF to Text)', href: './tools.html#ocr' },
    { label: 'Protect PDF (Password)', href: './tools.html#protect' },
    { label: 'Unlock PDF', href: './tools.html#unlock' },
    { label: 'Add Watermark', href: './tools.html#watermark' },
    { label: 'Sign PDF', href: './tools.html#sign' },
    { label: 'Edit PDF', href: './tools.html#edit' },
    { label: 'Compare PDFs', href: './tools.html#comparepdfs' },
    { label: 'Text / Markdown to PDF', href: './tools.html#text2pdf' },
    { label: 'Metadata Viewer & Cleaner', href: './tools.html#meta' },
    { label: 'Flatten PDF', href: './tools.html#flatten' },
    { label: 'Repair PDF', href: './tools.html#repair' },
    { label: 'ID Card Front & Back to A4', href: './tools.html#idcard' },
    { label: 'Passport Photo Print Sheet', href: './tools.html#photosheet' },
    { label: 'QR Code Stamp', href: './tools.html#qr' },
    { label: 'PDF Inspector (Words, Size, Fonts)', href: './tools.html#inspect' },
    { label: 'Remove Blank Pages', href: './tools.html#blank' },
    { label: 'PDF Booklet Maker', href: './tools.html#booklet' },
    { label: 'Dark Mode / Sepia PDF', href: './tools.html#darkpdf' },
    { label: 'PDF Invoice Maker', href: './tools.html#invoice' },
    { label: 'PDF Table to CSV (Excel)', href: './tools.html#csv' },
    { label: 'Bulk Certificate Maker', href: './tools.html#cert' },
    { label: 'Chapter & Bookmark Splitter', href: './tools.html#chapters' },
    { label: 'PDF Letterhead & Background Overlay', href: './letterhead-pdf' },
    { label: 'Mirror / Flip PDF Pages', href: './mirror-pdf' },
    { label: 'Redact PDF (Permanent Blackout)', href: './redact-pdf' },
    { label: 'Scan Enhancer & Shadow Remover', href: './scan-enhancer-pdf' },
    { label: 'Grayscale / Ink-Saver PDF', href: './grayscale-pdf' },
    { label: 'Add Study Margin / Ruled Notes', href: './study-margin-pdf' },
    { label: 'Quick Rubber Stamp (PAID / DRAFT)', href: './rubber-stamp-pdf' },
    { label: 'PDF Bookmarks & Table of Contents', href: './toc-pdf' },
    { label: 'Photo / Receipt Collage to PDF', href: './photo-collage-pdf' },
    { label: 'PDF to Markdown / Clean HTML', href: './pdf-to-markdown' },
    { label: 'PDF Text Diff (Line-by-Line)', href: './pdf-text-diff' },
    { label: 'Signature & Stamp BG Remover', href: './signature-bg-remover' },
    { label: 'Poster / Large Page Tiler', href: './poster-tile-pdf' },
    { label: 'PDF Word Counter & Stats', href: './pdf-word-counter' },
    { label: 'HTML to PDF Converter', href: './html-to-pdf' },
    { label: 'Duplex Scan Interleaver (Odd + Even)', href: './duplex-interleave-pdf' },
    { label: 'Uniform Page Size Standardizer', href: './standardize-page-size-pdf' },
    { label: 'Bates Numbering (Sequential IDs)', href: './bates-numbering-pdf' },
    { label: 'PDF Link & Email Extractor', href: './pdf-link-extractor' },
    { label: 'Interactive PDF Form Filler', href: './pdf-form-filler' },
    { label: 'ATS Resume Readiness Check', href: './ats-resume-check' },
    { label: 'Batch Image Format Converter', href: './batch-image-converter' },
    { label: 'Extract Embedded Images from PDF', href: './extract-pdf-images' },
    { label: 'CSV / Spreadsheet to PDF Table', href: './csv-to-pdf' },
    { label: 'Reverse PDF Page Order', href: './reverse-pdf' },
    { label: 'PDF to JSON (Structured Data)', href: './pdf-to-json' },
    { label: 'Add Page Border & Frame', href: './pdf-page-border' },
    { label: 'Eye-Comfort Sepia Reader Mode', href: './sepia-reader-pdf' },
    { label: 'Listen to PDF Aloud (Audio TTS)', href: './listen-pdf' },
    { label: 'Auto-Highlight Keywords in PDF', href: './highlight-pdf' },
    { label: 'Add Custom Cover Page', href: './pdf-cover-page' },
    { label: 'Multi-PDF Batch Page Counter', href: './batch-pdf-counter' },
    { label: 'Batch PDF Renamer (ZIP)', href: './batch-pdf-renamer' },
    { label: 'Print Crop Marks & Bleed Adder', href: './pdf-crop-marks' },
    { label: 'Exam Presets (SSC, UPSC, NEET, PAN)', href: './exam-presets' },
    { label: 'Toggle Light / Dark Theme', action: () => document.getElementById('theme-toggle')?.click() },
  ];

  let backdrop: HTMLElement | null = null;
  let input: HTMLInputElement | null = null;
  let list: HTMLElement | null = null;
  let filtered = items;
  let activeIdx = 0;

  const close = () => {
    backdrop?.classList.add('hidden');
  };

  const runItem = (item: (typeof items)[number]) => {
    close();
    if (item.action) item.action();
    else if (item.href) window.location.href = item.href;
  };

  const renderList = () => {
    if (!list) return;
    list.replaceChildren();
    if (!filtered.length) {
      const empty = document.createElement('div');
      empty.className = 'cmd-empty';
      empty.textContent = 'No matching tools';
      list.append(empty);
      return;
    }
    filtered.forEach((item, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `cmd-item${idx === activeIdx ? ' active' : ''}`;
      btn.textContent = item.label;
      btn.addEventListener('click', () => runItem(item));
      list!.append(btn);
    });
  };

  const open = () => {
    if (!backdrop) {
      backdrop = document.createElement('div');
      backdrop.className = 'cmd-backdrop hidden';
      backdrop.id = 'cmd-backdrop';
      backdrop.innerHTML = `
        <div class="cmd-dialog" role="dialog" aria-modal="true" aria-label="Quick command palette">
          <input class="cmd-input" type="search" placeholder="Jump to any PDF tool or action…" aria-label="Search tools" />
          <div class="cmd-list"></div>
        </div>`;
      document.body.append(backdrop);
      input = backdrop.querySelector('.cmd-input');
      list = backdrop.querySelector('.cmd-list');
      backdrop.addEventListener('click', (event) => {
        if (event.target === backdrop) close();
      });
      input?.addEventListener('input', () => {
        const q = (input?.value ?? '').trim().toLowerCase();
        filtered = q
          ? items.filter((it) =>
              `${it.label} ${paletteKeywords(it as { href?: string })}`.toLowerCase().includes(q),
            )
          : items;
        activeIdx = 0;
        renderList();
      });
      input?.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          close();
        } else if (event.key === 'ArrowDown') {
          event.preventDefault();
          activeIdx = filtered.length ? (activeIdx + 1) % filtered.length : 0;
          renderList();
        } else if (event.key === 'ArrowUp') {
          event.preventDefault();
          activeIdx = filtered.length ? (activeIdx - 1 + filtered.length) % filtered.length : 0;
          renderList();
        } else if (event.key === 'Enter' && filtered[activeIdx]) {
          event.preventDefault();
          runItem(filtered[activeIdx]);
        }
      });
    }
    filtered = items;
    activeIdx = 0;
    if (input) input.value = '';
    renderList();
    backdrop.classList.remove('hidden');
    input?.focus();
  };

  document.getElementById('cmd-palette-btn')?.addEventListener('click', () => {
    if (backdrop && !backdrop.classList.contains('hidden')) close();
    else open();
  });

  document.addEventListener('keydown', (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      if (backdrop && !backdrop.classList.contains('hidden')) close();
      else open();
    }
  });
}

function setupEmbedResize(): void {
  const embeds = document.querySelectorAll<HTMLIFrameElement>('iframe.compress-embed');
  if (!embeds.length) return;
  for (const iframe of embeds) {
    iframe.setAttribute('scrolling', 'no');
    iframe.style.overflow = 'hidden';
    iframe.addEventListener('load', () => {
      iframe.contentWindow?.postMessage({ type: 'pdffit-embed-ping' }, location.origin);
    });
    iframe.contentWindow?.postMessage({ type: 'pdffit-embed-ping' }, location.origin);
  }
  window.addEventListener('message', (event) => {
    if (event.origin !== location.origin) return;
    const data = event.data as { type?: string; height?: number; title?: string; lede?: string } | null;
    if (data?.type === 'pdffit-embed-meta' && typeof data.title === 'string') {
      const h1 = document.querySelector('.page.tools-page .page-title');
      const ledeEl = document.querySelector('.page.tools-page .tools-lede');
      if (h1) h1.textContent = data.title;
      if (ledeEl && typeof data.lede === 'string' && data.lede) ledeEl.textContent = data.lede;
      return;
    }
    if (data?.type !== 'pdffit-embed-height' || typeof data.height !== 'number') return;
    for (const iframe of embeds) {
      if (iframe.contentWindow === event.source) {
        iframe.style.height = `${Math.max(360, Math.ceil(data.height) + 4)}px`;
        break;
      }
    }
  });
}

initI18n();
updateTitle();
setupTheme();
setupLanguage();
setupActiveNav();
setupDropdowns();
setupMobileNav();
setupShortcuts();
setupInstallButton();
function setupPanelDragDrop(): void {
  document.querySelectorAll<HTMLInputElement>('.panel input[type="file"]').forEach((input) => {
    const panel = input.closest('.panel') as HTMLElement | null;
    if (!panel) return;
    panel.style.borderStyle = 'dashed';

    const pill = document.createElement('div');
    pill.style.cssText = 'font-size:12px;color:var(--muted);margin-top:6px;';
    pill.textContent = 'Drop file here or click to browse (100% local)';
    input.insertAdjacentElement('afterend', pill);

    input.addEventListener('change', () => {
      const f = input.files?.[0];
      if (!f) return;
      const count = input.files?.length || 1;
      const size = f.size < 1024 * 1024 ? `${(f.size / 1024).toFixed(1)} KB` : `${(f.size / (1024 * 1024)).toFixed(2)} MB`;
      pill.textContent = count > 1 ? `${count} files selected` : `${f.name} · ${size}`;
    });

    panel.addEventListener('dragover', (e) => {
      e.preventDefault();
      panel.style.borderColor = 'var(--accent)';
    });
    panel.addEventListener('dragleave', () => {
      panel.style.borderColor = '';
    });
    panel.addEventListener('drop', (e) => {
      e.preventDefault();
      panel.style.borderColor = '';
      if (e.dataTransfer?.files?.length) {
        input.files = e.dataTransfer.files;
        input.dispatchEvent(new Event('change', { bubbles: true }));
      }
    });
  });
}

function showToast(msg: string): void {
  const existing = document.querySelector('.pdffit-toast');
  if (existing) existing.remove();
  const el = document.createElement('div');
  el.className = 'pdffit-toast';
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2400);
}

function setupShortcutsHelp(): void {
  document.addEventListener('keydown', (e) => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (e.key === '?') {
      e.preventDefault();
      showToast('Shortcuts: Ctrl+K (Search Tools) · Ctrl+O (Open File) · Esc (Close)');
    }
  });
}

setupCommandPalette();
setupPanelDragDrop();
setupShortcutsHelp();

// Global Copy-to-Clipboard toast
if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
  const origWrite = navigator.clipboard.writeText.bind(navigator.clipboard);
  navigator.clipboard.writeText = async (text: string) => {
    await origWrite(text);
    showToast('Copied!');
  };
}

// Floating Scroll-to-Top button
const scrollBtn = document.createElement('button');
scrollBtn.type = 'button';
scrollBtn.className = 'scroll-top-btn';
scrollBtn.setAttribute('aria-label', 'Scroll to top');
scrollBtn.textContent = '↑';
scrollBtn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
document.body.appendChild(scrollBtn);
window.addEventListener('scroll', () => {
  scrollBtn.classList.toggle('visible', window.scrollY > 400);
}, { passive: true });

// Tool Breadcrumbs on standalone tool pages
const toolsSection = document.querySelector('main .tools-page');
const h1 = toolsSection?.querySelector('h1.page-title');
if (toolsSection && h1 && !toolsSection.querySelector('.tool-breadcrumb')) {
  const bc = document.createElement('nav');
  bc.className = 'tool-breadcrumb';
  bc.setAttribute('aria-label', 'Breadcrumb');
  bc.style.cssText = 'font-size:12px;color:var(--muted);margin-bottom:8px;display:flex;gap:6px;align-items:center;';
  bc.innerHTML = `<a href="./" style="color:inherit;text-decoration:none;">Home</a><span>›</span><a href="./all-tools" style="color:inherit;text-decoration:none;">Tools</a><span>›</span><span>${h1.textContent}</span>`;
  toolsSection.prepend(bc);
}

// Auto-focus first text/search input on tool pages
const firstInput = document.querySelector<HTMLElement>('main .tools-page input[type="text"], main .tools-page input[type="search"], main .tools-page textarea');
if (firstInput) firstInput.focus({ preventScroll: true });

// Auto-update footer copyright year
const yearEl = document.getElementById('footer-year');
if (yearEl) yearEl.textContent = String(new Date().getFullYear());

// Cross-tab theme sync
window.addEventListener('storage', (e) => {
  if (e.key === 'pdffit-theme' && e.newValue) {
    document.documentElement.dataset.theme = e.newValue;
  }
});

// Ensure Open Graph meta tags for SEO & social previews on all tool pages
if (!document.querySelector('meta[property="og:title"]')) {
  const desc = document.querySelector('meta[name="description"]')?.getAttribute('content') || '';
  const tags: [string, string][] = [
    ['og:title', document.title],
    ['og:description', desc],
    ['og:type', 'website'],
    ['og:image', 'https://pdffit.vercel.app/og-image.png'],
    ['twitter:card', 'summary_large_image'],
  ];
  tags.forEach(([prop, val]) => {
    const m = document.createElement('meta');
    m.setAttribute(prop.startsWith('og:') ? 'property' : 'name', prop);
    m.setAttribute('content', val);
    document.head.appendChild(m);
  });
  if (!document.querySelector('script[type="application/ld+json"]')) {
    const ld = document.createElement('script');
    ld.type = 'application/ld+json';
    ld.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      name: document.title,
      applicationCategory: 'UtilitiesApplication',
      operatingSystem: 'Any',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    });
    document.head.appendChild(ld);
  }
}
document.getElementById('nav-search-btn')?.addEventListener('click', () => {
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true }));
});
document.getElementById('clear-local-cache')?.addEventListener('click', async () => {
  localStorage.removeItem('pdffit-recent-tools');
  localStorage.removeItem('pdffit-history');
  if ('caches' in window) {
    const keys = await caches.keys();
    await Promise.all(keys.map((k) => caches.delete(k)));
  }
  showToast('Local history & offline cache cleared.');
});
setupEmbedResize();
registerServiceWorker();
onLanguageChange(updateTitle);
