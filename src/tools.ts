import './site';
import { $ } from './tools/shared';
import { TOOL_KEYWORDS } from './tool-keywords';
import { setupMerge } from './tools/merge';
import { setupSplit } from './tools/split';
import { setupPages } from './tools/pages';
import { setupImagesToPdf } from './tools/imgpdf';
import { setupPdfToImages } from './tools/pdf2img';
import { setupImageCompressor } from './tools/imgcompress';
import { setupRotate } from './tools/rotate';
import { setupExtract } from './tools/extract';
import { setupHeaderFooter } from './tools/headerfooter';
import { setupCrop } from './tools/crop';
import { setupNup } from './tools/nup';
import { setupPdfToText } from './tools/pdf2text';
import { setupPdfToLong } from './tools/pdf2long';
import { setupOcr } from './tools/ocr';
import { setupProtect } from './tools/protect';
import { setupUnlock } from './tools/unlock';
import { setupWatermark } from './tools/watermark';
import { baseName, downloadBlob, getPdfLib, getPdfjs, loadPdf, pdfBlob, showToast, validatePdfFile } from './tools/shared';
import { setupSign } from './tools/sign';
import { setupEditPdf } from './tools/editpdf';
import { setupComparePdfs } from './tools/comparepdfs';
import { setupTextToPdf } from './tools/text2pdf';
import { setupMetadata } from './tools/metadata';
import { setupFlatten } from './tools/flatten';
import { setupRepair } from './tools/repair';
import { setupIdCard } from './tools/idcard';
import { setupPhotoSheet } from './tools/photosheet';
import { setupQrCode } from './tools/qrcode';
import { setupInspector } from './tools/inspector';
import { setupBlankPages } from './tools/blankpages';
import { setupBooklet } from './tools/booklet';
import { setupDarkPdf } from './tools/darkpdf';
import { setupInvoice } from './tools/invoice';
import { setupPdfToCsv } from './tools/pdftocsv';
import { setupCertificates } from './tools/certificates';
import { setupChapters } from './tools/chapters';
import { setupLetterhead } from './tools/letterhead';
import { setupMirror } from './tools/mirror';
import { setupRedact } from './tools/redact';
import { setupScanFix } from './tools/scanfix';
import { setupGrayscale } from './tools/grayscale';
import { setupMargin } from './tools/margin';
import { setupStamp } from './tools/stamp';
import { setupToc } from './tools/toc';
import { setupCollage } from './tools/collage';
import { setupMarkdown } from './tools/markdown';
import { setupTextDiff } from './tools/textdiff';
import { setupSigClean } from './tools/sigclean';
import { setupTile } from './tools/tile';
import { setupWordCount } from './tools/wordcount';
import { setupHtml2Pdf } from './tools/html2pdf';
import { setupInterleave } from './tools/interleave';
import { setupStandardize } from './tools/standardize';
import { setupBates } from './tools/bates';
import { setupLinks } from './tools/links';
import { setupFormFill } from './tools/formfill';
import { setupAts } from './tools/ats';
import { setupImgConvert } from './tools/imgconvert';
import { setupImgEditor } from './tools/imgeditor';
import { setupExtractImages } from './tools/extractimg';
import { setupCsv2Pdf } from './tools/csv2pdf';
import { setupReversePdf } from './tools/reversepdf';
import { setupPdf2Json } from './tools/pdf2json';
import { setupBorderPdf } from './tools/borderpdf';
import { setupSepiaPdf } from './tools/sepiapdf';
import { setupAudioPdf } from './tools/audiopdf';
import { setupHighlightPdf } from './tools/highlightpdf';
import { setupCoverPdf } from './tools/coverpdf';
import { setupBatchCount } from './tools/batchcount';
import { setupBatchRename } from './tools/batchrename';
import { setupCropMarks } from './tools/cropmarks';

document.addEventListener('dragover', (event) => event.preventDefault());
document.addEventListener('drop', (event) => event.preventDefault());

