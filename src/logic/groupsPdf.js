/**
 * Dynamic, offline, zero-dependency A4 PDF generator for group compositions.
 * Renders crisp high-DPI A4 pages via HTML5 Canvas (preserving full Slovenian
 * Unicode č/š/ž and the official PGD Trebija emblem) and packages them into
 * a standards-compliant multi-page PDF 1.4 binary document.
 */

import { STRINGS, formatCount, PLURALS } from '../strings.sl.js';
import { getGroupColor, isLightHexColor } from './tournament.js';

// A4 portrait dimensions in PDF points (72 pt/in) and render pixels (240 DPI)
export const A4_PT_W = 595.28;
export const A4_PT_H = 841.89;
const RENDER_DPI = 240;
const PAGE_W = Math.round((A4_PT_W / 72) * RENDER_DPI); // 1984 px
const PAGE_H = Math.round((A4_PT_H / 72) * RENDER_DPI); // 2806 px

// Print-friendly firefighter palette (matching the official rules PDFs)
const C_RED = '#C81E1E';
const C_RED_SOFT = '#FEF2F2';
const C_EMBER = '#EA580C';
const C_AMBER_BG = '#FFFBEB';
const C_AMBER_BORDER = '#D97706';
const C_GREEN = '#15803D';
const C_BLUE = '#1D4ED8';
const C_DARK = '#111827';
const C_TEXT = '#1F2937';
const C_MUTED = '#4B5563';
const C_BORDER = '#CBD5E1';
const C_LIGHT_BG = '#F8FAFC';

// Layout geometry in normalized units (page width = 100, height = 141.4)
const UNIT = PAGE_W / 100; // ~19.84 px per unit
const PAGE_H_U = PAGE_H / UNIT; // ~141.43 units
const MARGIN_X = 5.2;
const CONTENT_W = 100 - MARGIN_X * 2; // 89.6
const COL_GAP = 3.2;
const CARD_W = (CONTENT_W - COL_GAP) / 2; // 43.2
const ROW_GAP = 3.2;

const HEADER_TOP_Y = 4.0;
const HEADER_H = 16.0;
const GRID_START_Y_PAGE1 = HEADER_TOP_Y + HEADER_H + 3.8; // 23.8
const GRID_START_Y_CONT = 13.5;
const FOOTER_SAFE_Y = PAGE_H_U - 10.5; // ~130.9

const CARD_HEADER_H = 7.4;
const CARD_PAD_TOP = 2.0;
const CARD_PAD_BOTTOM = 2.2;
const SLOT_ROW_H = 6.2; // ~13 mm per row — comfortable for pen handwriting

/**
 * Pure helper: resolve group members and add write-in empty slots whenever
 * a group has fewer members than `preferredGroupSize`.
 *
 * @param {Array<{id: string, name: string, memberIds: string[]}>} groups
 * @param {Array<{id: string, name: string}>} members
 * @param {number} preferredGroupSize
 */
export function buildGroupPdfEntries(groups, members, preferredGroupSize) {
  const membersById = new Map((members || []).map((m) => [m.id, m.name]));
  const targetSize = Math.max(1, Math.round(Number(preferredGroupSize) || 1));

  return (groups || []).map((group, index) => {
    const memberNames = (group.memberIds || [])
      .map((id) => membersById.get(id))
      .filter((name) => typeof name === 'string' && name.length > 0);
    const filledCount = memberNames.length;
    const emptySlots = Math.max(0, targetSize - filledCount);
    const totalSlots = filledCount + emptySlots;

    const slots = [];
    for (let i = 0; i < totalSlots; i += 1) {
      const name = i < filledCount ? memberNames[i] : null;
      slots.push({
        index: i + 1,
        name,
        isEmpty: name === null,
      });
    }

    return {
      id: group.id,
      index,
      name: group.name,
      color: getGroupColor(group, index),
      filledCount,
      emptySlots,
      totalSlots,
      targetSize,
      slots,
    };
  });
}

/**
 * Compute height of a group card in normalized units.
 */
export function computeCardHeight(slotCount) {
  const rows = Math.max(1, Number(slotCount) || 1);
  return CARD_HEADER_H + CARD_PAD_TOP + rows * SLOT_ROW_H + CARD_PAD_BOTTOM;
}

