export type LangCode = 'en' | 'hi' | 'es' | 'fr' | 'de' | 'pt' | 'ar' | 'zh';

export interface LanguageMeta {
  code: LangCode;
  label: string;
  dir: 'ltr' | 'rtl';
}

export const LANGUAGES: LanguageMeta[] = [
  { code: 'en', label: 'English', dir: 'ltr' },
  { code: 'hi', label: 'हिन्दी', dir: 'ltr' },
  { code: 'es', label: 'Español', dir: 'ltr' },
  { code: 'fr', label: 'Français', dir: 'ltr' },
  { code: 'de', label: 'Deutsch', dir: 'ltr' },
  { code: 'pt', label: 'Português', dir: 'ltr' },
  { code: 'ar', label: 'العربية', dir: 'rtl' },
  { code: 'zh', label: '中文', dir: 'ltr' },
];

type Dict = Record<string, string>;

const en: Dict = {
  'meta.home.title': 'PDFFit — Free Online PDF Compressor | Reduce PDF File Size',
  'meta.home.description':
    'PDFFit compresses PDFs to an exact target size, entirely in your browser. No uploads, no accounts.',
  'meta.about.title': 'About — PDFFit',
  'meta.privacy.title': 'Privacy — PDFFit',
  'meta.faq.title': 'PDF Compressor FAQ — PDFFit',

  'nav.label': 'Main navigation',
  'nav.home': 'Home',
  'nav.about': 'About',
  'nav.privacy': 'Privacy',
  'nav.faq': 'FAQ',
  'nav.brand': 'PDFFit home',
  'nav.menu': 'Menu',

  'privacy.badge': 'Files never leave your device',
  'lang.label': 'Language',
  'theme.toDark': 'Switch to dark mode',
  'theme.toLight': 'Switch to light mode',

  'hero.eyebrow': 'Browser-side PDF compression',
  'hero.title': 'Make any PDF <span class="accent">fit.</span>',
  'hero.lede':
    'Hit an exact size limit without uploading a thing. PDFFit rebuilds your document in your browser and tells you honestly what changed.',
  'drop.aria': 'Upload a PDF file',
  'drop.title': 'Drop a PDF here',
  'drop.sub': 'or <span class="link">browse files</span> · up to 100 MB',
  'points.aria': 'Highlights',
  'points.target': 'Target an exact size',
  'points.local': '100% local processing',
  'points.preview': 'Preview before you download',

  'workspace.aria': 'Compress your PDF',
  'workspace.newFile': 'New file',
  'workspace.title': 'Compress',
  'file.remove': 'Remove file',
  'file.defaultName': 'document.pdf',
  'file.defaultSub': '0 KB · 0 pages',
  'file.sub': '{size} · {pages}',
  'file.reading': '{size} · reading…',
  'pages.one': '1 page',
  'pages.other': '{count} pages',

  'target.label': 'Target size',
  'target.hint': 'Aim for an exact limit',
  'target.aria': 'Target size',
  'target.custom': 'Custom',
  'target.customAria': 'Custom target size',
  'target.unitAria': 'Custom size unit',

  'levels.heading': 'or choose a level',
  'levels.aria': 'Compression level',
  'level.light.name': 'Light',
  'level.light.tag': 'Text-safe',
  'level.light.desc': 'Cleans structure and metadata. Keeps text selectable.',
  'level.balanced.name': 'Balanced',
  'level.balanced.tag': 'Recommended',
  'level.balanced.desc': 'Sharp pages at a practical resolution.',
  'level.strong.name': 'Strong',
  'level.strong.desc': 'Smaller files, softer fine detail.',
  'level.extreme.name': 'Extreme',
  'level.extreme.desc': 'Smallest output. Best for email and archiving.',

  'note.target': 'Smart mode searches resolution and quality until your PDF fits {size}.',
  'note.invalidTarget': 'Enter a target size greater than 0.',
  'note.light': 'Light cleans up structure only. Text stays selectable.',
  'note.balanced': 'Balanced re-renders pages at 150 DPI, then keeps whichever result is smaller.',
  'note.strong': 'Strong re-renders pages at 110 DPI for a smaller file.',
  'note.extreme': 'Extreme re-renders pages at 72 DPI. Best for size limits, not for fine print.',

  'btn.compress': 'Compress PDF',
  'btn.compressing': 'Compressing…',
  'btn.download': 'Download PDF',
  'btn.again': 'Compress another',

  'progress.preparing': 'Preparing…',
  'progress.optimize': 'Optimizing document structure…',
  'progress.alreadyFits': 'This PDF already fits your target.',
  'progress.noSavings': 'No structural savings were found.',
  'progress.losslessTarget': 'Target reached without rasterizing.',
  'progress.search': 'Searching · {dpi} DPI · quality {quality}% · page {page}/{total}',
  'progress.level': '{level} · {dpi} DPI',
  'progress.reading': 'Reading file',
  'progress.trying': 'Trying {dpi} DPI / quality {quality}%',
  'progress.rendering': 'Rendering page {page}/{total}',
  'progress.final': 'Final check',
  'progress.targetReached': 'Target reached.',
  'progress.done': 'Done.',

  'result.complete': 'Compression complete',
  'result.before': 'Before',
  'result.after': 'After',
  'result.saved': 'Saved {percent}% · {size} less',
  'result.noReduction': 'No size reduction',
  'result.targetMissed': 'Target not reached',
  'quality.high': 'High quality',
  'quality.good': 'Good quality',
  'quality.fair': 'Fair quality',
  'quality.low': 'Low quality',
  'quality.unchanged': 'Unchanged',
  'quality.text': 'Text-preserving',
  'quality.lossless':
    'Structure and metadata were cleaned up. Text stays sharp and selectable.',
  'quality.raster':
    'Pages were re-rendered at {dpi} DPI with JPEG quality {quality}%. Text, links and form fields are flattened into the page image and are no longer selectable.',
  'quality.noneFits': 'This file already fits your target, so it was left untouched.',
  'quality.none': 'No smaller version was found. Your original file is unchanged.',
  'progress.recompress': 'Recompressing images without flattening pages…',
  'quality.recompressed':
    'Images were recompressed and unused data was removed. Pages were not flattened, so text, links and form fields are unchanged.',
  'quality.intact': 'Pages intact',
  'quality.recompressedNoText':
    'Images were recompressed and unused data was removed. No text layer was found, so nothing was flattened.',
  'quality.suggest': 'Try a larger target, like {size}.',
  'result.smallest': 'Smallest possible: {size}',
  'result.settings': 'Settings: {settings}',
  'result.tryNext': 'Try next: {suggestions}',
  'result.settingRaster': '{dpi} DPI · JPEG quality {quality}%',
  'result.settingLossless': 'structure cleanup',
  'result.settingRecompressed': 'image recompression · JPEG quality {quality}%',
  'result.settingNone': 'no changes',
  'suggest.largerTarget': 'a larger target ({size})',
  'suggest.strongerLevel': 'the {level} level',
  'suggest.grayscale': 'grayscale',
  'btn.downloadSmallest': 'Download smallest version',
  'controls.grayscale': 'Grayscale',
  'quality.targetFits': 'Fits your {size} target. {note}',
  'quality.targetMiss': 'Could not reach {size}. The smallest version is {actual}. {note}',

  'preview.aria': 'Preview version',
  'preview.original': 'Original',
  'preview.compressed': 'Compressed',
  'preview.prev': 'Previous page',
  'preview.next': 'Next page',
  'preview.rendering': 'Rendering page…',
  'preview.failed': 'This page could not be previewed.',
  'preview.canvas': 'PDF page preview',

  'features.private.title': 'Private by default',
  'features.private.desc':
    'Every byte is processed on your machine. Nothing is uploaded, stored, or logged.',
  'features.target.title': 'Target-size search',
  'features.target.desc':
    'PDFFit iterates resolution and quality, measuring real output each pass until your file fits.',
  'features.honest.title': 'Honest reporting',
  'features.honest.desc':
    'See the exact before and after size, the settings used, and what happened to text quality.',

  'home.tools.heading': 'Every PDF tool, in one place',
  'home.tools.lede': 'Compress, merge, split, convert and clean up PDFs — all on your device.',
  'home.compress.title': 'Compress PDF',
  'home.compress.desc': 'Hit an exact target size without uploading your file.',

  'footer.tagline': 'Runs entirely in your browser',
  'footer.mono': 'no uploads / no accounts',

  'error.notPdf': 'That is not a PDF. Choose a file ending in .pdf.',
  'error.empty': 'That PDF is empty.',
  'error.tooLarge': 'That file is {size}. The limit is 100 MB.',
  'error.password': 'This PDF is password-protected. Remove the password, then try again.',
  'error.unreadable': 'This PDF could not be opened. It may be damaged or unsupported.',
  'error.canvas': 'Canvas rendering is not available in this browser.',
  'error.encode': 'The browser could not encode one of the pages.',
  'error.lossless':
    'This PDF could not be optimized structurally. Try one of the raster compression levels instead.',
  'error.unknown': 'Something went wrong while compressing this PDF.',

  'about.eyebrow': 'About',
  'about.heading': 'About PDFFit',
  'about.p1':
    'PDFFit is a free PDF compressor that runs entirely in your browser. It can hit an exact target size, preview the result, and tell you honestly what changed.',
  'about.p2':
    'No file is uploaded to a server. Compression happens on your own device, which keeps private documents private.',
  'about.how': 'How it works',
  'about.step1.title': 'Read',
  'about.step1.desc': 'Your PDF is parsed locally with pdf.js.',
  'about.step2.title': 'Rebuild',
  'about.step2.desc':
    'Pages are re-rendered at a chosen resolution, encoded, and rebuilt into a fresh PDF.',
  'about.step3.title': 'Search',
  'about.step3.desc':
    'Each pass is measured. Resolution and quality are adjusted until your target fits or the smallest version is found.',
  'about.cta': 'Compress a PDF',
  'about.creator.title': 'Creator',
  'about.creator.role': 'Designer & developer',
  'about.creator.bio':
    'I built PDFFit to make everyday PDF work fast, private and free — no uploads, no accounts, no limits.',
  'footer.creator': 'Created by Saif Ahmad',

  'privacy.eyebrow': 'Privacy',
  'privacy.heading': 'Your files stay yours',
  'privacy.p1':
    'Every byte of your PDF is processed in your browser. Files are never uploaded, stored on a server, or logged.',
  'privacy.storage.title': 'What is stored',
  'privacy.storage.desc':
    'Only your theme and language choice are saved, in your browser’s local storage. No accounts, no tracking cookies.',
  'privacy.network.title': 'Network',
  'privacy.network.desc':
    'The app itself is loaded from the web. Your documents are not sent anywhere.',
  'privacy.cta': 'Back to the compressor',

  'faq.eyebrow': 'FAQ',
  'faq.heading': 'Frequently asked questions',
  'faq.q1': 'Is my PDF uploaded anywhere?',
  'faq.a1': 'No. Everything runs in your browser, and your file never leaves your device.',
  'faq.q2': 'Why does compression sometimes remove text?',
  'faq.a2':
    'To shrink image-heavy PDFs, pages are re-rendered as images. Text stays selectable only with lossless compression, which saves less.',
  'faq.q3': 'What does the target size do?',
  'faq.a3':
    'PDFFit measures each attempt and adjusts resolution and quality until the file fits your chosen size.',
  'faq.q4': 'Which files are supported?',
  'faq.a4': 'Standard PDF files up to 100 MB, including password-protected PDFs once you enter the password locally.',
  'faq.q5': 'Is it free?',
  'faq.a5': 'Yes. There are no accounts, uploads, or paid limits.',

  'shortcuts.title': 'Keyboard shortcuts',
  'shortcuts.aria': 'Keyboard shortcuts',
  'shortcuts.open': 'Open a file',
  'shortcuts.compress': 'Compress',
  'shortcuts.download': 'Download result',
  'shortcuts.pages': 'Preview pages',
  'shortcuts.esc': 'Close or start over',
  'shortcuts.help': 'Show shortcuts',
  'shortcuts.hint': 'Press ? anytime',
  'shortcuts.closeAria': 'Close',

  'batch.summary': '{count} files · {size}',
  'batch.downloadAll': 'Download all as ZIP',
  'batch.queued': 'Queued',
  'batch.failed': 'Failed',
  'batch.zipEmpty': 'No compressed files yet.',

  'nav.tools': 'Tools',
  'meta.tools.title': 'PDF Tools: Merge, Split & Manage Pages — PDFFit',
  'tools.eyebrow': 'PDF tools',
  'tools.heading': 'Merge, split and rearrange PDFs.',
  'tools.lede':
    'All your PDF tools in one place. Merge, split, compress, convert, and more — all client-side and private.',
  'tools.tab.compress': 'Compress',
  'tools.tab.merge': 'Merge',
  'tools.tab.split': 'Split',
  'tools.tab.pages': 'Page Manager',
  'tools.tab.img2pdf': 'Images to PDF',
  'tools.tab.pdf2img': 'PDF to Images',
  'tools.tab.imgcompress': 'Image Compressor',
  'tools.drop.pdfs': 'Drop PDFs here or <span class="link">browse files</span>',
  'tools.drop.pdf': 'Drop a PDF here or <span class="link">browse files</span>',
  'tools.drop.images': 'Drop images here or <span class="link">browse files</span>',
  'tools.zip': 'Download all as ZIP',
  'tools.merge.title': 'Merge PDFs',
  'tools.merge.desc': 'Add two or more PDFs, drag to reorder, then merge them into one file.',
  'tools.merge.btn': 'Merge PDFs',
  'tools.merge.download': 'Download merged PDF',
  'tools.split.title': 'Split PDF',
  'tools.split.desc': 'Split by page ranges or into a file every N pages.',
  'tools.split.ranges': 'By page range',
  'tools.split.every': 'Every N pages',
  'tools.split.btn': 'Split PDF',
  'tools.img2pdf.title': 'Images to PDF',
  'tools.img2pdf.desc': 'Turn JPG and PNG images into one PDF. Reorder them, choose a page size and add margins.',
  'tools.img2pdf.pageSize': 'Page size',
  'tools.img2pdf.fit': 'Fit to image',
  'tools.img2pdf.margin': 'Margin (mm)',
  'tools.img2pdf.btn': 'Create PDF',
  'tools.img2pdf.compressHead': 'Compress the result',
  'tools.pdf2img.title': 'PDF to Images',
  'tools.pdf2img.desc': 'Export every page as a JPG or PNG at the resolution you choose.',
  'tools.pdf2img.format': 'Format',
  'tools.pdf2img.dpi': 'Resolution',
  'tools.pdf2img.btn': 'Export images',
  'tools.imgc.title': 'Image Compressor',
  'tools.imgc.desc': 'Shrink JPG, PNG and WebP images to a target size.',
  'tools.imgc.btn': 'Compress images',
  'tools.imgc.original': 'Original',
  'tools.imgc.compressed': 'Compressed',
  'tools.pages.title': 'Page Manager',
  'tools.pages.desc': 'Delete, rotate or reorder pages. Drag thumbnails to move them.',
  'tools.pages.advanced': 'Advanced',
  'tools.pages.clear': 'Clear',
  'tools.pages.save': 'Save PDF',
  'tools.pages.download': 'Download edited PDF',
  'controls.color': 'Color',
  'controls.bw': 'Black & white',
  'controls.threshold': 'Threshold',
  'controls.format': 'Output format',
  'controls.jpg': 'JPG (smallest)',
  'controls.webp': 'WebP',
  'controls.png': 'PNG',
  'info.transparency': 'JPG removes transparency. Use PNG/WebP for logos and signatures.',
  'quality.grayscaleApplied': 'Grayscale conversion was applied.',
  'quality.bwApplied': 'Black & white conversion was applied (threshold {threshold}).',
  'error.invalidPdf': 'This file is not a valid PDF. It may be corrupt or in an unsupported format.',
  'password.title': 'Password required',
  'password.message': 'This PDF is protected. Enter its password to unlock it in your browser.',
  'password.input': 'PDF password',
  'password.unlock': 'Unlock',
  'password.cancel': 'Cancel',
  'password.wrong': 'That password is incorrect. Try again.',
};

