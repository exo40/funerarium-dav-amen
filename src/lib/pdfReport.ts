import { PDFDocument, StandardFonts, rgb, type PDFPage } from 'pdf-lib';
import { LOGO_BASE64 } from './logoBase64';
import { STATUS_LABEL, DOC_TYPE_LABEL } from './labels';

export type PdfRow = { teacher: string; promo: string; order: number; montant: number; statut: string; confirmedAt: string | null };
export type PdfInput = {
  type: 'global' | 'engagements' | 'prelevements' | 'bilan';
  title: string; nature: string; lien: string; dateDeces: string; dateLimite: string; statutEvent: string;
  perimetre: string; rows: PdfRow[]; docRef: string; archived: boolean; by: string;
  minimums?: Record<string, number>; // montant minimum fixé par l'AE, par libellé de promotion
};

const GREEN = rgb(0.027, 0.243, 0.118), GOLD = rgb(0.96, 0.77, 0), INK = rgb(0.08, 0.19, 0.13), GRAY = rgb(0.4, 0.44, 0.42);
const SOFT = rgb(0.9, 0.94, 0.91), ZEBRA = rgb(0.972, 0.98, 0.972), LINE = rgb(0.84, 0.87, 0.83), WHITE = rgb(1, 1, 1);
const STATUT_COLOR: Record<string, ReturnType<typeof rgb>> = {
  preleve: rgb(0.07, 0.42, 0.22), corrige: rgb(0.1, 0.35, 0.6), en_attente: rgb(0.65, 0.45, 0), non_preleve: rgb(0.7, 0.12, 0.12), annule: GRAY,
};

