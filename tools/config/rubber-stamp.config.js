/**
 * Per-tool configuration for the shared tool-page template.
 * 
 * Each config maps tool logical names to their metadata and initialization.
 * The generation script reads this to produce individual tool pages.
 */
export const toolConfigs = {
  rubberStamp: {
    // SEO / page title
    title: 'PDF Rubber Stamp Online Free — PAID, APPROVED, DRAFT | PDFFit',

    // Heading hierarchy (i18n keys or plain text)
    h1Key: 'tools.stamp-title',       // <h1 data-i18n="tools.stamp-title">
    h1Text: 'Stamp PAID, APPROVED, or CONFIDENTIAL on PDFs.', // fallback plain text

    // Eyebrow above H1
    eyebrowKey: 'tools.stamp',        // <span data-i18n="tools.stamp">Rubber stamp</span>
    eyebrowText: 'Rubber stamp',      // fallback plain text

    // Description (i18n key or plain text)
    descKey: 'tools.stamp-desc',      // <p class="tools-lede" data-i18n="tools.stamp-desc">
    descText: 'Apply crisp vector office stamps with optional today\'s date, custom colors, and corner or diagonal placement.', // fallback

    // FAQ items (can be i18n keys or plain {question, answer})
    faq: [
      {
        question: 'Is stamping really private?',
        answer: 'Yes. Everything runs locally in your browser. Your PDFs and stamp data are never uploaded to any server.'
      },
      {
        question: 'Is there a file size limit or daily cap?',
        answer: 'There is no daily limit, watermark, or account required. Standard PDFs up to 100 MB run smoothly in modern browsers.'
      },
      {
        question: 'Does it work on mobile phones and tablets?',
        answer: 'Yes. PDFFit is responsive and works on Chrome, Safari, Firefox, and Edge across desktop, tablet, and mobile.'
      }
    ],

    // Related tools (2-3 links shown below the tool)
    relatedTools: [
      { name: 'Merge PDFs', href: './merge-pdf', i18n: 'tools.merge' },
      { name: 'Split PDF', href: './split-pdf', i18n: 'tools.split' },
      { name: 'Compress PDF', href: './compress-pdf', i18n: 'tools.compress' }
    ],

    // Which tool module to mount and how
    toolModule: './src/tools/stamp',   // without .js/.ts extension; resolved relative to the page
    toolInit: {
      // Element IDs that setupStamp expects (or null if using default DOM from template)
      dropId: 'stamp-drop',
      btnId: 'stamp-btn',
      presetId: 'stamp-preset',
      colorId: 'stamp-color',
      posId: 'stamp-pos',
      dateId: 'stamp-date',
      pagesId: 'stamp-pages',
      errorId: 'stamp-error'
    }
  }
};