import type { DayColumnInfo, ParsedSheetData, StaffScheduleRow } from '../types/schedule';
import { ALL_DAYS_ORDER } from './sheetParser';

export interface DocumentExportConfig {
  department?: string;
  docNumber: string;
  issuedLine: string;
  title: string;
  subtitle: string;
  signerTitle: string;
  signerName: string;
  orientation: 'landscape' | 'portrait';
}

export interface DocumentTitleLines {
  line1: string;
  line2: string;
  line3: string;
}

function pad2(numStr: string): string {
  const n = Number(numStr);
  if (!Number.isFinite(n)) return numStr;
  return n < 10 ? `0${n}` : String(n);
}

function extractDateRangeLine(sheetName: string, dayColumns: DayColumnInfo[]): string {
  const name = sheetName.trim();

  // Case 1: dd/mm[/yyyy] - dd/mm[/yyyy]
  const full = name.match(
    /(\d{1,2})\s*\/\s*(\d{1,2})(?:\s*\/\s*(20\d{2}))?\s*(?:-|–|—)\s*(\d{1,2})\s*\/\s*(\d{1,2})(?:\s*\/\s*(20\d{2}))?/,
  );
  if (full) {
    const sD = pad2(full[1]);
    const sM = pad2(full[2]);
    const eD = pad2(full[4]);
    const eM = pad2(full[5]);
    const eY = full[6] || full[3] || '';
    const sY = full[3] || (eY ? (Number(eM) < Number(sM) ? String(Number(eY) - 1) : eY) : '');
    const startStr = sY ? `${sD}/${sM}/${sY}` : `${sD}/${sM}`;
    const endStr = eY ? `${eD}/${eM}/${eY}` : `${eD}/${eM}`;
    return `(Từ ngày ${startStr} đến ngày ${endStr})`;
  }

  // Case 2: dd - dd/mm[/yyyy]
  const short = name.match(
    /(\d{1,2})\s*(?:-|–|—)\s*(\d{1,2})\s*\/\s*(\d{1,2})(?:\s*\/\s*(20\d{2}))?/,
  );
  if (short) {
    const sD = pad2(short[1]);
    const eD = pad2(short[2]);
    const eMNum = Number(short[3]);
    const sMNum = Number(sD) > Number(eD) ? (eMNum === 1 ? 12 : eMNum - 1) : eMNum;
    const eY = short[4] || '';
    const sY = eY ? (sMNum > eMNum ? String(Number(eY) - 1) : eY) : '';
    const startStr = sY ? `${sD}/${pad2(String(sMNum))}/${sY}` : `${sD}/${pad2(String(sMNum))}`;
    const endStr = eY ? `${eD}/${pad2(String(eMNum))}/${eY}` : `${eD}/${pad2(String(eMNum))}`;
    return `(Từ ngày ${startStr} đến ngày ${endStr})`;
  }

  // Case 3: dd-mm-dd-mm (when sheet tab replaced '/' with '-')
  const dashed = name.match(/(\d{1,2})-(\d{1,2})-(\d{1,2})-(\d{1,2})(?!\d)/);
  if (dashed) {
    const sD = Number(dashed[1]);
    const sM = Number(dashed[2]);
    const eD = Number(dashed[3]);
    const eM = Number(dashed[4]);
    if (sD >= 1 && sD <= 31 && eD >= 1 && eD <= 31 && sM >= 1 && sM <= 12 && eM >= 1 && eM <= 12) {
      return `(Từ ngày ${pad2(dashed[1])}/${pad2(dashed[2])} đến ngày ${pad2(dashed[3])}/${pad2(dashed[4])})`;
    }
  }

  // Case 4: Fallback to first/last day column dateHint from the active week sheet
  const hints = dayColumns.map((d) => d.dateHint?.trim()).filter(Boolean) as string[];
  if (hints.length >= 2) {
    return `(Từ ngày ${hints[0]} đến ngày ${hints[hints.length - 1]})`;
  }
  if (hints.length === 1) {
    return `(Từ ngày ${hints[0]})`;
  }

  return '';
}