/**
 * Pure helper: pair entries into 2-column rows and paginate them across A4 pages
 * so no card ever overflows into the footer.
 *
 * @param {Array} entries - Output of `buildGroupPdfEntries`
 * @returns {Array<Array<{ left: object, right: object | null, rowHeight: number }>>}
 */
export function paginateGroupEntries(entries) {
  if (!entries || entries.length === 0) return [];

  const rows = [];
  for (let i = 0; i < entries.length; i += 2) {
    const left = entries[i];
    const right = entries[i + 1] || null;
    const maxSlots = Math.max(left.totalSlots, right ? right.totalSlots : 0);
    rows.push({
      left,
      right,
      rowHeight: computeCardHeight(maxSlots),
    });
  }

  const pages = [];
  let currentPage = [];
  let cursorY = GRID_START_Y_PAGE1;

  for (const row of rows) {
    const needed = currentPage.length === 0 ? row.rowHeight : ROW_GAP + row.rowHeight;
    if (currentPage.length > 0 && cursorY + needed > FOOTER_SAFE_Y) {
      pages.push(currentPage);
      currentPage = [row];
      cursorY = GRID_START_Y_CONT + row.rowHeight;
    } else {
      cursorY += needed;
      currentPage.push(row);
    }
  }

  if (currentPage.length > 0) {
    pages.push(currentPage);
  }

  return pages;
}

/**
 * Escape a string for a PDF literal string `(...)` using ASCII-safe PDFDocEncoding/hex.
 */
function encodePdfText(str) {
  const text = String(str ?? '');
  // Use UTF-16BE BOM hex string so Slovenian diacritics (č, š, ž) stay intact in PDF metadata
  let hex = 'FEFF';
  for (let i = 0; i < text.length; i += 1) {
    hex += text.charCodeAt(i).toString(16).toUpperCase().padStart(4, '0');
  }
  return `<${hex}>`;
}

/**
 * Pure binary builder: wrap one or more JPEG byte arrays into a valid multi-page
 * A4 PDF 1.4 document (`Uint8Array`).
 *
 * @param {Array<{ bytes: Uint8Array, width: number, height: number }>} jpegPages
 * @param {{ title?: string, author?: string }} [meta]
 * @returns {Uint8Array}
 */
export function buildPdfFromJpegPages(jpegPages, meta = {}) {
  if (!Array.isArray(jpegPages) || jpegPages.length === 0) {
    throw new Error('At least one page is required to build a PDF');
  }

  const encoder = new TextEncoder();
  const chunks = [];
  let offset = 0;

  const pushStr = (s) => {
    const bytes = encoder.encode(s);
    chunks.push(bytes);
    offset += bytes.length;
  };
  const pushBytes = (bytes) => {
    chunks.push(bytes);
    offset += bytes.length;
  };

  // Object numbering:
  // 1 = Catalog
  // 2 = Pages
  // 3 = Info
  // For each page i (0..N-1):
  //   pageObj    = 4 + i * 3
  //   contentObj = 5 + i * 3
  //   imageObj   = 6 + i * 3
  const pageCount = jpegPages.length;
  const totalObjects = 3 + pageCount * 3;
  const offsets = new Array(totalObjects + 1).fill(0);

  // Header with binary marker comment (recommended by PDF 1.4 spec)
  pushStr('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');

  // 1: Catalog
  offsets[1] = offset;
  pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  // 2: Pages
  const kidsRefs = jpegPages.map((_, i) => `${4 + i * 3} 0 R`).join(' ');
  offsets[2] = offset;
  pushStr(`2 0 obj\n<< /Type /Pages /Kids [${kidsRefs}] /Count ${pageCount} >>\nendobj\n`);

  // 3: Info metadata
  offsets[3] = offset;
  const titleHex = encodePdfText(meta.title || STRINGS.groupsPdf.pdfTitle);
  const authorHex = encodePdfText(meta.author || STRINGS.app.subtitle);
  pushStr(`3 0 obj\n<< /Title ${titleHex} /Author ${authorHex} >>\nendobj\n`);

  // Pages, Content streams, Image XObjects
  const pw = A4_PT_W.toFixed(2);
  const ph = A4_PT_H.toFixed(2);

  for (let i = 0; i < pageCount; i += 1) {
    const page = jpegPages[i];
    const pageId = 4 + i * 3;
    const contentId = 5 + i * 3;
    const imgId = 6 + i * 3;
    const imgName = `/Im${i + 1}`;

    offsets[pageId] = offset;
    pushStr(
      `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] ` +
        `/Resources << /XObject << ${imgName} ${imgId} 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`
    );

    const contentStream = `q\n${pw} 0 0 ${ph} 0 0 cm\n${imgName} Do\nQ\n`;
    const contentBytes = encoder.encode(contentStream);
    offsets[contentId] = offset;
    pushStr(`${contentId} 0 obj\n<< /Length ${contentBytes.length} >>\nstream\n`);
    pushBytes(contentBytes);
    pushStr('\nendstream\nendobj\n');

    offsets[imgId] = offset;
    pushStr(
      `${imgId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${page.width} /Height ${page.height} ` +
        `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${page.bytes.length} >>\nstream\n`
    );
    pushBytes(page.bytes);
    pushStr('\nendstream\nendobj\n');
  }

  // Cross-reference table
  const xrefOffset = offset;
  pushStr(`xref\n0 ${totalObjects + 1}\n`);
  pushStr('0000000000 65535 f \n');
  for (let id = 1; id <= totalObjects; id += 1) {
    pushStr(`${String(offsets[id]).padStart(10, '0')} 00000 n \n`);
  }

  pushStr(
    `trailer\n<< /Size ${totalObjects + 1} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`
  );

  // Concatenate into single Uint8Array
  const out = new Uint8Array(offset);
  let pos = 0;
  for (const chunk of chunks) {
    out.set(chunk, pos);
    pos += chunk.length;
  }
  return out;
}

