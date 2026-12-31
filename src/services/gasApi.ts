import type { WeekInfo } from '../types/schedule';

export const GAS_API_BASE_URL =
  'https://script.google.com/macros/s/AKfycbxExrg1RQxe7Pyh9uMvXjzeOQ_QMi48yDqjTf3MXjBpqIyhK7SzJOHCneV0vZNp-iB5tQ/exec';

export interface GasListResponse {
  weeks?: unknown[];
  sheets?: unknown[];
  data?: unknown[];
  error?: string;
  code?: string;
}

export interface GasDataResponse {
  rows?: unknown[][];
  data?: unknown[][];
  values?: unknown[][];
  sheet?: string;
  sheetName?: string;
  isOpen?: boolean;
  open?: boolean;
  editable?: boolean;
  error?: string;
  code?: string;
}

export interface AdminStatusResponse {
  configuredViaEnv: boolean;
  isClaimed: boolean;
  needsSetup: boolean;
  authenticated: boolean;
  username: string | null;
}

export interface AdminAuthResponse {
  token: string;
  username: string;
}

export class GasApiError extends Error {
  public readonly code:
    | 'AUTH_REQUIRED'
    | 'NETWORK_OR_CORS'
    | 'INVALID_FORMAT'
    | 'WEEK_LOCKED'
    | 'UNAUTHORIZED'
    | 'API_ERROR';

  constructor(
    message: string,
    code:
      | 'AUTH_REQUIRED'
      | 'NETWORK_OR_CORS'
      | 'INVALID_FORMAT'
      | 'WEEK_LOCKED'
      | 'UNAUTHORIZED'
      | 'API_ERROR',
  ) {
    super(message);
    this.name = 'GasApiError';
    this.code = code;
  }
}

async function fetchJsonFromEndpoint<T>(url: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      method: init?.method || 'GET',
      redirect: 'follow',
      headers: init?.headers,
      body: init?.body,
    });
  } catch {
    throw new GasApiError(
      'Không thể kết nối đến máy chủ dữ liệu Google Sheet. Vui lòng kiểm tra kết nối mạng và thử lại.',
      'NETWORK_OR_CORS',
    );
  }

  const contentType = response.headers.get('content-type') || '';
  const text = await response.text();

  if (
    contentType.includes('text/html') ||
    text.trim().startsWith('<!doctype html') ||
    text.trim().startsWith('<html') ||
    response.url.includes('accounts.google.com')
  ) {
    if (url.startsWith('/api/') && !response.url.includes('accounts.google.com')) {
      throw new GasApiError(
        `Máy chủ ứng dụng phản hồi không đúng định dạng JSON (HTTP ${response.status}). Vui lòng tải lại trang và thử lại.`,
        'API_ERROR',
      );
    }
    throw new GasApiError(
      'Google Apps Script đang yêu cầu đăng nhập Google hoặc chưa mở quyền truy cập công khai ("Bất kỳ ai / Anyone").',
      'AUTH_REQUIRED',
    );
  }

  let parsed: (T & { error?: string; code?: string }) | null = null;
  try {
    parsed = JSON.parse(text) as T & { error?: string; code?: string };
  } catch {
    throw new GasApiError(
      'Dữ liệu trả về từ máy chủ không đúng định dạng JSON hợp lệ.',
      'INVALID_FORMAT',
    );
  }

  if (!response.ok || (parsed && typeof parsed === 'object' && 'error' in parsed && parsed.error)) {
    const codeStr = parsed && typeof parsed === 'object' ? parsed.code : undefined;
    let errCode: GasApiError['code'] = 'API_ERROR';
    if (codeStr === 'AUTH_REQUIRED') errCode = 'AUTH_REQUIRED';
    else if (codeStr === 'WEEK_LOCKED' || response.status === 403) errCode = 'WEEK_LOCKED';
    else if (response.status === 401) errCode = 'UNAUTHORIZED';

    throw new GasApiError(
      (parsed && typeof parsed === 'object' && parsed.error) ||
        `Máy chủ trả về lỗi HTTP ${response.status}.`,
      errCode,
    );
  }

  return parsed as T;
}

async function fetchViaProxyOrDirect<T>(
  proxyQuery: string,
  directQuery: string,
): Promise<T> {
  try {
    return await fetchJsonFromEndpoint<T>(`/api/gas?${proxyQuery}&_t=${Date.now()}`);
  } catch (err) {
    if (err instanceof GasApiError && err.code !== 'NETWORK_OR_CORS') {
      throw err;
    }
    try {
      return await fetchJsonFromEndpoint<T>(`${GAS_API_BASE_URL}?${directQuery}&_t=${Date.now()}`);
    } catch {
      throw err;
    }
  }
}

export async function fetchWeeksList(): Promise<WeekInfo[]> {
  const json = await fetchViaProxyOrDirect<GasListResponse | unknown[]>(
    'action=list',
    'action=list',
  );

  let rawList: unknown[] = [];
  if (Array.isArray(json)) {
    rawList = json;
  } else if (json && typeof json === 'object') {
    if (Array.isArray(json.weeks)) rawList = json.weeks;
    else if (Array.isArray(json.sheets)) rawList = json.sheets;
    else if (Array.isArray(json.data)) rawList = json.data;
  }

  return rawList
    .map((item): WeekInfo => {
      if (typeof item === 'string') {
        return { name: item.trim(), isOpen: false };
      }
      if (item && typeof item === 'object') {
        const obj = item as Record<string, unknown>;
        const name = String(obj.name ?? obj.title ?? obj.sheet ?? obj.week ?? '').trim();
        const isOpen = obj.isOpen === true || obj.open === true || obj.editable === true;
        return { name, isOpen };
      }
      return { name: '', isOpen: false };
    })
    .filter((w) => Boolean(w.name));
}