const hi: Dict = {
  'meta.home.title': 'PDFFit — हर PDF को फ़िट करो।',
  'meta.home.description':
    'PDFFit आपकी PDF को सटीक साइज़ तक कम्प्रेस करता है, पूरी तरह आपके ब्राउज़र में। कोई अपलोड नहीं, कोई अकाउंट नहीं।',
  'meta.about.title': 'परिचय — PDFFit',
  'meta.privacy.title': 'प्राइवेसी — PDFFit',
  'meta.faq.title': 'सवाल-जवाब — PDFFit',

  'nav.label': 'मुख्य नेविगेशन',
  'nav.home': 'होम',
  'nav.about': 'परिचय',
  'nav.privacy': 'प्राइवेसी',
  'nav.faq': 'सवाल-जवाब',
  'nav.brand': 'PDFFit होम',
  'nav.menu': 'मेन्यू',

  'privacy.badge': 'आपकी फ़ाइलें कभी डिवाइस से बाहर नहीं जातीं',
  'lang.label': 'भाषा',
  'theme.toDark': 'डार्क मोड चालू करें',
  'theme.toLight': 'लाइट मोड चालू करें',

  'hero.eyebrow': 'ब्राउज़र में PDF कम्प्रेशन',
  'hero.title': 'कोई भी PDF <span class="accent">फ़िट</span> करो।',
  'hero.lede':
    'कुछ अपलोड किए बिना सटीक साइज़ लिमिट हासिल करो। PDFFit आपका दस्तावेज़ आपके ब्राउज़र में फिर से बनाता है और ईमानदारी से बताता है कि क्या बदला।',
  'drop.aria': 'PDF फ़ाइल अपलोड करें',
  'drop.title': 'PDF यहाँ छोड़ो',
  'drop.sub': 'या <span class="link">फ़ाइलें चुनो</span> · 100 MB तक',
  'points.aria': 'खास बातें',
  'points.target': 'सटीक साइज़ का लक्ष्य',
  'points.local': '100% लोकल प्रोसेसिंग',
  'points.preview': 'डाउनलोड से पहले प्रीव्यू',

  'workspace.aria': 'अपनी PDF कम्प्रेस करें',
  'workspace.newFile': 'नई फ़ाइल',
  'workspace.title': 'कम्प्रेस',
  'file.remove': 'फ़ाइल हटाएँ',
  'file.defaultName': 'document.pdf',
  'file.defaultSub': '0 KB · 0 पेज',
  'file.sub': '{size} · {pages}',
  'file.reading': '{size} · पढ़ा जा रहा है…',
  'pages.one': '1 पेज',
  'pages.other': '{count} पेज',

  'target.label': 'लक्ष्य साइज़',
  'target.hint': 'सटीक लिमिट का लक्ष्य',
  'target.aria': 'लक्ष्य साइज़',
  'target.custom': 'कस्टम',
  'target.customAria': 'कस्टम लक्ष्य साइज़',
  'target.unitAria': 'कस्टम साइज़ यूनिट',

  'levels.heading': 'या कोई लेवल चुनो',
  'levels.aria': 'कम्प्रेशन लेवल',
  'level.light.name': 'हल्का',
  'level.light.tag': 'टेक्स्ट सुरक्षित',
  'level.light.desc': 'स्ट्रक्चर और मेटाडेटा साफ़ करता है। टेक्स्ट चुना जा सकता रहता है।',
  'level.balanced.name': 'संतुलित',
  'level.balanced.tag': 'सुझाया गया',
  'level.balanced.desc': 'व्यावहारिक रिज़ॉल्यूशन पर साफ़ पेज।',
  'level.strong.name': 'तेज़',
  'level.strong.desc': 'छोटी फ़ाइलें, थोड़ी नरम बारीकियाँ।',
  'level.extreme.name': 'अत्यधिक',
  'level.extreme.desc': 'सबसे छोटा आउटपुट। ईमेल और आर्काइव के लिए बेहतरीन।',

  'note.target':
    'स्मार्ट मोड रिज़ॉल्यूशन और क्वालिटी खोजता है जब तक आपकी PDF {size} में फ़िट न हो जाए।',
  'note.invalidTarget': '0 से बड़ा लक्ष्य साइज़ दर्ज करें।',
  'note.light': 'हल्का लेवल सिर्फ़ स्ट्रक्चर साफ़ करता है। टेक्स्ट चुना जा सकता रहता है।',
  'note.balanced':
    'संतुलित लेवल पेजों को 150 DPI पर फिर से बनाता है, फिर जो परिणाम छोटा हो वही रखता है।',
  'note.strong': 'तेज़ लेवल पेजों को 110 DPI पर फिर से बनाता है ताकि फ़ाइल छोटी हो।',
  'note.extreme':
    'अत्यधिक लेवल पेजों को 72 DPI पर फिर से बनाता है। साइज़ लिमिट के लिए ठीक, बारीक छपाई के लिए नहीं।',

  'btn.compress': 'PDF कम्प्रेस करें',
  'btn.compressing': 'कम्प्रेस हो रहा है…',
  'btn.download': 'PDF डाउनलोड करें',
  'btn.again': 'एक और कम्प्रेस करें',

  'progress.preparing': 'तैयार हो रहा है…',
  'progress.optimize': 'दस्तावेज़ का स्ट्रक्चर सुधारा जा रहा है…',
  'progress.alreadyFits': 'यह PDF पहले से आपके लक्ष्य में फ़िट है।',
  'progress.noSavings': 'स्ट्रक्चर में कोई बचत नहीं मिली।',
  'progress.losslessTarget': 'रास्टर किए बिना लक्ष्य पूरा हुआ।',
  'progress.search': 'खोज रहे हैं · {dpi} DPI · क्वालिटी {quality}% · पेज {page}/{total}',
  'progress.level': '{level} · {dpi} DPI',
  'progress.reading': 'फ़ाइल पढ़ी जा रही है',
  'progress.trying': '{dpi} DPI / क्वालिटी {quality}% आज़मा रहे हैं',
  'progress.rendering': 'पेज {page}/{total} बन रहा है',
  'progress.final': 'अंतिम जाँच',
  'btn.cancel': 'रद्द करें',
  'progress.targetReached': 'लक्ष्य पूरा हुआ।',
  'progress.done': 'हो गया।',

  'result.complete': 'कम्प्रेशन पूरा',
  'result.before': 'पहले',
  'result.after': 'अब',
  'result.saved': '{percent}% बचा · {size} कम',
  'result.noReduction': 'कोई आकार कमी नहीं',
  'result.targetMissed': 'लक्ष्य तक नहीं पहुँचे',
  'quality.high': 'अच्छी क्वालिटी',
  'quality.good': 'ठीक क्वालिटी',
  'quality.fair': 'सामान्य क्वालिटी',
  'quality.low': 'कम क्वालिटी',
  'quality.unchanged': 'अपरिवर्तित',
  'quality.text': 'टेक्स्ट सुरक्षित',
  'quality.lossless':
    'स्ट्रक्चर और मेटाडेटा साफ़ किया गया। टेक्स्ट तेज़ और चुने जाने योग्य रहता है।',
  'quality.raster':
    'पेज {dpi} DPI पर फिर से बनाए गए, JPEG क्वालिटी {quality}%। टेक्स्ट, लिंक और फ़ॉर्म फ़ील्ड पेज इमेज में मिला दिए गए हैं और अब चुने नहीं जा सकते।',
  'quality.noneFits': 'यह फ़ाइल पहले से लक्ष्य में है, इसलिए इसे बदला नहीं गया।',
  'quality.none': 'कोई छोटा वर्ज़न नहीं मिला। आपकी मूल फ़ाइल वैसी ही है।',
  'progress.recompress': 'पेज फ्लैट किए बिना इमेज फिर से कम्प्रेस की जा रही हैं…',
  'quality.recompressed':
    'इमेज फिर से कम्प्रेस की गईं और बेकार डेटा हटाया गया। पेज फ्लैट नहीं किए गए, इसलिए टेक्स्ट, लिंक और फ़ॉर्म फ़ील्ड वैसे ही हैं।',
  'quality.intact': 'पेज वैसे ही',
  'quality.recompressedNoText':
    'इमेज फिर से कम्प्रेस की गईं और बेकार डेटा हटाया गया। कोई टेक्स्ट लेयर नहीं मिली, इसलिए कुछ भी फ्लैट नहीं किया गया।',
  'quality.suggest': 'बड़ा लक्ष्य आज़माएँ, जैसे {size}।',
  'result.smallest': 'सबसे छोटा संभव: {size}',
  'result.settings': 'सेटिंग्स: {settings}',
  'result.tryNext': 'अगला कदम: {suggestions}',
  'result.settingRaster': '{dpi} DPI · JPEG क्वालिटी {quality}%',
  'result.settingLossless': 'स्ट्रक्चर सफ़ाई',
  'result.settingRecompressed': 'इमेज फिर से कम्प्रेशन · JPEG क्वालिटी {quality}%',
  'result.settingNone': 'कोई बदलाव नहीं',
  'suggest.largerTarget': 'बड़ा लक्ष्य ({size})',
  'suggest.strongerLevel': '{level} लेवल',
  'suggest.grayscale': 'ग्रेस्केल',
  'btn.downloadSmallest': 'सबसे छोटा वर्ज़न डाउनलोड करें',
  'controls.grayscale': 'ग्रेस्केल',
  'quality.targetFits': 'आपके {size} लक्ष्य में फ़िट। {note}',
  'quality.targetMiss': '{size} तक नहीं पहुँच सके। सबसे छोटा वर्ज़न {actual} है। {note}',

  'preview.aria': 'प्रीव्यू वर्ज़न',
  'preview.original': 'मूल',
  'preview.compressed': 'कम्प्रेस्ड',
  'preview.prev': 'पिछला पेज',
  'preview.next': 'अगला पेज',
  'preview.rendering': 'पेज बन रहा है…',
  'preview.failed': 'यह पेज प्रीव्यू नहीं हो सका।',
  'preview.canvas': 'PDF पेज प्रीव्यू',

  'features.private.title': 'डिफ़ॉल्ट रूप से निजी',
  'features.private.desc':
    'हर बाइट आपकी मशीन पर प्रोसेस होती है। कुछ भी अपलोड, सेव या लॉग नहीं होता।',
  'features.target.title': 'लक्ष्य साइज़ खोज',
  'features.target.desc':
    'PDFFit रिज़ॉल्यूशन और क्वालिटी बदल-बदल कर असली आउटपुट मापता है जब तक फ़ाइल फ़िट न हो जाए।',
  'features.honest.title': 'ईमानदार रिपोर्टिंग',
  'features.honest.desc':
    'पहले और बाद का सटीक साइज़, इस्तेमाल हुई सेटिंग्स और टेक्स्ट क्वालिटी का हाल देखें।',

  'home.tools.heading': 'हर PDF टूल, एक ही जगह',
  'home.tools.lede': 'PDF कंप्रेस, मर्ज, स्प्लिट, कन्वर्ट और साफ़ करें — सब कुछ आपके डिवाइस पर।',
  'home.compress.title': 'PDF कंप्रेस करें',
  'home.compress.desc': 'फ़ाइल अपलोड किए बिना सटीक टारगेट साइज़ पाएँ।',

  'footer.tagline': 'पूरी तरह आपके ब्राउज़र में चलता है',
  'footer.mono': 'कोई अपलोड नहीं / कोई अकाउंट नहीं',

  'error.notPdf': 'यह PDF नहीं है। .pdf में खत्म होने वाली फ़ाइल चुनें।',
  'error.empty': 'यह PDF खाली है।',
  'error.tooLarge': 'यह फ़ाइल {size} है। लिमिट 100 MB है।',
  'error.password': 'यह PDF पासवर्ड से सुरक्षित है। पासवर्ड हटाकर फिर कोशिश करें।',
  'error.unreadable': 'यह PDF खुल नहीं सकी। हो सकता है यह खराब या असमर्थित हो।',
  'error.canvas': 'इस ब्राउज़र में कैनवास रेंडरिंग उपलब्ध नहीं है।',
  'error.encode': 'ब्राउज़र किसी पेज को एनकोड नहीं कर सका।',
  'error.lossless': 'इस PDF का स्ट्रक्चर सुधारा नहीं जा सका। रास्टर कम्प्रेशन लेवल आज़माएँ।',
  'error.unknown': 'इस PDF को कम्प्रेस करते समय कुछ गड़बड़ हुई।',

  'about.eyebrow': 'परिचय',
  'about.heading': 'PDFFit के बारे में',
  'about.p1':
    'PDFFit एक मुफ़्त PDF कम्प्रेसर है जो पूरी तरह आपके ब्राउज़र में चलता है। यह सटीक लक्ष्य साइज़ तक पहुँच सकता है, नतीजा दिखा सकता है, और ईमानदारी से बता सकता है कि क्या बदला।',
  'about.p2':
    'कोई फ़ाइल सर्वर पर अपलोड नहीं होती। कम्प्रेशन आपके ही डिवाइस पर होता है, जिससे निजी दस्तावेज़ निजी रहते हैं।',
  'about.how': 'यह कैसे काम करता है',
  'about.step1.title': 'पढ़ना',
  'about.step1.desc': 'आपकी PDF स्थानीय रूप से pdf.js से पढ़ी जाती है।',
  'about.step2.title': 'फिर से बनाना',
  'about.step2.desc':
    'पेज चुनी हुई रिज़ॉल्यूशन पर फिर बनते हैं, एनकोड होते हैं और नई PDF में जुड़ते हैं।',
  'about.step3.title': 'खोजना',
  'about.step3.desc':
    'हर प्रयास मापा जाता है। रिज़ॉल्यूशन और क्वालिटी तब तक बदली जाती है जब तक लक्ष्य पूरा हो या सबसे छोटा वर्ज़न मिल जाए।',
  'about.cta': 'PDF कम्प्रेस करें',
  'about.creator.title': 'निर्माता',
  'about.creator.role': 'डिज़ाइनर और डेवलपर',
  'about.creator.bio':
    'मैंने PDFFit बनाया ताकि रोज़मर्रा का PDF काम तेज़, निजी और मुफ़्त हो — कोई अपलोड नहीं, कोई अकाउंट नहीं, कोई सीमा नहीं।',
  'footer.creator': 'Saif Ahmad द्वारा बनाया गया',

  'privacy.eyebrow': 'प्राइवेसी',
  'privacy.heading': 'आपकी फ़ाइलें आपकी ही रहती हैं',
  'privacy.p1':
    'आपकी PDF का हर बाइट आपके ब्राउज़र में प्रोसेस होता है। फ़ाइलें कभी अपलोड, सर्वर पर सेव या लॉग नहीं होतीं।',
  'privacy.storage.title': 'क्या सेव होता है',
  'privacy.storage.desc':
    'सिर्फ़ आपकी थीम और भाषा की पसंद ब्राउज़र के लोकल स्टोरेज में सेव होती है। कोई अकाउंट नहीं, कोई ट्रैकिंग कुकी नहीं।',
  'privacy.network.title': 'नेटवर्क',
  'privacy.network.desc': 'ऐप खुद वेब से लोड होता है। आपके दस्तावेज़ कहीं नहीं भेजे जाते।',
  'privacy.cta': 'कम्प्रेसर पर वापस जाएँ',

  'faq.eyebrow': 'सवाल-जवाब',
  'faq.heading': 'अक्सर पूछे जाने वाले सवाल',
  'faq.q1': 'क्या मेरी PDF कहीं अपलोड होती है?',
  'faq.a1': 'नहीं। सब कुछ आपके ब्राउज़र में चलता है और फ़ाइल आपका डिवाइस नहीं छोड़ती।',
  'faq.q2': 'कम्प्रेशन से टेक्स्ट कभी-कभी क्यों हट जाता है?',
  'faq.a2':
    'इमेज वाली भारी PDF छोटी करने के लिए पेज इमेज के रूप में फिर बनाए जाते हैं। टेक्स्ट सिर्फ़ लॉसलेस कम्प्रेशन में चुना जा सकता रहता है, जो कम बचाता है।',
  'faq.q3': 'लक्ष्य साइज़ क्या करता है?',
  'faq.a3':
    'PDFFit हर कोशिश मापता है और रिज़ॉल्यूशन व क्वालिटी तब तक बदलता है जब तक फ़ाइल आपके चुने साइज़ में न आ जाए।',
  'faq.q4': 'कौन सी फ़ाइलें समर्थित हैं?',
  'faq.a4': '100 MB तक की सामान्य PDF फ़ाइलें। पासवर्ड वाली PDF पहले अनलॉक करनी होंगी।',
  'faq.q5': 'क्या यह मुफ़्त है?',
  'faq.a5': 'हाँ। कोई अकाउंट, अपलोड या पैसे की लिमिट नहीं।',

  'shortcuts.title': 'कीबोर्ड शॉर्टकट',
  'shortcuts.aria': 'कीबोर्ड शॉर्टकट',
  'shortcuts.open': 'फ़ाइल खोलें',
  'shortcuts.compress': 'कम्प्रेस करें',
  'shortcuts.download': 'नतीजा डाउनलोड करें',
  'shortcuts.pages': 'पेज देखें',
  'shortcuts.esc': 'बंद करें या नई शुरुआत',
  'shortcuts.help': 'शॉर्टकट दिखाएँ',
  'shortcuts.hint': 'कभी भी ? दबाएँ',
  'shortcuts.closeAria': 'बंद करें',

  'batch.summary': '{count} फ़ाइलें · {size}',
  'batch.downloadAll': 'सब ZIP में डाउनलोड करें',
  'batch.queued': 'कतार में',
  'batch.failed': 'विफल',
  'batch.zipEmpty': 'अभी कोई कम्प्रेस्ड फ़ाइल नहीं।',

  'nav.tools': 'टूल्स',
  'tools.tab.compress': 'कंप्रेस',
  'tools.tab.merge': 'मर्ज',
  'tools.tab.split': 'स्प्लिट',
  'tools.tab.pages': 'पेज मैनेजर',
  'tools.tab.img2pdf': 'इमेज से PDF',
  'tools.tab.pdf2img': 'PDF से इमेज',
  'tools.tab.imgcompress': 'इमेज कम्प्रेसर',
  'tools.drop.pdfs': 'यहाँ PDF छोड़ें या <span class="link">फ़ाइलें चुनें</span>',
  'tools.drop.pdf': 'यहाँ PDF छोड़ें या <span class="link">फ़ाइल चुनें</span>',
  'tools.drop.images': 'यहाँ इमेज छोड़ें या <span class="link">फ़ाइलें चुनें</span>',
  'tools.zip': 'ZIP के रूप में डाउनलोड करें',
  'tools.merge.title': 'PDF मर्ज करें',
  'tools.merge.desc': 'दो या अधिक PDF जोड़ें, क्रम बदलने के लिए खींचें, फिर एक फ़ाइल में मर्ज करें।',
  'tools.merge.btn': 'PDF मर्ज करें',
  'tools.merge.download': 'मर्ज किया हुआ PDF डाउनलोड करें',
  'tools.split.title': 'PDF स्प्लिट करें',
  'tools.split.desc': 'पेज रेंज के अनुसार या हर N पेज पर अलग फ़ाइल बनाएँ।',
  'tools.split.ranges': 'पेज रेंज से',
  'tools.split.every': 'हर N पेज',
  'tools.split.btn': 'PDF स्प्लिट करें',
  'tools.img2pdf.title': 'इमेज से PDF',
  'tools.img2pdf.desc': 'JPG और PNG इमेज को एक PDF में बदलें। क्रम बदलें, पेज साइज और मार्जिन चुनें।',
  'tools.img2pdf.pageSize': 'पेज साइज',
  'tools.img2pdf.fit': 'इमेज के अनुसार',
  'tools.img2pdf.margin': 'मार्जिन (mm)',
  'tools.img2pdf.btn': 'PDF बनाएँ',
  'tools.img2pdf.compressHead': 'रिज़ल्ट कंप्रेस करें',
  'tools.pdf2img.title': 'PDF से इमेज',
  'tools.pdf2img.desc': 'चुने गए रिज़ॉल्यूशन पर हर पेज को JPG या PNG में एक्सपोर्ट करें।',
  'tools.pdf2img.format': 'फ़ॉर्मेट',
  'tools.pdf2img.dpi': 'रिज़ॉल्यूशन',
  'tools.pdf2img.btn': 'इमेज एक्सपोर्ट करें',
  'tools.imgc.title': 'इमेज कंप्रेसर',
  'tools.imgc.desc': 'JPG, PNG और WebP इमेज को टारगेट साइज तक छोटा करें।',
  'tools.imgc.btn': 'इमेज कंप्रेस करें',
  'tools.imgc.original': 'ओरिजिनल',
  'tools.imgc.compressed': 'कंप्रेस्ड',
  'tools.pages.title': 'पेज मैनेजर',
  'tools.pages.desc': 'पेज हटाएँ, घुमाएँ या क्रम बदलें। बदलने के लिए थंबनेल खींचें।',
  'tools.pages.advanced': 'एडवांस्ड',
  'tools.pages.clear': 'साफ़ करें',
  'tools.pages.save': 'PDF सेव करें',
  'tools.pages.download': 'एडिट किया हुआ PDF डाउनलोड करें',
  'controls.color': 'रंग',
  'controls.bw': 'ब्लैक एंड व्हाइट',
  'controls.threshold': 'थ्रेशोल्ड',
  'quality.grayscaleApplied': 'ग्रेस्केल कन्वर्ज़न लागू किया गया।',
  'quality.bwApplied': 'ब्लैक एंड व्हाइट कन्वर्ज़न लागू किया गया (थ्रेशोल्ड {threshold})।',
  'error.invalidPdf': 'यह मान्य PDF नहीं है। हो सकता है यह खराब या असमर्थित फ़ॉर्मैट में हो।',
  'password.title': 'पासवर्ड चाहिए',
  'password.message': 'यह PDF सुरक्षित है। इसे ब्राउज़र में खोलने के लिए पासवर्ड दर्ज करें।',
  'password.input': 'PDF पासवर्ड',
  'password.unlock': 'अनलॉक करें',
  'password.cancel': 'रद्द करें',
  'password.wrong': 'पासवर्ड गलत है। फिर कोशिश करें।',
};