// Tabs
type Tool =
  | 'compress'
  | 'merge'
  | 'split'
  | 'pages'
  | 'img2pdf'
  | 'pdf2img'
  | 'imgcompress'
  | 'imgeditor'
  | 'rotate'
  | 'extract'
  | 'headerfooter'
  | 'crop'
  | 'nup'
  | 'pdf2text'
  | 'pdf2long'
  | 'ocr'
  | 'protect'
  | 'unlock'
  | 'watermark'
  | 'sign'
  | 'edit'
  | 'comparepdfs'
  | 'text2pdf'
  | 'meta'
  | 'flatten'
  | 'repair'
  | 'idcard'
  | 'photosheet'
  | 'qr'
  | 'inspect'
  | 'blank'
  | 'booklet'
  | 'darkpdf'
  | 'invoice'
  | 'csv'
  | 'cert'
  | 'chapters'
  | 'letterhead'
  | 'mirror'
  | 'redact'
  | 'scanfix'
  | 'grayscale'
  | 'margin'
  | 'stamp'
  | 'toc'
  | 'collage'
  | 'md'
  | 'textdiff'
  | 'sigclean'
  | 'tile'
  | 'wordcount'
  | 'html2pdf'
  | 'interleave'
  | 'stdsize'
  | 'bates'
  | 'links'
  | 'formfill'
  | 'ats'
  | 'imgconvert'
  | 'extractimg'
  | 'csv2pdf'
  | 'reversepdf'
  | 'pdf2json'
  | 'borderpdf'
  | 'sepiapdf'
  | 'audiopdf'
  | 'highlightpdf'
  | 'coverpdf'
  | 'batchcount'
  | 'batchrename'
  | 'cropmarks';
const TOOL_IDS: Tool[] = [
  'compress',
  'merge',
  'split',
  'pages',
  'img2pdf',
  'pdf2img',
  'imgcompress',
  'imgeditor',
  'rotate',
  'extract',
  'headerfooter',
  'crop',
  'nup',
  'pdf2text',
  'pdf2long',
  'ocr',
  'protect',
  'unlock',
  'watermark',
  'sign',
  'edit',
  'comparepdfs',
  'text2pdf',
  'meta',
  'flatten',
  'repair',
  'idcard',
  'photosheet',
  'qr',
  'inspect',
  'blank',
  'booklet',
  'darkpdf',
  'invoice',
  'csv',
  'cert',
  'chapters',
  'letterhead',
  'mirror',
  'redact',
  'scanfix',
  'grayscale',
  'margin',
  'stamp',
  'toc',
  'collage',
  'md',
  'textdiff',
  'sigclean',
  'tile',
  'wordcount',
  'html2pdf',
  'interleave',
  'stdsize',
  'bates',
  'links',
  'formfill',
  'ats',
  'imgconvert',
  'extractimg',
  'csv2pdf',
  'reversepdf',
  'pdf2json',
  'borderpdf',
  'sepiapdf',
  'audiopdf',
  'highlightpdf',
  'coverpdf',
  'batchcount',
  'batchrename',
  'cropmarks',
];
const tabs = Array.from(document.querySelectorAll<HTMLButtonElement>('.tool-tab'));
const panels: Record<Tool, HTMLElement> = {
  compress: $('tool-compress'),
  merge: $('tool-merge'),
  split: $('tool-split'),
  pages: $('tool-pages'),
  img2pdf: $('tool-img2pdf'),
  pdf2img: $('tool-pdf2img'),
  imgcompress: $('tool-imgcompress'),
  imgeditor: $('tool-imgeditor'),
  rotate: $('tool-rotate'),
  extract: $('tool-extract'),
  headerfooter: $('tool-headerfooter'),
  crop: $('tool-crop'),
  nup: $('tool-nup'),
  pdf2text: $('tool-pdf2text'),
  pdf2long: $('tool-pdf2long'),
  ocr: $('tool-ocr'),
  protect: $('tool-protect'),
  unlock: $('tool-unlock'),
  watermark: $('tool-watermark'),
  sign: $('tool-sign'),
  edit: $('tool-edit'),
  comparepdfs: $('tool-comparepdfs'),
  text2pdf: $('tool-text2pdf'),
  meta: $('tool-meta'),
  flatten: $('tool-flatten'),
  repair: $('tool-repair'),
  idcard: $('tool-idcard'),
  photosheet: $('tool-photosheet'),
  qr: $('tool-qr'),
  inspect: $('tool-inspect'),
  blank: $('tool-blank'),
  booklet: $('tool-booklet'),
  darkpdf: $('tool-darkpdf'),
  invoice: $('tool-invoice'),
  csv: $('tool-csv'),
  cert: $('tool-cert'),
  chapters: $('tool-chapters'),
  letterhead: $('tool-letterhead'),
  mirror: $('tool-mirror'),
  redact: $('tool-redact'),
  scanfix: $('tool-scanfix'),
  grayscale: $('tool-grayscale'),
  margin: $('tool-margin'),
  stamp: $('tool-stamp'),
  toc: $('tool-toc'),
  collage: $('tool-collage'),
  md: $('tool-md'),
  textdiff: $('tool-textdiff'),
  sigclean: $('tool-sigclean'),
  tile: $('tool-tile'),
  wordcount: $('tool-wordcount'),
  html2pdf: $('tool-html2pdf'),
  interleave: $('tool-interleave'),
  stdsize: $('tool-stdsize'),
  bates: $('tool-bates'),
  links: $('tool-links'),
  formfill: $('tool-formfill'),
  ats: $('tool-ats'),
  imgconvert: $('tool-imgconvert'),
  extractimg: $('tool-extractimg'),
  csv2pdf: $('tool-csv2pdf'),
  reversepdf: $('tool-reversepdf'),
  pdf2json: $('tool-pdf2json'),
  borderpdf: $('tool-borderpdf'),
  sepiapdf: $('tool-sepiapdf'),
  audiopdf: $('tool-audiopdf'),
  highlightpdf: $('tool-highlightpdf'),
  coverpdf: $('tool-coverpdf'),
  batchcount: $('tool-batchcount'),
  batchrename: $('tool-batchrename'),
  cropmarks: $('tool-cropmarks'),
};

