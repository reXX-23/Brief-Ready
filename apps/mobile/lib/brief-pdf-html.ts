import { detailStatus, getBriefQuestions, type Brief } from '@repo/core';

function escapeHtml(value: string) {
  return value.replace(
    /[&<>"']/g,
    (character) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      })[character]!
  );
}

function paragraphs(value: string) {
  return value
    .trim()
    .split(/\n\s*\n/)
    .map((paragraph) => `<p>${escapeHtml(paragraph).replace(/\n/g, '<br>')}</p>`)
    .join('');
}

export function briefPdfHtml(brief: Brief, fonts?: { regular: string; semibold: string }) {
  const questions = getBriefQuestions(brief);
  const sections = [...new Set(questions.map((question) => question.section))];
  const updated = new Date(brief.updatedAt ?? brief.createdAt);
  const date = Number.isNaN(updated.getTime())
    ? ''
    : updated.toLocaleDateString('en', { month: 'long', day: 'numeric', year: 'numeric' });
  const content = sections
    .map((section, index) => {
      const details = questions
        .filter((question) => question.section === section)
        .map((question) => {
          const answer = (brief.answers?.[question.id] ?? '').trim();
          const status = detailStatus(question, answer);
          const attachments = (question.attachments ?? [])
            .map((attachment) => {
              // Only embed raster image data; never load URLs or user-authored HTML in the document.
              const image =
                attachment.kind === 'image' &&
                /^data:image\/(?:png|jpe?g|webp|gif);base64,[a-z0-9+/=\s]+$/i.test(
                  attachment.dataUrl
                );
              return `<figure>${image ? `<img src="${escapeHtml(attachment.dataUrl)}" alt="${escapeHtml(attachment.name)}">` : ''}<figcaption>${attachment.kind === 'audio' ? 'Audio attachment: ' : ''}${escapeHtml(attachment.name)}</figcaption></figure>`;
            })
            .join('');
          return `<article><header class="detail-heading"><h3>${escapeHtml(question.label)}</h3><span class="status ${status.value}">${escapeHtml(status.label)}</span></header>${answer ? paragraphs(answer) : '<p class="muted">No notes added yet.</p>'}${attachments}</article>`;
        })
        .join('');
      return `<section><h2><span class="number">${String(index + 1).padStart(2, '0')}</span>${escapeHtml(section)}</h2>${details}</section>`;
    })
    .join('');

  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(brief.title || 'Untitled brief')}</title><style>
  ${fonts ? `@font-face{font-family:Dazzed;src:url(data:font/ttf;base64,${fonts.regular}) format('truetype');font-weight:400}@font-face{font-family:Dazzed;src:url(data:font/ttf;base64,${fonts.semibold}) format('truetype');font-weight:600}` : ''}
  @page{size:A4;margin:18mm 18mm 20mm}
  *{box-sizing:border-box}html{background:#fff;color:#20201e;font-family:Dazzed,-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif;font-size:11.5pt;line-height:1.7}body{margin:0;-webkit-print-color-adjust:exact;print-color-adjust:exact;overflow-wrap:anywhere}
  .brand{font-size:9pt;font-weight:600;letter-spacing:.08em;color:#66665f;margin-bottom:24px}.cover{border-bottom:1px solid #deded8;padding-bottom:24px;margin-bottom:28px}.category{display:inline-block;font-size:9pt;font-weight:600;background:#f0f0ed;color:#565650;border-radius:6px;padding:5px 10px}h1{font-size:28pt;line-height:1.18;letter-spacing:-.7px;font-weight:600;margin:14px 0 12px}.date,.muted{color:#73736b}.date{font-size:9.5pt}.overview{padding:20px 22px;background:#f4f4f1;border-radius:12px;margin-bottom:30px}.overview h2{border:0;margin:0 0 10px;padding:0;font-size:13pt}.overview p:last-child{margin-bottom:0}
  section{margin:30px 0}h2{font-size:18pt;font-weight:600;line-height:1.35;display:flex;align-items:center;gap:12px;border-bottom:1px solid #deded8;padding-bottom:12px;margin:0 0 22px;break-after:avoid;page-break-after:avoid}.number{font-size:10pt;line-height:1.5;padding:5px 8px;border-radius:6px;background:#f0f0ed;color:#676760}article{padding-bottom:20px;margin-bottom:22px;border-bottom:1px solid #e9e9e4}.detail-heading{margin-bottom:10px;break-inside:avoid;break-after:avoid}h3{font-size:13pt;line-height:1.45;font-weight:600;margin:0 0 7px;break-after:avoid}.status{font-size:8pt;line-height:1.4;font-weight:600;display:inline-block;border-radius:4px;padding:4px 7px;background:#f0f0ed;color:#62625a}.in-progress{background:#edf4ff;color:#285b9f}.ready{background:#edf7ef;color:#287447}p{margin:0 0 12px;orphans:3;widows:3;white-space:normal}figure{margin:16px 0;break-inside:avoid}img{display:block;max-width:100%;max-height:220mm;object-fit:contain;border:1px solid #e5e5df;border-radius:8px}figcaption{font-size:9pt;color:#73736b;margin-top:7px}footer{border-top:1px solid #deded8;margin-top:32px;padding-top:12px;font-size:9pt;color:#73736b;break-inside:avoid}
  </style></head><body><div class="brand">BRIEFREADY / PROJECT BRIEF</div><div class="cover"><div class="category">${escapeHtml(brief.category)} brief</div><h1>${escapeHtml(brief.title || 'Untitled brief')}</h1>${date ? `<div class="date">Updated ${escapeHtml(date)}</div>` : ''}</div>${brief.request.trim() ? `<div class="overview"><h2>Project overview</h2>${paragraphs(brief.request)}</div>` : ''}${content || '<p class="muted">No project details added yet.</p>'}<footer>Prepared with BriefReady</footer></body></html>`;
}