// =============================================================================
// Canvas Drawing Helpers (Browser-only)
// =============================================================================

function u(val) {
  return val * UNIT;
}

function drawRoundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawTopRoundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x, y + radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawTruncatedText(ctx, text, x, y, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) {
    ctx.fillText(text, x, y);
    return;
  }
  let trimmed = text;
  while (trimmed.length > 1 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  ctx.fillText(`${trimmed}…`, x, y);
}

function loadImage(src) {
  return new Promise((resolve) => {
    if (!src || typeof Image === 'undefined') {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawPageHeader(ctx, logoImg, stats, pageIndex, totalPages) {
  // Top crimson bar
  ctx.fillStyle = C_RED;
  ctx.fillRect(0, 0, PAGE_W, u(2.2));

  if (pageIndex === 0) {
    // Full hero header card on Page 1
    const hx = u(MARGIN_X);
    const hy = u(HEADER_TOP_Y);
    const hw = u(CONTENT_W);
    const hh = u(HEADER_H);

    drawRoundRect(ctx, hx, hy, hw, hh, u(1.8));
    ctx.fillStyle = C_LIGHT_BG;
    ctx.fill();
    ctx.lineWidth = u(0.14);
    ctx.strokeStyle = C_BORDER;
    ctx.stroke();

    // Official PGD Trebija circular emblem
    const logoR = u(5.6);
    const logoCx = hx + u(7.8);
    const logoCy = hy + hh / 2;
    ctx.save();
    ctx.beginPath();
    ctx.arc(logoCx, logoCy, logoR, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.lineWidth = u(0.32);
    ctx.strokeStyle = C_RED;
    ctx.stroke();
    ctx.clip();
    if (logoImg) {
      const pad = u(0.8);
      ctx.drawImage(
        logoImg,
        logoCx - logoR + pad,
        logoCy - logoR + pad,
        (logoR - pad) * 2,
        (logoR - pad) * 2
      );
    }
    ctx.restore();

    const tx = hx + u(15.6);
    // Eyebrow
    ctx.fillStyle = C_RED;
    ctx.font = `700 ${u(1.45)}px "Segoe UI", Arial, sans-serif`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(
      `${STRINGS.app.subtitle.toUpperCase()}  •  ${stats.tournamentName.toUpperCase()}`,
      tx,
      hy + u(3.3)
    );

    // Main title
    ctx.fillStyle = C_DARK;
    ctx.font = `800 ${u(3.2)}px "Segoe UI", Arial, sans-serif`;
    ctx.fillText(STRINGS.groupsPdf.heading.toUpperCase(), tx, hy + u(7.9));

    // Summary pills
    const pills = [
      { text: formatCount(stats.groupCount, PLURALS.group).toUpperCase(), filled: true },
      { text: formatCount(stats.memberCount, PLURALS.member).toUpperCase(), filled: false },
      {
        text: STRINGS.groupsPdf.targetSizePill(stats.preferredGroupSize).toUpperCase(),
        filled: false,
      },
    ];
    if (stats.totalEmptySlots > 0) {
      pills.push({
        text: STRINGS.groupsPdf.openSlotsPill(stats.totalEmptySlots).toUpperCase(),
        amber: true,
      });
    }

    ctx.font = `700 ${u(1.22)}px "Segoe UI", Arial, sans-serif`;
    let bx = tx;
    const by = hy + u(11.3);
    const bh = u(3.1);
    for (const pill of pills) {
      const tw = ctx.measureText(pill.text).width;
      const bw = tw + u(2.4);
      if (bx + bw > hx + hw - u(1.2)) break;

      drawRoundRect(ctx, bx, by, bw, bh, u(1.2));
      ctx.fillStyle = pill.filled ? C_RED : pill.amber ? C_AMBER_BG : '#FFFFFF';
      ctx.fill();
      ctx.lineWidth = u(0.14);
      ctx.strokeStyle = pill.filled ? C_RED : pill.amber ? C_AMBER_BORDER : C_BORDER;
      ctx.stroke();

      ctx.fillStyle = pill.filled ? '#FFFFFF' : pill.amber ? C_AMBER_BORDER : C_DARK;
      ctx.textAlign = 'center';
      ctx.fillText(pill.text, bx + bw / 2, by + bh / 2 + u(0.08));
      bx += bw + u(1.2);
    }
    ctx.textAlign = 'left';
  } else {
    // Compact continuation header on pages 2+
    ctx.fillStyle = C_DARK;
    ctx.font = `800 ${u(2.1)}px "Segoe UI", Arial, sans-serif`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(
      `${STRINGS.groupsPdf.heading.toUpperCase()}  (${STRINGS.groupsPdf.continued})`,
      u(MARGIN_X),
      u(7.6)
    );
    ctx.fillStyle = C_MUTED;
    ctx.font = `600 ${u(1.4)}px "Segoe UI", Arial, sans-serif`;
    ctx.textAlign = 'right';
    ctx.fillText(
      `${STRINGS.app.subtitle}  •  ${stats.tournamentName}`,
      u(100 - MARGIN_X),
      u(7.6)
    );
    ctx.beginPath();
    ctx.moveTo(u(MARGIN_X), u(10.5));
    ctx.lineTo(u(100 - MARGIN_X), u(10.5));
    ctx.lineWidth = u(0.14);
    ctx.strokeStyle = C_BORDER;
    ctx.stroke();
    ctx.textAlign = 'left';
  }

  // Footer
  const footerLineY = u(PAGE_H_U - 7.8);
  ctx.beginPath();
  ctx.moveTo(u(MARGIN_X), footerLineY);
  ctx.lineTo(u(100 - MARGIN_X), footerLineY);
  ctx.lineWidth = u(0.12);
  ctx.strokeStyle = C_BORDER;
  ctx.stroke();

  ctx.fillStyle = C_MUTED;
  ctx.font = `500 ${u(1.3)}px "Segoe UI", Arial, sans-serif`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(
    `${STRINGS.app.subtitle}  •  ${stats.tournamentName}  •  ${STRINGS.groupsPdf.footerLabel}  •  ${stats.dateLabel}`,
    u(MARGIN_X),
    u(PAGE_H_U - 4.7)
  );

  ctx.fillStyle = C_DARK;
  ctx.font = `700 ${u(1.35)}px "Segoe UI", Arial, sans-serif`;
  ctx.textAlign = 'right';
  ctx.fillText(
    STRINGS.groupsPdf.pageNumber(pageIndex + 1, totalPages),
    u(100 - MARGIN_X),
    u(PAGE_H_U - 4.7)
  );
  ctx.textAlign = 'left';
}

function drawGroupCard(ctx, entry, xU, yU, wU, hU) {
  const x = u(xU);
  const y = u(yU);
  const w = u(wU);
  const h = u(hU);
  const accent = entry.color || C_RED;
  const headerOnLight = isLightHexColor(accent);
  const headerTextColor = headerOnLight ? C_DARK : '#FFFFFF';
  const radius = u(1.6);

  // Card body with vibrant team-colored border
  drawRoundRect(ctx, x, y, w, h, radius);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = u(0.24);
  ctx.strokeStyle = accent;
  ctx.stroke();

  // Vibrant team-colored header strip
  const hh = u(CARD_HEADER_H);
  drawTopRoundRect(ctx, x, y, w, hh, radius);
  ctx.fillStyle = accent;
  ctx.fill();

  // Count badge on right of header strip
  const countText =
    entry.emptySlots > 0
      ? `${entry.filledCount} / ${entry.targetSize}`
      : formatCount(entry.filledCount, PLURALS.member);
  ctx.font = `700 ${u(1.32)}px "Segoe UI", Arial, sans-serif`;
  const badgeTw = ctx.measureText(countText).width;
  const badgeW = badgeTw + u(2.2);
  const badgeH = u(3.4);
  const badgeX = x + w - badgeW - u(1.8);
  const badgeY = y + (hh - badgeH) / 2;

  drawRoundRect(ctx, badgeX, badgeY, badgeW, badgeH, u(1.2));
  ctx.fillStyle =
    entry.emptySlots > 0
      ? C_AMBER_BG
      : headerOnLight
        ? 'rgba(17, 24, 39, 0.14)'
        : 'rgba(255, 255, 255, 0.24)';
  ctx.fill();

  ctx.fillStyle = entry.emptySlots > 0 ? C_AMBER_BORDER : headerTextColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(countText, badgeX + badgeW / 2, badgeY + badgeH / 2 + u(0.08));

  // Group name on left of header strip
  ctx.fillStyle = headerTextColor;
  ctx.font = `800 ${u(2.15)}px "Segoe UI", Arial, sans-serif`;
  ctx.textAlign = 'left';
  drawTruncatedText(ctx, entry.name, x + u(2.1), y + hh / 2 + u(0.08), badgeX - x - u(3.2));

  // Member & write-in rows
  let rowY = y + hh + u(CARD_PAD_TOP);
  const rowH = u(SLOT_ROW_H);

  for (let i = 0; i < entry.slots.length; i += 1) {
    const slot = entry.slots[i];
    const cy = rowY + rowH / 2;

    // Subtle alternating row separator
    if (i > 0) {
      ctx.beginPath();
      ctx.moveTo(x + u(1.8), rowY);
      ctx.lineTo(x + w - u(1.8), rowY);
      ctx.lineWidth = u(0.1);
      ctx.strokeStyle = '#E2E8F0';
      ctx.stroke();
    }

    const numCx = x + u(3.6);
    const numR = u(1.55);

    if (slot.isEmpty) {
      // Soft amber-tinted write-in slot background
      drawRoundRect(ctx, x + u(1.2), rowY + u(0.45), w - u(2.4), rowH - u(0.9), u(0.9));
      ctx.fillStyle = '#FFFDF5';
      ctx.fill();

      // Dashed number circle
      ctx.save();
      ctx.beginPath();
      ctx.arc(numCx, cy, numR, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.setLineDash([u(0.45), u(0.35)]);
      ctx.lineWidth = u(0.18);
      ctx.strokeStyle = C_AMBER_BORDER;
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = C_AMBER_BORDER;
      ctx.font = `700 ${u(1.4)}px "Segoe UI", Arial, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(slot.index), numCx, cy + u(0.06));

      // Generous handwriting line for pen write-in (left completely blank for writing)
      const lineStartX = x + u(6.4);
      const lineEndX = x + w - u(2.2);
      const lineY = rowY + rowH - u(1.85);

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(lineStartX, lineY);
      ctx.lineTo(lineEndX, lineY);
      ctx.setLineDash([u(0.65), u(0.45)]);
      ctx.lineWidth = u(0.18);
      ctx.strokeStyle = '#94A3B8';
      ctx.stroke();
      ctx.restore();
    } else {
      // Filled member number circle
      ctx.beginPath();
      ctx.arc(numCx, cy, numR, 0, Math.PI * 2);
      ctx.fillStyle = C_LIGHT_BG;
      ctx.fill();
      ctx.lineWidth = u(0.14);
      ctx.strokeStyle = C_BORDER;
      ctx.stroke();

      ctx.fillStyle = C_MUTED;
      ctx.font = `700 ${u(1.4)}px "Segoe UI", Arial, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(slot.index), numCx, cy + u(0.06));

      // Member name
      ctx.fillStyle = C_TEXT;
      ctx.font = `600 ${u(1.95)}px "Segoe UI", Arial, sans-serif`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      drawTruncatedText(ctx, slot.name, x + u(6.4), cy + u(0.06), w - u(8.4));
    }

    rowY += rowH;
  }
}

function canvasToJpegBytes(canvas, quality = 0.92) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Canvas JPEG export failed'));
          return;
        }
        blob
          .arrayBuffer()
          .then((buf) => resolve(new Uint8Array(buf)))
          .catch(reject);
      },
      'image/jpeg',
      quality
    );
  });
}