const subtoolBar = document.getElementById('subtool-bar');

const TOOL_GROUPS: Array<{ primary: Tool; items: Array<{ id: Tool; label: string }> }> = [
  {
    primary: 'merge',
    items: [
      { id: 'merge', label: 'Merge PDFs' },
      { id: 'interleave', label: 'Duplex Interleave (Odd+Even)' },
      { id: 'batchrename', label: 'Batch Rename (ZIP)' },
    ],
  },
  {
    primary: 'split',
    items: [
      { id: 'split', label: 'Split PDF' },
      { id: 'extract', label: 'Extract Pages' },
      { id: 'chapters', label: 'Chapter Splitter' },
    ],
  },
  {
    primary: 'img2pdf',
    items: [
      { id: 'img2pdf', label: 'Images to PDF' },
      { id: 'collage', label: 'Photo Collage Grid' },
    ],
  },
  {
    primary: 'pdf2img',
    items: [
      { id: 'pdf2img', label: 'Individual Pages' },
      { id: 'pdf2long', label: 'Single Long Image' },
      { id: 'extractimg', label: 'Extract Embedded Images' },
    ],
  },
  {
    primary: 'imgcompress',
    items: [
      { id: 'imgcompress', label: 'Image Compressor' },
      { id: 'imgeditor', label: 'Image Editor & Crop' },
      { id: 'imgconvert', label: 'Batch Format Convert' },
    ],
  },
  {
    primary: 'rotate',
    items: [
      { id: 'rotate', label: 'Rotate Pages' },
      { id: 'mirror', label: 'Mirror / Flip' },
      { id: 'reversepdf', label: 'Reverse Order' },
    ],
  },
  {
    primary: 'headerfooter',
    items: [
      { id: 'headerfooter', label: 'Header / Footer' },
      { id: 'bates', label: 'Bates Numbering' },
    ],
  },
  {
    primary: 'crop',
    items: [
      { id: 'crop', label: 'Crop / Resize' },
      { id: 'stdsize', label: 'Uniform Page Size' },
    ],
  },
  {
    primary: 'nup',
    items: [
      { id: 'nup', label: 'N-up Grid' },
      { id: 'booklet', label: 'Booklet Maker' },
      { id: 'tile', label: 'Poster Tiler' },
      { id: 'margin', label: 'Study Margin' },
      { id: 'cropmarks', label: 'Print Crop Marks' },
    ],
  },
  {
    primary: 'pdf2text',
    items: [
      { id: 'pdf2text', label: 'Plain Text (.txt)' },
      { id: 'md', label: 'Markdown / HTML' },
      { id: 'csv', label: 'Tables to CSV' },
      { id: 'pdf2json', label: 'Structured JSON' },
      { id: 'audiopdf', label: 'Listen (Audio TTS)' },
    ],
  },
  {
    primary: 'protect',
    items: [
      { id: 'protect', label: 'Protect / Lock' },
      { id: 'unlock', label: 'Unlock / Decrypt' },
    ],
  },
  {
    primary: 'watermark',
    items: [
      { id: 'watermark', label: 'Watermark' },
      { id: 'stamp', label: 'Rubber Stamp' },
      { id: 'qr', label: 'QR Stamp' },
      { id: 'letterhead', label: 'Letterhead' },
      { id: 'borderpdf', label: 'Page Borders' },
    ],
  },
  {
    primary: 'sign',
    items: [
      { id: 'sign', label: 'Sign PDF' },
      { id: 'sigclean', label: 'Clean Signature BG' },
    ],
  },
  {
    primary: 'edit',
    items: [
      { id: 'edit', label: 'Annotate / Edit' },
      { id: 'formfill', label: 'Fill PDF Forms' },
      { id: 'highlightpdf', label: 'Auto-Highlight Keywords' },
    ],
  },
  {
    primary: 'comparepdfs',
    items: [
      { id: 'comparepdfs', label: 'Visual Layout Diff' },
      { id: 'textdiff', label: 'Line-by-Line Text Diff' },
    ],
  },
  {
    primary: 'text2pdf',
    items: [
      { id: 'text2pdf', label: 'Plain Text' },
      { id: 'html2pdf', label: 'HTML Markup' },
      { id: 'csv2pdf', label: 'CSV Table' },
    ],
  },
  {
    primary: 'idcard',
    items: [
      { id: 'idcard', label: 'ID Card A4 Sheet' },
      { id: 'photosheet', label: 'Passport Photo Sheet' },
    ],
  },
  {
    primary: 'inspect',
    items: [
      { id: 'inspect', label: 'PDF Inspector' },
      { id: 'wordcount', label: 'Word Counter' },
      { id: 'links', label: 'Links & Emails' },
      { id: 'ats', label: 'ATS Resume Check' },
      { id: 'batchcount', label: 'Batch Page Counter' },
    ],
  },
  {
    primary: 'blank',
    items: [
      { id: 'blank', label: 'Remove Blank Pages' },
      { id: 'repair', label: 'Repair PDF' },
    ],
  },
  {
    primary: 'scanfix',
    items: [
      { id: 'scanfix', label: 'Scan Enhancer' },
      { id: 'grayscale', label: 'Grayscale / Ink-Saver' },
      { id: 'darkpdf', label: 'Dark Mode' },
      { id: 'sepiapdf', label: 'Sepia / Eye-Comfort' },
    ],
  },
  {
    primary: 'invoice',
    items: [
      { id: 'invoice', label: 'Invoice Maker' },
      { id: 'cert', label: 'Certificate Maker' },
    ],
  },
  {
    primary: 'redact',
    items: [
      { id: 'redact', label: 'Permanent Redact' },
      { id: 'meta', label: 'Metadata Cleaner' },
      { id: 'flatten', label: 'Flatten PDF' },
    ],
  },
  {
    primary: 'toc',
    items: [
      { id: 'toc', label: 'Bookmarks & TOC' },
      { id: 'coverpdf', label: 'Add Cover Page' },
    ],
  },
];