const es: Dict = {
  'meta.home.title': 'PDFFit — Haz que cualquier PDF encaje.',
  'meta.home.description':
    'PDFFit comprime PDF al tamaño exacto que necesitas, todo en tu navegador. Sin subir archivos, sin cuentas.',
  'meta.about.title': 'Acerca de — PDFFit',
  'meta.privacy.title': 'Privacidad — PDFFit',
  'meta.faq.title': 'Preguntas frecuentes — PDFFit',

  'nav.label': 'Navegación principal',
  'nav.home': 'Inicio',
  'nav.about': 'Acerca de',
  'nav.privacy': 'Privacidad',
  'nav.faq': 'FAQ',
  'nav.brand': 'Inicio de PDFFit',
  'nav.menu': 'Menú',

  'privacy.badge': 'Tus archivos nunca salen de tu dispositivo',
  'lang.label': 'Idioma',
  'theme.toDark': 'Activar modo oscuro',
  'theme.toLight': 'Activar modo claro',

  'hero.eyebrow': 'Compresión de PDF en el navegador',
  'hero.title': 'Haz que cualquier PDF <span class="accent">encaje.</span>',
  'hero.lede':
    'Alcanza un límite exacto sin subir nada. PDFFit reconstruye tu documento en tu navegador y te dice con honestidad qué cambió.',
  'drop.aria': 'Subir un archivo PDF',
  'drop.title': 'Suelta un PDF aquí',
  'drop.sub': 'o <span class="link">elige archivos</span> · hasta 100 MB',
  'points.aria': 'Puntos destacados',
  'points.target': 'Apunta a un tamaño exacto',
  'points.local': 'Procesamiento 100% local',
  'points.preview': 'Vista previa antes de descargar',

  'workspace.aria': 'Comprime tu PDF',
  'workspace.newFile': 'Nuevo archivo',
  'workspace.title': 'Comprimir',
  'file.remove': 'Quitar archivo',
  'file.defaultName': 'documento.pdf',
  'file.defaultSub': '0 KB · 0 páginas',
  'file.sub': '{size} · {pages}',
  'file.reading': '{size} · leyendo…',
  'pages.one': '1 página',
  'pages.other': '{count} páginas',

  'target.label': 'Tamaño objetivo',
  'target.hint': 'Busca un límite exacto',
  'target.aria': 'Tamaño objetivo',
  'target.custom': 'Personalizado',
  'target.customAria': 'Tamaño objetivo personalizado',
  'target.unitAria': 'Unidad de tamaño personalizada',

  'levels.heading': 'o elige un nivel',
  'levels.aria': 'Nivel de compresión',
  'level.light.name': 'Ligera',
  'level.light.tag': 'Texto seguro',
  'level.light.desc': 'Limpia la estructura y los metadatos. Mantiene el texto seleccionable.',
  'level.balanced.name': 'Equilibrada',
  'level.balanced.tag': 'Recomendada',
  'level.balanced.desc': 'Páginas nítidas con una resolución práctica.',
  'level.strong.name': 'Fuerte',
  'level.strong.desc': 'Archivos más pequeños, detalles finos más suaves.',
  'level.extreme.name': 'Extrema',
  'level.extreme.desc': 'La salida más pequeña. Ideal para correo y archivo.',

  'note.target':
    'El modo inteligente busca resolución y calidad hasta que tu PDF cabe en {size}.',
  'note.invalidTarget': 'Introduce un tamaño objetivo mayor que 0.',
  'note.light': 'El nivel ligero solo limpia la estructura. El texto sigue seleccionable.',
  'note.balanced':
    'El nivel equilibrado vuelve a renderizar a 150 DPI y conserva el resultado más pequeño.',
  'note.strong': 'El nivel fuerte vuelve a renderizar a 110 DPI para un archivo más pequeño.',
  'note.extreme':
    'El nivel extremo vuelve a renderizar a 72 DPI. Ideal para límites de tamaño, no para letra fina.',

  'btn.compress': 'Comprimir PDF',
  'btn.compressing': 'Comprimiendo…',
  'btn.download': 'Descargar PDF',
  'btn.again': 'Comprimir otro',

  'progress.preparing': 'Preparando…',
  'progress.optimize': 'Optimizando la estructura del documento…',
  'progress.alreadyFits': 'Este PDF ya cabe en tu objetivo.',
  'progress.noSavings': 'No se encontraron ahorros estructurales.',
  'progress.losslessTarget': 'Objetivo alcanzado sin rasterizar.',
  'progress.search': 'Buscando · {dpi} DPI · calidad {quality}% · página {page}/{total}',
  'progress.level': '{level} · {dpi} DPI',
  'progress.reading': 'Leyendo el archivo',
  'progress.trying': 'Probando {dpi} DPI / calidad {quality}%',
  'progress.rendering': 'Renderizando página {page}/{total}',
  'progress.final': 'Comprobación final',
  'progress.targetReached': 'Objetivo alcanzado.',
  'progress.done': 'Listo.',
  'btn.cancel': 'Cancelar',

  'result.complete': 'Compresión completada',
  'result.before': 'Antes',
  'result.after': 'Después',
  'result.saved': 'Ahorrado {percent}% · {size} menos',
  'result.noReduction': 'Sin reducción de tamaño',
  'result.targetMissed': 'Objetivo no alcanzado',
  'quality.high': 'Alta calidad',
  'quality.good': 'Buena calidad',
  'quality.fair': 'Calidad aceptable',
  'quality.low': 'Baja calidad',
  'quality.unchanged': 'Sin cambios',
  'quality.text': 'Texto conservado',
  'quality.lossless':
    'Se limpiaron la estructura y los metadatos. El texto sigue nítido y seleccionable.',
  'quality.raster':
    'Las páginas se volvieron a renderizar a {dpi} DPI con calidad JPEG {quality}%. El texto, los enlaces y los campos se aplanan en la imagen y ya no se pueden seleccionar.',
  'quality.noneFits': 'Este archivo ya cabe en tu objetivo, así que no se tocó.',
  'quality.none': 'No se encontró una versión más pequeña. Tu archivo original no cambió.',
  'progress.recompress': 'Recomprimiendo imágenes sin aplanar páginas…',
  'quality.recompressed':
    'Se recomprimieron las imágenes y se eliminaron datos no usados. Las páginas no se aplanaron, así que el texto, los enlaces y los campos siguen igual.',
  'quality.intact': 'Páginas intactas',
  'quality.recompressedNoText':
    'Se recomprimieron las imágenes y se eliminaron datos no usados. No se encontró capa de texto, así que nada se aplanó.',
  'quality.suggest': 'Prueba un objetivo mayor, como {size}.',
  'result.smallest': 'Mínimo posible: {size}',
  'result.settings': 'Ajustes: {settings}',
  'result.tryNext': 'Prueba ahora: {suggestions}',
  'result.settingRaster': '{dpi} DPI · calidad JPEG {quality}%',
  'result.settingLossless': 'limpieza de estructura',
  'result.settingRecompressed': 'recompresión de imágenes · calidad JPEG {quality}%',
  'result.settingNone': 'sin cambios',
  'suggest.largerTarget': 'un objetivo mayor ({size})',
  'suggest.strongerLevel': 'el nivel {level}',
  'suggest.grayscale': 'escala de grises',
  'btn.downloadSmallest': 'Descargar la versión más pequeña',
  'controls.grayscale': 'Escala de grises',
  'quality.targetFits': 'Cabe en tu objetivo de {size}. {note}',
  'quality.targetMiss': 'No se pudo alcanzar {size}. La versión más pequeña es {actual}. {note}',

  'preview.aria': 'Versión de la vista previa',
  'preview.original': 'Original',
  'preview.compressed': 'Comprimido',
  'preview.prev': 'Página anterior',
  'preview.next': 'Página siguiente',
  'preview.rendering': 'Renderizando página…',
  'preview.failed': 'No se pudo previsualizar esta página.',
  'preview.canvas': 'Vista previa de la página PDF',

  'features.private.title': 'Privado por defecto',
  'features.private.desc':
    'Cada byte se procesa en tu máquina. Nada se sube, se guarda ni se registra.',
  'features.target.title': 'Búsqueda por tamaño objetivo',
  'features.target.desc':
    'PDFFit ajusta resolución y calidad midiendo la salida real en cada intento hasta que tu archivo cabe.',
  'features.honest.title': 'Informes honestos',
  'features.honest.desc':
    'Mira el tamaño exacto antes y después, los ajustes usados y qué pasó con la calidad del texto.',

  'home.tools.heading': 'Todas las herramientas PDF, en un lugar',
  'home.tools.lede': 'Comprime, une, divide, convierte y limpia PDFs, todo en tu dispositivo.',
  'home.compress.title': 'Comprimir PDF',
  'home.compress.desc': 'Alcanza un tamaño exacto sin subir tu archivo.',

  'footer.tagline': 'Funciona por completo en tu navegador',
  'footer.mono': 'sin subidas / sin cuentas',

  'error.notPdf': 'Eso no es un PDF. Elige un archivo que termine en .pdf.',
  'error.empty': 'Ese PDF está vacío.',
  'error.tooLarge': 'Ese archivo pesa {size}. El límite es 100 MB.',
  'error.password':
    'Este PDF está protegido con contraseña. Quita la contraseña e inténtalo de nuevo.',
  'error.unreadable': 'No se pudo abrir este PDF. Puede estar dañado o no ser compatible.',
  'error.canvas': 'El renderizado en canvas no está disponible en este navegador.',
  'error.encode': 'El navegador no pudo codificar una de las páginas.',
  'error.lossless':
    'No se pudo optimizar la estructura de este PDF. Prueba un nivel de compresión con rasterizado.',
  'error.unknown': 'Algo salió mal al comprimir este PDF.',

  'about.eyebrow': 'Acerca de',
  'about.heading': 'Acerca de PDFFit',
  'about.p1':
    'PDFFit es un compresor de PDF gratuito que funciona por completo en tu navegador. Puede alcanzar un tamaño objetivo exacto, previsualizar el resultado y decirte con honestidad qué cambió.',
  'about.p2':
    'Ningún archivo se sube a un servidor. La compresión ocurre en tu propio dispositivo, así los documentos privados siguen siendo privados.',
  'about.how': 'Cómo funciona',
  'about.step1.title': 'Leer',
  'about.step1.desc': 'Tu PDF se analiza localmente con pdf.js.',
  'about.step2.title': 'Reconstruir',
  'about.step2.desc':
    'Las páginas se vuelven a renderizar con la resolución elegida, se codifican y se reconstruyen en un PDF nuevo.',
  'about.step3.title': 'Buscar',
  'about.step3.desc':
    'Cada intento se mide. La resolución y la calidad se ajustan hasta alcanzar tu objetivo o encontrar la versión más pequeña.',
  'about.cta': 'Comprimir un PDF',
  'about.creator.title': 'Creador',
  'about.creator.role': 'Diseñador y desarrollador',
  'about.creator.bio':
    'Creé PDFFit para que el trabajo diario con PDF sea rápido, privado y gratis: sin subidas, sin cuentas y sin límites.',
  'footer.creator': 'Creado por Saif Ahmad',

  'privacy.eyebrow': 'Privacidad',
  'privacy.heading': 'Tus archivos siguen siendo tuyos',
  'privacy.p1':
    'Cada byte de tu PDF se procesa en tu navegador. Los archivos nunca se suben, se guardan en un servidor ni se registran.',
  'privacy.storage.title': 'Qué se guarda',
  'privacy.storage.desc':
    'Solo se guardan tu tema y tu idioma, en el almacenamiento local del navegador. Sin cuentas y sin cookies de seguimiento.',
  'privacy.network.title': 'Red',
  'privacy.network.desc':
    'La aplicación se carga desde la web. Tus documentos no se envían a ningún sitio.',
  'privacy.cta': 'Volver al compresor',

  'faq.eyebrow': 'FAQ',
  'faq.heading': 'Preguntas frecuentes',
  'faq.q1': '¿Se sube mi PDF a algún sitio?',
  'faq.a1': 'No. Todo funciona en tu navegador y tu archivo nunca sale de tu dispositivo.',
  'faq.q2': '¿Por qué la compresión a veces elimina el texto?',
  'faq.a2':
    'Para reducir PDF con muchas imágenes, las páginas se vuelven a renderizar como imágenes. El texto solo sigue seleccionable con compresión sin pérdidas, que ahorra menos.',
  'faq.q3': '¿Qué hace el tamaño objetivo?',
  'faq.a3':
    'PDFFit mide cada intento y ajusta resolución y calidad hasta que el archivo cabe en el tamaño elegido.',
  'faq.q4': '¿Qué archivos son compatibles?',
  'faq.a4':
    'Archivos PDF estándar de hasta 100 MB. Los PDF con contraseña deben desbloquearse primero.',
  'faq.q5': '¿Es gratis?',
  'faq.a5': 'Sí. No hay cuentas, subidas ni límites de pago.',

  'shortcuts.title': 'Atajos de teclado',
  'shortcuts.aria': 'Atajos de teclado',
  'shortcuts.open': 'Abrir un archivo',
  'shortcuts.compress': 'Comprimir',
  'shortcuts.download': 'Descargar resultado',
  'shortcuts.pages': 'Ver páginas',
  'shortcuts.esc': 'Cerrar o empezar de nuevo',
  'shortcuts.help': 'Ver atajos',
  'shortcuts.hint': 'Pulsa ? en cualquier momento',
  'shortcuts.closeAria': 'Cerrar',

  'batch.summary': '{count} archivos · {size}',
  'batch.downloadAll': 'Descargar todo en ZIP',
  'batch.queued': 'En cola',
  'batch.failed': 'Falló',
  'batch.zipEmpty': 'Aún no hay archivos comprimidos.',

  'nav.tools': 'Herramientas',
  'tools.tab.compress': 'Comprimir',
  'tools.tab.merge': 'Unir',
  'tools.tab.split': 'Dividir',
  'tools.tab.pages': 'Páginas',
  'tools.tab.img2pdf': 'Imágenes a PDF',
  'tools.tab.pdf2img': 'PDF a imágenes',
  'tools.tab.imgcompress': 'Compresor de imágenes',
  'controls.color': 'Color',
  'controls.bw': 'Blanco y negro',
  'controls.threshold': 'Umbral',
  'quality.grayscaleApplied': 'Se aplicó conversión a escala de grises.',
  'quality.bwApplied': 'Se aplicó conversión a blanco y negro (umbral {threshold}).',
  'error.invalidPdf': 'Este archivo no es un PDF válido. Puede estar dañado o en un formato no compatible.',
  'password.title': 'Se necesita contraseña',
  'password.message': 'Este PDF está protegido. Introduce su contraseña para desbloquearlo en tu navegador.',
  'password.input': 'Contraseña del PDF',
  'password.unlock': 'Desbloquear',
  'password.cancel': 'Cancelar',
  'password.wrong': 'Esa contraseña es incorrecta. Inténtalo de nuevo.',
};

