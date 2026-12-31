import type {
  DayColumnInfo,
  DayKey,
  ParsedSheetData,
  ScheduleTask,
  SheetMetadata,
  StaffScheduleRow,
} from '../types/schedule';

const DAY_DEFS: { key: DayKey; label: string; patterns: RegExp[] }[] = [
  { key: 'mon', label: 'Thứ Hai', patterns: [/\bthu\s*(2|hai)\b/i, /\bt2\b/i, /\bmon(day)?\b/i] },
  { key: 'tue', label: 'Thứ Ba', patterns: [/\bthu\s*(3|ba)\b/i, /\bt3\b/i, /\btue(sday)?\b/i] },
  { key: 'wed', label: 'Thứ Tư', patterns: [/\bthu\s*(4|tu)\b/i, /\bt4\b/i, /\bwed(nesday)?\b/i] },
  { key: 'thu', label: 'Thứ Năm', patterns: [/\bthu\s*(5|nam)\b/i, /\bt5\b/i, /\bthurs(day)?\b/i] },
  { key: 'fri', label: 'Thứ Sáu', patterns: [/\bthu\s*(6|sau)\b/i, /\bt6\b/i, /\bfri(day)?\b/i] },
  { key: 'sat', label: 'Thứ Bảy', patterns: [/\bthu\s*(7|bay)\b/i, /\bt7\b/i, /\bsat(urday)?\b/i] },
  { key: 'sun', label: 'Chủ Nhật', patterns: [/\bchu\s*nhat\b/i, /\bcn\b/i, /\bsun(day)?\b/i] },
];

export const ALL_DAYS_ORDER: { key: DayKey; label: string }[] = [
  { key: 'mon', label: 'Thứ Hai' },
  { key: 'tue', label: 'Thứ Ba' },
  { key: 'wed', label: 'Thứ Tư' },
  { key: 'thu', label: 'Thứ Năm' },
  { key: 'fri', label: 'Thứ Sáu' },
  { key: 'sat', label: 'Thứ Bảy' },
  { key: 'sun', label: 'Chủ Nhật' },
];