const TOOL_GROUP_BY_ID = new Map<Tool, (typeof TOOL_GROUPS)[number]>();
for (const group of TOOL_GROUPS) {
  for (const item of group.items) {
    TOOL_GROUP_BY_ID.set(item.id, group);
  }
}

function renderSubtoolBar(activeTool: Tool) {
  if (!subtoolBar) return;
  const group = TOOL_GROUP_BY_ID.get(activeTool);
  if (!group) {
    subtoolBar.classList.add('hidden');
    subtoolBar.innerHTML = '';
    return;
  }
  subtoolBar.innerHTML = '';
  for (const item of group.items) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `subtool-btn${item.id === activeTool ? ' active' : ''}`;
    btn.dataset.subtool = item.id;
    btn.id = `subtab-${item.id}`;
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-controls', `tool-${item.id}`);
    btn.setAttribute('aria-selected', String(item.id === activeTool));
    btn.tabIndex = item.id === activeTool ? 0 : -1;
    btn.textContent = item.label;
    btn.addEventListener('click', () => {
      selectTool(item.id);
      if (document.documentElement.dataset.embed && window.self !== window.top) {
        const panel = panels[item.id];
        const title = panel.querySelector('.tool-head h2')?.textContent?.trim();
        const lede = panel.querySelector('.tool-head p')?.textContent?.trim();
        if (title) {
          window.parent.postMessage({ type: 'pdffit-embed-meta', title, lede: lede ?? '' }, location.origin);
        }
      }
    });
    btn.addEventListener('keydown', (event) => {
      const subBtns = Array.from(subtoolBar.querySelectorAll<HTMLButtonElement>('.subtool-btn'));
      const idx = subBtns.indexOf(btn);
      let next = -1;
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (idx + 1) % subBtns.length;
      else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (idx - 1 + subBtns.length) % subBtns.length;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = subBtns.length - 1;
      if (next < 0) return;
      event.preventDefault();
      subBtns[next]?.click();
      subBtns[next]?.focus();
    });
    subtoolBar.appendChild(btn);
  }
  subtoolBar.classList.remove('hidden');
}