const fr: Dict = {
  'meta.home.title': 'PDFFit — Faites tenir n’importe quel PDF.',
  'meta.home.description':
    'PDFFit compresse vos PDF à la taille exacte voulue, entièrement dans votre navigateur. Aucun envoi, aucun compte.',
  'meta.about.title': 'À propos — PDFFit',
  'meta.privacy.title': 'Confidentialité — PDFFit',
  'meta.faq.title': 'FAQ — PDFFit',

  'nav.label': 'Navigation principale',
  'nav.home': 'Accueil',
  'nav.about': 'À propos',
  'nav.privacy': 'Confidentialité',
  'nav.faq': 'FAQ',
  'nav.brand': 'Accueil PDFFit',
  'nav.menu': 'Menu',

  'privacy.badge': 'Vos fichiers ne quittent jamais votre appareil',
  'lang.label': 'Langue',
  'theme.toDark': 'Passer en mode sombre',
  'theme.toLight': 'Passer en mode clair',

  'hero.eyebrow': 'Compression PDF dans le navigateur',
  'hero.title': 'Tout PDF peut <span class="accent">tenir.</span>',
  'hero.lede':
    'Atteignez une limite exacte sans rien envoyer. PDFFit reconstruit votre document dans votre navigateur et vous dit honnêtement ce qui a changé.',
  'drop.aria': 'Envoyer un fichier PDF',
  'drop.title': 'Déposez un PDF ici',
  'drop.sub': 'ou <span class="link">parcourir les fichiers</span> · jusqu’à 100 MB',
  'points.aria': 'Points clés',
  'points.target': 'Viser une taille exacte',
  'points.local': 'Traitement 100% local',
  'points.preview': 'Aperçu avant téléchargement',

  'workspace.aria': 'Compresser votre PDF',
  'workspace.newFile': 'Nouveau fichier',
  'workspace.title': 'Compresser',
  'file.remove': 'Retirer le fichier',
  'file.defaultName': 'document.pdf',
  'file.defaultSub': '0 KB · 0 pages',
  'file.sub': '{size} · {pages}',
  'file.reading': '{size} · lecture…',
  'pages.one': '1 page',
  'pages.other': '{count} pages',

  'target.label': 'Taille cible',
  'target.hint': 'Viser une limite exacte',
  'target.aria': 'Taille cible',
  'target.custom': 'Personnalisée',
  'target.customAria': 'Taille cible personnalisée',
  'target.unitAria': 'Unité de taille personnalisée',

  'levels.heading': 'ou choisissez un niveau',
  'levels.aria': 'Niveau de compression',
  'level.light.name': 'Léger',
  'level.light.tag': 'Texte préservé',
  'level.light.desc': 'Nettoie la structure et les métadonnées. Le texte reste sélectionnable.',
  'level.balanced.name': 'Équilibré',
  'level.balanced.tag': 'Recommandé',
  'level.balanced.desc': 'Pages nettes à une résolution pratique.',
  'level.strong.name': 'Fort',
  'level.strong.desc': 'Fichiers plus petits, détails plus doux.',
  'level.extreme.name': 'Extrême',
  'level.extreme.desc': 'Résultat le plus petit. Idéal pour l’e-mail et l’archivage.',

  'note.target':
    'Le mode intelligent cherche la résolution et la qualité jusqu’à ce que votre PDF tienne en {size}.',
  'note.invalidTarget': 'Entrez une taille cible supérieure à 0.',
  'note.light': 'Le niveau léger ne nettoie que la structure. Le texte reste sélectionnable.',
  'note.balanced':
    'Le niveau équilibré recrée les pages à 150 DPI, puis garde le résultat le plus petit.',
  'note.strong': 'Le niveau fort recrée les pages à 110 DPI pour un fichier plus petit.',
  'note.extreme':
    'Le niveau extrême recrée les pages à 72 DPI. Idéal pour les limites de taille, pas pour les petits caractères.',

  'btn.compress': 'Compresser le PDF',
  'btn.compressing': 'Compression…',
  'btn.download': 'Télécharger le PDF',
  'btn.again': 'Compresser un autre',

  'progress.preparing': 'Préparation…',
  'progress.optimize': 'Optimisation de la structure du document…',
  'progress.alreadyFits': 'Ce PDF tient déjà dans votre cible.',
  'progress.noSavings': 'Aucun gain structurel trouvé.',
  'progress.losslessTarget': 'Cible atteinte sans rastérisation.',
  'progress.search': 'Recherche · {dpi} DPI · qualité {quality}% · page {page}/{total}',
  'progress.level': '{level} · {dpi} DPI',
  'progress.reading': 'Lecture du fichier',
  'progress.trying': 'Essai {dpi} DPI / qualité {quality}%',
  'progress.rendering': 'Rendu de la page {page}/{total}',
  'progress.final': 'Vérification finale',
  'progress.targetReached': 'Cible atteinte.',
  'progress.done': 'Terminé.',
  'btn.cancel': 'Annuler',

  'result.complete': 'Compression terminée',
  'result.before': 'Avant',
  'result.after': 'Après',
  'result.saved': '{percent}% économisés · {size} en moins',
  'result.noReduction': 'Aucune réduction de taille',
  'result.targetMissed': 'Cible non atteinte',
  'quality.high': 'Haute qualité',
  'quality.good': 'Bonne qualité',
  'quality.fair': 'Qualité moyenne',
  'quality.low': 'Basse qualité',
  'quality.unchanged': 'Inchangé',
  'quality.text': 'Texte préservé',
  'quality.lossless':
    'La structure et les métadonnées ont été nettoyées. Le texte reste net et sélectionnable.',
  'quality.raster':
    'Les pages ont été recréées à {dpi} DPI avec une qualité JPEG de {quality}%. Le texte, les liens et les champs sont aplatis dans l’image et ne sont plus sélectionnables.',
  'quality.noneFits': 'Ce fichier tient déjà dans votre cible, il n’a donc pas été modifié.',
  'quality.none': 'Aucune version plus petite n’a été trouvée. Votre fichier original est inchangé.',
  'progress.recompress': 'Recompression des images sans aplatir les pages…',
  'quality.recompressed':
    'Les images ont été recompressées et les données inutiles supprimées. Les pages n’ont pas été aplaties : le texte, les liens et les champs sont intacts.',
  'quality.intact': 'Pages intactes',
  'quality.recompressedNoText':
    'Les images ont été recompressées et les données inutiles supprimées. Aucune couche de texte trouvée : rien n’a été aplati.',
  'quality.suggest': 'Essayez une cible plus grande, comme {size}.',
  'result.smallest': 'Plus petit possible : {size}',
  'result.settings': 'Réglages : {settings}',
  'result.tryNext': 'À essayer : {suggestions}',
  'result.settingRaster': '{dpi} DPI · qualité JPEG {quality} %',
  'result.settingLossless': 'nettoyage de la structure',
  'result.settingRecompressed': 'recompression des images · qualité JPEG {quality} %',
  'result.settingNone': 'aucun changement',
  'suggest.largerTarget': 'une cible plus grande ({size})',
  'suggest.strongerLevel': 'le niveau {level}',
  'suggest.grayscale': 'niveaux de gris',
  'btn.downloadSmallest': 'Télécharger la plus petite version',
  'controls.grayscale': 'Niveaux de gris',
  'quality.targetFits': 'Tient dans votre cible de {size}. {note}',
  'quality.targetMiss': 'Impossible d’atteindre {size}. La plus petite version fait {actual}. {note}',

  'preview.aria': 'Version de l’aperçu',
  'preview.original': 'Original',
  'preview.compressed': 'Compressé',
  'preview.prev': 'Page précédente',
  'preview.next': 'Page suivante',
  'preview.rendering': 'Rendu de la page…',
  'preview.failed': 'Impossible de prévisualiser cette page.',
  'preview.canvas': 'Aperçu de la page PDF',

  'features.private.title': 'Privé par défaut',
  'features.private.desc':
    'Chaque octet est traité sur votre machine. Rien n’est envoyé, stocké ou journalisé.',
  'features.target.title': 'Recherche par taille cible',
  'features.target.desc':
    'PDFFit ajuste résolution et qualité en mesurant la sortie réelle à chaque essai jusqu’à ce que votre fichier tienne.',
  'features.honest.title': 'Rapports honnêtes',
  'features.honest.desc':
    'Voyez la taille exacte avant et après, les réglages utilisés et ce qu’il est advenu de la qualité du texte.',

  'home.tools.heading': 'Tous les outils PDF, au même endroit',
  'home.tools.lede': 'Compressez, fusionnez, divisez, convertissez et nettoyez vos PDF, directement sur votre appareil.',
  'home.compress.title': 'Compresser un PDF',
  'home.compress.desc': 'Atteignez une taille exacte sans envoyer votre fichier.',

  'footer.tagline': 'Fonctionne entièrement dans votre navigateur',
  'footer.mono': 'aucun envoi / aucun compte',

  'error.notPdf': 'Ce n’est pas un PDF. Choisissez un fichier en .pdf.',
  'error.empty': 'Ce PDF est vide.',
  'error.tooLarge': 'Ce fichier fait {size}. La limite est de 100 MB.',
  'error.password':
    'Ce PDF est protégé par mot de passe. Retirez le mot de passe, puis réessayez.',
  'error.unreadable':
    'Impossible d’ouvrir ce PDF. Il est peut-être endommagé ou non pris en charge.',
  'error.canvas': 'Le rendu canvas n’est pas disponible dans ce navigateur.',
  'error.encode': 'Le navigateur n’a pas pu encoder l’une des pages.',
  'error.lossless':
    'La structure de ce PDF n’a pas pu être optimisée. Essayez un niveau de compression avec rastérisation.',
  'error.unknown': 'Une erreur est survenue pendant la compression de ce PDF.',

  'about.eyebrow': 'À propos',
  'about.heading': 'À propos de PDFFit',
  'about.p1':
    'PDFFit est un compresseur PDF gratuit qui fonctionne entièrement dans votre navigateur. Il peut atteindre une taille cible exacte, prévisualiser le résultat et vous dire honnêtement ce qui a changé.',
  'about.p2':
    'Aucun fichier n’est envoyé à un serveur. La compression se fait sur votre appareil, ce qui garde les documents privés… privés.',
  'about.how': 'Comment ça marche',
  'about.step1.title': 'Lire',
  'about.step1.desc': 'Votre PDF est analysé localement avec pdf.js.',
  'about.step2.title': 'Reconstruire',
  'about.step2.desc':
    'Les pages sont recréées à la résolution choisie, encodées et reconstruites dans un nouveau PDF.',
  'about.step3.title': 'Chercher',
  'about.step3.desc':
    'Chaque essai est mesuré. La résolution et la qualité sont ajustées jusqu’à atteindre votre cible ou la plus petite version.',
  'about.cta': 'Compresser un PDF',
  'about.creator.title': 'Créateur',
  'about.creator.role': 'Designer et développeur',
  'about.creator.bio':
    "J'ai créé PDFFit pour rendre le travail quotidien sur les PDF rapide, privé et gratuit — sans envoi, sans compte et sans limite.",
  'footer.creator': 'Créé par Saif Ahmad',

  'privacy.eyebrow': 'Confidentialité',
  'privacy.heading': 'Vos fichiers restent les vôtres',
  'privacy.p1':
    'Chaque octet de votre PDF est traité dans votre navigateur. Les fichiers ne sont jamais envoyés, stockés sur un serveur ou journalisés.',
  'privacy.storage.title': 'Ce qui est stocké',
  'privacy.storage.desc':
    'Seuls votre thème et votre langue sont enregistrés, dans le stockage local du navigateur. Aucun compte, aucun cookie de suivi.',
  'privacy.network.title': 'Réseau',
  'privacy.network.desc':
    'L’application elle-même est chargée depuis le web. Vos documents ne sont envoyés nulle part.',
  'privacy.cta': 'Retour au compresseur',

  'faq.eyebrow': 'FAQ',
  'faq.heading': 'Questions fréquentes',
  'faq.q1': 'Mon PDF est-il envoyé quelque part ?',
  'faq.a1': 'Non. Tout se passe dans votre navigateur et votre fichier ne quitte jamais votre appareil.',
  'faq.q2': 'Pourquoi la compression supprime-t-elle parfois le texte ?',
  'faq.a2':
    'Pour réduire les PDF riches en images, les pages sont recréées en images. Le texte ne reste sélectionnable qu’avec la compression sans perte, qui économise moins.',
  'faq.q3': 'À quoi sert la taille cible ?',
  'faq.a3':
    'PDFFit mesure chaque essai et ajuste résolution et qualité jusqu’à ce que le fichier tienne dans la taille choisie.',
  'faq.q4': 'Quels fichiers sont pris en charge ?',
  'faq.a4':
    'Les PDF standards jusqu’à 100 MB. Les PDF protégés par mot de passe doivent d’abord être déverrouillés.',
  'faq.q5': 'Est-ce gratuit ?',
  'faq.a5': 'Oui. Aucun compte, aucun envoi, aucune limite payante.',

  'shortcuts.title': 'Raccourcis clavier',
  'shortcuts.aria': 'Raccourcis clavier',
  'shortcuts.open': 'Ouvrir un fichier',
  'shortcuts.compress': 'Compresser',
  'shortcuts.download': 'Télécharger le résultat',
  'shortcuts.pages': 'Parcourir les pages',
  'shortcuts.esc': 'Fermer ou recommencer',
  'shortcuts.help': 'Afficher les raccourcis',
  'shortcuts.hint': 'Appuyez sur ? à tout moment',
  'shortcuts.closeAria': 'Fermer',

  'batch.summary': '{count} fichiers · {size}',
  'batch.downloadAll': 'Tout télécharger en ZIP',
  'batch.queued': 'En attente',
  'batch.failed': 'Échec',
  'batch.zipEmpty': 'Aucun fichier compressé pour l’instant.',

  'nav.tools': 'Outils',
  'tools.tab.compress': 'Compresser',
  'tools.tab.merge': 'Fusionner',
  'tools.tab.split': 'Diviser',
  'tools.tab.pages': 'Pages',
  'tools.tab.img2pdf': 'Images en PDF',
  'tools.tab.pdf2img': 'PDF en images',
  'tools.tab.imgcompress': 'Compresseur d’images',
  'controls.color': 'Couleur',
  'controls.bw': 'Noir et blanc',
  'controls.threshold': 'Seuil',
  'quality.grayscaleApplied': 'Une conversion en niveaux de gris a été appliquée.',
  'quality.bwApplied': 'Une conversion en noir et blanc a été appliquée (seuil {threshold}).',
  'error.invalidPdf': 'Ce fichier n’est pas un PDF valide. Il est peut-être endommagé ou dans un format non pris en charge.',
  'password.title': 'Mot de passe requis',
  'password.message': 'Ce PDF est protégé. Saisissez son mot de passe pour le déverrouiller dans votre navigateur.',
  'password.input': 'Mot de passe du PDF',
  'password.unlock': 'Déverrouiller',
  'password.cancel': 'Annuler',
  'password.wrong': 'Ce mot de passe est incorrect. Réessayez.',
};

