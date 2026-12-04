const PDFDocument = require('pdfkit');

const MARGEN = 36;
const ALTO_FILA = 18;
const AZUL = '#0C1C40';
const GRIS = '#667085';

// Escribe un PDF (A4 horizontal) con una tabla por hoja y lo envía a `salida` (la respuesta HTTP).
// Cada hoja: { hoja, columnas: [titulo], filas: [[valor]] }. Texto largo se recorta con "…" para no romper la fila.
function escribirPdf(salida, { titulo, subtitulo, hojas }) {
  const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: MARGEN, info: { Title: titulo, Author: 'Click & Serve' } });
  doc.pipe(salida);

  doc.font('Helvetica-Bold').fontSize(16).fillColor(AZUL).text(titulo, MARGEN, MARGEN);
  doc.font('Helvetica').fontSize(9).fillColor(GRIS).text(subtitulo);
  doc.moveDown(1);

  const ancho = doc.page.width - MARGEN * 2;
  const limiteY = () => doc.page.height - MARGEN - ALTO_FILA;

  function fila(celdas, anchoCol, { negrita = false, fondo = null } = {}) {
    if (doc.y > limiteY()) doc.addPage();
    const y = doc.y;
    if (fondo) doc.rect(MARGEN, y, ancho, ALTO_FILA).fill(fondo);
    doc.font(negrita ? 'Helvetica-Bold' : 'Helvetica').fontSize(8).fillColor(AZUL);
    celdas.forEach((c, i) => {
      doc.text(String(c ?? ''), MARGEN + i * anchoCol + 3, y + 5, { width: anchoCol - 6, height: ALTO_FILA - 6, ellipsis: true, lineBreak: false });
    });
    doc.moveTo(MARGEN, y + ALTO_FILA).lineTo(MARGEN + ancho, y + ALTO_FILA).strokeColor('#E6E9EE').lineWidth(0.5).stroke();
    doc.x = MARGEN;
    doc.y = y + ALTO_FILA;
  }

  for (const h of hojas) {
    if (doc.y > limiteY() - ALTO_FILA * 2) doc.addPage();
    doc.font('Helvetica-Bold').fontSize(12).fillColor(AZUL).text(`${h.hoja} (${h.filas.length})`, MARGEN, doc.y);
    doc.moveDown(0.4);
    if (h.filas.length === 0) {
      doc.font('Helvetica').fontSize(9).fillColor(GRIS).text('Sin registros en este periodo.', MARGEN, doc.y);
      doc.moveDown(1);
      continue;
    }
    const anchoCol = ancho / h.columnas.length;
    fila(h.columnas, anchoCol, { negrita: true, fondo: '#F7F8F9' });
    for (const f of h.filas) fila(f, anchoCol);
    doc.moveDown(1.2);
  }

  doc.end();
}

module.exports = { escribirPdf };