const RECENT_TOOLS_KEY = 'pdffit-recent-tools';
const FAV_TOOLS_KEY = 'pdffit-fav-tools';
const recentToolsBar = document.getElementById('recent-tools-bar');

function getToolDisplayName(tool: Tool): string {
  return (
    TOOL_GROUP_BY_ID.get(tool)?.items.find((item) => item.id === tool)?.label ??
    tabs.find((t) => t.dataset.tool === tool)?.textContent?.trim() ??
    tool
  );
}

function readStoredTools(key: string): Tool[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    return (JSON.parse(raw) as string[]).filter((id): id is Tool => TOOL_IDS.includes(id as Tool));
  } catch {
    return [];
  }
}

function writeStoredTools(key: string, items: Tool[]) {
  try {
    localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // Ignore storage errors in restricted contexts.
  }
}

function renderRecentTools(activeTool: Tool) {
  if (!recentToolsBar) return;
  const favs = readStoredTools(FAV_TOOLS_KEY);
  const recents = readStoredTools(RECENT_TOOLS_KEY).filter(
    (id) => id !== activeTool && !favs.includes(id),
  );
  const isPinned = favs.includes(activeTool);

  recentToolsBar.innerHTML = '';

  const pinBtn = document.createElement('button');
  pinBtn.type = 'button';
  pinBtn.className = `chip small${isPinned ? ' active' : ''}`;
  pinBtn.textContent = isPinned ? '★ Pinned' : '☆ Pin this tool';
  pinBtn.title = isPinned ? 'Unpin this tool' : 'Pin this tool to favorites';
  pinBtn.addEventListener('click', () => {
    const nextFavs = isPinned
      ? favs.filter((id) => id !== activeTool)
      : [activeTool, ...favs].slice(0, 6);
    writeStoredTools(FAV_TOOLS_KEY, nextFavs);
    renderRecentTools(activeTool);
    showToast(isPinned ? 'Removed from favorites' : 'Pinned to favorites!');
  });
  recentToolsBar.append(pinBtn);

  for (const id of favs) {
    if (id === activeTool) continue;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chip small';
    btn.textContent = `★ ${getToolDisplayName(id)}`;
    btn.addEventListener('click', () => selectTool(id));
    recentToolsBar.append(btn);
  }

  const recentChips = recents.slice(0, 4);
  if (recentChips.length) {
    const label = document.createElement('span');
    label.className = 'recent-tools-label';
    label.textContent = 'Recent:';
    recentToolsBar.append(label);
    for (const id of recentChips) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip small';
      btn.textContent = getToolDisplayName(id);
      btn.addEventListener('click', () => selectTool(id));
      recentToolsBar.append(btn);
    }
  }
  recentToolsBar.classList.remove('hidden');
}

function recordRecentTool(tool: Tool) {
  const prev = readStoredTools(RECENT_TOOLS_KEY);
  writeStoredTools(
    RECENT_TOOLS_KEY,
    [tool, ...prev.filter((id) => id !== tool)].slice(0, 5),
  );
}