const de: Dict = {
  'meta.home.title': 'PDFFit — Jede PDF passend machen.',
  'meta.home.description':
    'PDFFit komprimiert PDFs auf eine exakte Zielgröße, komplett im Browser. Kein Upload, kein Konto.',
  'meta.about.title': 'Über uns — PDFFit',
  'meta.privacy.title': 'Datenschutz — PDFFit',
  'meta.faq.title': 'FAQ — PDFFit',

  'nav.label': 'Hauptnavigation',
  'nav.home': 'Start',
  'nav.about': 'Über',
  'nav.privacy': 'Datenschutz',
  'nav.faq': 'FAQ',
  'nav.brand': 'PDFFit Startseite',
  'nav.menu': 'Menü',

  'privacy.badge': 'Dateien verlassen nie dein Gerät',
  'lang.label': 'Sprache',
  'theme.toDark': 'Dunkelmodus einschalten',
  'theme.toLight': 'Hellmodus einschalten',

  'hero.eyebrow': 'PDF-Komprimierung im Browser',
  'hero.title': 'Jede PDF <span class="accent">passend</span> machen.',
  'hero.lede':
    'Erreiche ein exaktes Größenlimit ohne Upload. PDFFit baut dein Dokument im Browser neu auf und sagt ehrlich, was sich geändert hat.',
  'drop.aria': 'PDF-Datei hochladen',
  'drop.title': 'PDF hier ablegen',
  'drop.sub': 'oder <span class="link">Dateien auswählen</span> · bis 100 MB',
  'points.aria': 'Höhepunkte',
  'points.target': 'Exakte Größe anvisieren',
  'points.local': '100% lokale Verarbeitung',
  'points.preview': 'Vorschau vor dem Download',

  'workspace.aria': 'PDF komprimieren',
  'workspace.newFile': 'Neue Datei',
  'workspace.title': 'Komprimieren',
  'file.remove': 'Datei entfernen',
  'file.defaultName': 'dokument.pdf',
  'file.defaultSub': '0 KB · 0 Seiten',
  'file.sub': '{size} · {pages}',
  'file.reading': '{size} · wird gelesen…',
  'pages.one': '1 Seite',
  'pages.other': '{count} Seiten',

  'target.label': 'Zielgröße',
  'target.hint': 'Exaktes Limit anstreben',
  'target.aria': 'Zielgröße',
  'target.custom': 'Eigene',
  'target.customAria': 'Eigene Zielgröße',
  'target.unitAria': 'Eigene Größeneinheit',

  'levels.heading': 'oder ein Level wählen',
  'levels.aria': 'Komprimierungsstufe',
  'level.light.name': 'Leicht',
  'level.light.tag': 'Textsicher',
  'level.light.desc': 'Bereinigt Struktur und Metadaten. Text bleibt markierbar.',
  'level.balanced.name': 'Ausgewogen',
  'level.balanced.tag': 'Empfohlen',
  'level.balanced.desc': 'Scharfe Seiten bei praktischer Auflösung.',
  'level.strong.name': 'Stark',
  'level.strong.desc': 'Kleinere Dateien, weichere Feinheiten.',
  'level.extreme.name': 'Extrem',
  'level.extreme.desc': 'Kleinste Ausgabe. Ideal für E-Mail und Archivierung.',

  'note.target':
    'Der intelligente Modus sucht Auflösung und Qualität, bis deine PDF in {size} passt.',
  'note.invalidTarget': 'Gib eine Zielgröße größer als 0 ein.',
  'note.light': 'Leicht bereinigt nur die Struktur. Text bleibt markierbar.',
  'note.balanced':
    'Ausgewogen rendert Seiten mit 150 DPI neu und behält das kleinere Ergebnis.',
  'note.strong': 'Stark rendert Seiten mit 110 DPI neu für eine kleinere Datei.',
  'note.extreme':
    'Extrem rendert Seiten mit 72 DPI neu. Gut für Größenlimits, nicht für Kleingedrucktes.',

  'btn.compress': 'PDF komprimieren',
  'btn.compressing': 'Wird komprimiert…',
  'btn.download': 'PDF herunterladen',
  'btn.again': 'Weitere komprimieren',

  'progress.preparing': 'Vorbereitung…',
  'progress.optimize': 'Dokumentstruktur wird optimiert…',
  'progress.alreadyFits': 'Diese PDF passt bereits in dein Ziel.',
  'progress.noSavings': 'Keine strukturellen Einsparungen gefunden.',
  'progress.losslessTarget': 'Ziel ohne Rasterung erreicht.',
  'progress.search': 'Suche · {dpi} DPI · Qualität {quality}% · Seite {page}/{total}',
  'progress.level': '{level} · {dpi} DPI',
  'progress.reading': 'Datei wird gelesen',
  'progress.trying': 'Teste {dpi} DPI / Qualität {quality}%',
  'progress.rendering': 'Seite {page}/{total} wird gerendert',
  'progress.final': 'Abschließende Prüfung',
  'progress.targetReached': 'Ziel erreicht.',
  'progress.done': 'Fertig.',
  'btn.cancel': 'Abbrechen',

  'result.complete': 'Komprimierung abgeschlossen',
  'result.before': 'Vorher',
  'result.after': 'Nachher',
  'result.saved': '{percent}% gespart · {size} weniger',
  'result.noReduction': 'Keine Größenreduktion',
  'result.targetMissed': 'Ziel nicht erreicht',
  'quality.high': 'Hohe Qualität',
  'quality.good': 'Gute Qualität',
  'quality.fair': 'Mittlere Qualität',
  'quality.low': 'Niedrige Qualität',
  'quality.unchanged': 'Unverändert',
  'quality.text': 'Text erhalten',
  'quality.lossless':
    'Struktur und Metadaten wurden bereinigt. Text bleibt scharf und markierbar.',
  'quality.raster':
    'Seiten wurden mit {dpi} DPI und JPEG-Qualität {quality}% neu gerendert. Text, Links und Formularfelder sind in das Seitenbild eingebettet und nicht mehr markierbar.',
  'quality.noneFits': 'Diese Datei passt bereits in dein Ziel und blieb unverändert.',
  'quality.none': 'Keine kleinere Version gefunden. Deine Originaldatei ist unverändert.',
  'progress.recompress': 'Bilder werden neu komprimiert, ohne Seiten zu flatten…',
  'quality.recompressed':
    'Bilder wurden neu komprimiert und ungenutzte Daten entfernt. Die Seiten wurden nicht geflattet, Text, Links und Formularfelder bleiben erhalten.',
  'quality.intact': 'Seiten intakt',
  'quality.recompressedNoText':
    'Bilder wurden neu komprimiert und ungenutzte Daten entfernt. Keine Textebene gefunden, daher wurde nichts geflattet.',
  'quality.suggest': 'Versuche ein größeres Ziel, etwa {size}.',
  'result.smallest': 'Kleinstmöglich: {size}',
  'result.settings': 'Einstellungen: {settings}',
  'result.tryNext': 'Nächster Versuch: {suggestions}',
  'result.settingRaster': '{dpi} DPI · JPEG-Qualität {quality}%',
  'result.settingLossless': 'Strukturbereinigung',
  'result.settingRecompressed': 'Bild-Neukomprimierung · JPEG-Qualität {quality}%',
  'result.settingNone': 'keine Änderungen',
  'suggest.largerTarget': 'ein größeres Ziel ({size})',
  'suggest.strongerLevel': 'die Stufe {level}',
  'suggest.grayscale': 'Graustufen',
  'btn.downloadSmallest': 'Kleinste Version herunterladen',
  'controls.grayscale': 'Graustufen',
  'quality.targetFits': 'Passt in dein Ziel von {size}. {note}',
  'quality.targetMiss': '{size} wurde nicht erreicht. Die kleinste Version ist {actual}. {note}',

  'preview.aria': 'Vorschauversion',
  'preview.original': 'Original',
  'preview.compressed': 'Komprimiert',
  'preview.prev': 'Vorherige Seite',
  'preview.next': 'Nächste Seite',
  'preview.rendering': 'Seite wird gerendert…',
  'preview.failed': 'Diese Seite konnte nicht angezeigt werden.',
  'preview.canvas': 'PDF-Seitenvorschau',

  'features.private.title': 'Standardmäßig privat',
  'features.private.desc':
    'Jedes Byte wird auf deinem Gerät verarbeitet. Nichts wird hochgeladen, gespeichert oder protokolliert.',
  'features.target.title': 'Suche nach Zielgröße',
  'features.target.desc':
    'PDFFit variiert Auflösung und Qualität und misst bei jedem Durchlauf die echte Ausgabe, bis deine Datei passt.',
  'features.honest.title': 'Ehrliche Berichte',
  'features.honest.desc':
    'Sieh die exakte Größe vorher und nachher, die verwendeten Einstellungen und was mit der Textqualität passiert ist.',

  'home.tools.heading': 'Alle PDF-Tools an einem Ort',
  'home.tools.lede': 'PDFs komprimieren, zusammenfügen, teilen, konvertieren und bereinigen – alles auf deinem Gerät.',
  'home.compress.title': 'PDF komprimieren',
  'home.compress.desc': 'Erreiche eine exakte Zielgröße, ohne deine Datei hochzuladen.',

  'footer.tagline': 'Läuft komplett in deinem Browser',
  'footer.mono': 'keine Uploads / keine Konten',

  'error.notPdf': 'Das ist keine PDF. Wähle eine Datei mit der Endung .pdf.',
  'error.empty': 'Diese PDF ist leer.',
  'error.tooLarge': 'Diese Datei ist {size} groß. Das Limit ist 100 MB.',
  'error.password':
    'Diese PDF ist passwortgeschützt. Entferne das Passwort und versuche es erneut.',
  'error.unreadable':
    'Diese PDF konnte nicht geöffnet werden. Sie ist möglicherweise beschädigt oder nicht unterstützt.',
  'error.canvas': 'Canvas-Rendering ist in diesem Browser nicht verfügbar.',
  'error.encode': 'Der Browser konnte eine der Seiten nicht kodieren.',
  'error.lossless':
    'Die Struktur dieser PDF konnte nicht optimiert werden. Probiere eine Raster-Komprimierungsstufe.',
  'error.unknown': 'Beim Komprimieren dieser PDF ist etwas schiefgelaufen.',

  'about.eyebrow': 'Über',
  'about.heading': 'Über PDFFit',
  'about.p1':
    'PDFFit ist ein kostenloser PDF-Kompressor, der komplett im Browser läuft. Er kann eine exakte Zielgröße treffen, das Ergebnis anzeigen und ehrlich sagen, was sich geändert hat.',
  'about.p2':
    'Keine Datei wird auf einen Server hochgeladen. Die Komprimierung erfolgt auf deinem Gerät – so bleiben private Dokumente privat.',
  'about.how': 'So funktioniert es',
  'about.step1.title': 'Lesen',
  'about.step1.desc': 'Deine PDF wird lokal mit pdf.js gelesen.',
  'about.step2.title': 'Neu aufbauen',
  'about.step2.desc':
    'Seiten werden in gewählter Auflösung neu gerendert, kodiert und zu einer neuen PDF zusammengesetzt.',
  'about.step3.title': 'Suchen',
  'about.step3.desc':
    'Jeder Durchlauf wird gemessen. Auflösung und Qualität werden angepasst, bis dein Ziel passt oder die kleinste Version gefunden ist.',
  'about.cta': 'PDF komprimieren',
  'about.creator.title': 'Ersteller',
  'about.creator.role': 'Designer und Entwickler',
  'about.creator.bio':
    'Ich habe PDFFit entwickelt, damit alltägliche PDF-Arbeit schnell, privat und kostenlos ist – ohne Uploads, ohne Konten, ohne Limits.',
  'footer.creator': 'Erstellt von Saif Ahmad',

  'privacy.eyebrow': 'Datenschutz',
  'privacy.heading': 'Deine Dateien bleiben deine',
  'privacy.p1':
    'Jedes Byte deiner PDF wird im Browser verarbeitet. Dateien werden nie hochgeladen, auf einem Server gespeichert oder protokolliert.',
  'privacy.storage.title': 'Was gespeichert wird',
  'privacy.storage.desc':
    'Nur dein Theme und deine Sprache werden im lokalen Speicher des Browsers gesichert. Keine Konten, keine Tracking-Cookies.',
  'privacy.network.title': 'Netzwerk',
  'privacy.network.desc':
    'Die App selbst wird aus dem Web geladen. Deine Dokumente werden nirgendwohin gesendet.',
  'privacy.cta': 'Zurück zum Kompressor',

  'faq.eyebrow': 'FAQ',
  'faq.heading': 'Häufig gestellte Fragen',
  'faq.q1': 'Wird meine PDF irgendwo hochgeladen?',
  'faq.a1': 'Nein. Alles läuft im Browser und deine Datei verlässt nie dein Gerät.',
  'faq.q2': 'Warum entfernt die Komprimierung manchmal Text?',
  'faq.a2':
    'Um bildlastige PDFs zu verkleinern, werden Seiten als Bilder neu gerendert. Text bleibt nur bei verlustfreier Komprimierung markierbar, die weniger spart.',
  'faq.q3': 'Was bewirkt die Zielgröße?',
  'faq.a3':
    'PDFFit misst jeden Versuch und passt Auflösung und Qualität an, bis die Datei in deine gewählte Größe passt.',
  'faq.q4': 'Welche Dateien werden unterstützt?',
  'faq.a4':
    'Standard-PDFs bis 100 MB. Passwortgeschützte PDFs müssen zuerst entsperrt werden.',
  'faq.q5': 'Ist es kostenlos?',
  'faq.a5': 'Ja. Es gibt keine Konten, Uploads oder bezahlten Limits.',

  'shortcuts.title': 'Tastenkürzel',
  'shortcuts.aria': 'Tastenkürzel',
  'shortcuts.open': 'Datei öffnen',
  'shortcuts.compress': 'Komprimieren',
  'shortcuts.download': 'Ergebnis herunterladen',
  'shortcuts.pages': 'Seiten ansehen',
  'shortcuts.esc': 'Schließen oder neu starten',
  'shortcuts.help': 'Kürzel anzeigen',
  'shortcuts.hint': 'Jederzeit ? drücken',
  'shortcuts.closeAria': 'Schließen',

  'batch.summary': '{count} Dateien · {size}',
  'batch.downloadAll': 'Alle als ZIP herunterladen',
  'batch.queued': 'In Warteschlange',
  'batch.failed': 'Fehlgeschlagen',
  'batch.zipEmpty': 'Noch keine komprimierten Dateien.',

  'nav.tools': 'Werkzeuge',
  'tools.tab.compress': 'Komprimieren',
  'tools.tab.merge': 'Zusammenführen',
  'tools.tab.split': 'Teilen',
  'tools.tab.pages': 'Seiten',
  'tools.tab.img2pdf': 'Bilder zu PDF',
  'tools.tab.pdf2img': 'PDF zu Bildern',
  'tools.tab.imgcompress': 'Bildkompressor',
  'controls.color': 'Farbe',
  'controls.bw': 'Schwarzweiß',
  'controls.threshold': 'Schwellenwert',
  'quality.grayscaleApplied': 'Eine Graustufen-Konvertierung wurde angewendet.',
  'quality.bwApplied': 'Eine Schwarzweiß-Konvertierung wurde angewendet (Schwellenwert {threshold}).',
  'error.invalidPdf': 'Diese Datei ist keine gültige PDF. Sie ist möglicherweise beschädigt oder in einem nicht unterstützten Format.',
  'password.title': 'Passwort erforderlich',
  'password.message': 'Diese PDF ist geschützt. Gib das Passwort ein, um sie im Browser zu entsperren.',
  'password.input': 'PDF-Passwort',
  'password.unlock': 'Entsperren',
  'password.cancel': 'Abbrechen',
  'password.wrong': 'Das Passwort ist falsch. Versuche es erneut.',
};

