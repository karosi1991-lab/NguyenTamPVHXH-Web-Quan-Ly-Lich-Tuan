export type ActiveTab = 'schedule' | 'analytics' | 'document';

export interface WeekInfo {
  name: string;
  isOpen: boolean;
}

export type DayKey =
  | 'mon'
  | 'tue'
  | 'wed'
  | 'thu'
  | 'fri'
  | 'sat'
  | 'sun'
  | 'other';

export interface DayColumnInfo {
  key: DayKey;
  label: string;
  rawHeader?: string;
  dateHint: string;
  colIndices: {
    index: number;
    sessionLabel: string; // e.g., 'Sáng', 'Chiều', or ''
  }[];
}

export interface ScheduleTask {
  id: string;
  staffId: string;
  staffName: string;
  staffRole: string;
  dayKey: DayKey;
  dayLabel: string;
  session: 'Sáng' | 'Chiều' | 'Cả ngày' | 'Tối' | '';
  content: string;
}

export interface StaffScheduleRow {
  id: string;
  stt: string;
  name: string;
  rawCellName?: string;
  role: string;
  rawRowIndices: number[];
  cellsByDay: Record<DayKey, {
    morning: string[];
    afternoon: string[];
    fullDay: string[];
  }>;
  rawCellsByDay: Record<DayKey, string>;
  notes: string;
  rawNotes: string;
  tasks: ScheduleTask[];
  taskCount: number;
  hasSchedule: boolean;
}

export interface SheetMetadata {
  parentAgency: string;
  department: string;
  docNumber: string;
  title: string;
  subtitle: string;
  issuedLine: string;
  signerTitle: string;
  signerName: string;
  recipients: string[];
}

export interface ParsedSheetData {
  sheetName: string;
  metadata: SheetMetadata;
  headerRowsCount: number;
  tableHeaders: string[];
  tableSubHeaders: string[];
  rawTableRows: string[][];
  dayColumns: DayColumnInfo[];
  notesColumnLabel: string;
  staffList: StaffScheduleRow[];
  allTasks: ScheduleTask[];
  hasDetectedTable: boolean;
  layoutMode: 'staff-matrix' | 'day-matrix' | 'flat-list' | 'raw';
}