function selectTool(tool: Tool, updateHash = true) {
  const group = TOOL_GROUP_BY_ID.get(tool);
  const activeTabTool = group ? group.primary : tool;
  for (const tab of tabs) {
    const active = tab.dataset.tool === activeTabTool;
    tab.classList.toggle('active', active);
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
  }
  for (const key of Object.keys(panels) as Tool[]) {
    panels[key].classList.toggle('hidden', key !== tool);
  }
  renderSubtoolBar(tool);
  panels[tool].setAttribute(
    'aria-labelledby',
    group ? `subtab-${tool}` : `tab-${tool}`,
  );
  if (updateHash) recordRecentTool(tool);
  renderRecentTools(tool);
  tabs.find((tab) => tab.dataset.tool === activeTabTool)?.scrollIntoView({
    behavior: 'smooth',
    block: 'nearest',
    inline: 'center',
  });
  if (updateHash) history.replaceState(null, '', `#${tool}`);
}

tabs.forEach((tab) => {
  tab.addEventListener('click', () => selectTool(tab.dataset.tool as Tool));
  tab.addEventListener('keydown', (event) => {
    const index = tabs.indexOf(tab);
    let next = -1;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      next = (index + 1) % tabs.length;
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      next = (index - 1 + tabs.length) % tabs.length;
    } else if (event.key === 'Home') {
      next = 0;
    } else if (event.key === 'End') {
      next = tabs.length - 1;
    }
    if (next < 0) return;
    event.preventDefault();
    const target = tabs[next];
    selectTool(target.dataset.tool as Tool);
    target.focus();
  });
});
const applyHashTool = () => {
  const hashTool = location.hash.slice(1) as Tool;
  if (TOOL_IDS.includes(hashTool)) {
    selectTool(hashTool, false);
    return true;
  }
  return false;
};
if (!applyHashTool()) {
  // Ensure exactly one tab is in the tab order when there is no valid hash.
  const initialTab = tabs.find((tab) => tab.classList.contains('active')) ?? tabs[0];
  if (initialTab) selectTool(initialTab.dataset.tool as Tool, false);
}
window.addEventListener('hashchange', applyHashTool);

const toolSearch = document.getElementById('tool-search') as HTMLInputElement | null;
const catFilters = document.getElementById('tools-cat-filters');
const toolsEmpty = document.getElementById('tools-empty');
const resetFilterBtn = document.getElementById('tools-reset-filter');
let activeCat = 'all';

const filterTabs = () => {
  const query = (toolSearch?.value ?? '').trim().toLowerCase();
  let visibleCount = 0;
  for (const tab of tabs) {
    const keywords = tab.dataset.tool ? TOOL_KEYWORDS[tab.dataset.tool] ?? '' : '';
    const label =
      `${tab.textContent ?? ''} ${tab.dataset.tool ?? ''} ${tab.dataset.keywords ?? ''} ${keywords}`.toLowerCase();
    const matchesQuery = query.length === 0 || label.includes(query);
    const matchesCat = activeCat === 'all' || tab.dataset.cat === activeCat;
    const show = matchesQuery && matchesCat;
    tab.classList.toggle('hidden', !show);
    if (show) visibleCount++;
  }
  toolsEmpty?.classList.toggle('hidden', visibleCount > 0);
};

resetFilterBtn?.addEventListener('click', () => {
  if (toolSearch) toolSearch.value = '';
  activeCat = 'all';
  catFilters?.querySelectorAll('.chip').forEach((node) => {
    node.classList.toggle('active', (node as HTMLElement).dataset.cat === 'all');
  });
  filterTabs();
});

catFilters?.addEventListener('click', (event) => {
  const chip = (event.target as HTMLElement).closest<HTMLButtonElement>('.chip');
  if (!chip) return;
  activeCat = chip.dataset.cat ?? 'all';
  catFilters.querySelectorAll('.chip').forEach((node) => node.classList.remove('active'));
  chip.classList.add('active');
  filterTabs();
});

if (toolSearch) {
  toolSearch.addEventListener('input', filterTabs);
  toolSearch.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return;
    const first = tabs.find((tab) => !tab.classList.contains('hidden'));
    if (first) {
      event.preventDefault();
      selectTool(first.dataset.tool as Tool);
    }
  });
}