const pt: Dict = {
  'meta.home.title': 'PDFFit — Faça qualquer PDF caber.',
  'meta.home.description':
    'O PDFFit comprime PDFs para o tamanho exato que você precisa, direto no navegador. Sem uploads, sem contas.',
  'meta.about.title': 'Sobre — PDFFit',
  'meta.privacy.title': 'Privacidade — PDFFit',
  'meta.faq.title': 'Perguntas frequentes — PDFFit',

  'nav.label': 'Navegação principal',
  'nav.home': 'Início',
  'nav.about': 'Sobre',
  'nav.privacy': 'Privacidade',
  'nav.faq': 'FAQ',
  'nav.brand': 'Início do PDFFit',
  'nav.menu': 'Menu',

  'privacy.badge': 'Seus arquivos nunca saem do seu dispositivo',
  'lang.label': 'Idioma',
  'theme.toDark': 'Ativar modo escuro',
  'theme.toLight': 'Ativar modo claro',

  'hero.eyebrow': 'Compressão de PDF no navegador',
  'hero.title': 'Faça qualquer PDF <span class="accent">caber.</span>',
  'hero.lede':
    'Atinja um limite exato sem enviar nada. O PDFFit reconstrói seu documento no navegador e diz com honestidade o que mudou.',
  'drop.aria': 'Enviar um arquivo PDF',
  'drop.title': 'Solte um PDF aqui',
  'drop.sub': 'ou <span class="link">escolha arquivos</span> · até 100 MB',
  'points.aria': 'Destaques',
  'points.target': 'Mire um tamanho exato',
  'points.local': 'Processamento 100% local',
  'points.preview': 'Prévia antes de baixar',

  'workspace.aria': 'Comprima seu PDF',
  'workspace.newFile': 'Novo arquivo',
  'workspace.title': 'Comprimir',
  'file.remove': 'Remover arquivo',
  'file.defaultName': 'documento.pdf',
  'file.defaultSub': '0 KB · 0 páginas',
  'file.sub': '{size} · {pages}',
  'file.reading': '{size} · lendo…',
  'pages.one': '1 página',
  'pages.other': '{count} páginas',

  'target.label': 'Tamanho alvo',
  'target.hint': 'Busque um limite exato',
  'target.aria': 'Tamanho alvo',
  'target.custom': 'Personalizado',
  'target.customAria': 'Tamanho alvo personalizado',
  'target.unitAria': 'Unidade de tamanho personalizada',

  'levels.heading': 'ou escolha um nível',
  'levels.aria': 'Nível de compressão',
  'level.light.name': 'Leve',
  'level.light.tag': 'Texto seguro',
  'level.light.desc': 'Limpa estrutura e metadados. Mantém o texto selecionável.',
  'level.balanced.name': 'Equilibrado',
  'level.balanced.tag': 'Recomendado',
  'level.balanced.desc': 'Páginas nítidas em uma resolução prática.',
  'level.strong.name': 'Forte',
  'level.strong.desc': 'Arquivos menores, detalhes finos mais suaves.',
  'level.extreme.name': 'Extremo',
  'level.extreme.desc': 'Menor saída. Ideal para e-mail e arquivamento.',

  'note.target':
    'O modo inteligente busca resolução e qualidade até seu PDF caber em {size}.',
  'note.invalidTarget': 'Digite um tamanho alvo maior que 0.',
  'note.light': 'O nível leve só limpa a estrutura. O texto continua selecionável.',
  'note.balanced':
    'O nível equilibrado recria as páginas a 150 DPI e mantém o resultado menor.',
  'note.strong': 'O nível forte recria as páginas a 110 DPI para um arquivo menor.',
  'note.extreme':
    'O nível extremo recria as páginas a 72 DPI. Bom para limites de tamanho, não para letras miúdas.',

  'btn.compress': 'Comprimir PDF',
  'btn.compressing': 'Comprimindo…',
  'btn.download': 'Baixar PDF',
  'btn.again': 'Comprimir outro',

  'progress.preparing': 'Preparando…',
  'progress.optimize': 'Otimizando a estrutura do documento…',
  'progress.alreadyFits': 'Este PDF já cabe no seu alvo.',
  'progress.noSavings': 'Nenhuma economia estrutural encontrada.',
  'progress.losslessTarget': 'Alvo atingido sem rasterizar.',
  'progress.search': 'Buscando · {dpi} DPI · qualidade {quality}% · página {page}/{total}',
  'progress.level': '{level} · {dpi} DPI',
  'progress.reading': 'Lendo o arquivo',
  'progress.trying': 'Testando {dpi} DPI / qualidade {quality}%',
  'progress.rendering': 'Renderizando página {page}/{total}',
  'progress.final': 'Verificação final',
  'progress.targetReached': 'Alvo atingido.',
  'progress.done': 'Pronto.',
  'btn.cancel': 'Cancelar',

  'result.complete': 'Compressão concluída',
  'result.before': 'Antes',
  'result.after': 'Depois',
  'result.saved': 'Economizado {percent}% · {size} a menos',
  'result.noReduction': 'Sem redução de tamanho',
  'result.targetMissed': 'Alvo não atingido',
  'quality.high': 'Alta qualidade',
  'quality.good': 'Boa qualidade',
  'quality.fair': 'Qualidade razoável',
  'quality.low': 'Baixa qualidade',
  'quality.unchanged': 'Inalterado',
  'quality.text': 'Texto preservado',
  'quality.lossless':
    'Estrutura e metadados foram limpos. O texto continua nítido e selecionável.',
  'quality.raster':
    'As páginas foram recriadas a {dpi} DPI com qualidade JPEG {quality}%. Texto, links e campos são achatados na imagem e não podem mais ser selecionados.',
  'quality.noneFits': 'Este arquivo já cabe no seu alvo, então não foi alterado.',
  'quality.none': 'Nenhuma versão menor foi encontrada. Seu arquivo original está inalterado.',
  'progress.recompress': 'Recomprimindo imagens sem achatar páginas…',
  'quality.recompressed':
    'As imagens foram recomprimidas e os dados não usados removidos. As páginas não foram achatadas, então texto, links e campos permanecem.',
  'quality.intact': 'Páginas intactas',
  'quality.recompressedNoText':
    'As imagens foram recomprimidas e os dados não usados removidos. Nenhuma camada de texto foi encontrada, então nada foi achatado.',
  'quality.suggest': 'Tente um alvo maior, como {size}.',
  'result.smallest': 'Menor possível: {size}',
  'result.settings': 'Configurações: {settings}',
  'result.tryNext': 'Tente agora: {suggestions}',
  'result.settingRaster': '{dpi} DPI · qualidade JPEG {quality}%',
  'result.settingLossless': 'limpeza de estrutura',
  'result.settingRecompressed': 'recompressão de imagens · qualidade JPEG {quality}%',
  'result.settingNone': 'sem alterações',
  'suggest.largerTarget': 'um alvo maior ({size})',
  'suggest.strongerLevel': 'o nível {level}',
  'suggest.grayscale': 'escala de cinza',
  'btn.downloadSmallest': 'Baixar a menor versão',
  'controls.grayscale': 'Escala de cinza',
  'quality.targetFits': 'Cabe no seu alvo de {size}. {note}',
  'quality.targetMiss': 'Não foi possível atingir {size}. A menor versão é {actual}. {note}',

  'preview.aria': 'Versão da prévia',
  'preview.original': 'Original',
  'preview.compressed': 'Comprimido',
  'preview.prev': 'Página anterior',
  'preview.next': 'Próxima página',
  'preview.rendering': 'Renderizando página…',
  'preview.failed': 'Não foi possível pré-visualizar esta página.',
  'preview.canvas': 'Prévia da página do PDF',

  'features.private.title': 'Privado por padrão',
  'features.private.desc':
    'Cada byte é processado na sua máquina. Nada é enviado, armazenado ou registrado.',
  'features.target.title': 'Busca por tamanho alvo',
  'features.target.desc':
    'O PDFFit ajusta resolução e qualidade medindo a saída real em cada tentativa até seu arquivo caber.',
  'features.honest.title': 'Relatórios honestos',
  'features.honest.desc':
    'Veja o tamanho exato antes e depois, os ajustes usados e o que aconteceu com a qualidade do texto.',

  'home.tools.heading': 'Todas as ferramentas de PDF num só lugar',
  'home.tools.lede': 'Compacte, junte, divida, converta e limpe PDFs — tudo no seu dispositivo.',
  'home.compress.title': 'Compactar PDF',
  'home.compress.desc': 'Alcance um tamanho exato sem enviar o arquivo.',

  'footer.tagline': 'Roda inteiramente no seu navegador',
  'footer.mono': 'sem uploads / sem contas',

  'error.notPdf': 'Isso não é um PDF. Escolha um arquivo terminado em .pdf.',
  'error.empty': 'Esse PDF está vazio.',
  'error.tooLarge': 'Esse arquivo tem {size}. O limite é 100 MB.',
  'error.password':
    'Este PDF está protegido por senha. Remova a senha e tente de novo.',
  'error.unreadable':
    'Não foi possível abrir este PDF. Ele pode estar danificado ou não ser compatível.',
  'error.canvas': 'A renderização em canvas não está disponível neste navegador.',
  'error.encode': 'O navegador não conseguiu codificar uma das páginas.',
  'error.lossless':
    'Não foi possível otimizar a estrutura deste PDF. Tente um nível de compressão com rasterização.',
  'error.unknown': 'Algo deu errado ao comprimir este PDF.',

  'about.eyebrow': 'Sobre',
  'about.heading': 'Sobre o PDFFit',
  'about.p1':
    'O PDFFit é um compressor de PDF gratuito que roda inteiramente no navegador. Ele pode atingir um tamanho alvo exato, mostrar o resultado e dizer com honestidade o que mudou.',
  'about.p2':
    'Nenhum arquivo é enviado a um servidor. A compressão acontece no seu dispositivo, mantendo documentos privados… privados.',
  'about.how': 'Como funciona',
  'about.step1.title': 'Ler',
  'about.step1.desc': 'Seu PDF é lido localmente com pdf.js.',
  'about.step2.title': 'Reconstruir',
  'about.step2.desc':
    'As páginas são recriadas na resolução escolhida, codificadas e montadas em um novo PDF.',
  'about.step3.title': 'Buscar',
  'about.step3.desc':
    'Cada tentativa é medida. Resolução e qualidade são ajustadas até o alvo caber ou a menor versão ser encontrada.',
  'about.cta': 'Comprimir um PDF',
  'about.creator.title': 'Criador',
  'about.creator.role': 'Designer e desenvolvedor',
  'about.creator.bio':
    'Criei o PDFFit para tornar o trabalho diário com PDF rápido, privado e gratuito — sem uploads, sem contas e sem limites.',
  'footer.creator': 'Criado por Saif Ahmad',

  'privacy.eyebrow': 'Privacidade',
  'privacy.heading': 'Seus arquivos continuam seus',
  'privacy.p1':
    'Cada byte do seu PDF é processado no navegador. Arquivos nunca são enviados, armazenados em um servidor ou registrados.',
  'privacy.storage.title': 'O que é armazenado',
  'privacy.storage.desc':
    'Apenas seu tema e idioma são salvos, no armazenamento local do navegador. Sem contas e sem cookies de rastreamento.',
  'privacy.network.title': 'Rede',
  'privacy.network.desc':
    'O aplicativo em si é carregado da web. Seus documentos não são enviados a lugar nenhum.',
  'privacy.cta': 'Voltar ao compressor',

  'faq.eyebrow': 'FAQ',
  'faq.heading': 'Perguntas frequentes',
  'faq.q1': 'Meu PDF é enviado para algum lugar?',
  'faq.a1': 'Não. Tudo roda no navegador e seu arquivo nunca sai do dispositivo.',
  'faq.q2': 'Por que a compressão às vezes remove o texto?',
  'faq.a2':
    'Para reduzir PDFs com muitas imagens, as páginas são recriadas como imagens. O texto só continua selecionável com compressão sem perdas, que economiza menos.',
  'faq.q3': 'O que o tamanho alvo faz?',
  'faq.a3':
    'O PDFFit mede cada tentativa e ajusta resolução e qualidade até o arquivo caber no tamanho escolhido.',
  'faq.q4': 'Quais arquivos são suportados?',
  'faq.a4':
    'Arquivos PDF padrão de até 100 MB. PDFs com senha precisam ser desbloqueados primeiro.',
  'faq.q5': 'É grátis?',
  'faq.a5': 'Sim. Não há contas, uploads ou limites pagos.',

  'shortcuts.title': 'Atalhos de teclado',
  'shortcuts.aria': 'Atalhos de teclado',
  'shortcuts.open': 'Abrir um arquivo',
  'shortcuts.compress': 'Comprimir',
  'shortcuts.download': 'Baixar resultado',
  'shortcuts.pages': 'Ver páginas',
  'shortcuts.esc': 'Fechar ou recomeçar',
  'shortcuts.help': 'Ver atalhos',
  'shortcuts.hint': 'Pressione ? a qualquer momento',
  'shortcuts.closeAria': 'Fechar',

  'batch.summary': '{count} arquivos · {size}',
  'batch.downloadAll': 'Baixar tudo em ZIP',
  'batch.queued': 'Na fila',
  'batch.failed': 'Falhou',
  'batch.zipEmpty': 'Ainda não há arquivos comprimidos.',

  'nav.tools': 'Ferramentas',
  'tools.tab.compress': 'Compactar',
  'tools.tab.merge': 'Juntar',
  'tools.tab.split': 'Dividir',
  'tools.tab.pages': 'Páginas',
  'tools.tab.img2pdf': 'Imagens para PDF',
  'tools.tab.pdf2img': 'PDF para imagens',
  'tools.tab.imgcompress': 'Compressor de imagens',
  'controls.color': 'Cor',
  'controls.bw': 'Preto e branco',
  'controls.threshold': 'Limite',
  'quality.grayscaleApplied': 'A conversão para escala de cinza foi aplicada.',
  'quality.bwApplied': 'A conversão para preto e branco foi aplicada (limite {threshold}).',
  'error.invalidPdf': 'Este arquivo não é um PDF válido. Ele pode estar danificado ou em um formato não suportado.',
  'password.title': 'Senha necessária',
  'password.message': 'Este PDF está protegido. Digite a senha para desbloqueá-lo no navegador.',
  'password.input': 'Senha do PDF',
  'password.unlock': 'Desbloquear',
  'password.cancel': 'Cancelar',
  'password.wrong': 'Essa senha está incorreta. Tente novamente.',
};

