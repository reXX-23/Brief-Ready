import type { Brief } from '@repo/core';
import { briefPdfHtml } from './brief-pdf-html';

export async function exportBriefPdf(brief: Brief) {
  const url = URL.createObjectURL(new Blob([briefPdfHtml(brief)], { type: 'text/html' }));
  const preview = window.open(url, '_blank');
  if (!preview) {
    URL.revokeObjectURL(url);
    throw new Error('Allow pop-ups to save your brief as a PDF.');
  }
  preview.opener = null;
  preview.onload = async () => {
    URL.revokeObjectURL(url);
    await preview.document.fonts.ready;
    preview.print();
  };
}