setupMerge();
setupSplit();
setupPages();
setupImagesToPdf();
setupPdfToImages();
setupImageCompressor();
setupRotate();
setupExtract();
setupHeaderFooter();
setupCrop();
setupNup();
setupPdfToText();
setupPdfToLong();
setupOcr();
setupProtect();
setupUnlock();
setupWatermark();
setupSign();
setupEditPdf();
setupComparePdfs();
setupTextToPdf();
setupMetadata();
setupFlatten();
setupRepair();
setupIdCard();
setupPhotoSheet();
setupQrCode();
setupInspector();
setupBlankPages();
setupBooklet();
setupDarkPdf();
setupInvoice();
setupPdfToCsv();
setupCertificates();
setupChapters();
setupLetterhead();
setupMirror();
setupRedact();
setupScanFix();
setupGrayscale();
setupMargin();
setupStamp();
setupToc();
setupCollage();
setupMarkdown();
setupTextDiff();
setupSigClean();
setupTile();
setupWordCount();
setupHtml2Pdf();
setupInterleave();
setupStandardize();
setupBates();
setupLinks();
setupFormFill();
setupAts();
setupImgConvert();
setupImgEditor();
setupExtractImages();
setupCsv2Pdf();
setupReversePdf();
setupPdf2Json();
setupBorderPdf();
setupSepiaPdf();
setupAudioPdf();
setupHighlightPdf();
setupCoverPdf();
setupBatchCount();
setupBatchRename();
setupCropMarks();

// ---------------------------------------------------------------------------
// Paste from the clipboard into the active tool
// ---------------------------------------------------------------------------
document.addEventListener('paste', (event) => {
  const target = event.target as HTMLElement;
  if (target.matches('input, textarea') || target.isContentEditable) return;
  const files: File[] = [];
  for (const item of Array.from(event.clipboardData?.items ?? [])) {
    if (item.kind !== 'file') continue;
    const file = item.getAsFile();
    if (file) files.push(file);
  }
  if (!files.length) return;
  const panel = document.querySelector<HTMLElement>('.tool-panel:not(.hidden)');
  const fileInput = panel?.querySelector<HTMLInputElement>('input[type="file"]');
  if (!fileInput) return;
  event.preventDefault();
  const transfer = new DataTransfer();
  (fileInput.multiple ? files : files.slice(0, 1)).forEach((file) => transfer.items.add(file));
  fileInput.files = transfer.files;
  fileInput.dispatchEvent(new Event('change', { bubbles: true }));
});

if (document.documentElement.dataset.embed && window.self !== window.top) {
  const target = document.querySelector<HTMLElement>('.page.tools-page') ?? document.body;
  let lastHeight = 0;
  const sendHeight = (force = false) => {
    const height = Math.ceil(Math.max(target.getBoundingClientRect().height, target.scrollHeight, document.body.scrollHeight));
    if (height > 0 && (force || height !== lastHeight)) {
      lastHeight = height;
      window.parent.postMessage({ type: 'pdffit-embed-height', height }, location.origin);
    }
  };
  sendHeight(true);
  requestAnimationFrame(() => sendHeight(true));
  const observer = new ResizeObserver(() => sendHeight());
  observer.observe(target);
  observer.observe(document.body);
  window.addEventListener('load', () => sendHeight(true));
  window.addEventListener('hashchange', () => setTimeout(() => sendHeight(true), 40));
  window.addEventListener('message', (event) => {
    if (event.origin === location.origin && (event.data as { type?: string } | null)?.type === 'pdffit-embed-ping') {
      sendHeight(true);
    }
  });
}

// Allow dropping files anywhere on the active tool card (outside the dropzone box).
document.addEventListener('dragover', (event) => {
  const target = event.target as HTMLElement | null;
  if (target?.closest('.tool-panel:not(.hidden)')) {
    event.preventDefault();
  }
});