const ar: Dict = {
  'meta.home.title': 'PDFFit — اجعل أي PDF بحجم مناسب.',
  'meta.home.description':
    'يضغط PDFFit ملفات PDF إلى الحجم الدقيق المطلوب، بالكامل داخل متصفحك. بلا رفع، بلا حسابات.',
  'meta.about.title': 'حول — PDFFit',
  'meta.privacy.title': 'الخصوصية — PDFFit',
  'meta.faq.title': 'الأسئلة الشائعة — PDFFit',

  'nav.label': 'التنقل الرئيسي',
  'nav.home': 'الرئيسية',
  'nav.about': 'حول',
  'nav.privacy': 'الخصوصية',
  'nav.faq': 'الأسئلة الشائعة',
  'nav.brand': 'الصفحة الرئيسية لـ PDFFit',
  'nav.menu': 'القائمة',

  'privacy.badge': 'ملفاتك لا تغادر جهازك أبدًا',
  'lang.label': 'اللغة',
  'theme.toDark': 'التبديل إلى الوضع الداكن',
  'theme.toLight': 'التبديل إلى الوضع الفاتح',

  'hero.eyebrow': 'ضغط PDF داخل المتصفح',
  'hero.title': 'اجعل أي PDF <span class="accent">بحجم مناسب.</span>',
  'hero.lede':
    'احقق حدًا دقيقًا للحجم دون رفع أي شيء. يعيد PDFFit بناء مستندك في متصفحك ويخبرك بصدق بما تغيّر.',
  'drop.aria': 'رفع ملف PDF',
  'drop.title': 'أفلت ملف PDF هنا',
  'drop.sub': 'أو <span class="link">تصفح الملفات</span> · حتى 100 MB',
  'points.aria': 'أبرز المزايا',
  'points.target': 'استهدف حجمًا دقيقًا',
  'points.local': 'معالجة محلية 100%',
  'points.preview': 'معاينة قبل التنزيل',

  'workspace.aria': 'اضغط ملف PDF',
  'workspace.newFile': 'ملف جديد',
  'workspace.title': 'ضغط',
  'file.remove': 'إزالة الملف',
  'file.defaultName': 'document.pdf',
  'file.defaultSub': '0 KB · 0 صفحات',
  'file.sub': '{size} · {pages}',
  'file.reading': '{size} · جارٍ القراءة…',
  'pages.one': 'صفحة واحدة',
  'pages.other': '{count} صفحات',

  'target.label': 'الحجم المستهدف',
  'target.hint': 'استهدف حدًا دقيقًا',
  'target.aria': 'الحجم المستهدف',
  'target.custom': 'مخصص',
  'target.customAria': 'حجم مستهدف مخصص',
  'target.unitAria': 'وحدة حجم مخصصة',

  'levels.heading': 'أو اختر مستوى',
  'levels.aria': 'مستوى الضغط',
  'level.light.name': 'خفيف',
  'level.light.tag': 'آمن للنص',
  'level.light.desc': 'ينظف البنية والبيانات الوصفية. يبقي النص قابلًا للتحديد.',
  'level.balanced.name': 'متوازن',
  'level.balanced.tag': 'موصى به',
  'level.balanced.desc': 'صفحات واضحة بدقة عملية.',
  'level.strong.name': 'قوي',
  'level.strong.desc': 'ملفات أصغر وتفاصيل أدق أنعم.',
  'level.extreme.name': 'أقصى',
  'level.extreme.desc': 'أصغر ناتج. الأفضل للبريد والأرشفة.',

  'note.target':
    'يبحث الوضع الذكي في الدقة والجودة حتى يدخل PDF الخاص بك ضمن {size}.',
  'note.invalidTarget': 'أدخل حجمًا مستهدفًا أكبر من 0.',
  'note.light': 'المستوى الخفيف ينظف البنية فقط. يبقى النص قابلًا للتحديد.',
  'note.balanced':
    'المستوى المتوازن يعيد رسم الصفحات بدقة 150 DPI ثم يحتفظ بالنتيجة الأصغر.',
  'note.strong': 'المستوى القوي يعيد رسم الصفحات بدقة 110 DPI لملف أصغر.',
  'note.extreme':
    'المستوى الأقصى يعيد رسم الصفحات بدقة 72 DPI. مناسب لحدود الحجم لا للطباعة الدقيقة.',

  'btn.compress': 'ضغط PDF',
  'btn.compressing': 'جارٍ الضغط…',
  'btn.download': 'تنزيل PDF',
  'btn.again': 'ضغط ملف آخر',

  'progress.preparing': 'جارٍ التحضير…',
  'progress.optimize': 'جارٍ تحسين بنية المستند…',
  'progress.alreadyFits': 'هذا الملف PDF يدخل بالفعل ضمن هدفك.',
  'progress.noSavings': 'لم يتم العثور على توفير في البنية.',
  'progress.losslessTarget': 'تم بلوغ الهدف دون تحويل إلى صور.',
  'progress.search': 'بحث · {dpi} DPI · الجودة {quality}% · الصفحة {page}/{total}',
  'progress.level': '{level} · {dpi} DPI',
  'progress.reading': 'جارٍ قراءة الملف',
  'progress.trying': 'جارٍ تجربة {dpi} DPI / الجودة {quality}%',
  'progress.rendering': 'جارٍ عرض الصفحة {page}/{total}',
  'progress.final': 'الفحص النهائي',
  'progress.targetReached': 'تم بلوغ الهدف.',
  'progress.done': 'تم.',
  'btn.cancel': 'إلغاء',

  'result.complete': 'اكتمل الضغط',
  'result.before': 'قبل',
  'result.after': 'بعد',
  'result.saved': 'تم توفير {percent}% · {size} أقل',
  'result.noReduction': 'لا تقليل في الحجم',
  'result.targetMissed': 'لم يتم بلوغ الهدف',
  'quality.high': 'جودة عالية',
  'quality.good': 'جودة جيدة',
  'quality.fair': 'جودة مقبولة',
  'quality.low': 'جودة منخفضة',
  'quality.unchanged': 'دون تغيير',
  'quality.text': 'النص محفوظ',
  'quality.lossless':
    'تم تنظيف البنية والبيانات الوصفية. يبقى النص واضحًا وقابلًا للتحديد.',
  'quality.raster':
    'أُعيد رسم الصفحات بدقة {dpi} DPI وبجودة JPEG {quality}%. النص والروابط وحقول النماذج مسطحة داخل صورة الصفحة ولم تعد قابلة للتحديد.',
  'quality.noneFits': 'هذا الملف يدخل بالفعل ضمن هدفك، لذلك لم يُمس.',
  'quality.none': 'لم يتم العثور على نسخة أصغر. ملفك الأصلي دون تغيير.',
  'progress.recompress': 'جارٍ إعادة ضغط الصور دون تسطيح الصفحات…',
  'quality.recompressed':
    'أُعيد ضغط الصور وأُزيلت البيانات غير المستخدمة. لم تُسطَّح الصفحات، لذا يبقى النص والروابط وحقول النماذج كما هي.',
  'quality.intact': 'الصفحات كما هي',
  'quality.recompressedNoText':
    'أُعيد ضغط الصور وأُزيلت البيانات غير المستخدمة. لم تُعثر على طبقة نص، لذا لم يُسطَّح شيء.',
  'quality.suggest': 'جرّب هدفًا أكبر، مثل {size}.',
  'result.smallest': 'أصغر حجم ممكن: {size}',
  'result.settings': 'الإعدادات: {settings}',
  'result.tryNext': 'جرّب الآن: {suggestions}',
  'result.settingRaster': '{dpi} DPI · جودة JPEG {quality}%',
  'result.settingLossless': 'تنظيف البنية',
  'result.settingRecompressed': 'إعادة ضغط الصور · جودة JPEG {quality}%',
  'result.settingNone': 'بلا تغييرات',
  'suggest.largerTarget': 'هدف أكبر ({size})',
  'suggest.strongerLevel': 'المستوى {level}',
  'suggest.grayscale': 'التدرج الرمادي',
  'btn.downloadSmallest': 'تنزيل أصغر نسخة',
  'controls.grayscale': 'تدرج رمادي',
  'quality.targetFits': 'يدخل ضمن هدفك {size}. {note}',
  'quality.targetMiss': 'تعذر بلوغ {size}. أصغر نسخة هي {actual}. {note}',

  'preview.aria': 'نسخة المعاينة',
  'preview.original': 'الأصل',
  'preview.compressed': 'مضغوط',
  'preview.prev': 'الصفحة السابقة',
  'preview.next': 'الصفحة التالية',
  'preview.rendering': 'جارٍ رسم الصفحة…',
  'preview.failed': 'تعذرت معاينة هذه الصفحة.',
  'preview.canvas': 'معاينة صفحة PDF',

  'features.private.title': 'خاص افتراضيًا',
  'features.private.desc':
    'تتم معالجة كل بايت على جهازك. لا شيء يُرفع أو يُخزن أو يُسجل.',
  'features.target.title': 'بحث الحجم المستهدف',
  'features.target.desc':
    'يعدل PDFFit الدقة والجودة ويقيس الناتج الحقيقي في كل محاولة حتى يدخل ملفك.',
  'features.honest.title': 'تقارير صادقة',
  'features.honest.desc':
    'اطلع على الحجم الدقيق قبل وبعد، والإعدادات المستخدمة، وما حدث لجودة النص.',

  'home.tools.heading': 'كل أدوات PDF في مكان واحد',
  'home.tools.lede': 'اضغط وادمج وقسّم وحوّل ونظّف ملفات PDF — كل ذلك على جهازك.',
  'home.compress.title': 'ضغط PDF',
  'home.compress.desc': 'احصل على حجم مستهدف دقيق دون رفع ملفك.',

  'footer.tagline': 'يعمل بالكامل في متصفحك',
  'footer.mono': 'بلا رفع / بلا حسابات',

  'error.notPdf': 'هذا ليس PDF. اختر ملفًا ينتهي بـ .pdf.',
  'error.empty': 'هذا الملف PDF فارغ.',
  'error.tooLarge': 'حجم هذا الملف {size}. الحد 100 MB.',
  'error.password': 'هذا الملف PDF محمي بكلمة مرور. أزل كلمة المرور ثم حاول مجددًا.',
  'error.unreadable': 'تعذر فتح هذا الملف PDF. قد يكون تالفًا أو غير مدعوم.',
  'error.canvas': 'رسم Canvas غير متاح في هذا المتصفح.',
  'error.encode': 'تعذر على المتصفح ترميز إحدى الصفحات.',
  'error.lossless':
    'تعذر تحسين بنية هذا الملف PDF. جرّب مستوى ضغط بالتحويل إلى صور.',
  'error.unknown': 'حدث خطأ أثناء ضغط هذا الملف PDF.',

  'about.eyebrow': 'حول',
  'about.heading': 'حول PDFFit',
  'about.p1':
    'PDFFit أداة مجانية لضغط PDF تعمل بالكامل في متصفحك. يمكنها بلوغ حجم مستهدف دقيق، ومعاينة النتيجة، وإخبارك بصدق بما تغيّر.',
  'about.p2':
    'لا يُرفع أي ملف إلى خادم. يحدث الضغط على جهازك، ما يبقي المستندات الخاصة خاصة.',
  'about.how': 'كيف يعمل',
  'about.step1.title': 'القراءة',
  'about.step1.desc': 'يُقرأ ملف PDF محليًا باستخدام pdf.js.',
  'about.step2.title': 'إعادة البناء',
  'about.step2.desc':
    'تُعاد الصفحات رسمها بدقة مختارة، وتُرمّز، وتُبنى في ملف PDF جديد.',
  'about.step3.title': 'البحث',
  'about.step3.desc':
    'تُقاس كل محاولة. تُعدّل الدقة والجودة حتى يدخل الهدف أو تُوجد أصغر نسخة.',
  'about.cta': 'اضغط ملف PDF',
  'about.creator.title': 'المُنشئ',
  'about.creator.role': 'مصمم ومطوّر',
  'about.creator.bio':
    'أنشأت PDFFit ليكون العمل اليومي على ملفات PDF سريعًا وخاصًا ومجانيًا — بلا رفع، بلا حسابات، وبلا حدود.',
  'footer.creator': 'أنشأه Saif Ahmad',

  'privacy.eyebrow': 'الخصوصية',
  'privacy.heading': 'ملفاتك تبقى لك',
  'privacy.p1':
    'تتم معالجة كل بايت من ملف PDF في متصفحك. لا تُرفع الملفات ولا تُخزن على خادم ولا تُسجل.',
  'privacy.storage.title': 'ما يُخزن',
  'privacy.storage.desc':
    'يُحفظ فقط المظهر واللغة المختارة، في التخزين المحلي للمتصفح. بلا حسابات وبلا ملفات تعريف تتبّع.',
  'privacy.network.title': 'الشبكة',
  'privacy.network.desc': 'يُحمّل التطبيق نفسه من الويب. مستنداتك لا تُرسل إلى أي مكان.',
  'privacy.cta': 'العودة إلى الضغط',

  'faq.eyebrow': 'الأسئلة الشائعة',
  'faq.heading': 'الأسئلة الشائعة',
  'faq.q1': 'هل يُرفع ملف PDF الخاص بي إلى أي مكان؟',
  'faq.a1': 'لا. كل شيء يعمل في متصفحك وملفك لا يغادر جهازك أبدًا.',
  'faq.q2': 'لماذا يزيل الضغط النص أحيانًا؟',
  'faq.a2':
    'لتصغير ملفات PDF الغنية بالصور، تُعاد الصفحات رسمها كصور. يبقى النص قابلًا للتحديد فقط مع الضغط بلا فقدان، وهو يوفر أقل.',
  'faq.q3': 'ماذا يفعل الحجم المستهدف؟',
  'faq.a3':
    'يقيس PDFFit كل محاولة ويعدّل الدقة والجودة حتى يدخل الملف ضمن الحجم المختار.',
  'faq.q4': 'ما الملفات المدعومة؟',
  'faq.a4':
    'ملفات PDF العادية حتى 100 MB. يجب فتح ملفات PDF المحمية بكلمة مرور أولًا.',
  'faq.q5': 'هل هي مجانية؟',
  'faq.a5': 'نعم. لا حسابات ولا رفع ولا حدود مدفوعة.',

  'shortcuts.title': 'اختصارات لوحة المفاتيح',
  'shortcuts.aria': 'اختصارات لوحة المفاتيح',
  'shortcuts.open': 'فتح ملف',
  'shortcuts.compress': 'ضغط',
  'shortcuts.download': 'تنزيل النتيجة',
  'shortcuts.pages': 'التنقل بين الصفحات',
  'shortcuts.esc': 'إغلاق أو البدء من جديد',
  'shortcuts.help': 'عرض الاختصارات',
  'shortcuts.hint': 'اضغط ? في أي وقت',
  'shortcuts.closeAria': 'إغلاق',

  'batch.summary': '{count} ملفات · {size}',
  'batch.downloadAll': 'تنزيل الكل بصيغة ZIP',
  'batch.queued': 'في الانتظار',
  'batch.failed': 'فشل',
  'batch.zipEmpty': 'لا توجد ملفات مضغوطة بعد.',

  'nav.tools': 'الأدوات',
  'tools.tab.compress': 'ضغط',
  'tools.tab.merge': 'دمج',
  'tools.tab.split': 'تقسيم',
  'tools.tab.pages': 'إدارة الصفحات',
  'tools.tab.img2pdf': 'صور إلى PDF',
  'tools.tab.pdf2img': 'PDF إلى صور',
  'tools.tab.imgcompress': 'ضاغط الصور',
  'controls.color': 'الألوان',
  'controls.bw': 'أبيض وأسود',
  'controls.threshold': 'العتبة',
  'quality.grayscaleApplied': 'طُبّق التحويل إلى تدرج رمادي.',
  'quality.bwApplied': 'طُبّق التحويل إلى أبيض وأسود (العتبة {threshold}).',
  'error.invalidPdf': 'هذا الملف ليس PDF صالحًا. قد يكون تالفًا أو بصيغة غير مدعومة.',
  'password.title': 'كلمة المرور مطلوبة',
  'password.message': 'هذا الملف PDF محمي. أدخل كلمة المرور لفتحه في متصفحك.',
  'password.input': 'كلمة مرور PDF',
  'password.unlock': 'فتح',
  'password.cancel': 'إلغاء',
  'password.wrong': 'كلمة المرور غير صحيحة. حاول مرة أخرى.',
};