export function splitDocumentTitleLines(
  title: string,
  subtitle: string,
  sheetName: string,
  dayColumns: DayColumnInfo[],
): DocumentTitleLines {
  const line1 = (title || 'THÔNG BÁO').replace(/\s+/g, ' ').trim().toUpperCase();
  const rawSubtitle = (subtitle || '').replace(/\s+/g, ' ').trim();

  const dateMatch = rawSubtitle.match(/\(?\s*(từ\s*ngày\s+[^)]+?)\s*\)?\s*$/i);
  let mainPart = rawSubtitle;
  let datePart = '';

  if (dateMatch && typeof dateMatch.index === 'number') {
    mainPart = rawSubtitle.slice(0, dateMatch.index).replace(/[\s\-–—:,;]+$/, '').trim();
    const inner = dateMatch[1]
      .replace(/^từ\s*ngày/i, 'Từ ngày')
      .replace(/\s+đến\s+ngày\s+/i, ' đến ngày ')
      .trim();
    datePart = `(${inner})`;
  }

  if (!mainPart || /^lịch\s*làm\s*việc\s*tuần\s*\d+/i.test(mainPart)) {
    mainPart = 'LỊCH LÀM VIỆC TUẦN PHÒNG VĂN HÓA - XÃ HỘI';
  }

  const line2 = mainPart.toUpperCase();
  const line3 = datePart || extractDateRangeLine(sheetName, dayColumns);

  return { line1, line2, line3 };
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderCellTasksHtml(staff: StaffScheduleRow, dayKey: DayColumnInfo['key']): string {
  const cell = staff.cellsByDay[dayKey];
  if (!cell) return '';
  const blocks: string[] = [];

  if (cell.morning.length > 0) {
    blocks.push(
      `<div><b>Sáng:</b> ${cell.morning.map((t) => escapeHtml(t)).join('<br/>')}</div>`,
    );
  }
  if (cell.afternoon.length > 0) {
    blocks.push(
      `<div><b>Chiều:</b> ${cell.afternoon.map((t) => escapeHtml(t)).join('<br/>')}</div>`,
    );
  }
  if (cell.fullDay.length > 0) {
    blocks.push(
      `<div>${cell.fullDay.map((t) => escapeHtml(t)).join('<br/>')}</div>`,
    );
  }

  return blocks.join('');
}