function formatDateSl(date) {
  try {
    return date.toLocaleDateString('sl-SI', {
      day: 'numeric',
      month: 'numeric',
      year: 'numeric',
    });
  } catch {
    return '';
  }
}

/**
 * Generate a dynamic multi-page A4 PDF Blob containing all groups, their members,
 * and handwriting write-in slots for groups smaller than `preferredGroupSize`.
 *
 * @param {{ groups: Array, members: Array, groupSize: number, logoUrl?: string }} params
 * @returns {Promise<Blob>}
 */
export async function generateGroupsPdfBlob({
  groups,
  members,
  groupSize,
  logoUrl,
  tournamentName,
}) {
  const entries = buildGroupPdfEntries(groups, members, groupSize);
  const pages = paginateGroupEntries(entries);
  if (pages.length === 0) {
    throw new Error('No groups to export');
  }

  const logoImg = await loadImage(logoUrl);
  const totalEmptySlots = entries.reduce((sum, e) => sum + e.emptySlots, 0);
  const totalMembers = entries.reduce((sum, e) => sum + e.filledCount, 0);
  const resolvedName = tournamentName || STRINGS.app.title;
  const stats = {
    tournamentName: resolvedName,
    groupCount: entries.length,
    memberCount: totalMembers,
    preferredGroupSize: Math.max(1, Math.round(Number(groupSize) || 1)),
    totalEmptySlots,
    dateLabel: formatDateSl(new Date()),
  };

  const jpegPages = [];
  for (let p = 0; p < pages.length; p += 1) {
    const canvas = document.createElement('canvas');
    canvas.width = PAGE_W;
    canvas.height = PAGE_H;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');

    // Crisp white paper background
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, PAGE_W, PAGE_H);

    drawPageHeader(ctx, logoImg, stats, p, pages.length);

    let yCursor = p === 0 ? GRID_START_Y_PAGE1 : GRID_START_Y_CONT;
    for (const row of pages[p]) {
      drawGroupCard(ctx, row.left, MARGIN_X, yCursor, CARD_W, row.rowHeight);
      if (row.right) {
        drawGroupCard(ctx, row.right, MARGIN_X + CARD_W + COL_GAP, yCursor, CARD_W, row.rowHeight);
      }
      yCursor += row.rowHeight + ROW_GAP;
    }

    const bytes = await canvasToJpegBytes(canvas, 0.92);
    jpegPages.push({ bytes, width: PAGE_W, height: PAGE_H });
  }

  const pdfBytes = buildPdfFromJpegPages(jpegPages, {
    title: `${resolvedName} — ${STRINGS.groupsPdf.heading} (${STRINGS.app.subtitle})`,
    author: STRINGS.app.subtitle,
  });

  return new Blob([pdfBytes], { type: 'application/pdf' });
}

/**
 * Open the generated groups PDF in a new tab (for instant viewing/printing),
 * falling back to a direct file download if popups are blocked.
 */
export async function openOrDownloadGroupsPdf(params) {
  const blob = await generateGroupsPdfBlob(params);
  const url = URL.createObjectURL(blob);

  const opened = window.open(url, '_blank', 'noopener,noreferrer');
  if (!opened) {
    const a = document.createElement('a');
    a.href = url;
    a.download = 'skupine-pgd-trebija.pdf';
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  // Keep blob URL alive long enough for the browser PDF viewer to load & print it
  window.setTimeout(() => URL.revokeObjectURL(url), 120000);
  return blob;
}