export async function fetchSheetData(
  sheetName: string,
): Promise<{ rows: string[][]; isOpen: boolean | null }> {
  const encodedSheet = encodeURIComponent(sheetName);
  const json = await fetchViaProxyOrDirect<GasDataResponse | unknown[][]>(
    `action=data&sheet=${encodedSheet}`,
    `action=data&sheet=${encodedSheet}`,
  );

  let rawRows: unknown[][] = [];
  let isOpen: boolean | null = null;

  if (Array.isArray(json)) {
    rawRows = json;
  } else if (json && typeof json === 'object') {
    if (Array.isArray(json.rows)) rawRows = json.rows;
    else if (Array.isArray(json.data)) rawRows = json.data;
    else if (Array.isArray(json.values)) rawRows = json.values;

    if (typeof json.isOpen === 'boolean') isOpen = json.isOpen;
    else if (typeof json.open === 'boolean') isOpen = json.open;
    else if (typeof json.editable === 'boolean') isOpen = json.editable;
  }

  const rows = rawRows.map((row) =>
    Array.isArray(row)
      ? row.map((cell) => (cell === null || cell === undefined ? '' : String(cell).trim()))
      : [],
  );

  return { rows, isOpen };
}

export async function fetchAdminStatus(token: string | null): Promise<AdminStatusResponse> {
  const headers: Record<string, string> = {};
  if (token) {
    headers['X-Admin-Token'] = token;
  }
  return fetchJsonFromEndpoint<AdminStatusResponse>(`/api/admin/status?_t=${Date.now()}`, {
    method: 'GET',
    headers,
  });
}

export async function setupAdminAccount(
  username: string,
  passcode: string,
): Promise<AdminAuthResponse> {
  return fetchJsonFromEndpoint<AdminAuthResponse>('/api/admin/setup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, passcode }),
  });
}

export async function loginAdminAccount(
  username: string,
  passcode: string,
): Promise<AdminAuthResponse> {
  return fetchJsonFromEndpoint<AdminAuthResponse>('/api/admin/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, passcode }),
  });
}

export async function logoutAdminAccount(token: string | null): Promise<void> {
  if (!token) return;
  try {
    await fetchJsonFromEndpoint<{ ok: boolean }>('/api/admin/logout', {
      method: 'POST',
      headers: {
        'X-Admin-Token': token,
      },
    });
  } catch {
    // Ignore network errors on logout
  }
}

export async function toggleWeekOpenState(
  sheet: string,
  isOpen: boolean,
  adminToken: string,
): Promise<{ ok: boolean; isOpen: boolean }> {
  return fetchJsonFromEndpoint<{ ok: boolean; isOpen: boolean }>('/api/gas/toggle-week', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Admin-Token': adminToken,
    },
    body: JSON.stringify({ sheet, isOpen }),
  });
}

export async function saveScheduleToSheet(params: {
  sheet: string;
  staffName: string;
  dayColumn: string;
  content: string;
}): Promise<{ ok: boolean; message?: string }> {
  return fetchJsonFromEndpoint<{ ok: boolean; message?: string }>('/api/gas/save-schedule', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      sheet: params.sheet,
      staffName: params.staffName,
      dayLabel: params.dayColumn,
      dayColumn: params.dayColumn,
      content: params.content,
    }),
  });
}

export async function createWeekInSheet(
  params: {
    sheetName: string;
    weekNumber?: number;
    monthLabel?: string;
    startDate?: string;
    endDate?: string;
  },
  adminToken: string,
): Promise<{ ok: boolean; sheetName?: string; message?: string }> {
  return fetchJsonFromEndpoint<{ ok: boolean; sheetName?: string; message?: string }>(
    '/api/gas/create-week',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Admin-Token': adminToken,
      },
      body: JSON.stringify(params),
    },
  );
}

export async function manageStaffInSheet(
  params: {
    mode: 'add' | 'update' | 'delete';
    sheetName: string;
    staffName?: string;
    oldName?: string;
  },
  adminToken: string,
): Promise<{ ok: boolean; message?: string }> {
  return fetchJsonFromEndpoint<{ ok: boolean; message?: string }>('/api/gas/manage-staff', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Admin-Token': adminToken,
    },
    body: JSON.stringify(params),
  });
}

export async function renameWeekInSheet(
  params: {
    oldSheetName: string;
    newSheetName: string;
    startDate?: string;
    endDate?: string;
  },
  adminToken: string,
): Promise<{ ok: boolean; newSheetName?: string; message?: string }> {
  return fetchJsonFromEndpoint<{ ok: boolean; newSheetName?: string; message?: string }>(
    '/api/gas/rename-week',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Admin-Token': adminToken,
      },
      body: JSON.stringify(params),
    },
  );
}

export async function deleteWeekInSheet(
  sheetName: string,
  adminToken: string,
): Promise<{ ok: boolean; deletedSheetName?: string; message?: string }> {
  return fetchJsonFromEndpoint<{ ok: boolean; deletedSheetName?: string; message?: string }>(
    '/api/gas/delete-week',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Admin-Token': adminToken,
      },
      body: JSON.stringify({ sheetName }),
    },
  );
}