const clean = (t: string) => t.replace(/[\u202f\u00a0]/g, ' ').replace(/[^\x20-\x7E\u00A1-\u00FF\u0152\u0153\u2013\u2014\u2019\u2026]/g, '?');
const money = (n: number) => clean(new Intl.NumberFormat('fr-FR').format(n)) + ' F';
const longDate = (d?: string | null) => d
  ? new Date(d.length <= 10 ? d + 'T12:00:00' : d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Porto-Novo' })
  : '—';
const shortDate = (d?: string | null) => d
  ? new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Africa/Porto-Novo' })
  : '—';

type Col = { h: string; w: number; r?: boolean };

export async function renderPdf(d: PdfInput): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const logo = await pdf.embedPng(Buffer.from(LOGO_BASE64, 'base64'));
  const W = 595, H = 842, M = 40, CW = W - 2 * M, ROW = 18;
  const docTitle = DOC_TYPE_LABEL[d.type];

  let page: PDFPage = pdf.addPage([W, H]);
  let y = H;
  let cols: Col[] = [];
  let inTable = false;

  const txt = (t: string, x: number, yy: number, size = 9, f = font, color = INK) =>
    page.drawText(clean(t), { x, y: yy, size, font: f, color });
  const rtxt = (t: string, xr: number, yy: number, size = 9, f = font, color = INK) => {
    const s = clean(t);
    page.drawText(s, { x: xr - f.widthOfTextAtSize(s, size), y: yy, size, font: f, color });
  };
  const fit = (t: string, f: typeof font, size: number, max: number) => {
    let s = clean(t);
    if (f.widthOfTextAtSize(s, size) <= max) return s;
    while (s.length > 1 && f.widthOfTextAtSize(s + '\u2026', size) > max) s = s.slice(0, -1);
    return s + '\u2026';
  };

  const thead = () => {
    page.drawRectangle({ x: M, y: y - 14, width: CW, height: 19, color: GREEN });
    let x = M;
    cols.forEach((c) => { c.r ? rtxt(c.h, x + c.w - 8, y - 8, 8.5, bold, WHITE) : txt(c.h, x + 8, y - 8, 8.5, bold, WHITE); x += c.w; });
    y -= 23;
  };
  const newPage = () => {
    page = pdf.addPage([W, H]);
    page.drawRectangle({ x: 0, y: H - 32, width: W, height: 32, color: GREEN });
    txt('FUNÉRARIUM DAV-AMEN · ' + docTitle, M, H - 21, 9, bold, WHITE);
    rtxt(fit(d.title, font, 8.5, 260), W - M, H - 21, 8.5, font, GOLD);
    y = H - 56;
    if (inTable) thead();
  };
  const ensure = (h: number) => { if (y - h < 64) newPage(); };

  const trow = (cells: string[], i: number, colors: (ReturnType<typeof rgb> | undefined)[] = [], isBold = false) => {
    ensure(ROW + 2);
    if (i % 2 === 0) page.drawRectangle({ x: M, y: y - 13, width: CW, height: ROW, color: ZEBRA });
    let x = M;
    cols.forEach((c, k) => {
      const f = isBold ? bold : font, t = fit(cells[k] ?? '', f, 9, c.w - 16), col = colors[k] ?? INK;
      c.r ? rtxt(t, x + c.w - 8, y - 9, 9, f, col) : txt(t, x + 8, y - 9, 9, f, col);
      x += c.w;
    });
    y -= ROW;
  };
  const band = (left: string, right: string) => {
    ensure(ROW * 3);
    page.drawRectangle({ x: M, y: y - 13, width: CW, height: ROW + 1, color: SOFT });
    txt(fit(left, bold, 9.5, CW - 190), M + 8, y - 8, 9.5, bold, GREEN);
    rtxt(right, M + CW - 8, y - 8, 8.5, font, GRAY);
    y -= ROW + 1;
  };

  // ---------- En-tête ----------
  page.drawRectangle({ x: 0, y: H - 88, width: W, height: 88, color: GREEN });
  page.drawRectangle({ x: 0, y: H - 92, width: W, height: 4, color: GOLD });
  page.drawRectangle({ x: M, y: H - 76, width: 60, height: 60, color: WHITE });
  const s = Math.min(54 / logo.width, 54 / logo.height);
  page.drawImage(logo, { x: M + (60 - logo.width * s) / 2, y: H - 76 + (60 - logo.height * s) / 2, width: logo.width * s, height: logo.height * s });
  txt('FUNÉRARIUM DAV-AMEN', M + 76, H - 42, 20, bold, WHITE);
  txt(docTitle, M + 76, H - 62, 12, font, GOLD);
  y = H - 118;

  // ---------- Événement ----------
  txt(fit(d.title, bold, 16, CW), M, y, 16, bold, GREEN);
  y -= 24;
  const facts: [string, string][] = [
    ['Nature', `${d.nature} · ${d.lien}`], ['Date du décès', longDate(d.dateDeces)], ['Date limite de cotisation', longDate(d.dateLimite)],
    ['Statut de l’événement', STATUS_LABEL[d.statutEvent] ?? d.statutEvent], ['Périmètre du document', d.perimetre],
  ];
  facts.forEach(([k, v], i) => {
    const x = i % 2 === 0 ? M : M + CW / 2 + 10, yy = y - Math.floor(i / 2) * 26;
    txt(k, x, yy, 8, font, GRAY);
    txt(fit(v, font, 10.5, CW / 2 - 20), x, yy - 12, 10.5, bold);
  });
  y -= 3 * 26 + 6;

  // ---------- Chiffres clés ----------
  const live = d.rows.filter((r) => r.statut !== 'annule');
  const engaged = live.reduce((a, r) => a + r.montant, 0);
  const preleve = d.rows.filter((r) => ['preleve', 'corrige'].includes(r.statut)).reduce((a, r) => a + r.montant, 0);
  const cards: [string, string][] = [
    ['Engagements', String(live.length)], ['Total engagé', money(engaged)], ['Total prélevé', money(preleve)], ['Reste à prélever', money(engaged - preleve)],
  ];
  const cw = (CW - 3 * 8) / 4;
  cards.forEach(([k, v], i) => {
    const x = M + i * (cw + 8);
    page.drawRectangle({ x, y: y - 40, width: cw, height: 44, color: SOFT });
    page.drawRectangle({ x, y: y + 2, width: cw, height: 2, color: GOLD });
    txt(k, x + 9, y - 12, 8, font, GRAY);
    txt(fit(v, bold, 13, cw - 16), x + 9, y - 30, 13, bold, GREEN);
  });
  y -= 64;

  // ---------- Tableaux ----------
  const byPromo = new Map<string, PdfRow[]>();
  [...d.rows].sort((a, b) => a.order - b.order || a.teacher.localeCompare(b.teacher, 'fr')).forEach((r) => {
    if (d.type === 'engagements' && r.statut === 'annule') return;
    (byPromo.get(r.promo) ?? byPromo.set(r.promo, []).get(r.promo)!).push(r);
  });
  const sum = (rs: PdfRow[]) => {
    const e = rs.filter((r) => r.statut !== 'annule').reduce((a, r) => a + r.montant, 0);
    const p = rs.filter((r) => ['preleve', 'corrige'].includes(r.statut)).reduce((a, r) => a + r.montant, 0);
    return { n: rs.filter((r) => r.statut !== 'annule').length, e, p, reste: e - p };
  };
  const summaryTable = (title: string) => {
    ensure(70);
    txt(title, M, y, 11, bold, GREEN); y -= 10;
    cols = [{ h: 'Promotion', w: CW - 370 }, { h: 'Minimum', w: 70, r: true }, { h: 'Engag.', w: 60, r: true }, { h: 'Engagé', w: 80, r: true }, { h: 'Prélevé', w: 80, r: true }, { h: 'Reste', w: 80, r: true }];
    inTable = true; thead();
    let i = 0;
    byPromo.forEach((rs, promo) => { const t = sum(rs); const mn = d.minimums?.[promo]; trow([promo, mn ? money(mn) : '—', String(t.n), money(t.e), money(t.p), money(t.reste)], i++); });
    trow(['TOTAL', '', String(live.length), money(engaged), money(preleve), money(engaged - preleve)], 0, [], true);
    inTable = false; y -= 14;
  };
  const detailTable = (title: string, withStatus: boolean) => {
    ensure(90);
    txt(title, M, y, 11, bold, GREEN); y -= 10;
    cols = withStatus
      ? [{ h: 'Enseignant', w: CW - 300 }, { h: 'Engagé', w: 90, r: true }, { h: 'Statut', w: 100 }, { h: 'Prélevé le', w: 110 }]
      : [{ h: 'Enseignant', w: CW - 140 }, { h: 'Montant engagé', w: 140, r: true }];
    inTable = true; thead();
    byPromo.forEach((rs, promo) => {
      const t = sum(rs);
      band(promo, `${d.minimums?.[promo] ? `Minimum ${money(d.minimums[promo])} · ` : ''}${t.n} engagement${t.n > 1 ? 's' : ''} · ${money(t.e)}`);
      rs.forEach((r, i) => withStatus
        ? trow([r.teacher, money(r.montant), STATUS_LABEL[r.statut] ?? r.statut, ['preleve', 'corrige'].includes(r.statut) ? shortDate(r.confirmedAt) : '—'], i, [undefined, undefined, STATUT_COLOR[r.statut]])
        : trow([r.teacher, money(r.montant)], i));
    });
    inTable = false;
  };

  if (d.type === 'bilan') summaryTable('Bilan par promotion');
  else if (d.type === 'global') { summaryTable('Récapitulatif par promotion'); detailTable('Détail des engagements et prélèvements', true); }
  else if (d.type === 'prelevements') detailTable('État des prélèvements', true);
  else detailTable('État des engagements', false);

  // ---------- Totaux ----------
  ensure(78);
  y -= 14;
  page.drawRectangle({ x: M, y: y - 52, width: CW, height: 60, color: SOFT });
  page.drawRectangle({ x: M, y: y - 52, width: 4, height: 60, color: GREEN });
  ([['Total engagé', money(engaged)], ['Total prélevé', money(preleve)], ['Reste à prélever', money(engaged - preleve)]] as [string, string][]).forEach(([k, v], i) => {
    txt(k, M + 18, y - 8 - i * 18, 11, bold, GREEN);
    rtxt(v, M + CW - 16, y - 8 - i * 18, 11, bold, INK);
  });

  // ---------- Pied de page ----------
  const stamp = new Date().toLocaleString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Porto-Novo' });
  const all = pdf.getPages();
  all.forEach((p, i) => {
    p.drawLine({ start: { x: M, y: 46 }, end: { x: W - M, y: 46 }, thickness: 0.6, color: LINE });
    const left = `FUNÉRARIUM DAV-AMEN · ${d.archived ? 'Réf. ' + d.docRef : 'Aperçu non archivé'} · généré le ${stamp} par ${d.by}`;
    p.drawText(fit(left, font, 7.5, CW - 70), { x: M, y: 32, size: 7.5, font, color: GRAY });
    const pg = `Page ${i + 1} / ${all.length}`;
    p.drawText(pg, { x: W - M - font.widthOfTextAtSize(pg, 7.5), y: 32, size: 7.5, font, color: GRAY });
  });
  return pdf.save();
}
