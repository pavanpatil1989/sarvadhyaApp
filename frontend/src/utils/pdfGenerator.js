import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

/**
 * Sarvdnya Glass — Professional Invoice PDF
 * Style: Clean white, grey accents — similar to Flipkart/Amazon invoice
 */
export async function generateInvoicePDF(invoice) {
  const doc    = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageW  = doc.internal.pageSize.getWidth();
  const pageH  = doc.internal.pageSize.getHeight();
  const margin = 14;
  const cW     = pageW - margin * 2;

  // ── Colour palette (no purple) ────────────────────────────────────────────
  const BLACK      = [15,  15,  15 ];
  const DARK_GREY  = [50,  50,  50 ];
  const MID_GREY   = [100, 100, 100];
  const LIGHT_GREY = [180, 180, 180];
  const PALE_GREY  = [245, 245, 245];
  const WHITE      = [255, 255, 255];
  const DIVIDER    = [220, 220, 220];
  const HEADER_BG  = [30,  30,  30 ];   // near-black header bar
  const ACCENT     = [37,  99,  235];   // blue accent for invoice number only

  // ── Helpers ───────────────────────────────────────────────────────────────
  function fmtDate(d) {
    if (!d) return '-';
    const p = d.split('-');
    if (p.length === 3) return `${p[2]}/${p[1]}/${p[0]}`;
    return d;
  }

  function rs(n) {
    return `Rs. ${parseFloat(n).toFixed(2)}`;
  }

  // ══════════════════════════════════════════════════════════════════════════
  // HEADER — dark bar with company name
  // ══════════════════════════════════════════════════════════════════════════
  doc.setFillColor(...HEADER_BG);
  doc.rect(0, 0, pageW, 30, 'F');

  // Company name
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(...WHITE);
  doc.text('SARVDNYA GLASS', margin, 18);

  // Tagline
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...LIGHT_GREY);
  doc.text('Glass & Aluminium Works', margin, 24);

  // "TAX INVOICE" label — right side
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...WHITE);
  doc.text('TAX INVOICE', pageW - margin, 16, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(...LIGHT_GREY);
  doc.text('Original for Recipient', pageW - margin, 22, { align: 'right' });

  // ══════════════════════════════════════════════════════════════════════════
  // META STRIP — light grey band below header
  // ══════════════════════════════════════════════════════════════════════════
  doc.setFillColor(...PALE_GREY);
  doc.rect(0, 30, pageW, 18, 'F');

  // thin top border on strip
  doc.setDrawColor(...DIVIDER);
  doc.setLineWidth(0.2);
  doc.line(0, 30, pageW, 30);
  doc.line(0, 48, pageW, 48);

  const metaItems = [
    { label: 'Invoice No.',  value: invoice.invoice_id || 'DRAFT' },
    { label: 'Invoice Date', value: fmtDate(invoice.date) },
    { label: 'Status',       value: 'PAID' },
  ];

  const colW = cW / metaItems.length;
  metaItems.forEach((m, i) => {
    const x = margin + i * colW;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(...MID_GREY);
    doc.text(m.label, x, 37);

    // Invoice number gets blue accent
    if (i === 0) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(...ACCENT);
    } else {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(...DARK_GREY);
    }
    doc.text(m.value, x, 44);

    // vertical divider between columns
    if (i < metaItems.length - 1) {
      doc.setDrawColor(...DIVIDER);
      doc.setLineWidth(0.3);
      doc.line(margin + (i + 1) * colW - 4, 32, margin + (i + 1) * colW - 4, 46);
    }
  });

  // ══════════════════════════════════════════════════════════════════════════
  // BILL TO
  // ══════════════════════════════════════════════════════════════════════════
  let y = 56;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(...MID_GREY);
  doc.text('BILL TO', margin, y);

  y += 5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(...BLACK);
  doc.text(invoice.customer_name || '-', margin, y);

  if (invoice.customer_phone) {
    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...MID_GREY);
    doc.text(`Phone: ${invoice.customer_phone}`, margin, y);
  }

  // thin divider
  y += 7;
  doc.setDrawColor(...DIVIDER);
  doc.setLineWidth(0.3);
  doc.line(margin, y, pageW - margin, y);
  y += 6;

  // ══════════════════════════════════════════════════════════════════════════
  // ITEMS TABLE
  // ══════════════════════════════════════════════════════════════════════════
  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [['#', 'Item Description', 'Qty', 'Rate (Rs.)', 'Amount (Rs.)']],
    body: invoice.items.map((it, i) => [
      i + 1,
      it.item,
      parseFloat(it.qty),
      parseFloat(it.rate).toFixed(2),
      parseFloat(it.total).toFixed(2),
    ]),
    headStyles: {
      fillColor: PALE_GREY,
      textColor: DARK_GREY,
      fontStyle: 'bold',
      fontSize: 7.5,
      cellPadding: { top: 4, bottom: 4, left: 4, right: 4 },
      lineColor: DIVIDER,
      lineWidth: 0.3,
    },
    bodyStyles: {
      fontSize: 8.5,
      textColor: DARK_GREY,
      cellPadding: { top: 4, bottom: 4, left: 4, right: 4 },
      lineColor: DIVIDER,
      lineWidth: 0.2,
    },
    alternateRowStyles: {
      fillColor: [252, 252, 252],
    },
    columnStyles: {
      0: { cellWidth: 10,  halign: 'center', textColor: MID_GREY },
      1: { cellWidth: 'auto' },
      2: { cellWidth: 18,  halign: 'right' },
      3: { cellWidth: 32,  halign: 'right' },
      4: { cellWidth: 34,  halign: 'right', fontStyle: 'bold', textColor: BLACK },
    },
    theme: 'grid',
    tableLineColor: DIVIDER,
    tableLineWidth: 0.3,
  });

  // ══════════════════════════════════════════════════════════════════════════
  // TOTALS BLOCK — right-aligned, Flipkart style
  // ══════════════════════════════════════════════════════════════════════════
  const tableEndY = doc.lastAutoTable.finalY;
  const boxX      = pageW - margin - 80;
  let   ty        = tableEndY + 5;

  // Subtotal row
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...MID_GREY);
  doc.text('Subtotal', boxX, ty);
  doc.setTextColor(...DARK_GREY);
  doc.text(rs(invoice.total), pageW - margin, ty, { align: 'right' });

  ty += 4.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...MID_GREY);
  doc.text('Shipping & Handling', boxX, ty);
  doc.text('FREE', pageW - margin, ty, { align: 'right' });

  // divider
  ty += 4;
  doc.setDrawColor(...DIVIDER);
  doc.setLineWidth(0.3);
  doc.line(boxX, ty, pageW - margin, ty);

  // Grand total — dark filled box
  ty += 2;
  doc.setFillColor(...HEADER_BG);
  doc.roundedRect(boxX - 2, ty, pageW - margin - boxX + 2, 13, 2, 2, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...LIGHT_GREY);
  doc.text('TOTAL AMOUNT', boxX + 2, ty + 8.5);

  doc.setFontSize(11);
  doc.setTextColor(...WHITE);
  doc.text(rs(invoice.total), pageW - margin - 2, ty + 8.5, { align: 'right' });

  // ══════════════════════════════════════════════════════════════════════════
  // TERMS / NOTE
  // ══════════════════════════════════════════════════════════════════════════
  ty += 20;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(...LIGHT_GREY);
  doc.text('This is a computer-generated invoice and does not require a signature.', margin, ty);

  // ══════════════════════════════════════════════════════════════════════════
  // FOOTER
  // ══════════════════════════════════════════════════════════════════════════
  const footerY = pageH - 14;

  doc.setFillColor(...PALE_GREY);
  doc.rect(0, footerY - 4, pageW, 18, 'F');

  doc.setDrawColor(...DIVIDER);
  doc.setLineWidth(0.2);
  doc.line(0, footerY - 4, pageW, footerY - 4);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(...DARK_GREY);
  doc.text('Sarvdnya Glass & Aluminium Works', margin, footerY + 2);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(...MID_GREY);
  doc.text(`Generated: ${new Date().toLocaleDateString('en-IN')}`, pageW / 2, footerY + 2, { align: 'center' });
  doc.text('Page 1 of 1', pageW - margin, footerY + 2, { align: 'right' });

  // ── Save / Share ──────────────────────────────────────────────────────────
  const safeName = (invoice.customer_name || 'Customer').replace(/\s+/g, '_');
  const filename = invoice.invoice_id
    ? `Invoice_${invoice.invoice_id}.pdf`
    : `Invoice_${safeName}_${invoice.date || 'draft'}.pdf`;

  if (navigator.canShare) {
    try {
      const pdfBlob = doc.output('blob');
      const file = new File([pdfBlob], filename, { type: 'application/pdf' });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: `Invoice — ${invoice.customer_name || 'Sarvdnya Glass'}`,
          text: `Invoice for Rs. ${parseFloat(invoice.total).toFixed(2)} dated ${invoice.date || ''}`,
          files: [file],
        });
        return;
      }
    } catch (err) {
      if (err.name === 'AbortError') return;
      console.warn('Share failed, falling back to download:', err);
    }
  }

  doc.save(filename);
}
