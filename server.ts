import 'dotenv/config';
import crypto from 'crypto';
import express, { type Request as ExpressRequest, type Response as ExpressResponse } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const GAS_API_BASE_URL =
  (process.env.GAS_API_URL && process.env.GAS_API_URL.trim()) ||
  'https://script.google.com/macros/s/AKfycbxExrg1RQxe7Pyh9uMvXjzeOQ_QMi48yDqjTf3MXjBpqIyhK7SzJOHCneV0vZNp-iB5tQ/exec';

// Derive deterministic signing key from SESSION_SECRET or ADMIN_PASSCODE when configured so rebuilds do not drop active sessions
const SESSION_SIGNING_SECRET =
  (process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim()) ||
  (process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim()
    ? crypto
        .createHmac('sha256', 'vhxh-admin-session-key-v1')
        .update(process.env.ADMIN_PASSCODE.trim())
        .digest('hex')
    : crypto.randomBytes(32).toString('hex'));

const TOKEN_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours
const MAX_LOGIN_ATTEMPTS = 8;
const LOCKOUT_WINDOW_MS = 5 * 60 * 1000; // 5 minutes

interface ClaimedAdminCredential {
  username: string;
  salt: string;
  hashHex: string;
}

interface AdminTokenPayload {
  sub: string;
  role: 'admin';
  jti: string;
  exp: number;
}

let claimedAdmin: ClaimedAdminCredential | null = null;
const revokedTokens = new Map<string, number>();
const loginAttempts = new Map<string, { count: number; resetAt: number }>();

function getEnvAdminConfig(): { username: string; passcode: string } {
  return {
    username: (process.env.ADMIN_USERNAME || '').trim(),
    passcode: (process.env.ADMIN_PASSCODE || '').trim(),
  };
}