document.addEventListener('drop', (event) => {
  const target = event.target as HTMLElement | null;
  if (!target || target.closest('.tool-drop')) return;
  const panel = target.closest<HTMLElement>('.tool-panel:not(.hidden)');
  if (!panel) return;
  const files = event.dataTransfer?.files;
  if (!files?.length) return;
  const input = panel.querySelector<HTMLInputElement>('input[type="file"]');
  if (!input) return;
  event.preventDefault();
  const transfer = new DataTransfer();
  for (const file of Array.from(files)) {
    transfer.items.add(file);
    if (!input.multiple) break;
  }
  input.files = transfer.files;
  input.dispatchEvent(new Event('change', { bubbles: true }));
});

// 1-Click Workflow Recipes
const wfInput = document.getElementById('wf-file-input') as HTMLInputElement | null;
const wfSafeBtn = document.getElementById('wf-safe-contract');
const wfScanBtn = document.getElementById('wf-clean-scan');
const wfGovtBtn = document.getElementById('wf-govt-form');
let activeWorkflow: 'safe' | 'scan' | null = null;

wfGovtBtn?.addEventListener('click', () => {
  selectTool('compress');
  showToast('Compressor ready — choose 200 KB or an Exam Preset');
});
wfSafeBtn?.addEventListener('click', () => {
  activeWorkflow = 'safe';
  wfInput?.click();
});
wfScanBtn?.addEventListener('click', () => {
  activeWorkflow = 'scan';
  wfInput?.click();
});

wfInput?.addEventListener('change', () => {
  const file = wfInput.files?.[0];
  wfInput.value = '';
  const mode = activeWorkflow;
  activeWorkflow = null;
  if (!file || !mode) return;
  const invalid = validatePdfFile(file);
  if (invalid) {
    showToast(invalid);
    return;
  }
  void (async () => {
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      if (mode === 'safe') {
        showToast('Flattening & wiping metadata…');
        const doc = await loadPdf(bytes);
        try {
          doc.getForm().flatten();
        } catch {
          // No AcroForm fields.
        }
        doc.setTitle('');
        doc.setAuthor('');
        doc.setSubject('');
        doc.setKeywords([]);
        doc.setCreator('');
        doc.setProducer('');
        const out = await doc.save();
        downloadBlob(pdfBlob(out), `${baseName(file.name)}-safe.pdf`);
      } else {
        showToast('Cleaning scanned pages…');
        const pdfjs = await getPdfjs();
        const { PDFDocument } = await getPdfLib();
        const src = await pdfjs.getDocument({ data: bytes.slice() }).promise;
        const outDoc = await PDFDocument.create();
        const scale = 150 / 72;
        for (let i = 1; i <= src.numPages; i++) {
          const page = await src.getPage(i);
          const vp = page.getViewport({ scale });
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(16, Math.round(vp.width));
          canvas.height = Math.max(16, Math.round(vp.height));
          const ctx = canvas.getContext('2d', { alpha: false });
          if (!ctx) continue;
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          await page.render({ canvasContext: ctx, viewport: vp, canvas }).promise;
          const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const d = imgData.data;
          for (let p = 0; p < d.length; p += 4) {
            const lum = 0.299 * d[p] + 0.587 * d[p + 1] + 0.114 * d[p + 2];
            if (lum > 178) {
              d[p] = 255;
              d[p + 1] = 255;
              d[p + 2] = 255;
            } else {
              d[p] = Math.min(255, Math.max(0, Math.round((d[p] - 115) * 1.35 + 100)));
              d[p + 1] = Math.min(255, Math.max(0, Math.round((d[p + 1] - 115) * 1.35 + 100)));
              d[p + 2] = Math.min(255, Math.max(0, Math.round((d[p + 2] - 115) * 1.35 + 100)));
            }
          }
          ctx.putImageData(imgData, 0, 0);
          const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.9));
          if (!blob) continue;
          const jpg = await outDoc.embedJpg(new Uint8Array(await blob.arrayBuffer()));
          const origVp = page.getViewport({ scale: 1 });
          const newPage = outDoc.addPage([origVp.width, origVp.height]);
          newPage.drawImage(jpg, { x: 0, y: 0, width: origVp.width, height: origVp.height });
        }
        await src.cleanup();
        const out = new Uint8Array(await outDoc.save());
        downloadBlob(pdfBlob(out), `${baseName(file.name)}-clean-scan.pdf`);
      }
    } catch {
      showToast('Could not process this PDF.');
    }
  })();
});