function normalizeText(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

export function normalizeVietnameseSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

function detectDayKey(text: string): DayKey | null {
  const clean = normalizeVietnameseSearch(normalizeText(text));
  if (!clean) return null;
  for (const def of DAY_DEFS) {
    if (def.patterns.some((p) => p.test(clean))) {
      return def.key;
    }
  }
  return null;
}

function extractDateHint(text: string): string {
  const match = text.match(/(\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?)/);
  return match ? match[1] : '';
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

function inferYearFromContext(sheetName: string, topRows: string[][]): number {
  const sheetYear = sheetName.match(/\b(20\d{2})\b/);
  if (sheetYear) return Number(sheetYear[1]);

  for (const row of topRows) {
    for (const cell of row) {
      const m = cell.match(/\b(20\d{2})\b/);
      if (m) return Number(m[1]);
    }
  }
  return new Date().getFullYear();
}

export function extractWeekDayDateMap(
  sheetName: string,
  topRows: string[][] = [],
): Partial<Record<DayKey, string>> {
  const clean = normalizeText(sheetName);
  if (!clean) return {};

  let startDay: number | null = null;
  let startMonth: number | null = null;
  let endDay: number | null = null;
  let endMonth: number | null = null;
  let explicitYear: number | null = null;

  // Format 1: dd/mm(/yyyy) - dd/mm(/yyyy), e.g. "21/12-25/12" or "30/11-04/12"
  const fullRangeMatch = clean.match(
    /(\d{1,2})\s*\/\s*(\d{1,2})(?:\s*\/\s*(20\d{2}))?\s*(?:-|–|—|đến)\s*(\d{1,2})\s*\/\s*(\d{1,2})(?:\s*\/\s*(20\d{2}))?/i,
  );

  if (fullRangeMatch) {
    startDay = Number(fullRangeMatch[1]);
    startMonth = Number(fullRangeMatch[2]);
    endDay = Number(fullRangeMatch[4]);
    endMonth = Number(fullRangeMatch[5]);
    if (fullRangeMatch[3]) explicitYear = Number(fullRangeMatch[3]);
    else if (fullRangeMatch[6]) explicitYear = Number(fullRangeMatch[6]);
  } else {
    // Format 2: dd-dd/mm(/yyyy), e.g. "12-16/10" or "05-9/10"
    const sharedMonthMatch = clean.match(
      /(\d{1,2})\s*(?:-|–|—|đến)\s*(\d{1,2})\s*\/\s*(\d{1,2})(?:\s*\/\s*(20\d{2}))?/i,
    );
    if (sharedMonthMatch) {
      startDay = Number(sharedMonthMatch[1]);
      endDay = Number(sharedMonthMatch[2]);
      endMonth = Number(sharedMonthMatch[3]);
      startMonth = startDay > endDay ? (endMonth === 1 ? 12 : endMonth - 1) : endMonth;
      if (sharedMonthMatch[4]) explicitYear = Number(sharedMonthMatch[4]);
    }
  }

  if (
    startDay === null ||
    startMonth === null ||
    endDay === null ||
    endMonth === null ||
    startDay < 1 ||
    startDay > 31 ||
    endDay < 1 ||
    endDay > 31 ||
    startMonth < 1 ||
    startMonth > 12 ||
    endMonth < 1 ||
    endMonth > 12
  ) {
    return {};
  }

  const startYear = explicitYear ?? inferYearFromContext(sheetName, topRows);
  const endYear = endMonth < startMonth ? startYear + 1 : startYear;

  const startDate = new Date(Date.UTC(startYear, startMonth - 1, startDay));
  const endDate = new Date(Date.UTC(endYear, endMonth - 1, endDay));

  if (
    startDate.getUTCMonth() !== startMonth - 1 ||
    startDate.getUTCDate() !== startDay ||
    endDate.getUTCMonth() !== endMonth - 1 ||
    endDate.getUTCDate() !== endDay
  ) {
    return {};
  }

  const diffDays = Math.round((endDate.getTime() - startDate.getTime()) / 86400000);
  if (diffDays < 1 || diffDays > 7) {
    return {};
  }

  const dayOrder: DayKey[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
  const result: Partial<Record<DayKey, string>> = {};

  for (let offset = 0; offset <= diffDays && offset < dayOrder.length; offset++) {
    const d = new Date(startDate.getTime() + offset * 86400000);
    result[dayOrder[offset]] = `${pad2(d.getUTCDate())}/${pad2(d.getUTCMonth() + 1)}`;
  }

  return result;
}

function isMeaningfulContent(text: string): boolean {
  const trimmed = normalizeText(text);
  if (!trimmed) return false;
  if (/^[-–—_/\\.*•]+$/.test(trimmed)) return false;
  const lower = trimmed.toLowerCase();
  if (['không', 'không có', 'trống', 'none', 'null', 'n/a', 'x'].includes(lower)) {
    return false;
  }
  return true;
}

function splitContentIntoTasks(text: string): {
  session: 'Sáng' | 'Chiều' | 'Cả ngày' | 'Tối' | '';
  content: string;
}[] {
  if (!isMeaningfulContent(text)) return [];
  const rawLines = text
    .split(/\r?\n+/)
    .map((line) => line.trim())
    .filter((line) => isMeaningfulContent(line));

  const results: { session: 'Sáng' | 'Chiều' | 'Cả ngày' | 'Tối' | ''; content: string }[] = [];
  let currentSession: 'Sáng' | 'Chiều' | 'Cả ngày' | 'Tối' | '' = '';

  for (const line of rawLines) {
    const hasBullet = /^[-•+*]\s+/.test(line);
    const cleanLine = line.replace(/^[-•+*]\s*/, '').trim();
    if (!isMeaningfulContent(cleanLine)) continue;

    const sessionPrefix = cleanLine.match(/^(sáng|chiều|tối|cả ngày)\s*[:\-–]\s*(.*)$/i);
    if (sessionPrefix) {
      const sRaw = sessionPrefix[1].toLowerCase();
      if (sRaw === 'sáng') currentSession = 'Sáng';
      else if (sRaw === 'chiều') currentSession = 'Chiều';
      else if (sRaw === 'tối') currentSession = 'Tối';
      else currentSession = 'Cả ngày';

      const rest = sessionPrefix[2].trim();
      if (isMeaningfulContent(rest)) {
        results.push({ session: currentSession, content: rest });
      }
      continue;
    }

    if (/^(sáng|chiều|tối|cả ngày)\s*[:\-–]?$/i.test(cleanLine)) {
      const sRaw = cleanLine.replace(/[:\-–\s]/g, '').toLowerCase();
      if (sRaw === 'sáng') currentSession = 'Sáng';
      else if (sRaw === 'chiều') currentSession = 'Chiều';
      else if (sRaw === 'tối') currentSession = 'Tối';
      else currentSession = 'Cả ngày';
      continue;
    }

    // Merge soft-wrapped lowercase continuation lines (e.g. "...\nthuộc lĩnh vực...")
    const startsLowercase = /^\p{Ll}/u.test(cleanLine);
    if (!hasBullet && startsLowercase && results.length > 0) {
      const prev = results[results.length - 1];
      prev.content = `${prev.content} ${cleanLine}`.replace(/\s+/g, ' ').trim();
      continue;
    }

    results.push({ session: currentSession, content: cleanLine });
  }

  return results;
}

function scoreHeaderRow(row: string[]): number {
  const firstCell = normalizeText(row[0] || '');
  if (/^\d+$/.test(firstCell)) return 0;

  const nonEmpty = row.map(normalizeText).filter(Boolean);
  if (nonEmpty.length < 3) return 0;

  let score = 0;
  let dayHits = 0;

  for (let i = 0; i < row.length; i++) {
    const raw = (row[i] || '').trim();
    if (!raw || raw.includes('\n') || raw.length > 45) continue;
    const cell = normalizeText(raw);
    const lower = cell.toLowerCase();

    if (/^stt$|^tt$/.test(lower)) score += 6;
    if (/^(họ\s*(và)?\s*tên|họ tên|cán bộ|công chức|thành viên)/.test(lower)) score += 8;
    if (/^(chức vụ|chức danh|nhiệm vụ|vị trí)/.test(lower)) score += 4;
    if (/^(buổi|thứ|ngày)$/.test(lower) || /^(thời gian|nội dung|địa điểm|ghi chú)/.test(lower)) {
      score += 4;
    }
    if (cell.length <= 35 && detectDayKey(cell)) {
      dayHits += 1;
      score += 4;
    }
  }

  if (dayHits >= 3) score += 10;
  return score;
}

function isSubHeaderRow(row: string[]): boolean {
  const nonEmpty = row.map(normalizeText).filter(Boolean);
  if (nonEmpty.length === 0) return false;
  // If first cell looks like STT number "1", it's data, not subheader
  if (/^\d+$/.test(normalizeText(row[0] || ''))) return false;

  let subMatches = 0;
  for (const cell of nonEmpty) {
    const lower = cell.toLowerCase();
    if (
      /^(sáng|chiều|tối|cả ngày|s|c)$/.test(lower) ||
      /^\(?\d{1,2}[/-]\d{1,2}([/-]\d{2,4})?\)?$/.test(lower) ||
      /^(ngày\s*\d{1,2}[/-]\d{1,2})/.test(lower)
    ) {
      subMatches += 1;
    }
  }
  return subMatches >= 2;
}

function isFooterStartRow(row: string[]): boolean {
  const joined = row.map(normalizeText).filter(Boolean).join(' ').toLowerCase();
  if (!joined) return false;
  return (
    joined.startsWith('nơi nhận') ||
    /^(kt\.?\s*)?(trưởng phòng|phó trưởng phòng|chủ tịch|phó chủ tịch)/.test(joined) ||
    joined.includes('cù lao giêng, ngày') ||
    joined.startsWith('ghi chú chung')
  );
}

function extractMetadata(
  sheetName: string,
  topRows: string[][],
  footerRows: string[][],
): SheetMetadata {
  const defaultMeta: SheetMetadata = {
    parentAgency: 'UBND XÃ CÙ LAO GIÊNG',
    department: 'PHÒNG VĂN HÓA - XÃ HỘI',
    docNumber: 'Số: .../TB-VHXH',
    title: 'THÔNG BÁO',
    subtitle: `Lịch làm việc ${sheetName}`,
    issuedLine: 'Cù Lao Giêng, ngày ... tháng ... năm ...',
    signerTitle: 'TRƯỞNG PHÒNG',
    signerName: '',
    recipients: [
      'TT Đảng ủy, HĐND, UBND xã (b/c);',
      'Lãnh đạo và công chức Phòng VH-XH (t/h);',
      'Lưu: VT.',
    ],
  };

  for (const row of topRows) {
    for (const cell of row) {
      const clean = normalizeText(cell);
      if (!clean) continue;
      const lower = clean.toLowerCase();

      if (lower.includes('ubnd') || lower.includes('ủy ban nhân dân')) {
        if (lower.includes('cù lao giêng')) {
          defaultMeta.parentAgency = clean.toUpperCase();
        }
      }
      if (
        lower.includes('phòng văn hóa') &&
        !lower.includes('thông báo') &&
        !lower.includes('lịch làm việc') &&
        !lower.includes('lịch công tác')
      ) {
        defaultMeta.department = clean.toUpperCase();
      }
      if (/^số\s*:/.test(lower) || lower.includes('/tb-')) {
        defaultMeta.docNumber = clean;
      }
      if (lower.includes('cù lao giêng, ngày') || /ngày\s+\d+.*tháng\s+\d+/.test(lower)) {
        defaultMeta.issuedLine = clean;
      }
      if (lower.startsWith('thông báo')) {
        defaultMeta.title = 'THÔNG BÁO';
        const rest = clean.replace(/^thông báo\s*/i, '').trim();
        if (rest) defaultMeta.subtitle = rest;
      } else if (
        lower.includes('lịch làm việc') ||
        lower.includes('lịch công tác') ||
        lower.includes('từ ngày')
      ) {
        if (defaultMeta.subtitle === `Lịch làm việc ${sheetName}`) {
          defaultMeta.subtitle = clean;
        } else if (!defaultMeta.subtitle.toLowerCase().includes(lower)) {
          defaultMeta.subtitle = `${defaultMeta.subtitle} ${clean}`.trim();
        }
      }
    }
  }

  // Try extracting footer details if present in sheet
  const foundRecipients: string[] = [];
  let collectingRecipients = false;
  for (const row of footerRows) {
    const cells = row.map(normalizeText).filter(Boolean);
    for (const clean of cells) {
      const lower = clean.toLowerCase();
      if (lower.startsWith('nơi nhận')) {
        collectingRecipients = true;
        continue;
      }
      if (/^(kt\.?\s*)?(trưởng phòng|phó trưởng phòng)/.test(lower)) {
        collectingRecipients = false;
        defaultMeta.signerTitle = clean.toUpperCase();
        continue;
      }
      if (collectingRecipients && (clean.startsWith('-') || lower.includes('lưu'))) {
        foundRecipients.push(clean.replace(/^-\s*/, ''));
      }
    }
  }
  if (foundRecipients.length > 0) {
    defaultMeta.recipients = foundRecipients;
  }

  return defaultMeta;
}

function emptyRawCellsByDay(): Record<DayKey, string> {
  return {
    mon: '',
    tue: '',
    wed: '',
    thu: '',
    fri: '',
    sat: '',
    sun: '',
    other: '',
  };
}

function emptyCellsByDay(): StaffScheduleRow['cellsByDay'] {
  return {
    mon: { morning: [], afternoon: [], fullDay: [] },
    tue: { morning: [], afternoon: [], fullDay: [] },
    wed: { morning: [], afternoon: [], fullDay: [] },
    thu: { morning: [], afternoon: [], fullDay: [] },
    fri: { morning: [], afternoon: [], fullDay: [] },
    sat: { morning: [], afternoon: [], fullDay: [] },
    sun: { morning: [], afternoon: [], fullDay: [] },
    other: { morning: [], afternoon: [], fullDay: [] },
  };
}

export function parseSheetRows(sheetName: string, rawRows: string[][]): ParsedSheetData {
  // Trim completely empty trailing columns across the whole sheet
  let maxCol = 0;
  for (const row of rawRows) {
    for (let c = row.length - 1; c >= 0; c--) {
      if (normalizeText(row[c] || '')) {
        if (c + 1 > maxCol) maxCol = c + 1;
        break;
      }
    }
  }

  const normalizedRows = rawRows
    .map((r) => {
      const padded = new Array<string>(maxCol).fill('');
      for (let c = 0; c < maxCol; c++) {
        padded[c] = (r[c] || '').trim();
      }
      return padded;
    });

  // Find best header row in first 25 rows
  let bestIdx = -1;
  let bestScore = 0;
  const searchLimit = Math.min(25, normalizedRows.length);
  for (let i = 0; i < searchLimit; i++) {
    const sc = scoreHeaderRow(normalizedRows[i]);
    if (sc > bestScore) {
      bestScore = sc;
      bestIdx = i;
    }
  }

  if (bestIdx === -1 || bestScore < 6) {
    // Fallback if sheet has no standard header
    const nonEmptyRows = normalizedRows.filter((r) => r.some((c) => normalizeText(c) !== ''));
    const header = nonEmptyRows[0] || [];
    const body = nonEmptyRows.slice(1);
    return {
      sheetName,
      metadata: extractMetadata(sheetName, [], []),
      headerRowsCount: header.length ? 1 : 0,
      tableHeaders: header,
      tableSubHeaders: [],
      rawTableRows: body,
      dayColumns: [],
      notesColumnLabel: '',
      staffList: [],
      allTasks: [],
      hasDetectedTable: false,
      layoutMode: 'raw',
    };
  }

  const headerRow = normalizedRows[bestIdx];
  const hasSub = bestIdx + 1 < normalizedRows.length && isSubHeaderRow(normalizedRows[bestIdx + 1]);
  const subHeaderRow = hasSub ? normalizedRows[bestIdx + 1] : new Array<string>(maxCol).fill('');
  const dataStartIdx = bestIdx + (hasSub ? 2 : 1);

  // Forward-fill merged parent header cells when subHeaderRow exists
  const effectiveHeaders = [...headerRow];
  if (hasSub) {
    let lastParent = '';
    for (let c = 0; c < maxCol; c++) {
      const cur = normalizeText(effectiveHeaders[c]);
      if (cur) {
        lastParent = cur;
      } else if (normalizeText(subHeaderRow[c])) {
        effectiveHeaders[c] = lastParent;
      }
    }
  }

  // Separate body rows and footer rows
  const bodyRows: string[][] = [];
  const footerRows: string[][] = [];
  let inFooter = false;
  for (let i = dataStartIdx; i < normalizedRows.length; i++) {
    const row = normalizedRows[i];
    const hasAny = row.some((c) => normalizeText(c) !== '');
    if (!hasAny) continue;
    if (!inFooter && isFooterStartRow(row)) {
      inFooter = true;
    }
    if (inFooter) {
      footerRows.push(row);
    } else {
      bodyRows.push(row);
    }
  }

  const topRows = normalizedRows.slice(0, bestIdx);
  const metadata = extractMetadata(sheetName, topRows, footerRows);
  const weekDayDates = extractWeekDayDateMap(sheetName, topRows);

  // Determine column roles
  let sttCol = -1;
  let nameCol = -1;
  let roleCol = -1;
  let sessionCol = -1;
  let dayColFlat = -1;
  let contentColFlat = -1;
  let notesCol = -1;
  let notesColumnLabel = '';

  const dayColumnsMap = new Map<DayKey, DayColumnInfo>();

  for (let c = 0; c < maxCol; c++) {
    const h = normalizeText(effectiveHeaders[c]);
    const sub = normalizeText(subHeaderRow[c]);
    const lower = h.toLowerCase();
    const subLower = sub.toLowerCase();

    if (sttCol === -1 && /^stt$|^tt$/.test(lower)) {
      sttCol = c;
      continue;
    }
    if (nameCol === -1 && /(họ\s*(và)?\s*tên|họ tên|cán bộ|công chức|thành viên)/.test(lower)) {
      nameCol = c;
      continue;
    }
    if (roleCol === -1 && /(chức vụ|chức danh|nhiệm vụ|vị trí)/.test(lower)) {
      roleCol = c;
      continue;
    }
    if (sessionCol === -1 && /^(buổi|ca)$/.test(lower)) {
      sessionCol = c;
      continue;
    }

    const detectedDay = detectDayKey(h) || detectDayKey(sub);
    if (detectedDay) {
      const def = DAY_DEFS.find((d) => d.key === detectedDay)!;
      const existing = dayColumnsMap.get(detectedDay) || {
        key: detectedDay,
        label: def.label,
        rawHeader: h || sub || def.label,
        dateHint: extractDateHint(h) || extractDateHint(sub) || weekDayDates[detectedDay] || '',
        colIndices: [],
      };
      if (!existing.rawHeader && h) {
        existing.rawHeader = h;
      }
      let sessionLabel = '';
      if (/sáng|^s$/i.test(subLower) || /sáng/i.test(lower)) sessionLabel = 'Sáng';
      else if (/chiều|^c$/i.test(subLower) || /chiều/i.test(lower)) sessionLabel = 'Chiều';
      else if (/tối/i.test(subLower) || /tối/i.test(lower)) sessionLabel = 'Tối';

      existing.colIndices.push({ index: c, sessionLabel });
      if (!existing.dateHint) {
        existing.dateHint =
          extractDateHint(h) || extractDateHint(sub) || weekDayDates[detectedDay] || '';
      }
      dayColumnsMap.set(detectedDay, existing);
      continue;
    }

    if (notesCol === -1 && /(ghi chú|cuối tuần|chú thích)/.test(lower)) {
      notesCol = c;
      notesColumnLabel = h;
      continue;
    }

    if (dayColFlat === -1 && /^(thứ|ngày|thứ\s*\/\s*ngày)$/.test(lower)) {
      dayColFlat = c;
    }
    if (contentColFlat === -1 && /(nội dung|công việc|lịch công tác)/.test(lower)) {
      contentColFlat = c;
    }
  }

  const dayColumns = ALL_DAYS_ORDER.map((d) => dayColumnsMap.get(d.key)).filter(
    (d): d is DayColumnInfo => Boolean(d),
  );

  // MODE A: Staff rows x Day columns matrix (standard 11-member table)
  if (dayColumns.length >= 2) {
    if (nameCol === -1) {
      // Infer name column as the first non-STT column before the first day column
      const firstDayColIdx = Math.min(
        ...dayColumns.flatMap((dc) => dc.colIndices.map((ci) => ci.index)),
      );
      for (let c = 0; c < firstDayColIdx; c++) {
        if (c !== sttCol && c !== roleCol && c !== sessionCol) {
          nameCol = c;
          break;
        }
      }
    }

    const staffMap = new Map<string, StaffScheduleRow>();
    const staffOrder: string[] = [];
    let lastStt = '';
    let lastName = '';
    let lastRole = '';

    bodyRows.forEach((row, rIdx) => {
      const rawStt = sttCol >= 0 ? normalizeText(row[sttCol] || '') : '';
      const rawCellName = nameCol >= 0 ? (row[nameCol] || '').trim() : '';
      const rawName = normalizeText(rawCellName);
      const rawRole = roleCol >= 0 ? normalizeText(row[roleCol] || '') : '';
      const rawSession = sessionCol >= 0 ? normalizeText(row[sessionCol] || '') : '';

      // Skip secondary sub-header duplicates if any
      if (rawName.toLowerCase() === 'họ và tên' || rawStt.toLowerCase() === 'stt') return;

      const effectiveName = rawName || lastName;
      if (!effectiveName) return;

      const isNewMember = Boolean(rawName && rawName !== lastName);
      if (rawName) {
        lastName = rawName;
        lastStt = rawStt || String(staffOrder.length + 1);
        lastRole = rawRole || (isNewMember ? '' : lastRole);
      } else if (rawRole) {
        lastRole = rawRole;
      }

      const staffKey = effectiveName.toLowerCase();
      let staff = staffMap.get(staffKey);
      if (!staff) {
        staff = {
          id: `staff-${staffOrder.length + 1}`,
          stt: lastStt || String(staffOrder.length + 1),
          name: effectiveName,
          rawCellName: rawCellName || effectiveName,
          role: lastRole,
          rawRowIndices: [],
          cellsByDay: emptyCellsByDay(),
          rawCellsByDay: emptyRawCellsByDay(),
          notes: '',
          rawNotes: '',
          tasks: [],
          taskCount: 0,
          hasSchedule: false,
        };
        staffMap.set(staffKey, staff);
        staffOrder.push(staffKey);
      }
      staff.rawRowIndices.push(rIdx);
      if (!staff.role && rawRole) staff.role = rawRole;
      if (notesCol >= 0) {
        const exactNote = (row[notesCol] || '').trim();
        if (exactNote) {
          staff.rawNotes = staff.rawNotes ? `${staff.rawNotes}\n${exactNote}` : exactNote;
        }
        const rawNote = normalizeText(row[notesCol] || '');
        if (isMeaningfulContent(rawNote)) {
          staff.notes = staff.notes ? `${staff.notes}\n${rawNote}` : rawNote;
        }
      }

      // Determine row-level session if there is a Buổi column
      let rowSession: 'Sáng' | 'Chiều' | 'Cả ngày' | 'Tối' | '' = '';
      if (/sáng/i.test(rawSession)) rowSession = 'Sáng';
      else if (/chiều/i.test(rawSession)) rowSession = 'Chiều';
      else if (/tối/i.test(rawSession)) rowSession = 'Tối';
      else if (/cả ngày/i.test(rawSession)) rowSession = 'Cả ngày';

      for (const dayCol of dayColumns) {
        for (const colMeta of dayCol.colIndices) {
          const cellVal = row[colMeta.index] || '';
          if (cellVal.trim()) {
            const prefix =
              colMeta.sessionLabel && !/^(sáng|chiều|tối)/i.test(cellVal.trim())
                ? `${colMeta.sessionLabel}: `
                : '';
            const rawPiece = `${prefix}${cellVal.trim()}`;
            staff.rawCellsByDay[dayCol.key] = staff.rawCellsByDay[dayCol.key]
              ? `${staff.rawCellsByDay[dayCol.key]}\n${rawPiece}`
              : rawPiece;
          }
          const parsedItems = splitContentIntoTasks(cellVal);
          for (const item of parsedItems) {
            const finalSession =
              item.session ||
              (colMeta.sessionLabel as 'Sáng' | 'Chiều' | 'Tối' | '') ||
              rowSession ||
              '';

            if (finalSession === 'Sáng') {
              staff.cellsByDay[dayCol.key].morning.push(item.content);
            } else if (finalSession === 'Chiều' || finalSession === 'Tối') {
              staff.cellsByDay[dayCol.key].afternoon.push(
                finalSession === 'Tối' ? `(Tối) ${item.content}` : item.content,
              );
            } else {
              staff.cellsByDay[dayCol.key].fullDay.push(item.content);
            }

            staff.tasks.push({
              id: `${staff.id}-${dayCol.key}-${staff.tasks.length + 1}`,
              staffId: staff.id,
              staffName: staff.name,
              staffRole: staff.role,
              dayKey: dayCol.key,
              dayLabel: dayCol.dateHint ? `${dayCol.label} (${dayCol.dateHint})` : dayCol.label,
              session: finalSession,
              content: item.content,
            });
          }
        }
      }
    });

    const staffList = staffOrder.map((key) => {
      const s = staffMap.get(key)!;
      s.taskCount = s.tasks.length;
      s.hasSchedule = s.tasks.length > 0;
      return s;
    });

    const allTasks = staffList.flatMap((s) => s.tasks);

    return {
      sheetName,
      metadata,
      headerRowsCount: hasSub ? 2 : 1,
      tableHeaders: effectiveHeaders,
      tableSubHeaders: subHeaderRow,
      rawTableRows: bodyRows,
      dayColumns,
      notesColumnLabel,
      staffList,
      allTasks,
      hasDetectedTable: true,
      layoutMode: 'staff-matrix',
    };
  }

  // MODE B: Day rows x Staff columns (transposed matrix)
  if (dayColFlat >= 0 && contentColFlat === -1 && maxCol >= 4) {
    const staffCols: { colIndex: number; name: string; role: string }[] = [];
    for (let c = 0; c < maxCol; c++) {
      if (c === sttCol || c === dayColFlat || c === sessionCol) continue;
      const h = normalizeText(effectiveHeaders[c]);
      if (!h || /ghi chú/i.test(h)) continue;
      staffCols.push({
        colIndex: c,
        name: h,
        role: normalizeText(subHeaderRow[c] || ''),
      });
    }

    const staffList: StaffScheduleRow[] = staffCols.map((sc, idx) => ({
      id: `staff-${idx + 1}`,
      stt: String(idx + 1),
      name: sc.name,
      role: sc.role,
      rawRowIndices: [],
      cellsByDay: emptyCellsByDay(),
      rawCellsByDay: emptyRawCellsByDay(),
      notes: '',
      rawNotes: '',
      tasks: [],
      taskCount: 0,
      hasSchedule: false,
    }));

    let lastDayKey: DayKey = 'other';
    let lastDayLabel = '';

    bodyRows.forEach((row) => {
      const dayText = normalizeText(row[dayColFlat] || '');
      const detected = detectDayKey(dayText);
      if (detected) {
        lastDayKey = detected;
        lastDayLabel = dayText;
      } else if (dayText) {
        lastDayLabel = dayText;
      }

      const rawSession = sessionCol >= 0 ? normalizeText(row[sessionCol] || '') : '';
      let rowSession: 'Sáng' | 'Chiều' | 'Cả ngày' | 'Tối' | '' = '';
      if (/sáng/i.test(rawSession) || /sáng/i.test(dayText)) rowSession = 'Sáng';
      else if (/chiều/i.test(rawSession) || /chiều/i.test(dayText)) rowSession = 'Chiều';
      else if (/tối/i.test(rawSession)) rowSession = 'Tối';

      staffCols.forEach((sc, sIdx) => {
        const staff = staffList[sIdx];
        const cellVal = row[sc.colIndex] || '';
        if (cellVal.trim()) {
          staff.rawCellsByDay[lastDayKey] = staff.rawCellsByDay[lastDayKey]
            ? `${staff.rawCellsByDay[lastDayKey]}\n${cellVal.trim()}`
            : cellVal.trim();
        }
        const parsedItems = splitContentIntoTasks(cellVal);
        for (const item of parsedItems) {
          const finalSession = item.session || rowSession || '';
          if (finalSession === 'Sáng') {
            staff.cellsByDay[lastDayKey].morning.push(item.content);
          } else if (finalSession === 'Chiều' || finalSession === 'Tối') {
            staff.cellsByDay[lastDayKey].afternoon.push(item.content);
          } else {
            staff.cellsByDay[lastDayKey].fullDay.push(item.content);
          }

          staff.tasks.push({
            id: `${staff.id}-${lastDayKey}-${staff.tasks.length + 1}`,
            staffId: staff.id,
            staffName: staff.name,
            staffRole: staff.role,
            dayKey: lastDayKey,
            dayLabel: lastDayLabel || 'Trong tuần',
            session: finalSession,
            content: item.content,
          });
        }
      });
    });

    staffList.forEach((s) => {
      s.taskCount = s.tasks.length;
      s.hasSchedule = s.tasks.length > 0;
    });

    return {
      sheetName,
      metadata,
      headerRowsCount: hasSub ? 2 : 1,
      tableHeaders: effectiveHeaders,
      tableSubHeaders: subHeaderRow,
      rawTableRows: bodyRows,
      dayColumns: ALL_DAYS_ORDER.map((d) => ({
        key: d.key,
        label: d.label,
        dateHint: weekDayDates[d.key] || '',
        colIndices: [],
      })),
      notesColumnLabel: '',
      staffList,
      allTasks: staffList.flatMap((s) => s.tasks),
      hasDetectedTable: true,
      layoutMode: 'day-matrix',
    };
  }

  // MODE C: Flat Event List (STT | Ngày | Buổi | Cán bộ | Nội dung)
  const staffMap = new Map<string, StaffScheduleRow>();
  const staffOrder: string[] = [];

  bodyRows.forEach((row, rIdx) => {
    const rawCellName = nameCol >= 0 ? (row[nameCol] || '').trim() : '';
    const rawName = rawCellName ? normalizeText(rawCellName) : 'Chưa phân công';
    const rawRole = roleCol >= 0 ? normalizeText(row[roleCol] || '') : '';
    const dayText = dayColFlat >= 0 ? normalizeText(row[dayColFlat] || '') : '';
    const dayKey = detectDayKey(dayText) || 'other';
    const rawSession = sessionCol >= 0 ? normalizeText(row[sessionCol] || '') : '';
    const contentText =
      contentColFlat >= 0
        ? row[contentColFlat] || ''
        : row
            .filter((_, idx) => idx !== sttCol && idx !== nameCol && idx !== roleCol && idx !== dayColFlat && idx !== sessionCol)
            .filter(Boolean)
            .join(' — ');

    if (!isMeaningfulContent(contentText)) return;

    const staffKey = rawName.toLowerCase();
    let staff = staffMap.get(staffKey);
    if (!staff) {
      staff = {
        id: `staff-${staffOrder.length + 1}`,
        stt: String(staffOrder.length + 1),
        name: rawName,
        rawCellName: rawCellName || rawName,
        role: rawRole,
        rawRowIndices: [],
        cellsByDay: emptyCellsByDay(),
        rawCellsByDay: emptyRawCellsByDay(),
        notes: '',
        rawNotes: '',
        tasks: [],
        taskCount: 0,
        hasSchedule: false,
      };
      staffMap.set(staffKey, staff);
      staffOrder.push(staffKey);
    }
    staff.rawRowIndices.push(rIdx);

    const parsedItems = splitContentIntoTasks(contentText);
    for (const item of parsedItems) {
      const finalSession =
        item.session ||
        (/sáng/i.test(rawSession)
          ? 'Sáng'
          : /chiều/i.test(rawSession)
            ? 'Chiều'
            : /tối/i.test(rawSession)
              ? 'Tối'
              : '');

      if (finalSession === 'Sáng') {
        staff.cellsByDay[dayKey].morning.push(item.content);
      } else if (finalSession === 'Chiều' || finalSession === 'Tối') {
        staff.cellsByDay[dayKey].afternoon.push(item.content);
      } else {
        staff.cellsByDay[dayKey].fullDay.push(item.content);
      }

      staff.tasks.push({
        id: `${staff.id}-${dayKey}-${staff.tasks.length + 1}`,
        staffId: staff.id,
        staffName: staff.name,
        staffRole: staff.role,
        dayKey,
        dayLabel: dayText || ALL_DAYS_ORDER.find((d) => d.key === dayKey)?.label || 'Trong tuần',
        session: finalSession,
        content: item.content,
      });
    }
  });

  const staffList = staffOrder.map((k) => {
    const s = staffMap.get(k)!;
    s.taskCount = s.tasks.length;
    s.hasSchedule = s.tasks.length > 0;
    return s;
  });

  return {
    sheetName,
    metadata,
    headerRowsCount: hasSub ? 2 : 1,
    tableHeaders: effectiveHeaders,
    tableSubHeaders: subHeaderRow,
    rawTableRows: bodyRows,
    dayColumns: ALL_DAYS_ORDER.map((d) => ({
      key: d.key,
      label: d.label,
      dateHint: weekDayDates[d.key] || '',
      colIndices: [],
    })),
    notesColumnLabel: '',
    staffList,
    allTasks: staffList.flatMap((s) => s.tasks),
    hasDetectedTable: true,
    layoutMode: 'flat-list',
  };
}
