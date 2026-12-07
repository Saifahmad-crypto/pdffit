import {
  $,
  attachToolChain,
  baseName,
  downloadBlob,
  formatBytes,
  getPdfLib,
  hideToolError,
  loadPdf,
  pdfBlob,
  resetToolResult,
  setStatus,
  setupSinglePdf,
  showToolError,
} from './shared';

interface FieldControl {
  name: string;
  kind: 'text' | 'checkbox' | 'dropdown';
  el: HTMLInputElement | HTMLSelectElement;
}

export function setupFormFill() {
  const fieldsContainer = $('formfill-fields');
  const flattenCheck = $<HTMLInputElement>('formfill-flatten');
  let controls: FieldControl[] = [];
  let output: Uint8Array | null = null;

  const state = setupSinglePdf('formfill', {
    onLoad: (s) => {
      void (async () => {
        if (!s.bytes) return;
        controls = [];
        fieldsContainer.innerHTML = '';
        fieldsContainer.classList.add('hidden');
        try {
          const doc = await loadPdf(s.bytes);
          const form = doc.getForm();
          const fields = form.getFields();
          const { PDFTextField, PDFCheckBox, PDFDropdown } = await getPdfLib();

          if (fields.length === 0) {
            fieldsContainer.innerHTML = '<p class="muted" style="margin:0;">No interactive AcroForm fields found in this PDF. Use <strong>Annotate / Edit</strong> to type onto flat PDFs.</p>';
            fieldsContainer.classList.remove('hidden');
            return;
          }

          for (const field of fields) {
            const name = field.getName();
            const label = document.createElement('label');
            label.className = 'tool-field';
            const span = document.createElement('span');
            span.textContent = name;
            label.appendChild(span);

            if (field instanceof PDFCheckBox) {
              const input = document.createElement('input');
              input.type = 'checkbox';
              input.checked = field.isChecked();
              label.appendChild(input);
              controls.push({ name, kind: 'checkbox', el: input });
            } else if (field instanceof PDFDropdown) {
              const select = document.createElement('select');
              select.className = 'tool-input';
              const selected = field.getSelected();
              for (const opt of field.getOptions()) {
                const o = document.createElement('option');
                o.value = opt;
                o.textContent = opt;
                o.selected = selected.includes(opt);
                select.appendChild(o);
              }
              label.appendChild(select);
              controls.push({ name, kind: 'dropdown', el: select });
            } else if (field instanceof PDFTextField) {
              const input = document.createElement('input');
              input.type = 'text';
              input.className = 'tool-input';
              input.value = field.getText() ?? '';
              label.appendChild(input);
              controls.push({ name, kind: 'text', el: input });
            } else {
              continue;
            }
            fieldsContainer.appendChild(label);
          }
          fieldsContainer.classList.remove('hidden');
        } catch {
          fieldsContainer.innerHTML = '<p class="muted" style="margin:0;">Could not inspect form fields in this PDF.</p>';
          fieldsContainer.classList.remove('hidden');
        }
      })();
    },
  });

  $('formfill-btn').addEventListener('click', () => {
    void (async () => {
      if (!state.bytes) return;
      hideToolError('formfill-error');
      resetToolResult('formfill');
      setStatus('formfill-status', 'Filling form fields…');
      try {
        const doc = await loadPdf(state.bytes);
        const form = doc.getForm();
        for (const c of controls) {
          if (c.kind === 'checkbox') {
            const cb = form.getCheckBox(c.name);
            if ((c.el as HTMLInputElement).checked) cb.check();
            else cb.uncheck();
          } else if (c.kind === 'dropdown') {
            form.getDropdown(c.name).select(c.el.value);
          } else {
            form.getTextField(c.name).setText(c.el.value);
          }
        }
        if (flattenCheck.checked && controls.length > 0) {
          form.flatten();
        }
        output = new Uint8Array(await doc.save());
        $('formfill-result-info').textContent = `Updated ${controls.length} field${controls.length === 1 ? '' : 's'} · ${formatBytes(output.length)}`;
        $('formfill-result').classList.remove('hidden');
        attachToolChain(
          $('formfill-result'),
          [{ id: 'compress', label: 'Compress PDF' }],
          () => (output ? { bytes: output, name: `${baseName(state.file?.name ?? 'form')}-filled.pdf` } : null),
        );
      } catch {
        showToolError('formfill-error', 'Could not save form values for this PDF.');
      } finally {
        setStatus('formfill-status', '');
      }
    })();
  });

  $('formfill-download').addEventListener('click', () => {
    if (output) downloadBlob(pdfBlob(output), `${baseName(state.file?.name ?? 'form')}-filled.pdf`);
  });
}