function timingSafeEqualString(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const hashB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function verifyScryptPasscode(passcode: string, salt: string, expectedHashHex: string): boolean {
  const derived = crypto.scryptSync(passcode, salt, 64);
  const expected = Buffer.from(expectedHashHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function signAdminToken(username: string): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const payload: AdminTokenPayload = {
    sub: username,
    role: 'admin',
    jti: crypto.randomUUID(),
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = crypto
    .createHmac('sha256', SESSION_SIGNING_SECRET)
    .update(`${header}.${payloadB64}`)
    .digest('base64url');
  return `${header}.${payloadB64}.${signature}`;
}

function pruneExpiredRevocations(): void {
  const now = Date.now();
  for (const [jti, exp] of revokedTokens.entries()) {
    if (exp <= now) {
      revokedTokens.delete(jti);
    }
  }
}

function verifyAdminAuth(req: ExpressRequest): AdminTokenPayload | null {
  const customHeader = req.headers['x-admin-token'];
  let token = typeof customHeader === 'string' ? customHeader.trim() : '';

  if (!token) {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.slice(7).trim();
    }
  }

  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const [headerB64, payloadB64, sigB64] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SIGNING_SECRET)
    .update(`${headerB64}.${payloadB64}`)
    .digest('base64url');

  if (!timingSafeEqualString(sigB64, expectedSig)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as AdminTokenPayload;
    if (!parsed || parsed.role !== 'admin' || !parsed.sub || !parsed.jti || !parsed.exp) {
      return null;
    }
    if (parsed.exp <= Date.now()) return null;
    if (revokedTokens.has(parsed.jti)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function getClientKey(req: ExpressRequest): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || 'unknown';
}

function checkRateLimit(clientKey: string): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const entry = loginAttempts.get(clientKey);
  if (!entry || entry.resetAt <= now) {
    return { allowed: true, retryAfterSec: 0 };
  }
  if (entry.count >= MAX_LOGIN_ATTEMPTS) {
    return { allowed: false, retryAfterSec: Math.ceil((entry.resetAt - now) / 1000) };
  }
  return { allowed: true, retryAfterSec: 0 };
}

function recordFailedAttempt(clientKey: string): void {
  const now = Date.now();
  const entry = loginAttempts.get(clientKey);
  if (!entry || entry.resetAt <= now) {
    loginAttempts.set(clientKey, { count: 1, resetAt: now + LOCKOUT_WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

function clearFailedAttempts(clientKey: string): void {
  loginAttempts.delete(clientKey);
}

async function fetchUpstreamWithRetry(targetUrl: string, retries = 1): Promise<Response> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const response = await fetch(targetUrl, {
        method: 'GET',
        redirect: 'follow',
        signal: AbortSignal.timeout(15000),
        headers: {
          Accept: 'application/json, text/plain, */*',
          'User-Agent': 'Mozilla/5.0 (compatible; VHXH-Schedule-App/1.0)',
        },
      });
      const ct = response.headers.get('content-type') || '';
      const isTransientHtml = ct.includes('text/html') || response.url.includes('accounts.google.com');
      if ((response.status >= 500 || isTransientHtml) && attempt < retries) {
        await new Promise((r) => setTimeout(r, 500));
        continue;
      }
      return response;
    } catch (err) {
      lastError = err;
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 400));
      }
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Upstream request failed');
}

function isHtmlAuthRedirect(response: Response, text: string): boolean {
  const contentType = response.headers.get('content-type') || '';
  return (
    contentType.includes('text/html') ||
    text.trim().startsWith('<!doctype html') ||
    text.trim().startsWith('<html') ||
    response.url.includes('accounts.google.com')
  );
}

function getGasAdminSecretFields(): Record<string, string> {
  const envCfg = getEnvAdminConfig();
  if (!envCfg.passcode) return {};
  return {
    adminPin: envCfg.passcode,
    adminKey: envCfg.passcode,
    adminCode: envCfg.passcode,
    adminPasscode: envCfg.passcode,
    adminPassword: envCfg.passcode,
    adminSecret: envCfg.passcode,
    passcode: envCfg.passcode,
    password: envCfg.passcode,
    secret: envCfg.passcode,
    key: envCfg.passcode,
    token: envCfg.passcode,
    maQuanTri: envCfg.passcode,
    ...(envCfg.username ? { adminUser: envCfg.username, username: envCfg.username } : {}),
  };
}

async function callGasMutation(
  payload: Record<string, unknown>,
  timeoutMs = 20000,
): Promise<Record<string, unknown>> {
  const postRes = await fetch(GAS_API_BASE_URL, {
    method: 'POST',
    redirect: 'follow',
    signal: AbortSignal.timeout(timeoutMs),
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/plain, */*',
      'User-Agent': 'Mozilla/5.0 (compatible; VHXH-Schedule-App/1.0)',
    },
    body: JSON.stringify(payload),
  });

  let text = await postRes.text();
  let response = postRes;

  // Fallback to GET query params if the Apps Script deployment only implements doGet
  const missingDoPost =
    response.status === 405 ||
    (isHtmlAuthRedirect(response, text) && /doPost|Script function not found/i.test(text));

  if (missingDoPost) {
    const params = new URLSearchParams();
    for (const [key, val] of Object.entries(payload)) {
      if (val !== undefined && val !== null) {
        params.set(key, String(val));
      }
    }
    response = await fetchUpstreamWithRetry(`${GAS_API_BASE_URL}?${params.toString()}`, 0);
    text = await response.text();
  }

  if (isHtmlAuthRedirect(response, text)) {
    const isGoogleSignIn =
      response.url.includes('accounts.google.com') ||
      /accounts\.google\.com|ServiceLogin|Sign in/i.test(text);
    const err = new Error(
      isGoogleSignIn
        ? 'Google Apps Script đang yêu cầu đăng nhập Google hoặc chưa mở quyền truy cập công khai ("Bất kỳ ai / Anyone").'
        : 'Google Apps Script trả về trang lỗi khi xử lý cập nhật dữ liệu. Vui lòng kiểm tra lại hàm doPost trong Apps Script.',
    );
    (err as Error & { code?: string }).code = isGoogleSignIn ? 'AUTH_REQUIRED' : 'UPSTREAM_ERROR';
    throw err;
  }

  if (!response.ok) {
    throw new Error(`Google Apps Script trả về mã lỗi HTTP ${response.status}.`);
  }

  try {
    const parsed = JSON.parse(text) as Record<string, unknown>;
    return parsed;
  } catch {
    if (text.trim()) {
      return { ok: true, message: text.trim() };
    }
    return { ok: true };
  }
}

async function fetchWeeksStatusList(): Promise<{ name: string; isOpen: boolean }[]> {
  const upstream = await fetchUpstreamWithRetry(`${GAS_API_BASE_URL}?action=list`, 1);
  const text = await upstream.text();
  if (isHtmlAuthRedirect(upstream, text)) {
    throw new Error('AUTH_REQUIRED');
  }
  const parsed = JSON.parse(text) as { weeks?: unknown[]; sheets?: unknown[]; data?: unknown[] };
  const rawList = Array.isArray(parsed.weeks)
    ? parsed.weeks
    : Array.isArray(parsed.sheets)
      ? parsed.sheets
      : Array.isArray(parsed.data)
        ? parsed.data
        : [];

  return rawList
    .map((item) => {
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

async function createApp() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

  app.set('trust proxy', 1);
  app.use('/api', express.json({ limit: '64kb' }));

  // --- Admin Auth Endpoints ---
  app.get('/api/admin/status', (req: ExpressRequest, res: ExpressResponse) => {
    const envCfg = getEnvAdminConfig();
    const configuredViaEnv = Boolean(envCfg.passcode);
    const isClaimed = Boolean(claimedAdmin);
    const needsSetup = !configuredViaEnv && !isClaimed;
    const session = verifyAdminAuth(req);

    res.setHeader('Cache-Control', 'no-store');
    res.json({
      configuredViaEnv,
      isClaimed,
      needsSetup,
      authenticated: Boolean(session),
      username: session ? session.sub : null,
    });
  });

  app.post('/api/admin/setup', (req: ExpressRequest, res: ExpressResponse) => {
    const envCfg = getEnvAdminConfig();
    if (envCfg.passcode || claimedAdmin) {
      res.status(409).json({
        error: 'Tài khoản quản trị đã được cấu hình. Vui lòng sử dụng màn hình đăng nhập.',
      });
      return;
    }

    const username = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';

    if (username.length < 2 || username.length > 60) {
      res.status(400).json({ error: 'Tên đăng nhập quản trị phải từ 2 đến 60 ký tự.' });
      return;
    }
    if (passcode.trim().length < 6 || passcode.length > 128) {
      res.status(400).json({ error: 'Mã quản trị phải từ 6 ký tự trở lên.' });
      return;
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const hashHex = crypto.scryptSync(passcode, salt, 64).toString('hex');
    claimedAdmin = { username, salt, hashHex };

    const token = signAdminToken(username);
    res.setHeader('Cache-Control', 'no-store');
    res.status(201).json({ token, username });
  });

  app.post('/api/admin/login', (req: ExpressRequest, res: ExpressResponse) => {
    const clientKey = getClientKey(req);
    const rate = checkRateLimit(clientKey);
    if (!rate.allowed) {
      res.status(429).json({
        error: `Bạn đã nhập sai quá nhiều lần. Vui lòng thử lại sau ${rate.retryAfterSec} giây.`,
      });
      return;
    }

    const username = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';

    if (!username || !passcode) {
      res.status(400).json({ error: 'Vui lòng nhập đầy đủ tên đăng nhập và mã quản trị.' });
      return;
    }

    const envCfg = getEnvAdminConfig();

    if (envCfg.passcode) {
      const userMatches = envCfg.username
        ? timingSafeEqualString(username.toLowerCase(), envCfg.username.toLowerCase())
        : true;
      const passMatches = timingSafeEqualString(passcode, envCfg.passcode);

      if (!userMatches || !passMatches) {
        recordFailedAttempt(clientKey);
        res.status(401).json({ error: 'Tên đăng nhập hoặc mã quản trị không chính xác.' });
        return;
      }

      clearFailedAttempts(clientKey);
      const token = signAdminToken(envCfg.username || username);
      res.setHeader('Cache-Control', 'no-store');
      res.json({ token, username: envCfg.username || username });
      return;
    }

    if (claimedAdmin) {
      const userMatches = timingSafeEqualString(
        username.toLowerCase(),
        claimedAdmin.username.toLowerCase(),
      );
      const passMatches = verifyScryptPasscode(passcode, claimedAdmin.salt, claimedAdmin.hashHex);

      if (!userMatches || !passMatches) {
        recordFailedAttempt(clientKey);
        res.status(401).json({ error: 'Tên đăng nhập hoặc mã quản trị không chính xác.' });
        return;
      }

      clearFailedAttempts(clientKey);
      const token = signAdminToken(claimedAdmin.username);
      res.setHeader('Cache-Control', 'no-store');
      res.json({ token, username: claimedAdmin.username });
      return;
    }

    res.status(400).json({
      code: 'SETUP_REQUIRED',
      error: 'Chưa thiết lập mã quản trị. Vui lòng thiết lập tài khoản quản trị lần đầu.',
    });
  });

  app.post('/api/admin/logout', (req: ExpressRequest, res: ExpressResponse) => {
    const session = verifyAdminAuth(req);
    if (session) {
      pruneExpiredRevocations();
      revokedTokens.set(session.jti, session.exp);
    }
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true });
  });

  // --- Google Apps Script Read Proxy ---
  app.get('/api/gas', async (req: ExpressRequest, res: ExpressResponse) => {
    const action = typeof req.query.action === 'string' ? req.query.action : '';
    const sheet = typeof req.query.sheet === 'string' ? req.query.sheet : '';

    if (action !== 'list' && action !== 'data') {
      res.status(400).json({ error: 'Tham số action không hợp lệ.' });
      return;
    }

    if (action === 'data' && !sheet.trim()) {
      res.status(400).json({ error: 'Thiếu tên sheet tuần cần tải.' });
      return;
    }

    const targetUrl =
      action === 'list'
        ? `${GAS_API_BASE_URL}?action=list`
        : `${GAS_API_BASE_URL}?action=data&sheet=${encodeURIComponent(sheet)}`;

    try {
      const upstream = await fetchUpstreamWithRetry(targetUrl, 1);
      const text = await upstream.text();

      if (isHtmlAuthRedirect(upstream, text)) {
        res.status(502).json({
          code: 'AUTH_REQUIRED',
          error:
            'Google Apps Script đang yêu cầu đăng nhập Google hoặc chưa mở quyền truy cập công khai ("Bất kỳ ai / Anyone").',
        });
        return;
      }

      if (!upstream.ok) {
        res.status(upstream.status).json({
          error: `Google Apps Script trả về mã lỗi HTTP ${upstream.status}.`,
        });
        return;
      }

      const parsed = JSON.parse(text);
      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json(parsed);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Không thể kết nối đến Google Apps Script.';
      console.error('[/api/gas error]', message);
      res.status(502).json({
        code: 'UPSTREAM_ERROR',
        error: `Lỗi kết nối Google Apps Script: ${message}`,
      });
    }
  });

  // --- Admin-only: Toggle Week Lock/Open State ---
  app.post('/api/gas/toggle-week', async (req: ExpressRequest, res: ExpressResponse) => {
    const adminSession = verifyAdminAuth(req);
    if (!adminSession) {
      res.status(401).json({
        error: 'Phiên đăng nhập quản trị đã hết hạn hoặc không hợp lệ. Vui lòng đăng nhập lại.',
      });
      return;
    }

    const sheet = typeof req.body?.sheet === 'string' ? req.body.sheet.trim() : '';
    const isOpen = typeof req.body?.isOpen === 'boolean' ? req.body.isOpen : null;

    if (!sheet || sheet.length > 150 || isOpen === null) {
      res.status(400).json({ error: 'Thông tin tuần làm việc hoặc trạng thái bật/tắt không hợp lệ.' });
      return;
    }

    try {
      const result = await callGasMutation({
        action: 'toggleWeek',
        sheet,
        sheetName: sheet,
        isOpen,
        open: isOpen,
        ...getGasAdminSecretFields(),
      });

      if (
        result.error ||
        result.success === false ||
        result.ok === false ||
        result.status === 'error' ||
        result.status === 'fail'
      ) {
        const gasMsg = String(
          result.message || result.error || 'Không thể cập nhật trạng thái tuần.',
        );
        res.status(400).json({
          error: `Google Apps Script: ${gasMsg}`,
          gasResponse: result,
        });
        return;
      }

      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json({
        ok: true,
        sheet,
        isOpen: typeof result.isOpen === 'boolean' ? result.isOpen : isOpen,
        ...result,
      });
    } catch (err) {
      const errWithCode = err as Error & { code?: string };
      res.status(errWithCode.code === 'AUTH_REQUIRED' ? 502 : 500).json({
        code: errWithCode.code || 'UPSTREAM_ERROR',
        error: errWithCode.message || 'Không thể cập nhật trạng thái nhập liệu lên Google Sheet.',
      });
    }
  });

  // --- Admin-only: Create New Week Sheet from Template ---
  app.post('/api/gas/create-week', async (req: ExpressRequest, res: ExpressResponse) => {
    const adminSession = verifyAdminAuth(req);
    if (!adminSession) {
      res.status(401).json({
        error: 'Phiên đăng nhập quản trị đã hết hạn hoặc không hợp lệ. Vui lòng đăng nhập lại.',
      });
      return;
    }

    const sheetName =
      typeof req.body?.sheetName === 'string'
        ? req.body.sheetName.trim()
        : typeof req.body?.sheet === 'string'
          ? req.body.sheet.trim()
          : '';
    const weekNumber =
      req.body?.weekNumber !== undefined && req.body?.weekNumber !== null
        ? String(req.body.weekNumber).trim()
        : '';
    const monthLabel =
      typeof req.body?.monthLabel === 'string' ? req.body.monthLabel.trim() : '';
    const startDate =
      typeof req.body?.startDate === 'string' ? req.body.startDate.trim() : '';
    const endDate =
      typeof req.body?.endDate === 'string' ? req.body.endDate.trim() : '';

    if (
      !sheetName ||
      sheetName.length < 3 ||
      sheetName.length > 100 ||
      /[\r\n\t\x00-\x1f\\*?\[\]]/.test(sheetName)
    ) {
      res.status(400).json({
        error: 'Tên sheet tuần mới không hợp lệ (từ 3 đến 100 ký tự, không chứa ký tự đặc biệt \\ * ? [ ]).',
      });
      return;
    }

    if (weekNumber && !/^\d{1,3}$/.test(weekNumber)) {
      res.status(400).json({ error: 'Số tuần không hợp lệ.' });
      return;
    }
    if (monthLabel.length > 40 || /[\r\n\t\x00-\x1f]/.test(monthLabel)) {
      res.status(400).json({ error: 'Nhãn tháng không hợp lệ (tối đa 40 ký tự).' });
      return;
    }
    if (startDate && !/^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
      res.status(400).json({ error: 'Ngày bắt đầu không hợp lệ.' });
      return;
    }
    if (endDate && !/^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
      res.status(400).json({ error: 'Ngày kết thúc không hợp lệ.' });
      return;
    }
    if (startDate && endDate && endDate < startDate) {
      res.status(400).json({ error: 'Ngày kết thúc không được trước ngày bắt đầu.' });
      return;
    }

    try {
      const result = await callGasMutation(
        {
          action: 'createWeek',
          sheetName,
          sheet: sheetName,
          ...(weekNumber ? { weekNumber: Number(weekNumber) } : {}),
          ...(monthLabel ? { monthLabel } : {}),
          ...(startDate ? { startDate } : {}),
          ...(endDate ? { endDate } : {}),
          ...getGasAdminSecretFields(),
        },
        30000,
      );

      if (
        result.error ||
        result.success === false ||
        result.ok === false ||
        result.status === 'error' ||
        result.status === 'fail'
      ) {
        const gasMsg = String(
          result.message || result.error || 'Không thể tạo sheet tuần mới.',
        );
        res.status(400).json({
          error: `Google Apps Script: ${gasMsg}`,
          gasResponse: result,
        });
        return;
      }

      const createdName =
        typeof result.sheetName === 'string' && result.sheetName.trim()
          ? result.sheetName.trim()
          : typeof result.sheet === 'string' && result.sheet.trim()
            ? result.sheet.trim()
            : sheetName;

      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json({
        ok: true,
        ...result,
        sheetName: createdName,
      });
    } catch (err) {
      const errWithCode = err as Error & { code?: string };
      res.status(errWithCode.code === 'AUTH_REQUIRED' ? 502 : 500).json({
        code: errWithCode.code || 'UPSTREAM_ERROR',
        error: errWithCode.message || 'Không thể tạo tuần mới trên Google Sheet.',
      });
    }
  });

  // --- Admin-only: Add / Update / Delete Staff on Selected Week Only ---
  app.post('/api/gas/manage-staff', async (req: ExpressRequest, res: ExpressResponse) => {
    const adminSession = verifyAdminAuth(req);
    if (!adminSession) {
      res.status(401).json({
        error: 'Phiên đăng nhập quản trị đã hết hạn hoặc không hợp lệ. Vui lòng đăng nhập lại.',
      });
      return;
    }

    const mode = typeof req.body?.mode === 'string' ? req.body.mode.trim() : '';
    const sheetName =
      typeof req.body?.sheetName === 'string'
        ? req.body.sheetName.trim()
        : typeof req.body?.sheet === 'string'
          ? req.body.sheet.trim()
          : '';
    const staffName =
      typeof req.body?.staffName === 'string' ? req.body.staffName.trim() : '';
    const oldName =
      typeof req.body?.oldName === 'string' ? req.body.oldName.trim() : '';

    if (mode !== 'add' && mode !== 'update' && mode !== 'delete') {
      res.status(400).json({ error: 'Thao tác quản lý cán bộ (mode) không hợp lệ.' });
      return;
    }
    if (!sheetName || sheetName.length > 150 || /[\r\n\t\x00-\x1f]/.test(sheetName)) {
      res.status(400).json({ error: 'Tên sheet tuần đang chọn không hợp lệ.' });
      return;
    }

    if ((mode === 'add' || mode === 'update') && (!staffName || staffName.length < 2 || staffName.length > 160)) {
      res.status(400).json({
        error: 'Vui lòng nhập "Họ và tên / Chức vụ" hợp lệ (từ 2 đến 160 ký tự).',
      });
      return;
    }
    if ((mode === 'add' || mode === 'update') && (/^\d+$/.test(staffName) || /^(stt|họ\s*(và)?\s*tên)$/i.test(staffName))) {
      res.status(400).json({ error: 'Nội dung "Họ và tên / Chức vụ" không được là STT hoặc tiêu đề cột.' });
      return;
    }
    if ((mode === 'update' || mode === 'delete') && (!oldName || oldName.length > 160)) {
      res.status(400).json({ error: 'Thiếu thông tin cán bộ gốc cần sửa hoặc xóa.' });
      return;
    }

    try {
      const result = await callGasMutation(
        {
          action: 'manageStaff',
          mode,
          sheetName,
          sheet: sheetName,
          ...(oldName ? { oldName } : {}),
          ...(staffName ? { staffName, name: staffName } : {}),
          ...getGasAdminSecretFields(),
        },
        20000,
      );

      if (
        result.error ||
        result.success === false ||
        result.ok === false ||
        result.status === 'error' ||
        result.status === 'fail'
      ) {
        const gasMsg = String(
          result.message || result.error || 'Không thể cập nhật danh sách cán bộ.',
        );
        res.status(400).json({
          error: `Google Apps Script: ${gasMsg}`,
          gasResponse: result,
        });
        return;
      }

      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json({
        ok: true,
        ...result,
      });
    } catch (err) {
      const errWithCode = err as Error & { code?: string };
      res.status(errWithCode.code === 'AUTH_REQUIRED' ? 502 : 500).json({
        code: errWithCode.code || 'UPSTREAM_ERROR',
        error: errWithCode.message || 'Lỗi khi cập nhật danh sách cán bộ trên Google Sheet.',
      });
    }
  });

  const PROTECTED_SYSTEM_SHEETS = new Set([
    'thong_ke_bieu_do',
    'cau_hinh_web',
    'mau_tuan',
  ]);

  function isProtectedSystemSheet(name: string): boolean {
    return PROTECTED_SYSTEM_SHEETS.has(name.trim().toLowerCase());
  }

  // --- Admin-only: Rename Selected Week Sheet ---
  app.post('/api/gas/rename-week', async (req: ExpressRequest, res: ExpressResponse) => {
    const adminSession = verifyAdminAuth(req);
    if (!adminSession) {
      res.status(401).json({
        error: 'Phiên đăng nhập quản trị đã hết hạn hoặc không hợp lệ. Vui lòng đăng nhập lại.',
      });
      return;
    }

    const oldSheetName =
      typeof req.body?.oldSheetName === 'string' ? req.body.oldSheetName.trim() : '';
    const newSheetName =
      typeof req.body?.newSheetName === 'string' ? req.body.newSheetName.trim() : '';
    const startDate =
      typeof req.body?.startDate === 'string' ? req.body.startDate.trim() : '';
    const endDate =
      typeof req.body?.endDate === 'string' ? req.body.endDate.trim() : '';

    if (!oldSheetName || oldSheetName.length > 150 || /[\r\n\t\x00-\x1f]/.test(oldSheetName)) {
      res.status(400).json({ error: 'Tên tuần hiện tại không hợp lệ.' });
      return;
    }
    if (isProtectedSystemSheet(oldSheetName)) {
      res.status(400).json({ error: `Không được phép đổi tên sheet hệ thống "${oldSheetName}".` });
      return;
    }
    if (
      !newSheetName ||
      newSheetName.length < 3 ||
      newSheetName.length > 100 ||
      /[\r\n\t\x00-\x1f\\*?\[\]]/.test(newSheetName)
    ) {
      res.status(400).json({
        error: 'Tên tuần mới không hợp lệ (từ 3 đến 100 ký tự, không chứa ký tự đặc biệt \\ * ? [ ]).',
      });
      return;
    }
    if (isProtectedSystemSheet(newSheetName)) {
      res.status(400).json({ error: 'Tên tuần mới không được trùng với tên sheet hệ thống.' });
      return;
    }
    if (startDate && !/^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
      res.status(400).json({ error: 'Ngày bắt đầu không hợp lệ.' });
      return;
    }
    if (endDate && !/^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
      res.status(400).json({ error: 'Ngày kết thúc không hợp lệ.' });
      return;
    }
    if (startDate && endDate && endDate < startDate) {
      res.status(400).json({ error: 'Ngày kết thúc không được trước ngày bắt đầu.' });
      return;
    }

    try {
      const result = await callGasMutation(
        {
          action: 'renameWeek',
          oldSheetName,
          newSheetName,
          oldSheet: oldSheetName,
          newSheet: newSheetName,
          sheetName: newSheetName,
          ...(startDate ? { startDate } : {}),
          ...(endDate ? { endDate } : {}),
          ...getGasAdminSecretFields(),
        },
        25000,
      );

      if (
        result.error ||
        result.success === false ||
        result.ok === false ||
        result.status === 'error' ||
        result.status === 'fail'
      ) {
        const gasMsg = String(
          result.message || result.error || 'Không thể đổi tên tuần.',
        );
        res.status(400).json({
          error: `Google Apps Script: ${gasMsg}`,
          gasResponse: result,
        });
        return;
      }

      const confirmedName =
        typeof result.newSheetName === 'string' && result.newSheetName.trim()
          ? result.newSheetName.trim()
          : typeof result.sheetName === 'string' && result.sheetName.trim()
            ? result.sheetName.trim()
            : newSheetName;

      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json({
        ok: true,
        ...result,
        newSheetName: confirmedName,
      });
    } catch (err) {
      const errWithCode = err as Error & { code?: string };
      res.status(errWithCode.code === 'AUTH_REQUIRED' ? 502 : 500).json({
        code: errWithCode.code || 'UPSTREAM_ERROR',
        error: errWithCode.message || 'Lỗi khi đổi tên tuần trên Google Sheet.',
      });
    }
  });

  // --- Admin-only: Permanently Delete Selected Week Sheet (Blocks System Sheets) ---
  app.post('/api/gas/delete-week', async (req: ExpressRequest, res: ExpressResponse) => {
    const adminSession = verifyAdminAuth(req);
    if (!adminSession) {
      res.status(401).json({
        error: 'Phiên đăng nhập quản trị đã hết hạn hoặc không hợp lệ. Vui lòng đăng nhập lại.',
      });
      return;
    }

    const sheetName =
      typeof req.body?.sheetName === 'string'
        ? req.body.sheetName.trim()
        : typeof req.body?.sheet === 'string'
          ? req.body.sheet.trim()
          : '';

    if (!sheetName || sheetName.length > 150 || /[\r\n\t\x00-\x1f]/.test(sheetName)) {
      res.status(400).json({ error: 'Tên tuần cần xóa không hợp lệ.' });
      return;
    }
    if (isProtectedSystemSheet(sheetName)) {
      res.status(400).json({
        error: `Không được phép xóa sheet hệ thống "${sheetName}" (Thong_Ke_Bieu_Do, Cau_Hinh_Web, Mau_Tuan).`,
      });
      return;
    }

    try {
      const result = await callGasMutation(
        {
          action: 'deleteWeek',
          sheetName,
          sheet: sheetName,
          ...getGasAdminSecretFields(),
        },
        25000,
      );

      if (
        result.error ||
        result.success === false ||
        result.ok === false ||
        result.status === 'error' ||
        result.status === 'fail'
      ) {
        const gasMsg = String(
          result.message || result.error || 'Không thể xóa tuần trên Google Sheet.',
        );
        res.status(400).json({
          error: `Google Apps Script: ${gasMsg}`,
          gasResponse: result,
        });
        return;
      }

      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json({
        ok: true,
        ...result,
        deletedSheetName: sheetName,
      });
    } catch (err) {
      const errWithCode = err as Error & { code?: string };
      res.status(errWithCode.code === 'AUTH_REQUIRED' ? 502 : 500).json({
        code: errWithCode.code || 'UPSTREAM_ERROR',
        error: errWithCode.message || 'Lỗi khi xóa tuần trên Google Sheet.',
      });
    }
  });

  function canonicalizeScheduleColumn(rawCol: string): string | null {
    const clean = rawCol.replace(/\s+/g, ' ').trim();
    if (!clean) return null;

    // Strip optional trailing date hint like "Thứ Hai (21/12)" or "Thứ Hai • 21/12"
    const base = clean
      .replace(/\s*\(\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\)\s*$/i, '')
      .replace(/\s*[•·-]\s*\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\s*$/i, '')
      .trim();
    const ascii = base
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[đĐ]/g, 'd')
      .toLowerCase()
      .trim();

    // Never allow writing into STT, identity, or role columns
    if (
      /^(stt|tt|so\s*thu\s*tu)$/.test(ascii) ||
      /^(ho\s*(va)?\s*ten|can\s*bo|cong\s*chuc|thanh\s*vien|chuc\s*vu|chuc\s*danh|nhiem\s*vu|vi\s*tri|buoi|ca)$/.test(
        ascii,
      )
    ) {
      return null;
    }

    if (/\bthu\s*(2|hai)\b/.test(ascii) || /\bt2\b/.test(ascii)) return 'Thứ Hai';
    if (/\bthu\s*(3|ba)\b/.test(ascii) || /\bt3\b/.test(ascii)) return 'Thứ Ba';
    if (/\bthu\s*(4|tu)\b/.test(ascii) || /\bt4\b/.test(ascii)) return 'Thứ Tư';
    if (/\bthu\s*(5|nam)\b/.test(ascii) || /\bt5\b/.test(ascii)) return 'Thứ Năm';
    if (/\bthu\s*(6|sau)\b/.test(ascii) || /\bt6\b/.test(ascii)) return 'Thứ Sáu';
    if (/\bthu\s*(7|bay)\b/.test(ascii) || /\bt7\b/.test(ascii)) return 'Thứ Bảy';
    if (/\bchu\s*nhat\b/.test(ascii) || /\bcn\b/.test(ascii)) return 'Chủ Nhật';

    if (/(ghi chu|cuoi tuan|chu thich)/.test(ascii)) {
      return base;
    }

    return null;
  }

  // --- Save Schedule Cell to Google Sheet (Public when week isOpen in Cau_Hinh_Web; GAS validates lock) ---
  app.post('/api/gas/save-schedule', async (req: ExpressRequest, res: ExpressResponse) => {
    const sheet = typeof req.body?.sheet === 'string' ? req.body.sheet.trim() : '';
    const staffName = typeof req.body?.staffName === 'string' ? req.body.staffName.trim() : '';
    const rawDayColumn =
      typeof req.body?.dayLabel === 'string' && req.body.dayLabel.trim()
        ? req.body.dayLabel.trim()
        : typeof req.body?.dayColumn === 'string'
          ? req.body.dayColumn.trim()
          : '';
    const content = typeof req.body?.content === 'string' ? req.body.content : '';

    if (!sheet || sheet.length > 150) {
      res.status(400).json({ error: 'Thiếu hoặc sai tên sheet tuần làm việc.' });
      return;
    }
    if (
      !staffName ||
      staffName.length > 120 ||
      /^\d+$/.test(staffName) ||
      /^(stt|họ\s*(và)?\s*tên)$/i.test(staffName)
    ) {
      res.status(400).json({ error: 'Thiếu hoặc sai họ tên cán bộ.' });
      return;
    }
    const dayColumn = canonicalizeScheduleColumn(rawDayColumn);
    if (!dayColumn || dayColumn.length > 80) {
      res.status(400).json({
        error: 'Tên cột ngày cần lưu không hợp lệ (chỉ cho phép các cột Thứ Hai – Chủ Nhật hoặc Ghi chú).',
      });
      return;
    }
    if (content.length > 4000) {
      res.status(400).json({ error: 'Nội dung công việc quá dài (tối đa 4.000 ký tự).' });
      return;
    }

    try {
      const result = await callGasMutation({
        action: 'saveSchedule',
        sheet,
        sheetName: sheet,
        staffName,
        name: staffName,
        dayLabel: dayColumn,
        dayColumn,
        day: dayColumn,
        column: dayColumn,
        content,
        value: content,
      });

      if (
        result.error ||
        result.success === false ||
        result.ok === false ||
        result.status === 'error' ||
        result.status === 'fail'
      ) {
        const msg = String(
          result.message || result.error || 'Không thể lưu lịch vào Google Sheet.',
        );
        const isLocked = /khóa|locked|closed|tắt|chưa mở/i.test(msg);
        res.status(400).json({
          code: isLocked ? 'WEEK_LOCKED' : 'API_ERROR',
          error: isLocked ? msg : `Google Apps Script: ${msg}`,
          gasResponse: result,
        });
        return;
      }

      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json({ ok: true, ...result });
    } catch (err) {
      const errWithCode = err as Error & { code?: string };
      res.status(errWithCode.code === 'AUTH_REQUIRED' ? 502 : 500).json({
        code: errWithCode.code || 'UPSTREAM_ERROR',
        error: errWithCode.message || 'Lỗi khi gửi dữ liệu lịch công tác lên Google Sheet.',
      });
    }
  });

  // Always return JSON for unmatched or errored /api/* requests (never fall through to Vite HTML)
  app.use('/api', (_req: ExpressRequest, res: ExpressResponse) => {
    res.status(404).json({ error: 'Đường dẫn API không tồn tại.' });
  });

  app.use(
    (
      err: Error & { status?: number },
      _req: ExpressRequest,
      res: ExpressResponse,
      _next: express.NextFunction,
    ) => {
      res.status(err.status || 400).json({
        error: err.message || 'Yêu cầu gửi lên máy chủ không hợp lệ.',
      });
    },
  );

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexPath = path.join(distPath, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

void createApp();