export function exportScheduleToWordDoc(
  parsed: ParsedSheetData,
  config: DocumentExportConfig,
): void {
  const daysToDisplay =
    parsed.dayColumns.length > 0
      ? parsed.dayColumns
      : ALL_DAYS_ORDER.slice(0, 5).map((d) => ({
          key: d.key,
          label: d.label,
          dateHint: '',
          colIndices: [],
        }));

  const titleLines = splitDocumentTitleLines(
    config.title,
    config.subtitle,
    parsed.sheetName,
    daysToDisplay,
  );

  const isLandscape = config.orientation === 'landscape';
  const pageSizeCss = isLandscape ? 'size: 29.7cm 21cm; mso-page-orientation: landscape;' : 'size: 21cm 29.7cm;';

  const tableHeaderHtml = `
    <tr style="background-color: #f1f5f9;">
      <th style="width: 34px; text-align: center;">STT</th>
      <th style="width: 145px; text-align: left;">Họ và tên / Chức vụ</th>
      ${daysToDisplay
        .map(
          (d) =>
            `<th style="text-align: center;">${escapeHtml(d.label)}${
              d.dateHint ? `<br/><span style="font-weight: normal; font-size: 10pt;">(${escapeHtml(d.dateHint)})</span>` : ''
            }</th>`,
        )
        .join('')}
      ${parsed.notesColumnLabel ? `<th style="text-align: center;">${escapeHtml(parsed.notesColumnLabel)}</th>` : ''}
    </tr>
  `;

  const tableBodyHtml =
    parsed.staffList.length > 0
      ? parsed.staffList
          .map(
            (staff, idx) => `
          <tr>
            <td style="text-align: center; vertical-align: top;">${escapeHtml(staff.stt || String(idx + 1))}</td>
            <td style="vertical-align: top;">
              <b>${escapeHtml(staff.name)}</b>
              ${staff.role ? `<br/><span style="font-size: 10.5pt; font-style: italic;">${escapeHtml(staff.role)}</span>` : ''}
            </td>
            ${daysToDisplay
              .map(
                (d) =>
                  `<td style="vertical-align: top; font-size: 10.5pt;">${renderCellTasksHtml(staff, d.key) || '&nbsp;'}</td>`,
              )
              .join('')}
            ${
              parsed.notesColumnLabel
                ? `<td style="vertical-align: top; font-size: 10.5pt;">${staff.notes ? escapeHtml(staff.notes).replace(/\n/g, '<br/>') : '&nbsp;'}</td>`
                : ''
            }
          </tr>
        `,
          )
          .join('')
      : parsed.rawTableRows
          .map(
            (row) => `
          <tr>
            ${row.map((cell) => `<td style="vertical-align: top;">${escapeHtml(cell)}</td>`).join('')}
          </tr>
        `,
          )
          .join('');

  const recipientsHtml = parsed.metadata.recipients
    .map((r) => `<div>- ${escapeHtml(r)}</div>`)
    .join('');

  const html = `
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:w="urn:schemas-microsoft-com:office:word"
      xmlns="http://www.w3.org/TR/REC-html40">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(config.title)} - ${escapeHtml(parsed.sheetName)}</title>
  <style>
    @page Section1 {
      ${pageSizeCss}
      margin: 1.5cm 1.5cm 1.5cm 2.0cm;
    }
    div.Section1 { page: Section1; }
    body {
      font-family: "Times New Roman", serif;
      font-size: 12pt;
      line-height: 1.35;
      color: #000000;
    }
    table.header-table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 14pt;
    }
    table.header-table td {
      border: none;
      vertical-align: top;
      text-align: center;
      padding: 2pt 4pt;
    }
    table.schedule-table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 10pt;
      margin-bottom: 14pt;
    }
    table.schedule-table th,
    table.schedule-table td {
      border: 1px solid #000000;
      padding: 5pt 6pt;
      font-size: 11pt;
    }
    table.footer-table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 12pt;
    }
    table.footer-table td {
      border: none;
      vertical-align: top;
      padding: 2pt 4pt;
    }
  </style>
</head>
<body>
  <div class="Section1">
    <table class="header-table">
      <tr>
        <td style="width: 44%;">
          <div style="font-size: 12pt;">${escapeHtml(parsed.metadata.parentAgency)}</div>
          <div style="font-size: 12pt; font-weight: bold;">${escapeHtml((config.department || parsed.metadata.department || 'PHÒNG VĂN HÓA - XÃ HỘI').trim())}</div>
          <div style="width: 110pt; border-bottom: 1px solid #000000; margin: 3pt auto 6pt auto;"></div>
          <div style="font-size: 12pt;">${escapeHtml(config.docNumber)}</div>
        </td>
        <td style="width: 56%;">
          <div style="font-size: 12pt; font-weight: bold;">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</div>
          <div style="font-size: 13pt; font-weight: bold;">Độc lập - Tự do - Hạnh phúc</div>
          <div style="width: 150pt; border-bottom: 1px solid #000000; margin: 3pt auto 6pt auto;"></div>
          <div style="font-size: 12pt; font-style: italic;">${escapeHtml(config.issuedLine)}</div>
        </td>
      </tr>
    </table>

    <div style="text-align: center; width: 100%; max-width: 100%; margin-bottom: 12pt;">
      <div style="max-width: 100%; white-space: normal; font-size: 15pt; font-weight: bold; text-transform: uppercase; letter-spacing: 0.3pt; line-height: 1.25;">${escapeHtml(titleLines.line1)}</div>
      <div style="max-width: 100%; white-space: normal; font-size: 13pt; font-weight: bold; text-transform: uppercase; margin-top: 3pt; line-height: 1.3;">${escapeHtml(titleLines.line2)}</div>
      ${
        titleLines.line3
          ? `<div style="max-width: 100%; white-space: normal; font-size: 12pt; font-style: italic; margin-top: 3pt; line-height: 1.3;">${escapeHtml(titleLines.line3)}</div>`
          : ''
      }
    </div>

    <table class="schedule-table">
      <thead>${tableHeaderHtml}</thead>
      <tbody>${tableBodyHtml}</tbody>
    </table>

    <table class="footer-table">
      <tr>
        <td style="width: 55%; font-size: 11pt; text-align: left;">
          <div style="font-weight: bold; font-style: italic;">Nơi nhận:</div>
          ${recipientsHtml}
        </td>
        <td style="width: 45%; text-align: center;">
          <div style="font-weight: bold; font-size: 12pt;">${escapeHtml(config.signerTitle)}</div>
          <div style="height: 55pt;"></div>
          <div style="font-weight: bold; font-size: 12pt;">${escapeHtml(config.signerName)}</div>
        </td>
      </tr>
    </table>
  </div>
</body>
</html>
  `.trim();

  const blob = new Blob(['\ufeff', html], {
    type: 'application/msword;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeSheet = parsed.sheetName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '');

  link.href = url;
  link.download = `Lich_Cong_Tac_${safeSheet || 'Tuan'}.doc`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
