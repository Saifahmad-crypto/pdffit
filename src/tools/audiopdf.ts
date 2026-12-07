import { $, getPdfjs, hideToolError, setStatus, setupSinglePdf, showToolError } from './shared';

export function setupAudioPdf() {
  const state = setupSinglePdf('audiopdf');
  const rateSelect = $<HTMLSelectElement>('audiopdf-rate');
  const voiceSelect = $<HTMLSelectElement>('audiopdf-voice');
  const playBtn = $<HTMLButtonElement>('audiopdf-btn');
  const stopBtn = $<HTMLButtonElement>('audiopdf-stop');
  const textBox = $<HTMLTextAreaElement>('audiopdf-text');
  let cachedText = '';

  const populateVoices = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const voices = window.speechSynthesis.getVoices();
    if (!voices.length) return;
    const prev = voiceSelect.value;
    voiceSelect.innerHTML = '';
    for (const v of voices) {
      const opt = document.createElement('option');
      opt.value = v.name;
      opt.textContent = `${v.name} (${v.lang})`;
      voiceSelect.appendChild(opt);
    }
    if (prev) voiceSelect.value = prev;
  };

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    populateVoices();
    window.speechSynthesis.addEventListener?.('voiceschanged', populateVoices);
  }

  playBtn.addEventListener('click', () => {
    void (async () => {
      if (!state.bytes) return;
      hideToolError('audiopdf-error');
      setStatus('audiopdf-status', 'Extracting text for audio…');
      try {
        const pdfjs = await getPdfjs();
        const doc = await pdfjs.getDocument({ data: state.bytes.slice() }).promise;
        const parts: string[] = [];
        for (let i = 1; i <= doc.numPages; i++) {
          const page = await doc.getPage(i);
          const content = await page.getTextContent();
          const line = content.items
            .map((it) => ('str' in it ? it.str : ''))
            .join(' ')
            .replace(/\s+/g, ' ')
            .trim();
          if (line) parts.push(line);
        }
        await doc.cleanup();
        cachedText = parts.join('\n\n');
        if (!cachedText) {
          showToolError('audiopdf-error', 'No selectable text found in this PDF (try OCR first).');
          return;
        }
        textBox.value = cachedText;
        textBox.classList.remove('hidden');

        if ('speechSynthesis' in window) {
          window.speechSynthesis.cancel();
          const utter = new SpeechSynthesisUtterance(cachedText.slice(0, 15000));
          utter.rate = Number(rateSelect.value) || 1;
          const chosen = window.speechSynthesis.getVoices().find((v) => v.name === voiceSelect.value);
          if (chosen) utter.voice = chosen;
          utter.onend = () => {
            setStatus('audiopdf-status', 'Finished reading.');
            stopBtn.disabled = true;
          };
          window.speechSynthesis.speak(utter);
          stopBtn.disabled = false;
          setStatus('audiopdf-status', 'Playing audio…');
        } else {
          setStatus('audiopdf-status', 'Text extracted (SpeechSynthesis not supported in this browser).');
        }
      } catch {
        showToolError('audiopdf-error', 'Could not read text from this PDF.');
      }
    })();
  });

  stopBtn.addEventListener('click', () => {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    stopBtn.disabled = true;
    setStatus('audiopdf-status', 'Stopped.');
  });
}