const zh: Dict = {
  'meta.home.title': 'PDFFit — 让任何 PDF 都合身。',
  'meta.home.description':
    'PDFFit 在浏览器中把 PDF 压缩到精确的目标大小。无需上传，无需账户。',
  'meta.about.title': '关于 — PDFFit',
  'meta.privacy.title': '隐私 — PDFFit',
  'meta.faq.title': '常见问题 — PDFFit',

  'nav.label': '主导航',
  'nav.home': '首页',
  'nav.about': '关于',
  'nav.privacy': '隐私',
  'nav.faq': '常见问题',
  'nav.brand': 'PDFFit 首页',
  'nav.menu': '菜单',

  'privacy.badge': '文件绝不离开你的设备',
  'lang.label': '语言',
  'theme.toDark': '切换到深色模式',
  'theme.toLight': '切换到浅色模式',

  'hero.eyebrow': '浏览器端 PDF 压缩',
  'hero.title': '让任何 PDF <span class="accent">合身。</span>',
  'hero.lede':
    '无需上传即可达到精确的大小限制。PDFFit 在浏览器中重建你的文档，并如实告诉你发生了什么变化。',
  'drop.aria': '上传 PDF 文件',
  'drop.title': '将 PDF 拖放到这里',
  'drop.sub': '或 <span class="link">浏览文件</span> · 最大 100 MB',
  'points.aria': '亮点',
  'points.target': '瞄准精确大小',
  'points.local': '100% 本地处理',
  'points.preview': '下载前预览',

  'workspace.aria': '压缩你的 PDF',
  'workspace.newFile': '新文件',
  'workspace.title': '压缩',
  'file.remove': '移除文件',
  'file.defaultName': 'document.pdf',
  'file.defaultSub': '0 KB · 0 页',
  'file.sub': '{size} · {pages}',
  'file.reading': '{size} · 读取中…',
  'pages.one': '1 页',
  'pages.other': '{count} 页',

  'target.label': '目标大小',
  'target.hint': '瞄准精确上限',
  'target.aria': '目标大小',
  'target.custom': '自定义',
  'target.customAria': '自定义目标大小',
  'target.unitAria': '自定义大小单位',

  'levels.heading': '或选择压缩级别',
  'levels.aria': '压缩级别',
  'level.light.name': '轻度',
  'level.light.tag': '文字安全',
  'level.light.desc': '清理结构和元数据。文字仍可选中。',
  'level.balanced.name': '均衡',
  'level.balanced.tag': '推荐',
  'level.balanced.desc': '在实用分辨率下保持页面清晰。',
  'level.strong.name': '强力',
  'level.strong.desc': '文件更小，细节稍柔。',
  'level.extreme.name': '极限',
  'level.extreme.desc': '输出最小。适合邮件和归档。',

  'note.target': '智能模式会不断调整分辨率和质量，直到 PDF 不超过 {size}。',
  'note.invalidTarget': '请输入大于 0 的目标大小。',
  'note.light': '轻度只清理结构。文字仍可选中。',
  'note.balanced': '均衡以 150 DPI 重新渲染页面，然后保留较小的结果。',
  'note.strong': '强力以 110 DPI 重新渲染页面以减小文件。',
  'note.extreme': '极限以 72 DPI 重新渲染页面。适合大小限制，不适合小字。',

  'btn.compress': '压缩 PDF',
  'btn.compressing': '正在压缩…',
  'btn.download': '下载 PDF',
  'btn.again': '压缩另一个',

  'progress.preparing': '正在准备…',
  'progress.optimize': '正在优化文档结构…',
  'progress.alreadyFits': '此 PDF 已符合目标大小。',
  'progress.noSavings': '未发现结构上的节省。',
  'progress.losslessTarget': '无需栅格化即达到目标。',
  'progress.search': '搜索中 · {dpi} DPI · 质量 {quality}% · 第 {page}/{total} 页',
  'progress.level': '{level} · {dpi} DPI',
  'progress.reading': '正在读取文件',
  'progress.trying': '尝试 {dpi} DPI / 质量 {quality}%',
  'progress.rendering': '正在渲染第 {page}/{total} 页',
  'progress.final': '最终检查',
  'progress.targetReached': '已达到目标。',
  'progress.done': '完成。',
  'btn.cancel': '取消',

  'result.complete': '压缩完成',
  'result.before': '之前',
  'result.after': '之后',
  'result.saved': '节省 {percent}% · 减少 {size}',
  'result.noReduction': '大小未减少',
  'result.targetMissed': '未达到目标',
  'quality.high': '高质量',
  'quality.good': '良好质量',
  'quality.fair': '一般质量',
  'quality.low': '低质量',
  'quality.unchanged': '未更改',
  'quality.text': '保留文字',
  'quality.lossless': '已清理结构和元数据。文字保持清晰且可选中。',
  'quality.raster':
    '页面以 {dpi} DPI、JPEG 质量 {quality}% 重新渲染。文字、链接和表单字段被合并为页面图像，不再可选中。',
  'quality.noneFits': '此文件已符合目标，因此未作更改。',
  'quality.none': '未找到更小的版本。你的原始文件未更改。',
  'progress.recompress': '正在重新压缩图片，不扁平化页面…',
  'quality.recompressed':
    '图片已重新压缩，未使用的数据已移除。页面未被扁平化，文字、链接和表单字段保持不变。',
  'quality.intact': '页面保持原样',
  'quality.recompressedNoText':
    '图片已重新压缩，未使用的数据已移除。未找到文字层，因此没有扁平化任何内容。',
  'quality.suggest': '试试更大的目标，例如 {size}。',
  'result.smallest': '最小可能：{size}',
  'result.settings': '设置：{settings}',
  'result.tryNext': '下一步试试：{suggestions}',
  'result.settingRaster': '{dpi} DPI · JPEG 质量 {quality}%',
  'result.settingLossless': '结构清理',
  'result.settingRecompressed': '图片重新压缩 · JPEG 质量 {quality}%',
  'result.settingNone': '无更改',
  'suggest.largerTarget': '更大的目标（{size}）',
  'suggest.strongerLevel': '{level} 级别',
  'suggest.grayscale': '灰度',
  'btn.downloadSmallest': '下载最小版本',
  'controls.grayscale': '灰度',
  'quality.targetFits': '符合 {size} 的目标。{note}',
  'quality.targetMiss': '无法达到 {size}。最小的版本是 {actual}。{note}',

  'preview.aria': '预览版本',
  'preview.original': '原始',
  'preview.compressed': '已压缩',
  'preview.prev': '上一页',
  'preview.next': '下一页',
  'preview.rendering': '正在渲染页面…',
  'preview.failed': '无法预览此页面。',
  'preview.canvas': 'PDF 页面预览',

  'features.private.title': '默认私密',
  'features.private.desc':
    '每个字节都在你的设备上处理。不会上传、存储或记录任何内容。',
  'features.target.title': '目标大小搜索',
  'features.target.desc':
    'PDFFit 反复调整分辨率和质量，每次都测量真实输出，直到文件合身。',
  'features.honest.title': '如实报告',
  'features.honest.desc': '查看精确的前后大小、所用设置以及文字质量发生了什么。',

  'home.tools.heading': '所有 PDF 工具，一站搞定',
  'home.tools.lede': '压缩、合并、拆分、转换和清理 PDF——全部在你的设备上完成。',
  'home.compress.title': '压缩 PDF',
  'home.compress.desc': '无需上传文件即可达到精确的目标大小。',

  'footer.tagline': '完全在你的浏览器中运行',
  'footer.mono': '无上传 / 无账户',

  'error.notPdf': '这不是 PDF。请选择以 .pdf 结尾的文件。',
  'error.empty': '此 PDF 是空的。',
  'error.tooLarge': '此文件为 {size}。上限是 100 MB。',
  'error.password': '此 PDF 受密码保护。请先移除密码再试。',
  'error.unreadable': '无法打开此 PDF。它可能已损坏或不受支持。',
  'error.canvas': '此浏览器不支持 Canvas 渲染。',
  'error.encode': '浏览器无法编码其中一页。',
  'error.lossless': '无法优化此 PDF 的结构。请尝试带栅格化的压缩级别。',
  'error.unknown': '压缩此 PDF 时出现问题。',

  'about.eyebrow': '关于',
  'about.heading': '关于 PDFFit',
  'about.p1':
    'PDFFit 是一款完全在浏览器中运行的免费 PDF 压缩工具。它可以达到精确的目标大小、预览结果，并如实告诉你发生了什么变化。',
  'about.p2':
    '文件不会上传到服务器。压缩在你自己的设备上完成，私密文档因此保持私密。',
  'about.how': '工作原理',
  'about.step1.title': '读取',
  'about.step1.desc': '使用 pdf.js 在本地解析你的 PDF。',
  'about.step2.title': '重建',
  'about.step2.desc': '页面以选定的分辨率重新渲染、编码，并重建为新的 PDF。',
  'about.step3.title': '搜索',
  'about.step3.desc':
    '每次尝试都会被测量。调整分辨率和质量，直到达到目标或找到最小版本。',
  'about.cta': '压缩一个 PDF',
  'about.creator.title': '创作者',
  'about.creator.role': '设计师与开发者',
  'about.creator.bio':
    '我开发了 PDFFit，让日常 PDF 处理快速、私密且免费——无需上传、无需账户、没有限制。',
  'footer.creator': '由 Saif Ahmad 创建',

  'privacy.eyebrow': '隐私',
  'privacy.heading': '你的文件始终属于你',
  'privacy.p1':
    'PDF 的每个字节都在你的浏览器中处理。文件从不上传、不存储在服务器上，也不会被记录。',
  'privacy.storage.title': '存储了什么',
  'privacy.storage.desc':
    '只会在浏览器本地存储中保存你的主题和语言选择。没有账户，没有跟踪 Cookie。',
  'privacy.network.title': '网络',
  'privacy.network.desc': '应用本身从网络加载。你的文档不会被发送到任何地方。',
  'privacy.cta': '返回压缩工具',

  'faq.eyebrow': '常见问题',
  'faq.heading': '常见问题',
  'faq.q1': '我的 PDF 会被上传到某处吗？',
  'faq.a1': '不会。一切都在你的浏览器中运行，文件绝不离开你的设备。',
  'faq.q2': '为什么压缩有时会移除文字？',
  'faq.a2':
    '为了缩小图片较多的 PDF，页面会被重新渲染为图像。只有无损压缩才能保留可选中文字，但节省更少。',
  'faq.q3': '目标大小有什么用？',
  'faq.a3':
    'PDFFit 会测量每次尝试，并调整分辨率和质量，直到文件符合你选择的大小。',
  'faq.q4': '支持哪些文件？',
  'faq.a4': '最大 100 MB 的标准 PDF。受密码保护的 PDF 需要先解锁。',
  'faq.q5': '免费吗？',
  'faq.a5': '是的。没有账户、上传或付费限制。',

  'shortcuts.title': '键盘快捷键',
  'shortcuts.aria': '键盘快捷键',
  'shortcuts.open': '打开文件',
  'shortcuts.compress': '压缩',
  'shortcuts.download': '下载结果',
  'shortcuts.pages': '浏览页面',
  'shortcuts.esc': '关闭或重新开始',
  'shortcuts.help': '查看快捷键',
  'shortcuts.hint': '随时按 ?',
  'shortcuts.closeAria': '关闭',

  'batch.summary': '{count} 个文件 · {size}',
  'batch.downloadAll': '全部下载为 ZIP',
  'batch.queued': '排队中',
  'batch.failed': '失败',
  'batch.zipEmpty': '还没有压缩好的文件。',

  'nav.tools': '工具',
  'tools.tab.compress': '压缩',
  'tools.tab.merge': '合并',
  'tools.tab.split': '拆分',
  'tools.tab.pages': '页面管理',
  'tools.tab.img2pdf': '图片转 PDF',
  'tools.tab.pdf2img': 'PDF 转图片',
  'tools.tab.imgcompress': '图片压缩',
  'controls.color': '彩色',
  'controls.bw': '黑白',
  'controls.threshold': '阈值',
  'quality.grayscaleApplied': '已应用灰度转换。',
  'quality.bwApplied': '已应用黑白转换（阈值 {threshold}）。',
  'error.invalidPdf': '此文件不是有效的 PDF。它可能已损坏或格式不受支持。',
  'password.title': '需要密码',
  'password.message': '此 PDF 受保护。请输入密码以在浏览器中解锁。',
  'password.input': 'PDF 密码',
  'password.unlock': '解锁',
  'password.cancel': '取消',
  'password.wrong': '密码不正确，请重试。',
};

const DICTIONARIES: Partial<Record<LangCode, Dict>> = { en, hi, es, fr, de, pt, ar, zh };

const STORAGE_KEY = 'pdffit-lang';
const listeners = new Set<() => void>();

function isSupported(base: string): base is LangCode {
  return LANGUAGES.some((language) => language.code === base);
}

function detectLanguage(): LangCode {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored && isSupported(stored)) return stored;
  } catch {
    // Storage may be unavailable; fall back to the browser language.
  }
  const candidates = navigator.languages?.length ? navigator.languages : [navigator.language];
  for (const candidate of candidates) {
    if (!candidate) continue;
    const base = candidate.toLowerCase().split('-')[0];
    if (isSupported(base)) return base;
  }
  return 'en';
}

let current: LangCode = detectLanguage();

export function getLang(): LangCode {
  return current;
}

export function getLanguageMeta(code: LangCode = current): LanguageMeta {
  return LANGUAGES.find((language) => language.code === code) ?? LANGUAGES[0];
}

export function t(key: string, vars?: Record<string, string | number>): string {
  const raw = DICTIONARIES[current]?.[key] ?? en[key] ?? key;
  if (!vars) return raw;
  return raw.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in vars ? String(vars[name]) : match,
  );
}

function applyAttributeTranslations(element: HTMLElement, spec: string): void {
  for (const part of spec.split(';')) {
    const [attribute, key] = part.split(':').map((value) => value.trim());
    if (attribute && key) element.setAttribute(attribute, t(key));
  }
}

export function applyTranslations(root: ParentNode = document): void {
  root.querySelectorAll<HTMLElement>('[data-i18n]').forEach((element) => {
    element.textContent = t(element.dataset.i18n ?? '');
  });
  root.querySelectorAll<HTMLElement>('[data-i18n-html]').forEach((element) => {
    element.innerHTML = t(element.dataset.i18nHtml ?? '');
  });
  root.querySelectorAll<HTMLElement>('[data-i18n-attr]').forEach((element) => {
    applyAttributeTranslations(element, element.dataset.i18nAttr ?? '');
  });
}

function applyDocumentLanguage(): void {
  const meta = getLanguageMeta();
  document.documentElement.lang = current;
  document.documentElement.dir = meta.dir;
}

export function setLang(code: LangCode, persist = true): void {
  if (!isSupported(code) || code === current) return;
  current = code;
  if (persist) {
    try {
      localStorage.setItem(STORAGE_KEY, code);
    } catch {
      // Persisting is best-effort; the choice still applies for this session.
    }
  }
  applyDocumentLanguage();
  applyTranslations(document);
  listeners.forEach((listener) => listener());
}

export function onLanguageChange(listener: () => void): void {
  listeners.add(listener);
}

export function initI18n(): void {
  applyDocumentLanguage();
  applyTranslations(document);
}
