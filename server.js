/**
 * ============================================================================
 * AETHELGUARD v5.0 — ENTERPRISE CYBER DEFENSE & SOC BACKEND SERVER
 * ============================================================================
 * Sürətli, etibarlı və heç bir xarici asılılıq (zero-dependency) tələb etməyən
 * Node.js yerli modulları (http, https, dns, crypto, fs, path, os) ilə qurulmuş
 * peşəkar SOC & REST API serveri.
 */

const http = require('node:http');
const https = require('node:https');
const tls = require('node:tls');
const dns = require('node:dns').promises;
const crypto = require('node:crypto');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');

// .env faylını avtomatik yüklə (əgər mövcuddursa)
try {
  const envPath = path.join(__dirname, '.env');
  if (fs.existsSync(envPath)) {
    const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
    for (const line of lines) {
      const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
      if (!m) continue;
      const key = m[1];
      let val = m[2].trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (!process.env[key]) process.env[key] = val;
    }
  }
} catch (_) {}

const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || '0.0.0.0';
const ROOT_DIR = __dirname;
const DATA_DIR = process.env.AETHEL_DATA_DIR || path.join(ROOT_DIR, 'data');

// Qovluqların mövcudluğunu təmin et
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const USERS_FILE = path.join(DATA_DIR, 'users.json');
const INCIDENTS_FILE = path.join(DATA_DIR, 'incidents.json');
const REPORTS_FILE = path.join(DATA_DIR, 'reports.json');
const SESSIONS_FILE = path.join(DATA_DIR, 'sessions.json');
const KEV_CACHE_FILE = path.join(DATA_DIR, 'kev_cache.json');
const AUTH_CONFIG_FILE = path.join(DATA_DIR, 'auth_config.json');

// İlkin verilənlər fayllarını yarat
function initDataStore() {
  if (!fs.existsSync(USERS_FILE)) {
    // İlk qeydiyyatdan keçən istifadəçi avtomatik SOC Commander olur.
    // Default/sabIt şifrəli admin hesabı yaradılmır.
    fs.writeFileSync(USERS_FILE, '[]', 'utf8');
  }

  if (!fs.existsSync(INCIDENTS_FILE)) {
    const defaultIncidents = [
      {
        id: 'AG-INC-782104',
        org: 'Dövlət Şəbəkə Qovşağı',
        contact: '+994 12 400 00 00',
        type: 'apt',
        desc: 'DNS tunelləmə və C2 kanalı şübhəsi ilə anomaliya qeydə alındı.',
        status: 'ANALİZ_EDİLİR',
        severity: 'YÜKSƏK',
        clientIp: '185.120.40.1',
        createdAt: new Date(Date.now() - 3600000 * 4).toISOString()
      },
      {
        id: 'AG-INC-941052',
        org: 'Bank & Maliyyə Portalı',
        contact: 'soc@bankportal.az',
        type: 'ddos',
        desc: 'SYN Flood və 14 Gbps UDP ampifikasiya hücumu neytrallaşdırıldı.',
        status: 'HƏLL_EDİLDİ',
        severity: 'KRİTİK',
        clientIp: '194.150.168.1',
        createdAt: new Date(Date.now() - 3600000 * 12).toISOString()
      }
    ];
    fs.writeFileSync(INCIDENTS_FILE, JSON.stringify(defaultIncidents, null, 2), 'utf8');
  }

  if (!fs.existsSync(REPORTS_FILE)) {
    fs.writeFileSync(REPORTS_FILE, JSON.stringify([], null, 2), 'utf8');
  }
}
initDataStore();

// Sessiyalar Netlify Blobs (və ya yerli data/sessions.json) daxilində saxlanılır (24 saat TTL)
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;
const DEFAULT_GOOGLE_CLIENT_ID = '63330815358-a642th599a4g6v1ks8emjd38fljna455.apps.googleusercontent.com';
let runtimeGoogleClientId = (process.env.GOOGLE_CLIENT_ID || '').trim();
try {
  if (!runtimeGoogleClientId && fs.existsSync(AUTH_CONFIG_FILE)) {
    const cfg = JSON.parse(fs.readFileSync(AUTH_CONFIG_FILE, 'utf8'));
    if (cfg && typeof cfg.googleClientId === 'string') {
      runtimeGoogleClientId = cfg.googleClientId.trim();
    }
  }
} catch (_) {}
if (!runtimeGoogleClientId) runtimeGoogleClientId = DEFAULT_GOOGLE_CLIENT_ID;

function getGoogleClientId() {
  return (process.env.GOOGLE_CLIENT_ID || runtimeGoogleClientId || DEFAULT_GOOGLE_CLIENT_ID).trim();
}
const TWILIO_ACCOUNT_SID = (process.env.TWILIO_ACCOUNT_SID || '').trim();
const TWILIO_AUTH_TOKEN = (process.env.TWILIO_AUTH_TOKEN || '').trim();
const TWILIO_FROM = (process.env.TWILIO_FROM || '').trim();
const RESEND_API_KEY = (process.env.RESEND_API_KEY || '').trim();
const EMAIL_FROM = (process.env.EMAIL_FROM || 'AethelGuard SOC <onboarding@resend.dev>').trim();
const SMTP_HOST = (process.env.SMTP_HOST || 'smtp.gmail.com').trim();
const SMTP_PORT = Number(process.env.SMTP_PORT) || 465;
const SMTP_USER = (process.env.SMTP_USER || '').trim();
const SMTP_PASS = (process.env.SMTP_PASS || '').trim();
const VT_API_KEY = (process.env.VT_API_KEY || '').trim();
const NUMVERIFY_API_KEY = (process.env.NUMVERIFY_API_KEY || '').trim();
const IPQS_API_KEY = (process.env.IPQS_API_KEY || '').trim();
const CONTACTS_FILE = path.join(DATA_DIR, 'contacts.json');

function sendSmtpTlsEmail({ host, port, user, pass, to, subject, text }) {
  return new Promise((resolve, reject) => {
    const socket = tls.connect({ host, port, servername: host, timeout: 10000 });
    let buf = '';
    let step = 0;

    const sendLine = (line) => socket.write(line + '\r\n');
    const clean = (s) => String(s || '').replace(/[\r\n]/g, ' ');

    socket.on('timeout', () => { socket.destroy(); reject(new Error('SMTP Timeout')); });
    socket.on('error', reject);
    socket.on('data', (chunk) => {
      buf += chunk.toString('utf8');
      const lines = buf.split('\r\n');
      buf = lines.pop() || '';
      for (const line of lines) {
        if (!line || /^\d{3}-/.test(line)) continue;
        const code = parseInt(line.slice(0, 3), 10);
        if (Number.isNaN(code)) continue;
        if (code >= 400) {
          socket.destroy();
          return reject(new Error('SMTP Error ' + line));
        }
        if (step === 0 && code === 220) { step = 1; sendLine('EHLO aethelguard.local'); }
        else if (step === 1 && code === 250) { step = 2; sendLine('AUTH LOGIN'); }
        else if (step === 2 && code === 334) { step = 3; sendLine(Buffer.from(user).toString('base64')); }
        else if (step === 3 && code === 334) { step = 4; sendLine(Buffer.from(pass).toString('base64')); }
        else if (step === 4 && code === 235) { step = 5; sendLine(`MAIL FROM:<${clean(user)}>`); }
        else if (step === 5 && code === 250) { step = 6; sendLine(`RCPT TO:<${clean(to)}>`); }
        else if (step === 6 && (code === 250 || code === 251)) { step = 7; sendLine('DATA'); }
        else if (step === 7 && code === 354) {
          step = 8;
          const msg = [
            `From: AethelGuard SOC <${clean(user)}>`,
            `To: <${clean(to)}>`,
            `Subject: ${clean(subject)}`,
            'MIME-Version: 1.0',
            'Content-Type: text/plain; charset=utf-8',
            '',
            text,
            '.'
          ].join('\r\n');
          socket.write(msg + '\r\n');
        } else if (step === 8 && code === 250) {
          step = 9;
          sendLine('QUIT');
          socket.end();
          resolve(true);
        }
      }
    });
  });
}

const registerAttempts = new Map();
const incidentAttempts = new Map();
const otpStore = new Map();
const otpAttempts = new Map();
const apiAttempts = new Map();

function normalizeEmail(raw) {
  const s = String(raw || '').trim().toLowerCase();
  if (!/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/.test(s)) {
    return null;
  }
  return s;
}

function normalizePhone(raw) {
  const s = String(raw || '').trim();
  if (!/^\+?[\d\s\-().]{7,22}$/.test(s)) return null;
  const digits = s.replace(/\D/g, '');
  if (digits.length < 7 || digits.length > 15) return null;
  if (/^(\d)\1+$/.test(digits)) return null;
  return '+' + digits;
}

function postHttpsFormOrJson(url, { headers = {}, body = '', timeout = 8000 } = {}) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const req = https.request({
      hostname: u.hostname,
      port: u.port || 443,
      path: u.pathname + u.search,
      method: 'POST',
      headers: {
        'Content-Length': Buffer.byteLength(body),
        ...headers
      },
      timeout
    }, res => {
      let data = '';
      res.on('data', c => { data += c; });
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, data }));
    });
    req.on('timeout', () => { req.destroy(); reject(new Error('Request Timeout')); });
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

function isRateLimited(store, key, maxAttempts, windowMs) {
  const now = Date.now();
  const rec = store.get(key);
  if (!rec || now - rec.firstTs >= windowMs) {
    store.set(key, { count: 1, firstTs: now });
    return false;
  }
  rec.count += 1;
  return rec.count > maxAttempts;
}

function isValidDomain(host) {
  return /^(?=.{3,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i.test(String(host || '').trim());
}

function isValidIPv4(ip) {
  const m = String(ip || '').trim().match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!m) return false;
  return m.slice(1).every(oct => {
    const n = Number(oct);
    return n >= 0 && n <= 255 && String(n) === oct;
  });
}

const osintAttempts = new Map();

function isPrivateOrReservedTarget(host) {
  const h = String(host || '').trim().toLowerCase();
  if (!h) return true;
  if (h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.local') || h.endsWith('.internal')) return true;
  if (h.includes(':') && (h === '::1' || h.startsWith('fc') || h.startsWith('fd') || h.startsWith('fe80'))) return true;
  if (isValidIPv4(h)) {
    const [a, b] = h.split('.').map(Number);
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a >= 224) return true;
  }
  return false;
}

// Vaxtı bitmiş sessiyaları və rate-limit qeydlərini təmizlə
setInterval(() => {
  const now = Date.now();
  for (const [k, rec] of registerAttempts.entries()) {
    if (now - rec.firstTs > 15 * 60 * 1000) registerAttempts.delete(k);
  }
  for (const [k, rec] of incidentAttempts.entries()) {
    if (now - rec.firstTs > 10 * 60 * 1000) incidentAttempts.delete(k);
  }
  for (const [k, rec] of osintAttempts.entries()) {
    if (now - rec.firstTs > 60 * 1000) osintAttempts.delete(k);
  }
  for (const [k, rec] of otpStore.entries()) {
    if (now > rec.expiresAt) otpStore.delete(k);
  }
  for (const [k, rec] of otpAttempts.entries()) {
    if (now - rec.firstTs > 10 * 60 * 1000) otpAttempts.delete(k);
  }
  for (const [k, rec] of apiAttempts.entries()) {
    if (now - rec.firstTs > 60 * 1000) apiAttempts.delete(k);
  }
}, 10 * 60 * 1000).unref();

// ============================================================================
// DAVAMLI YADDAŞ (Netlify Blobs) + YERLİ FAYL FALLBACK
// Netlify Functions-ün /tmp yaddaşı soyuma zamanı silinir. Ona görə users,
// incidents, reports, auth_config və sessiyalar Netlify Blobs-da saxlanılır.
// Lokal işlədildikdə (və ya Blobs əlçatan deyilsə) data/ qovluğundakı fayllar istifadə olunur.
// ============================================================================
const BLOB_STORE_NAME = 'aethelguard-soc-data';
let blobStore = null;
let blobStoreChecked = false;
let blobStoreFailed = false;

function getBlobStore() {
  if (blobStore) return blobStore;
  if (blobStoreChecked) return null;
  blobStoreChecked = true;
  try {
    const hasContext = Boolean(globalThis.netlifyBlobsContext || process.env.NETLIFY_BLOBS_CONTEXT);
    if (!hasContext) return null;
    const { getStore } = require('@netlify/blobs');
    blobStore = getStore({ name: BLOB_STORE_NAME });
    console.log('[storage] Netlify Blobs aktivdir:', BLOB_STORE_NAME);
    return blobStore;
  } catch (err) {
    blobStoreFailed = true;
    console.error('[storage] Netlify Blobs başlamadı, yerli fayllara keçilir:', err.message);
    return null;
  }
}

// Blob oxuma: əvvəl strong consistency (dəqiq oxuma), kontekst dəstəkləmirsə eventual
async function blobGetJson(store, key) {
  try {
    return await store.get(key, { type: 'json', consistency: 'strong' });
  } catch (err) {
    const msg = String(err && err.message || '');
    if (/strong consistency|uncachedEdgeURL/i.test(msg)) {
      return await store.get(key, { type: 'json' });
    }
    throw err;
  }
}

// JSON oxuma/yazma: Blobs varsa orada, yoxsa yerli faylda
async function readJson(file, fallback = []) {
  const key = path.basename(file);
  const store = getBlobStore();
  if (store) {
    try {
      const value = await blobGetJson(store, key);
      if (value !== null && value !== undefined) return value;
    } catch (err) {
      console.error('[storage] Blob oxunmadı:', key, err.message);
      throw err;
    }
  }
  try {
    const raw = await fsp.readFile(file, 'utf8');
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

async function writeJson(file, data) {
  const key = path.basename(file);
  const store = getBlobStore();
  if (store) {
    try {
      await store.setJSON(key, data);
      return;
    } catch (err) {
      console.error('[storage] Blob yazılmadı:', key, err.message);
      throw err;
    }
  }
  await fsp.writeFile(file, JSON.stringify(data, null, 2), 'utf8');
}

// Sessiya tokenləri Blobs-da hash şəklində saxlanılır (açıq token yazılmır)
function hashSessionToken(token) {
  return crypto.createHash('sha256').update(String(token || '')).digest('hex');
}

async function readSessions() {
  try {
    const raw = await readJson(SESSIONS_FILE, {});
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) return raw;
    return {};
  } catch (err) {
    throw err;
  }
}

async function writeSessions(sessions) {
  await writeJson(SESSIONS_FILE, sessions);
}

async function createSessionForUser(user) {
  const token = 'ag_tok_' + crypto.randomBytes(32).toString('hex');
  const session = {
    userId: user.id,
    username: user.username,
    email: user.email || null,
    phone: user.phone || null,
    role: user.role,
    authProvider: user.authProvider || 'local',
    loginAt: new Date().toISOString(),
    loginTs: Date.now()
  };
  const sessions = await readSessions();
  const now = Date.now();
  for (const [h, s] of Object.entries(sessions)) {
    if (!s || now - (s.loginTs || 0) > SESSION_TTL_MS) delete sessions[h];
  }
  sessions[hashSessionToken(token)] = session;
  await writeSessions(sessions);
  return token;
}

async function getSession(token) {
  if (!token) return null;
  const sessions = await readSessions();
  const h = hashSessionToken(token);
  const session = sessions[h];
  if (!session) return null;
  if (Date.now() - (session.loginTs || 0) > SESSION_TTL_MS) {
    delete sessions[h];
    try { await writeSessions(sessions); } catch (_) {}
    return null;
  }
  return session;
}

async function saveSession(token, session) {
  if (!token || !session) return;
  const sessions = await readSessions();
  const h = hashSessionToken(token);
  if (!sessions[h]) return;
  sessions[h] = session;
  await writeSessions(sessions);
}

async function deleteSession(token) {
  if (!token) return;
  const sessions = await readSessions();
  const h = hashSessionToken(token);
  if (sessions[h]) {
    delete sessions[h];
    await writeSessions(sessions);
  }
}

async function countActiveSessions() {
  const sessions = await readSessions();
  const now = Date.now();
  let count = 0;
  for (const s of Object.values(sessions)) {
    if (s && now - (s.loginTs || 0) <= SESSION_TTL_MS) count += 1;
  }
  return count;
}

// Şifrə heşləmə köməkçisi (PBKDF2-SHA512, 210k iterasiya)
function hashPassword(password, salt, iterations = 210000) {
  return crypto.pbkdf2Sync(password, salt, iterations, 64, 'sha512').toString('hex');
}

// CORS: yalnız eyni mənşə (və ya ALLOWED_ORIGINS siyahısı) icazəlidir
function getCorsOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return null;
  try {
    const u = new URL(origin);
    if (u.host === req.headers.host) return origin;
    const allowed = String(process.env.ALLOWED_ORIGINS || '')
      .split(',').map(s => s.trim()).filter(Boolean);
    if (allowed.includes(origin)) return origin;
  } catch (_) {}
  return null;
}

// HTTP request body oxuyucu
function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk;
      if (body.length > 256 * 1024) { // 256KB limit
        req.destroy();
        reject(new Error('Payload Too Large'));
      }
    });
    req.on('end', () => {
      if (!body) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch (err) {
        resolve({ raw: body });
      }
    });
    req.on('error', reject);
  });
}

// JSON cavab göndərici
function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'geolocation=(), microphone=(), camera=()',
    'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
    'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
    'Cross-Origin-Resource-Policy': 'same-origin'
  });
  res.end(JSON.stringify(data));
}

// Xarici HTTPS GET sorğusu (DoH, CISA KEV, AlienVault üçün)
function fetchHttps(url, options = {}) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    if (u.protocol !== 'https:') {
      return reject(new Error('Yalnız HTTPS protokoluna icazə verilir.'));
    }
    if (isPrivateOrReservedTarget(u.hostname)) {
      return reject(new Error('Daxili/şəxsi şəbəkə ünvanları bloklanıb (SSRF mühafizəsi).'));
    }
    const maxBytes = options.maxBytes || 2 * 1024 * 1024;
    const reqOptions = {
      hostname: u.hostname,
      port: u.port || 443,
      path: u.pathname + u.search,
      method: options.method || 'GET',
      headers: {
        'User-Agent': 'AethelGuard-SOC-OS/5.0 (Enterprise Cyber Defense)',
        'Accept': options.headers?.Accept || '*/*',
        ...(options.headers || {})
      },
      timeout: options.timeout || 6000
    };

    const req = https.request(reqOptions, res => {
      let data = '';
      let byteLen = 0;
      res.on('data', chunk => {
        byteLen += Buffer.byteLength(chunk);
        if (byteLen > maxBytes) {
          req.destroy();
          return reject(new Error('Cavab ölçüsü limiti keçdi.'));
        }
        data += chunk;
      });
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, data }));
    });

    req.on('timeout', () => {
      req.destroy();
      reject(new Error('Request Timeout'));
    });
    req.on('error', reject);
    req.end();
  });
}

// CISA KEV bazasının saxlanması və yenilənməsi
let cachedKevData = null;
let lastKevFetch = 0;

async function getKevData() {
  const now = Date.now();
  if (cachedKevData && (now - lastKevFetch < 12 * 3600 * 1000)) {
    return cachedKevData;
  }

  // Fayldan oxu
  if (fs.existsSync(KEV_CACHE_FILE)) {
    try {
      const fileData = await readJson(KEV_CACHE_FILE, null);
      if (fileData && fileData.vulnerabilities?.length) {
        cachedKevData = fileData;
        lastKevFetch = now;
      }
    } catch (_) {}
  }

  // Xaricdən yeniləməyə çalış
  try {
    const res = await fetchHttps('https://raw.githubusercontent.com/cisagov/kev-data/develop/known_exploited_vulnerabilities.json', {
      timeout: 7000
    });
    if (res.status === 200) {
      const parsed = JSON.parse(res.data);
      if (parsed.vulnerabilities && parsed.vulnerabilities.length) {
        cachedKevData = parsed;
        lastKevFetch = now;
        await writeJson(KEV_CACHE_FILE, parsed);
        return cachedKevData;
      }
    }
  } catch (err) {
    console.log('[KEV SYNC] Xarici CISA KEV sinxronizasiyası ləngidi, ehtiyat baza istifadə olunur.');
  }

  if (cachedKevData) return cachedKevData;

  // Əgər heç nə tapılmasa, daxili default zəngin KEV ehtiyat bazası
  const fallbackKev = {
    title: 'CISA Known Exploited Vulnerabilities (AethelGuard Offline Cache)',
    count: 6,
    vulnerabilities: [
      {
        cveID: 'CVE-2024-3400',
        vendorProject: 'Palo Alto Networks',
        product: 'PAN-OS GlobalProtect',
        vulnerabilityName: 'Palo Alto Networks PAN-OS GlobalProtect Command Injection',
        dateAdded: '2024-04-12',
        shortDescription: 'Palo Alto Networks PAN-OS GlobalProtect gateway contains an OS command injection vulnerability.',
        requiredAction: 'Apply mitigations per vendor instructions or discontinue use.',
        knownRansomwareCampaignUse: 'Known'
      },
      {
        cveID: 'CVE-2023-46805',
        vendorProject: 'Ivanti',
        product: 'Connect Secure and Policy Secure',
        vulnerabilityName: 'Ivanti Connect Secure and Policy Secure Auth Bypass',
        dateAdded: '2024-01-10',
        shortDescription: 'Ivanti Connect Secure allows remote attacker to craft requests and bypass control checks.',
        requiredAction: 'Apply vendor updates immediately.',
        knownRansomwareCampaignUse: 'Known'
      },
      {
        cveID: 'CVE-2023-34362',
        vendorProject: 'Progress',
        product: 'MOVEit Transfer',
        vulnerabilityName: 'Progress MOVEit Transfer SQL Injection Vulnerability',
        dateAdded: '2023-06-02',
        shortDescription: 'SQL injection vulnerability in Progress MOVEit Transfer allows unauthenticated access.',
        requiredAction: 'Apply patches as specified in vendor advisory.',
        knownRansomwareCampaignUse: 'Known'
      },
      {
        cveID: 'CVE-2021-44228',
        vendorProject: 'Apache',
        product: 'Log4j',
        vulnerabilityName: 'Apache Log4j2 JNDI Remote Code Execution (Log4Shell)',
        dateAdded: '2021-12-10',
        shortDescription: 'Apache Log4j contains an unauthenticated RCE via JNDI features used in logging.',
        requiredAction: 'Update to modern patched versions.',
        knownRansomwareCampaignUse: 'Known'
      },
      {
        cveID: 'CVE-2020-1472',
        vendorProject: 'Microsoft',
        product: 'Netlogon',
        vulnerabilityName: 'Microsoft Netlogon Privilege Escalation (Zerologon)',
        dateAdded: '2020-08-11',
        shortDescription: 'Unauthenticated attacker can obtain domain admin privileges over Netlogon protocol.',
        requiredAction: 'Apply security update provided by Microsoft.',
        knownRansomwareCampaignUse: 'Known'
      },
      {
        cveID: 'CVE-2017-0144',
        vendorProject: 'Microsoft',
        product: 'SMBv1',
        vulnerabilityName: 'Microsoft SMBv1 Remote Code Execution (EternalBlue)',
        dateAdded: '2017-03-14',
        shortDescription: 'SMBv1 server remote code execution utilized by WannaCry ransomware.',
        requiredAction: 'Disable SMBv1 and install MS17-010.',
        knownRansomwareCampaignUse: 'Known'
      }
    ]
  };
  cachedKevData = fallbackKev;
  await writeJson(KEV_CACHE_FILE, fallbackKev);
  return fallbackKev;
}

// MIME tipləri
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8'
};

// ============================================================================
// ƏSAS HTTP ROUTER
// ============================================================================
const server = http.createServer((req, res) => {
  handleRequest(req, res).catch(err => {
    console.error('[server] Sorğu emalı xətası:', err && err.message ? err.message : err);
    if (!res.headersSent) {
      try { sendJson(res, 500, { ok: false, error: 'Daxili server xətası.' }); }
      catch (_) { try { res.writeHead(500); res.end('500 Internal Server Error'); } catch (__) {} }
    } else {
      try { res.end(); } catch (_) {}
    }
  });
});

async function handleRequest(req, res) {
  const corsOrigin = getCorsOrigin(req);
  if (corsOrigin) {
    res.setHeader('Access-Control-Allow-Origin', corsOrigin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
  }

  // CORS Preflight sorğuları
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    return res.end();
  }

  const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = parsedUrl.pathname;
  const clientIp = String(
    req.headers['x-nf-client-connection-ip'] ||
    req.headers['cf-connecting-ip'] ||
    (req.headers['x-forwarded-for'] ? String(req.headers['x-forwarded-for']).split(',').pop() : '') ||
    (req.socket && req.socket.remoteAddress) ||
    '127.0.0.1'
  ).trim();

  // Aktiv sessiya (Bearer token) və ümumi API rate limiti
  const bearerToken = String(req.headers['authorization'] || '').replace(/^Bearer\s+/i, '').trim();
  const sessionRaw = bearerToken ? await getSession(bearerToken) : null;
  const validSession = sessionRaw || null;

  if (pathname.startsWith('/api/') && pathname !== '/api/threats/stream') {
    if (isRateLimited(apiAttempts, clientIp, 180, 60 * 1000)) {
      return sendJson(res, 429, { ok: false, error: 'Çox sayda sorğu. Bir az sonra yenidən cəhd edin.' });
    }
  }

  // 1. SİSTEM STATUSU
  if (pathname === '/api/status' && req.method === 'GET') {
    if (!validSession) {
      return sendJson(res, 200, {
        ok: true,
        status: 'ONLINE',
        uptimeSeconds: Math.floor(process.uptime()),
        time: new Date().toISOString()
      });
    }
    const incidents = await readJson(INCIDENTS_FILE, []);
    const users = await readJson(USERS_FILE, []);
    const totalMem = os.totalmem();
    const freeMem = os.freemem();
    const usedMem = totalMem - freeMem;

    return sendJson(res, 200, {
      ok: true,
      system: 'AethelGuard SOC Platform v5.0',
      status: 'ONLINE',
      architecture: os.arch(),
      platform: os.platform(),
      cpus: os.cpus().length,
      memory: {
        totalMB: Math.round(totalMem / (1024 * 1024)),
        usedMB: Math.round(usedMem / (1024 * 1024)),
        freeMB: Math.round(freeMem / (1024 * 1024)),
        usagePercent: Math.round((usedMem / totalMem) * 100)
      },
      uptimeSeconds: Math.floor(process.uptime()),
      nodeVersion: process.version,
      stats: {
        activeIncidents: incidents.filter(i => i.status !== 'HƏLL_EDİLDİ').length,
        totalIncidents: incidents.length,
        registeredUsers: users.length,
        activeSessions: await countActiveSessions()
      },
      time: new Date().toISOString()
    });
  }

  // 2. CISA KEV ZƏİFLİK BAZASI
  if (pathname === '/api/kev' && req.method === 'GET') {
    try {
      const data = await getKevData();
      return sendJson(res, 200, data);
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: 'KEV bazası oxunmadı: ' + err.message });
    }
  }

  // 3. REAL DNS & E-POÇT AUDİTİ (Node.js daxili dns.promises ilə)
  if (pathname === '/api/dns-audit' && req.method === 'GET') {
    let domain = (parsedUrl.searchParams.get('domain') || '').trim().toLowerCase();
    domain = domain.replace(/^https?:\/\//i, '').replace(/^mailto:/i, '').split('@').pop().split(/[\/?#: ]/)[0];

    if (!isValidDomain(domain)) {
      return sendJson(res, 400, { ok: false, error: 'Düzgün domen adı daxil edilməyib.' });
    }

    try {
      // Paralel DNS sorğuları
      const [aResult, aaaaResult, mxResult, txtResult, nsResult, caaResult] = await Promise.allSettled([
        dns.resolve4(domain),
        dns.resolve6(domain),
        dns.resolveMx(domain),
        dns.resolveTxt(domain),
        dns.resolveNs(domain),
        dns.resolveCaa(domain)
      ]);

      const [dmarcResult, dkimGoogle, dkimK1] = await Promise.allSettled([
        dns.resolveTxt('_dmarc.' + domain),
        dns.resolveTxt('google._domainkey.' + domain),
        dns.resolveTxt('k1._domainkey.' + domain)
      ]);

      const a = aResult.status === 'fulfilled' ? aResult.value : [];
      const aaaa = aaaaResult.status === 'fulfilled' ? aaaaResult.value : [];
      const mx = mxResult.status === 'fulfilled' ? mxResult.value.map(m => `${m.priority} ${m.exchange}`) : [];
      const txt = txtResult.status === 'fulfilled' ? txtResult.value.map(parts => parts.join('')) : [];
      const ns = nsResult.status === 'fulfilled' ? nsResult.value : [];
      const caa = caaResult.status === 'fulfilled' ? caaResult.value.map(c => `${c.critical || 0} ${c.tag || 'issue'} "${c.value || ''}"`) : [];

      const dmarc = dmarcResult.status === 'fulfilled' ? dmarcResult.value.map(parts => parts.join('')) : [];
      const dkim = [];
      if (dkimGoogle.status === 'fulfilled') dkim.push('google: ' + dkimGoogle.value.map(p => p.join('')).join(' '));
      if (dkimK1.status === 'fulfilled') dkim.push('k1: ' + dkimK1.value.map(p => p.join('')).join(' '));

      return sendJson(res, 200, {
        ok: true,
        host: domain,
        a,
        aaaa,
        mx,
        txt,
        ns,
        caa,
        dmarc,
        dkim,
        dnssec: false,
        scannedAt: new Date().toISOString()
      });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: 'DNS auditi zamanı xəta: ' + err.message });
    }
  }

  // 4. CLOUDFLARE DOH PROXY (CORS-u tam aradan qaldırır)
  if (pathname === '/api/cloudflare-doh' && req.method === 'GET') {
    const name = (parsedUrl.searchParams.get('name') || '').trim().toLowerCase();
    const type = (parsedUrl.searchParams.get('type') || 'A').trim().toUpperCase();
    const allowedDnsTypes = new Set(['A', 'AAAA', 'MX', 'TXT', 'NS', 'CAA', 'CNAME', 'PTR', 'SOA', 'SRV']);
    if (!name || !/^[a-z0-9._-]{3,253}$/i.test(name) || !name.includes('.')) {
      return sendJson(res, 400, { Status: -1, error: 'Invalid DNS name' });
    }
    if (!allowedDnsTypes.has(type)) {
      return sendJson(res, 400, { Status: -1, error: 'Unsupported DNS record type' });
    }

    try {
      const dohUrl = `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(name)}&type=${encodeURIComponent(type)}`;
      const dohRes = await fetchHttps(dohUrl, {
        headers: { 'Accept': 'application/dns-json' },
        timeout: 4500
      });
      const parsed = JSON.parse(dohRes.data);
      return sendJson(res, 200, parsed);
    } catch (err) {
      // Ehtiyat kimi Google DNS istifadə et
      try {
        const gUrl = `https://dns.google/resolve?name=${encodeURIComponent(name)}&type=${encodeURIComponent(type)}`;
        const gRes = await fetchHttps(gUrl, { headers: { 'Accept': 'application/dns-json' }, timeout: 4000 });
        return sendJson(res, 200, JSON.parse(gRes.data));
      } catch (err2) {
        return sendJson(res, 502, { Status: -1, error: 'DoH gateway error: ' + err2.message });
      }
    }
  }

  // 5. CLOUDFLARE TRACE & EDGE TELEMETRY
  if (pathname === '/api/cloudflare-trace' && req.method === 'GET') {
    try {
      const traceRes = await fetchHttps('https://www.cloudflare.com/cdn-cgi/trace', { timeout: 4000 });
      const traceData = {};
      traceRes.data.split('\n').forEach(line => {
        const parts = line.split('=');
        if (parts.length === 2) traceData[parts[0].trim()] = parts[1].trim();
      });
      return sendJson(res, 200, { ok: true, data: traceData });
    } catch {
      // Local fallback telemetry
      return sendJson(res, 200, {
        ok: true,
        data: {
          fl: '52f18',
          h: 'aethelguard.local',
          ip: clientIp.replace(/^::ffff:/, ''),
          ts: Math.floor(Date.now() / 1000),
          visit_scheme: 'https',
          uag: req.headers['user-agent'] || 'Chrome/Modern',
          colo: 'GYD', // Bakı Heydər Əliyev Beynəlxalq Hava Limanı PoP
          loc: 'AZ',
          tls: 'TLSv1.3',
          sni: 'plaintext',
          warp: 'off',
          gateway: 'off',
          rtt: '12ms',
          kex: 'X25519MLKEM768'
        }
      });
    }
  }

  // 6. SUBDOMEN KƏŞFİ (crt.sh + yerli DNS yoxlaması)
  if (pathname === '/api/subdomains' && req.method === 'GET') {
    let domain = (parsedUrl.searchParams.get('domain') || '').trim().toLowerCase();
    domain = domain.replace(/^https?:\/\//i, '').split(/[\/?#: ]/)[0];

    if (!domain || !domain.includes('.')) {
      return sendJson(res, 400, { ok: false, error: 'Düzgün hədəf domen daxil edin.' });
    }

    const subSet = new Set();

    // 1. crt.sh axtarışı
    try {
      const crtUrl = `https://crt.sh/?q=%25.${encodeURIComponent(domain)}&output=json`;
      const crtRes = await fetchHttps(crtUrl, { timeout: 6000 });
      if (crtRes.status === 200) {
        const entries = JSON.parse(crtRes.data);
        if (Array.isArray(entries)) {
          entries.forEach(entry => {
            String(entry.name_value || '').split('\n').forEach(val => {
              const clean = val.trim().toLowerCase().replace(/^\*\./, '');
              if (clean && clean.endsWith(domain) && clean !== domain) {
                subSet.add(clean);
              }
            });
          });
        }
      }
    } catch (_) {}

    // 2. Əgər crt.sh az nəticə versə və ya tapılmasa, populyar alt-domenləri yerli DNS ilə yoxla
    const commonPrefixes = ['www', 'mail', 'api', 'portal', 'vpn', 'admin', 'auth', 'app', 'dev', 'stage', 'test', 'remote', 'm', 'cloud', 'support'];
    await Promise.allSettled(commonPrefixes.map(async p => {
      const candidate = `${p}.${domain}`;
      try {
        const addresses = await dns.resolve4(candidate);
        if (addresses && addresses.length) subSet.add(candidate);
      } catch (_) {}
    }));

    const sorted = Array.from(subSet).sort();
    return sendJson(res, 200, {
      ok: true,
      domain,
      total: sorted.length,
      subdomains: sorted
    });
  }

  // 7. FÖVQƏLADƏ HADİSƏLƏRİN QƏBULU (HOTLINE INCIDENTS)
  if (pathname === '/api/incidents') {
    if (req.method === 'GET') {
      if (!validSession) {
        return sendJson(res, 401, { ok: false, error: 'İnsident bazasına giriş üçün daxil olun.' });
      }
      const incidents = await readJson(INCIDENTS_FILE, []);
      return sendJson(res, 200, { ok: true, count: incidents.length, incidents });
    }

    if (req.method === 'POST') {
      try {
        const ipKey = String(clientIp).split(',')[0].trim();
        if (isRateLimited(incidentAttempts, ipKey, 10, 10 * 60 * 1000)) {
          return sendJson(res, 429, { ok: false, error: 'Çox sayda hadisə bildirişi. Zəhmət olmasa bir neçə dəqiqə gözləyin.' });
        }

        const body = await parseBody(req);
        const org = String(body.org || '').replace(/[\x00-\x1F\x7F]/g, '').trim();
        const contact = String(body.contact || '').replace(/[\x00-\x1F\x7F]/g, '').trim();
        const allowedTypes = new Set(['ransomware', 'ddos', 'data-leak', 'apt', 'other']);
        const type = allowedTypes.has(body.type) ? body.type : 'other';

        if (org.length < 2 || !contact || contact.length > 254) {
          return sendJson(res, 400, { ok: false, error: 'Düzgün təşkilat adı və əlaqə məlumatı mütləqdir.' });
        }

        const incidents = await readJson(INCIDENTS_FILE, []);
        const newTicket = 'AG-INC-' + crypto.randomInt(100000, 1000000);
        const incidentObj = {
          id: newTicket,
          org: org.slice(0, 150),
          contact: contact.slice(0, 150),
          type,
          desc: String(body.desc || '').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '').slice(0, 2000),
          status: 'QƏBUL_EDİLDİ',
          severity: type === 'ransomware' ? 'TƏCİLİ / KRİTİK' : 'YÜKSƏK',
          createdAt: new Date().toISOString()
        };

        incidents.unshift(incidentObj);
        await writeJson(INCIDENTS_FILE, incidents.slice(0, 500));

        console.log(`[HOTLINE ALERT] Yeni kiber hadisə qeydə alındı: ${newTicket} | ${incidentObj.org} (${incidentObj.type})`);
        return sendJson(res, 201, {
          ok: true,
          ticket: newTicket,
          message: 'Fövqəladə hadisə çağırışı qeydə alındı. SOC qrupu 5 dəqiqə ərzində əlaqə saxlayacaq.',
          incident: incidentObj
        });
      } catch (err) {
        return sendJson(res, 500, { ok: false, error: 'İnsident qeydiyyatında xəta: ' + err.message });
      }
    }
  }

  // 8. İSTİFADƏÇİ QEYDİYYATI VƏ DAXİL OLMA (AUTH: USERNAME / EMAIL / PHONE / OTP / GOOGLE)
  if (!global.__agLoginAttempts) global.__agLoginAttempts = new Map();

  if (pathname === '/api/auth/config' && req.method === 'GET') {
    const gId = getGoogleClientId();
    return sendJson(res, 200, {
      ok: true,
      googleEnabled: Boolean(gId),
      googleClientId: gId || null,
      smsOtpEnabled: Boolean(TWILIO_ACCOUNT_SID && TWILIO_AUTH_TOKEN && TWILIO_FROM),
      emailOtpEnabled: Boolean(RESEND_API_KEY || (SMTP_USER && SMTP_PASS))
    });
  }

  if (pathname === '/api/auth/google-config' && req.method === 'POST') {
    try {
      const rawRemote = (req.socket && req.socket.remoteAddress) || '';
      const isLoopback = rawRemote === '127.0.0.1' || rawRemote === '::1' || rawRemote === '::ffff:127.0.0.1';
      const authHeader = req.headers['authorization'] || '';
      const token = authHeader.replace(/^Bearer\s+/i, '').trim();
      const session = await getSession(token);
      const isAdmin = Boolean(session && session.role === 'SOC Commander');

      if (!isLoopback && !isAdmin) {
        return sendJson(res, 403, { ok: false, error: 'Yalnız localhost və ya SOC Commander bu ayarı dəyişə bilər.' });
      }

      const body = await parseBody(req);
      const clientId = String(body.googleClientId || '').trim();
      if (!/^[0-9]{6,20}-[a-z0-9_-]{8,80}\.apps\.googleusercontent\.com$/i.test(clientId)) {
        return sendJson(res, 400, {
          ok: false,
          error: 'Düzgün Google OAuth Client ID daxil edin (məs: 1234567890-abc123.apps.googleusercontent.com).'
        });
      }

      runtimeGoogleClientId = clientId;
      await writeJson(AUTH_CONFIG_FILE, { googleClientId: clientId, updatedAt: new Date().toISOString() });
      return sendJson(res, 200, { ok: true, googleEnabled: true, googleClientId: clientId });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: 'Konfiqurasiya yadda saxlanılmadı: ' + err.message });
    }
  }

  if (pathname === '/api/auth/register' && req.method === 'POST') {
    try {
      const ipKey = String(clientIp).split(',')[0].trim();
      if (isRateLimited(registerAttempts, ipKey, 5, 15 * 60 * 1000)) {
        return sendJson(res, 429, { ok: false, error: 'Çox sayda qeydiyyat cəhdi. 15 dəqiqə sonra yenidən cəhd edin.' });
      }
      const body = await parseBody(req);
      let username = String(body.username || '').trim().toUpperCase();
      const rawEmail = String(body.email || '').trim();
      const rawPhone = String(body.phone || '').trim();
      const password = String(body.password || '');

      const email = rawEmail ? normalizeEmail(rawEmail) : null;
      if (rawEmail && !email) {
        return sendJson(res, 400, { ok: false, error: 'Düzgün Gmail / E-poçt ünvanı daxil edin.' });
      }

      const phone = rawPhone ? normalizePhone(rawPhone) : null;
      if (rawPhone && !phone) {
        return sendJson(res, 400, { ok: false, error: 'Düzgün telefon nömrəsi daxil edin (məs: +994501234567).' });
      }

      if (!username && !email && !phone) {
        return sendJson(res, 400, { ok: false, error: 'İstifadəçi adı, Gmail/Email və ya telefon nömrəsi daxil edilməlidir.' });
      }

      if (!username) {
        const base = email
          ? email.split('@')[0].replace(/[^A-Za-z0-9_-]/g, '').slice(0, 20).toUpperCase()
          : 'OP_' + phone.replace(/\D/g, '').slice(-8);
        username = (base.length >= 3 ? base : 'ANALYST_' + crypto.randomBytes(2).toString('hex').toUpperCase());
      }

      if (!/^[A-Z0-9_-]{3,32}$/.test(username)) {
        return sendJson(res, 400, { ok: false, error: 'İstifadəçi adı 3-32 simvol (hərf, rəqəm, _ və -) olmalıdır.' });
      }
      if (password.length < 8 || password.length > 128) {
        return sendJson(res, 400, { ok: false, error: 'Şifrə minimum 8, maksimum 128 simvol olmalıdır.' });
      }

      const users = await readJson(USERS_FILE, []);
      if (users.some(u => u.username === username)) {
        if (!body.username) {
          username = username.slice(0, 25) + '_' + crypto.randomBytes(2).toString('hex').toUpperCase();
        } else {
          return sendJson(res, 409, { ok: false, error: 'Bu istifadəçi adı artıq qeydiyyatdan keçib.' });
        }
      }
      if (email && users.some(u => u.email && u.email.toLowerCase() === email)) {
        return sendJson(res, 409, { ok: false, error: 'Bu Gmail / E-poçt ünvanı artıq qeydiyyatdan keçib.' });
      }
      if (phone && users.some(u => u.phone && u.phone === phone)) {
        return sendJson(res, 409, { ok: false, error: 'Bu telefon nömrəsi artıq qeydiyyatdan keçib.' });
      }

      const salt = crypto.randomBytes(16).toString('hex');
      const iterations = 210000;
      const hash = hashPassword(password, salt, iterations);
      const isFirstUser = users.length === 0;
      const newUser = {
        id: 'usr_' + crypto.randomBytes(8).toString('hex'),
        username,
        email: email || undefined,
        phone: phone || undefined,
        role: isFirstUser ? 'SOC Commander' : 'SOC Security Analyst',
        authProvider: 'local',
        salt,
        iterations,
        hash,
        createdAt: new Date().toISOString()
      };

      users.push(newUser);
      await writeJson(USERS_FILE, users);

      const token = await createSessionForUser(newUser);

      return sendJson(res, 201, {
        ok: true,
        token,
        user: { id: newUser.id, username: newUser.username, email: newUser.email, phone: newUser.phone, role: newUser.role }
      });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: 'Qeydiyyat zamanı xəta: ' + err.message });
    }
  }

  if (pathname === '/api/auth/login' && req.method === 'POST') {
    try {
      const body = await parseBody(req);
      const rawIdentifier = String(body.identifier || body.username || '').trim();
      const password = String(body.password || '');
      const ipKey = String((req.socket && req.socket.remoteAddress) || 'unknown');
      const attemptKey = ipKey + ':' + rawIdentifier.toLowerCase();
      const now = Date.now();
      const rec = global.__agLoginAttempts.get(attemptKey);
      if (rec && now - rec.firstTs < 5 * 60 * 1000 && rec.count >= 10) {
        return sendJson(res, 429, { ok: false, error: 'Həddindən artıq uğursuz cəhd. 5 dəqiqə sonra yenidən cəhd edin.' });
      }

      if (!rawIdentifier || password.length < 1 || password.length > 128) {
        return sendJson(res, 400, { ok: false, error: 'Giriş identifikatoru və şifrə tələb olunur.' });
      }

      const asEmail = normalizeEmail(rawIdentifier);
      const asPhone = normalizePhone(rawIdentifier);
      const asUsername = rawIdentifier.toUpperCase();

      const users = await readJson(USERS_FILE, []);
      const user = users.find(u =>
        (asEmail && u.email && u.email.toLowerCase() === asEmail) ||
        (asPhone && u.phone && u.phone === asPhone) ||
        (u.username === asUsername)
      );

      if (!user) {
        global.__agLoginAttempts.set(attemptKey, { count: (rec && now - rec.firstTs < 5 * 60 * 1000 ? rec.count : 0) + 1, firstTs: rec && now - rec.firstTs < 5 * 60 * 1000 ? rec.firstTs : now });
        return sendJson(res, 401, { ok: false, error: 'İstifadəçi, e-poçt, nömrə və ya şifrə yanlışdır.' });
      }

      if (!user.hash || !user.salt) {
        return sendJson(res, 401, { ok: false, error: 'Bu hesab Google ilə yaradılıb. Zəhmət olmasa Google ilə daxil olun.' });
      }

      const testHash = hashPassword(password, user.salt, user.iterations || 100000);
      const aBuf = Buffer.from(testHash, 'hex');
      const bBuf = Buffer.from(String(user.hash || ''), 'hex');
      if (aBuf.length !== bBuf.length || !crypto.timingSafeEqual(aBuf, bBuf)) {
        global.__agLoginAttempts.set(attemptKey, { count: (rec && now - rec.firstTs < 5 * 60 * 1000 ? rec.count : 0) + 1, firstTs: rec && now - rec.firstTs < 5 * 60 * 1000 ? rec.firstTs : now });
        return sendJson(res, 401, { ok: false, error: 'İstifadəçi, e-poçt, nömrə və ya şifrə yanlışdır.' });
      }
      global.__agLoginAttempts.delete(attemptKey);

      // Əgər bazada heç bir SOC Commander yoxdursa, daxil olan ilk istifadəçini admin et
      if (!users.some(u => u.role === 'SOC Commander')) {
        user.role = 'SOC Commander';
        await writeJson(USERS_FILE, users);
      }

      const token = await createSessionForUser(user);

      return sendJson(res, 200, {
        ok: true,
        token,
        user: { id: user.id, username: user.username, email: user.email, phone: user.phone, role: user.role }
      });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: 'Giriş zamanı xəta: ' + err.message });
    }
  }

  // REAL GOOGLE OAUTH 2.0 (Google Identity Services ID Token verification)
  if (pathname === '/api/auth/google' && req.method === 'POST') {
    const activeGoogleClientId = getGoogleClientId();
    if (!activeGoogleClientId) {
      return sendJson(res, 501, {
        ok: false,
        error: 'Google OAuth aktiv deyil: Google Client ID təyin edilməyib.'
      });
    }
    try {
      const body = await parseBody(req);
      const credential = String(body.credential || '').trim();
      if (!credential || credential.length > 8192) {
        return sendJson(res, 400, { ok: false, error: 'Google ID token təqdim edilməyib.' });
      }

      const verifyRes = await fetchHttps(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`, { timeout: 6000 });
      if (verifyRes.status !== 200) {
        return sendJson(res, 401, { ok: false, error: 'Google token təsdiqlənmədi.' });
      }
      const info = JSON.parse(verifyRes.data);
      if (info.aud !== activeGoogleClientId || info.email_verified !== 'true' || !info.email) {
        return sendJson(res, 401, { ok: false, error: 'Google token uyğunluğu və ya e-poçt təsdiqi uğursuz oldu.' });
      }
      if (info.iss && !['accounts.google.com', 'https://accounts.google.com'].includes(String(info.iss))) {
        return sendJson(res, 401, { ok: false, error: 'Google token mənbəyi etibarsızdır.' });
      }
      if (info.exp && Number(info.exp) * 1000 < Date.now()) {
        return sendJson(res, 401, { ok: false, error: 'Google tokenin müddəti bitib.' });
      }

      const email = normalizeEmail(info.email);
      const googleSub = String(info.sub || '');
      const users = await readJson(USERS_FILE, []);
      let user = users.find(u => (googleSub && u.googleSub === googleSub) || (email && u.email && u.email.toLowerCase() === email));

      if (!user) {
        const isFirstUser = users.length === 0;
        let baseName = (info.name || email.split('@')[0] || 'GOOGLE_USER').replace(/[^A-Za-z0-9_-]/g, '_').toUpperCase().slice(0, 24);
        if (baseName.length < 3) baseName = 'GUSER_' + crypto.randomBytes(2).toString('hex').toUpperCase();
        while (users.some(u => u.username === baseName)) {
          baseName = baseName.slice(0, 25) + '_' + crypto.randomBytes(2).toString('hex').toUpperCase();
        }
        user = {
          id: 'usr_' + crypto.randomBytes(8).toString('hex'),
          username: baseName,
          email,
          googleSub,
          role: isFirstUser ? 'SOC Commander' : 'SOC Security Analyst',
          authProvider: 'google',
          createdAt: new Date().toISOString()
        };
        users.push(user);
        await writeJson(USERS_FILE, users);
      } else {
        let changed = false;
        if (!user.googleSub && googleSub) { user.googleSub = googleSub; changed = true; }
        if (user.role !== 'SOC Commander' && !users.some(u => u.role === 'SOC Commander')) {
          user.role = 'SOC Commander';
          changed = true;
        }
        if (changed) await writeJson(USERS_FILE, users);
      }

      const token = await createSessionForUser(user);
      return sendJson(res, 200, {
        ok: true,
        token,
        user: { id: user.id, username: user.username, email: user.email, phone: user.phone, role: user.role }
      });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: 'Google girişi zamanı xəta: ' + err.message });
    }
  }

  // REAL OTP REQUEST (SMS via Twilio / Email via Resend)
  if (pathname === '/api/auth/otp/request' && req.method === 'POST') {
    try {
      const ipKey = String(clientIp).split(',')[0].trim();
      if (isRateLimited(otpAttempts, ipKey, 5, 10 * 60 * 1000)) {
        return sendJson(res, 429, { ok: false, error: 'Çox sayda OTP sorğusu. 10 dəqiqə sonra yenidən cəhd edin.' });
      }

      const body = await parseBody(req);
      const rawTarget = String(body.target || '').trim();
      const asEmail = normalizeEmail(rawTarget);
      const asPhone = normalizePhone(rawTarget);

      if (!asEmail && !asPhone) {
        return sendJson(res, 400, { ok: false, error: 'Düzgün Gmail/Email və ya telefon nömrəsi (+994...) daxil edin.' });
      }

      const code = String(crypto.randomInt(100000, 1000000));
      const key = asEmail || asPhone;

      if (asPhone) {
        if (!TWILIO_ACCOUNT_SID || !TWILIO_AUTH_TOKEN || !TWILIO_FROM) {
          return sendJson(res, 501, {
            ok: false,
            error: 'Real SMS göndərişi üçün serverdə TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN və TWILIO_FROM təyin edilməlidir. Telefon + şifrə ilə giriş isə dərhal işləyir.'
          });
        }
        const formBody = new URLSearchParams({
          To: asPhone,
          From: TWILIO_FROM,
          Body: `AethelGuard SOC təsdiq kodunuz: ${code} (5 dəqiqə etibarlıdır).`
        }).toString();
        const authBasic = Buffer.from(`${TWILIO_ACCOUNT_SID}:${TWILIO_AUTH_TOKEN}`).toString('base64');
        const twRes = await postHttpsFormOrJson(
          `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(TWILIO_ACCOUNT_SID)}/Messages.json`,
          {
            headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Authorization': `Basic ${authBasic}` },
            body: formBody
          }
        );
        if (twRes.status < 200 || twRes.status >= 300) {
          return sendJson(res, 502, { ok: false, error: 'SMS provayderi kodu göndərə bilmədi.' });
        }
      } else if (asEmail) {
        if (SMTP_USER && SMTP_PASS) {
          await sendSmtpTlsEmail({
            host: SMTP_HOST,
            port: SMTP_PORT,
            user: SMTP_USER,
            pass: SMTP_PASS,
            to: asEmail,
            subject: 'AethelGuard SOC — Təsdiq Kodu',
            text: `AethelGuard SOC giriş təsdiq kodunuz: ${code}\nKod 5 dəqiqə ərzində etibarlıdır.`
          });
        } else if (RESEND_API_KEY) {
          const emailPayload = JSON.stringify({
            from: EMAIL_FROM,
            to: [asEmail],
            subject: 'AethelGuard SOC — Təsdiq Kodu',
            text: `AethelGuard SOC giriş təsdiq kodunuz: ${code}\nKod 5 dəqiqə ərzində etibarlıdır.`
          });
          const rRes = await postHttpsFormOrJson('https://api.resend.com/emails', {
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${RESEND_API_KEY}` },
            body: emailPayload
          });
          if (rRes.status < 200 || rRes.status >= 300) {
            return sendJson(res, 502, { ok: false, error: 'E-poçt provayderi kodu göndərə bilmədi.' });
          }
        } else {
          return sendJson(res, 501, {
            ok: false,
            error: 'Real Gmail/Email OTP göndərişi üçün .env faylında SMTP_USER/SMTP_PASS (Gmail App Password) və ya RESEND_API_KEY təyin edilməlidir. Gmail + şifrə ilə giriş isə dərhal işləyir.'
          });
        }
      }

      otpStore.set(key, {
        codeHash: crypto.createHash('sha256').update(code).digest('hex'),
        kind: asEmail ? 'email' : 'phone',
        target: key,
        attempts: 0,
        expiresAt: Date.now() + 5 * 60 * 1000
      });

      return sendJson(res, 200, { ok: true, message: '6 rəqəmli təsdiq kodu göndərildi.' });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: 'OTP göndərilməsi xətası: ' + err.message });
    }
  }

  if (pathname === '/api/auth/otp/verify' && req.method === 'POST') {
    try {
      const body = await parseBody(req);
      const rawTarget = String(body.target || '').trim();
      const code = String(body.code || '').trim();
      const key = normalizeEmail(rawTarget) || normalizePhone(rawTarget);

      if (!key || !/^\d{6}$/.test(code)) {
        return sendJson(res, 400, { ok: false, error: 'Hədəf və 6 rəqəmli kod düzgün daxil edilməlidir.' });
      }

      const rec = otpStore.get(key);
      if (!rec || Date.now() > rec.expiresAt) {
        otpStore.delete(key);
        return sendJson(res, 401, { ok: false, error: 'Kodun müddəti bitib və ya tapılmadı.' });
      }

      rec.attempts += 1;
      if (rec.attempts > 5) {
        otpStore.delete(key);
        return sendJson(res, 429, { ok: false, error: 'Çox sayda yanlış kod cəhdi. Yeni kod istəyin.' });
      }

      const testHash = crypto.createHash('sha256').update(code).digest();
      const realHash = Buffer.from(rec.codeHash, 'hex');
      if (!crypto.timingSafeEqual(testHash, realHash)) {
        return sendJson(res, 401, { ok: false, error: 'Təsdiq kodu yanlışdır.' });
      }

      otpStore.delete(key);
      const users = await readJson(USERS_FILE, []);
      let user = users.find(u =>
        (rec.kind === 'email' && u.email && u.email.toLowerCase() === key) ||
        (rec.kind === 'phone' && u.phone && u.phone === key)
      );

      if (!user) {
        const isFirstUser = users.length === 0;
        let baseName = rec.kind === 'email'
          ? key.split('@')[0].replace(/[^A-Za-z0-9_-]/g, '_').toUpperCase().slice(0, 22)
          : 'OP_' + key.replace(/\D/g, '').slice(-8);
        if (baseName.length < 3) baseName = 'OTP_' + crypto.randomBytes(2).toString('hex').toUpperCase();
        while (users.some(u => u.username === baseName)) {
          baseName = baseName.slice(0, 25) + '_' + crypto.randomBytes(2).toString('hex').toUpperCase();
        }
        user = {
          id: 'usr_' + crypto.randomBytes(8).toString('hex'),
          username: baseName,
          email: rec.kind === 'email' ? key : undefined,
          phone: rec.kind === 'phone' ? key : undefined,
          role: isFirstUser ? 'SOC Commander' : 'SOC Security Analyst',
          authProvider: 'otp',
          createdAt: new Date().toISOString()
        };
        users.push(user);
        await writeJson(USERS_FILE, users);
      }

      const token = await createSessionForUser(user);
      return sendJson(res, 200, {
        ok: true,
        token,
        user: { id: user.id, username: user.username, email: user.email, phone: user.phone, role: user.role }
      });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: 'OTP doğrulama xətası: ' + err.message });
    }
  }

  if (pathname === '/api/auth/me' && req.method === 'GET') {
    const authHeader = req.headers['authorization'] || '';
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();
    const session = await getSession(token);

    if (session) {
      // Admin yoxdursa, aktiv sessiya sahibini avtomatik SOC Commander et
      if (session.role !== 'SOC Commander') {
        try {
          const users = await readJson(USERS_FILE, []);
          if (!users.some(u => u.role === 'SOC Commander')) {
            const idx = users.findIndex(u => u.id === session.userId);
            if (idx !== -1) {
              users[idx].role = 'SOC Commander';
              session.role = 'SOC Commander';
              await writeJson(USERS_FILE, users);
              await saveSession(token, session);
            }
          }
        } catch (_) {}
      }
      return sendJson(res, 200, { ok: true, user: session });
    }
    return sendJson(res, 401, { ok: false, error: 'Aktiv sessiya tapılmadı.' });
  }

  if (pathname === '/api/auth/logout' && req.method === 'POST') {
    const authHeader = req.headers['authorization'] || '';
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();
    await deleteSession(token);
    return sendJson(res, 200, { ok: true, message: 'Sessiya uğurla bağlandı.' });
  }

  // 9. SOC HESABATLARININ SAXLANILMASI VƏ İXRACI
  if (pathname === '/api/reports') {
    if (!validSession) {
      return sendJson(res, 401, { ok: false, error: 'Hesabatlar üçün daxil olun.' });
    }
    if (req.method === 'GET') {
      const reports = await readJson(REPORTS_FILE, []);
      return sendJson(res, 200, { ok: true, reports });
    }
    if (req.method === 'POST') {
      try {
        const body = await parseBody(req);
        const reports = await readJson(REPORTS_FILE, []);
        const reportEntry = {
          id: 'REP-' + Date.now(),
          timestamp: new Date().toISOString(),
          data: body
        };
        reports.unshift(reportEntry);
        await writeJson(REPORTS_FILE, reports.slice(0, 100)); // Son 100 hesabatı saxla
        return sendJson(res, 201, { ok: true, id: reportEntry.id });
      } catch (err) {
        return sendJson(res, 500, { ok: false, error: 'Hesabat saxlanılmadı: ' + err.message });
      }
    }
  }

  // 10. REAL-TIME SERVER SENT EVENTS (SSE) — CANLI KİBER TƏHDİD AXINI
  if (pathname === '/api/threats/stream') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive'
    });

    const sendEvent = (event, data) => {
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    sendEvent('connected', { message: 'AethelGuard SOC Real-Time Stream Connected' });

    // Hər 3 saniyədən bir canlı kiber hadisə simulyasiyası və ya KEV bildirişi göndər
    const interval = setInterval(async () => {
      try {
        const kev = await getKevData();
        const list = kev.vulnerabilities || [];
        if (list.length) {
          const randomCve = list[Math.floor(Math.random() * Math.min(list.length, 50))];
          sendEvent('threat', {
            cve: randomCve,
            severity: randomCve.knownRansomwareCampaignUse === 'Known' ? 'CRITICAL' : 'WARNING',
            time: new Date().toISOString()
          });
        }
      } catch (_) {}
    }, 3200);

    req.on('close', () => {
      clearInterval(interval);
    });
    return;
  }

  // 11. VIRUSTOTAL / OTX PROXY (IP, Domain, Hash & Full URL)
  if (pathname === '/api/vt-scan' && req.method === 'GET') {
    const ipKey = String(req.socket?.remoteAddress || 'unknown').split(',')[0].trim();
    if (isRateLimited(osintAttempts, ipKey, 40, 60 * 1000)) {
      return sendJson(res, 429, { ok: false, error: 'Çox sayda sorğu. 1 dəqiqə sonra yenidən cəhd edin.' });
    }
    const target = (parsedUrl.searchParams.get('target') || '').trim();
    if (!target || target.length > 512) return sendJson(res, 400, { ok: false, error: 'Hədəf boş və ya həddən artıq uzundur.' });

    const isIp = isValidIPv4(target);
    const isHash = /^[a-fA-F0-9]{32}$|^[a-fA-F0-9]{40}$|^[a-fA-F0-9]{64}$/.test(target);
    const isDom = isValidDomain(target);
    let urlObj = null;
    if (!isIp && !isHash && !isDom && /^https?:\/\/.+/i.test(target)) {
      try {
        const u = new URL(target);
        if ((u.protocol === 'http:' || u.protocol === 'https:') && (isValidDomain(u.hostname) || isValidIPv4(u.hostname))) {
          urlObj = u;
        }
      } catch (_) {}
    }

    if (!isIp && !isHash && !isDom && !urlObj) {
      return sendJson(res, 400, { ok: false, error: 'Etibarlı IPv4, domen, URL (http/https) və ya MD5/SHA1/SHA256 heş daxil edin.' });
    }
    const hostToCheck = urlObj ? urlObj.hostname : (isIp || isDom ? target : '');
    if (hostToCheck && isPrivateOrReservedTarget(hostToCheck)) {
      return sendJson(res, 400, { ok: false, error: 'Daxili/şəxsi IP və ya lokal domen skan edilə bilməz (SSRF mühafizəsi).' });
    }

    const otxType = urlObj ? 'url' : isIp ? 'IPv4' : isHash ? 'file' : 'domain';
    let pulseCount = 0;
    let domainPulseCount = 0;
    let otxRaw = null;
    let vtMalicious = null;
    let vtTotal = null;
    let vtStats = null;
    const sources = [];

    try {
      const otxUrl = `https://otx.alienvault.com/api/v1/indicators/${otxType}/${encodeURIComponent(target)}/general`;
      const otxRes = await fetchHttps(otxUrl, { timeout: 5500 });
      if (otxRes.status === 200) {
        const parsed = JSON.parse(otxRes.data);
        pulseCount = parsed?.pulse_info?.count || 0;
        otxRaw = parsed;
        sources.push('AlienVault OTX (' + otxType + ')');
      }
    } catch (_) {}

    if (urlObj) {
      try {
        const hostType = isValidIPv4(urlObj.hostname) ? 'IPv4' : 'domain';
        const domRes = await fetchHttps(`https://otx.alienvault.com/api/v1/indicators/${hostType}/${encodeURIComponent(urlObj.hostname)}/general`, { timeout: 5000 });
        if (domRes.status === 200) {
          const domParsed = JSON.parse(domRes.data);
          domainPulseCount = domParsed?.pulse_info?.count || 0;
          if (!otxRaw) otxRaw = domParsed;
          sources.push('AlienVault OTX (' + urlObj.hostname + ')');
        }
      } catch (_) {}
    }

    if (VT_API_KEY) {
      try {
        let vtPath = '';
        if (urlObj) {
          const urlId = Buffer.from(target).toString('base64url');
          vtPath = `urls/${urlId}`;
        } else if (isIp) {
          vtPath = `ip_addresses/${encodeURIComponent(target)}`;
        } else if (isHash) {
          vtPath = `files/${encodeURIComponent(target)}`;
        } else {
          vtPath = `domains/${encodeURIComponent(target)}`;
        }
        const vtRes = await fetchHttps(`https://www.virustotal.com/api/v3/${vtPath}`, {
          timeout: 6000,
          headers: { 'x-apikey': VT_API_KEY, 'Accept': 'application/json' }
        });
        if (vtRes.status === 200) {
          const vtJson = JSON.parse(vtRes.data);
          const stats = vtJson?.data?.attributes?.last_analysis_stats;
          if (stats) {
            vtStats = stats;
            vtMalicious = (stats.malicious || 0) + (stats.suspicious || 0);
            vtTotal = (stats.malicious || 0) + (stats.suspicious || 0) + (stats.harmless || 0) + (stats.undetected || 0);
            sources.push('VirusTotal API v3');
          }
        }
      } catch (_) {}
    }

    const effectiveMalicious = vtMalicious !== null ? vtMalicious : pulseCount;
    const reputation = effectiveMalicious > 0 ? -40 : (sources.length > 0 ? 50 : 35);

    return sendJson(res, 200, {
      ok: true,
      target,
      type: otxType,
      hostname: urlObj ? urlObj.hostname : (isDom ? target : null),
      pulseCount,
      domainPulseCount,
      vtConfigured: Boolean(VT_API_KEY),
      vtMalicious,
      vtTotal,
      vtStats,
      reputation,
      sources,
      raw: otxRaw
    });
  }

  // 12. PHONE OSINT INTELLIGENCE (/api/phone-osint)
  if (pathname === '/api/phone-osint' && req.method === 'GET') {
    const ipKey = String(req.socket?.remoteAddress || 'unknown').split(',')[0].trim();
    if (isRateLimited(osintAttempts, ipKey, 40, 60 * 1000)) {
      return sendJson(res, 429, { ok: false, error: 'Çox sayda sorğu. 1 dəqiqə sonra yenidən cəhd edin.' });
    }
    const rawNum = (parsedUrl.searchParams.get('number') || '').trim();
    if (!rawNum || rawNum.length > 64) return sendJson(res, 400, { ok: false, error: 'Nömrə daxil edilməyib və ya etibarsızdır.' });

    let cleaned = rawNum.replace(/[\s().-]/g, '');
    if (cleaned.startsWith('00')) cleaned = '+' + cleaned.slice(2);
    if (!/^\+\d{7,15}$/.test(cleaned)) {
      return sendJson(res, 400, { ok: false, error: 'Etibarlı E.164 nömrə daxil edin (məs: +994501234567).' });
    }
    const digits = cleaned.slice(1);

    const COUNTRY_META = {
      '994': { country: 'Azerbaijan', iso: 'AZ', tz: 'Asia/Baku (UTC+4)' },
      '90': { country: 'Turkey', iso: 'TR', tz: 'Europe/Istanbul (UTC+3)' },
      '1': { country: 'US / Canada (NANP)', iso: 'US', tz: 'America/New_York (UTC-5..UTC-8)' },
      '44': { country: 'United Kingdom', iso: 'GB', tz: 'Europe/London (UTC+0/+1)' },
      '7': { country: 'Russia / Kazakhstan', iso: 'RU', tz: 'Europe/Moscow (UTC+3..+12)' },
      '995': { country: 'Georgia', iso: 'GE', tz: 'Asia/Tbilisi (UTC+4)' },
      '380': { country: 'Ukraine', iso: 'UA', tz: 'Europe/Kiev (UTC+2/+3)' },
      '49': { country: 'Germany', iso: 'DE', tz: 'Europe/Berlin (UTC+1/+2)' },
      '33': { country: 'France', iso: 'FR', tz: 'Europe/Paris (UTC+1/+2)' },
      '971': { country: 'United Arab Emirates', iso: 'AE', tz: 'Asia/Dubai (UTC+4)' },
      '98': { country: 'Iran', iso: 'IR', tz: 'Asia/Tehran (UTC+3:30)' }
    };

    let cc = '';
    for (const len of [3, 2, 1]) {
      if (COUNTRY_META[digits.slice(0, len)]) { cc = digits.slice(0, len); break; }
    }
    const meta = COUNTRY_META[cc] || { country: 'International (+' + digits.slice(0, 3) + ')', iso: 'INT', tz: 'UTC' };
    const national = cc ? digits.slice(cc.length) : digits;

    let carrier = 'Naməlum / MNP mümkündür';
    let lineType = 'Mobile / Unknown';
    let region = meta.country;

    if (cc === '994') {
      const ndc = national.slice(0, 2);
      if (['50', '51', '10'].includes(ndc)) { carrier = 'Azercell Telekom'; lineType = 'Mobile (GSM/LTE/5G)'; }
      else if (['55', '99'].includes(ndc)) { carrier = 'Bakcell'; lineType = 'Mobile (GSM/LTE)'; }
      else if (['70', '77'].includes(ndc)) { carrier = 'Nar (Azerfon)'; lineType = 'Mobile (GSM/LTE)'; }
      else if (ndc === '60') { carrier = 'Naxtel'; lineType = 'Mobile (Naxçıvan)'; region = 'Nakhchivan, Azerbaijan'; }
      else if (ndc === '12') { carrier = 'Baktelecom / Aztelekom'; lineType = 'Landline (Fixed)'; region = 'Baku, Azerbaijan'; }
      else if (['18', '20', '21', '22', '23', '24', '25', '26'].includes(ndc)) { carrier = 'Aztelekom'; lineType = 'Landline (Regional)'; }
    } else if (cc === '90') {
      const ndc = national.slice(0, 2);
      if (ndc === '53') { carrier = 'Turkcell'; lineType = 'Mobile'; }
      else if (ndc === '54') { carrier = 'Vodafone TR'; lineType = 'Mobile'; }
      else if (['50', '55'].includes(ndc)) { carrier = 'Türk Telekom'; lineType = 'Mobile'; }
      else if (['21', '31', '23'].includes(ndc)) { carrier = 'Türk Telekom'; lineType = 'Landline'; }
    }

    const liveSources = ['Local Prefix + ITU-T E.164'];
    let internalContact = null;
    try {
      const contacts = await readJson(CONTACTS_FILE, []);
      if (Array.isArray(contacts)) {
        const hit = contacts.find(c => String(c.e164 || '').replace(/[\s().-]/g, '') === cleaned);
        if (hit) {
          internalContact = {
            name: hit.name || '',
            role: hit.role || '',
            department: hit.department || '',
            notes: hit.notes || ''
          };
          liveSources.push('Internal Contacts (data/contacts.json)');
        }
      }
    } catch (_) {}

    if (NUMVERIFY_API_KEY) {
      try {
        const nvRes = await fetchHttps(`https://apilayer.net/api/validate?access_key=${encodeURIComponent(NUMVERIFY_API_KEY)}&number=${encodeURIComponent(digits)}`, { timeout: 5000 });
        if (nvRes.status === 200) {
          const nv = JSON.parse(nvRes.data);
          if (nv && nv.valid) {
            if (nv.carrier) carrier = nv.carrier;
            if (nv.line_type) lineType = nv.line_type;
            if (nv.location) region = nv.location + ', ' + (nv.country_name || meta.country);
            liveSources.push('NumVerify API');
          }
        }
      } catch (_) {}
    }

    let callerName = null;
    if (TWILIO_ACCOUNT_SID && TWILIO_AUTH_TOKEN) {
      try {
        const auth = Buffer.from(`${TWILIO_ACCOUNT_SID}:${TWILIO_AUTH_TOKEN}`).toString('base64');
        const twRes = await fetchHttps(`https://lookups.twilio.com/v2/PhoneNumbers/${encodeURIComponent(cleaned)}?Fields=line_type_intelligence,caller_name`, {
          timeout: 5500,
          headers: { Authorization: `Basic ${auth}`, Accept: 'application/json' }
        });
        if (twRes.status === 200) {
          const tw = JSON.parse(twRes.data);
          if (tw?.caller_name?.caller_name) callerName = tw.caller_name.caller_name;
          if (tw?.line_type_intelligence?.carrier_name) carrier = tw.line_type_intelligence.carrier_name;
          if (tw?.line_type_intelligence?.type) lineType = tw.line_type_intelligence.type;
          liveSources.push('Twilio Lookup v2');
        }
      } catch (_) {}
    }

    let ipqs = null;
    if (IPQS_API_KEY) {
      try {
        const iqRes = await fetchHttps(`https://www.ipqualityscore.com/api/json/phone/${encodeURIComponent(IPQS_API_KEY)}/${encodeURIComponent(digits)}`, { timeout: 5500 });
        if (iqRes.status === 200) {
          const iq = JSON.parse(iqRes.data);
          if (iq && iq.success) {
            ipqs = {
              fraudScore: iq.fraud_score ?? null,
              voip: Boolean(iq.VOIP),
              prepaid: Boolean(iq.prepaid),
              active: iq.active ?? null,
              recentAbuse: Boolean(iq.recent_abuse),
              city: iq.city || ''
            };
            if (iq.carrier) carrier = iq.carrier;
            if (iq.line_type) lineType = iq.line_type;
            if (iq.city) region = iq.city + ', ' + meta.country;
            liveSources.push('IPQualityScore API');
          }
        }
      } catch (_) {}
    }

    const spaced = '+' + cc + ' ' + national;
    const dorkQuery = `"${cleaned}" OR "${digits}" OR "${spaced}"`;
    const osintLinks = {
      googleDork: 'https://www.google.com/search?q=' + encodeURIComponent(dorkQuery),
      duckduckgo: 'https://duckduckgo.com/?q=' + encodeURIComponent(dorkQuery),
      whatsapp: 'https://wa.me/' + digits,
      telegram: 'https://t.me/+' + digits,
      truecaller: 'https://www.truecaller.com/search/' + encodeURIComponent(meta.iso.toLowerCase()) + '/' + encodeURIComponent(national)
    };

    return sendJson(res, 200, {
      ok: true,
      e164: cleaned,
      digits,
      country: meta.country,
      iso: meta.iso,
      region,
      timezone: meta.tz,
      carrier,
      lineType,
      callerName,
      internalContact,
      ipqs,
      liveProvider: liveSources.join(' + '),
      providersConfigured: {
        numverify: Boolean(NUMVERIFY_API_KEY),
        twilio: Boolean(TWILIO_ACCOUNT_SID && TWILIO_AUTH_TOKEN),
        ipqs: Boolean(IPQS_API_KEY),
        internalContacts: fs.existsSync(CONTACTS_FILE)
      },
      osintLinks
    });
  }

  // 13. UNIFIED OSINT SEARCH CENTER (/api/osint-search)
  if (pathname === '/api/osint-search' && req.method === 'GET') {
    const ipKey = String(req.socket?.remoteAddress || 'unknown').split(',')[0].trim();
    if (isRateLimited(osintAttempts, ipKey, 40, 60 * 1000)) {
      return sendJson(res, 429, { ok: false, error: 'Çox sayda sorğu. 1 dəqiqə sonra yenidən cəhd edin.' });
    }
    const mode = (parsedUrl.searchParams.get('mode') || 'username').trim().toLowerCase();
    const rawQ = (parsedUrl.searchParams.get('q') || '').trim();
    if (!rawQ || rawQ.length > 256) return sendJson(res, 400, { ok: false, error: 'Axtarış sorğusu boş və ya həddən artıq uzundur.' });

    if (mode === 'username') {
      const uname = rawQ.replace(/^@/, '').trim();
      if (!/^[a-zA-Z0-9._-]{2,40}$/.test(uname)) {
        return sendJson(res, 400, { ok: false, error: 'Etibarlı username daxil edin (2-40 simvol).' });
      }
      const platforms = [
        { name: 'GitHub', url: `https://api.github.com/users/${encodeURIComponent(uname)}`, profile: `https://github.com/${uname}`, check: r => r.status === 200 },
        { name: 'GitLab', url: `https://gitlab.com/api/v4/users?username=${encodeURIComponent(uname)}`, profile: `https://gitlab.com/${uname}`, check: r => r.status === 200 && r.data !== '[]' },
        { name: 'Reddit', url: `https://www.reddit.com/user/${encodeURIComponent(uname)}/about.json`, profile: `https://www.reddit.com/user/${uname}`, check: r => r.status === 200 },
        { name: 'Telegram', url: `https://t.me/${encodeURIComponent(uname)}`, profile: `https://t.me/${uname}`, check: r => r.status === 200 && !r.data.includes('tgme_page_icon_user') && (r.data.includes('tgme_page_title') || r.data.includes('tgme_action_button_new')) },
        { name: 'Keybase', url: `https://keybase.io/_/api/1.0/user/lookup.json?usernames=${encodeURIComponent(uname)}`, profile: `https://keybase.io/${uname}`, check: r => r.status === 200 && !r.data.includes('"them":[null]') },
        { name: 'Linktree', url: `https://linktr.ee/${encodeURIComponent(uname)}`, profile: `https://linktr.ee/${uname}`, check: r => r.status === 200 && !r.data.includes('The page you’re looking for doesn’t exist') }
      ];
      const settled = await Promise.allSettled(platforms.map(async p => {
        try {
          const r = await fetchHttps(p.url, { timeout: 4500 });
          const found = p.check(r);
          return { platform: p.name, status: found ? 'FOUND' : 'NOT_FOUND', httpStatus: r.status, url: p.profile };
        } catch (e) {
          return { platform: p.name, status: 'TIMEOUT_OR_BLOCKED', httpStatus: 0, url: p.profile };
        }
      }));
      const results = settled.map(s => s.status === 'fulfilled' ? s.value : { platform: 'Unknown', status: 'ERROR', url: '' });
      return sendJson(res, 200, { ok: true, mode, query: uname, foundCount: results.filter(x => x.status === 'FOUND').length, results });
    }

    if (mode === 'email') {
      const email = rawQ.toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
        return sendJson(res, 400, { ok: false, error: 'Etibarlı e-poçt ünvanı daxil edin.' });
      }
      const domain = email.split('@')[1];
      const md5 = crypto.createHash('md5').update(email).digest('hex');
      let mx = [], txt = [], gravatar = false;
      try { mx = await dns.promises.resolveMx(domain); } catch (_) {}
      try { txt = (await dns.promises.resolveTxt(domain)).map(a => a.join('')); } catch (_) {}
      try {
        const gRes = await fetchHttps(`https://www.gravatar.com/avatar/${md5}?d=404`, { timeout: 4000 });
        gravatar = gRes.status === 200;
      } catch (_) {}

      const spf = txt.find(t => t.toLowerCase().startsWith('v=spf1')) || null;
      return sendJson(res, 200, {
        ok: true,
        mode,
        query: email,
        domain,
        md5,
        gravatarFound: gravatar,
        gravatarUrl: gravatar ? `https://www.gravatar.com/avatar/${md5}` : null,
        mxRecords: mx.sort((a, b) => a.priority - b.priority).slice(0, 5),
        spfRecord: spf,
        deliverableDomain: mx.length > 0,
        pivotLinks: {
          hibp: `https://haveibeenpwned.com/`,
          epieos: `https://epieos.com/?q=${encodeURIComponent(email)}`,
          googleDork: `https://www.google.com/search?q=${encodeURIComponent('"' + email + '"')}`
        }
      });
    }

    if (mode === 'telegram') {
      const handle = rawQ.replace(/^https?:\/\/t\.me\//i, '').replace(/^@/, '').split(/[/?#]/)[0].trim();
      if (!/^[a-zA-Z0-9_]{3,32}$/.test(handle)) {
        return sendJson(res, 400, { ok: false, error: 'Etibarlı Telegram username daxil edin (məs: @NETAsearch_bot).' });
      }
      try {
        const tgRes = await fetchHttps(`https://t.me/${encodeURIComponent(handle)}`, { timeout: 5000 });
        const html = tgRes.data || '';
        const getMeta = prop => {
          const m = html.match(new RegExp(`<meta[^>]+property=["']${prop}["'][^>]+content=["']([^"']*)["']`, 'i'));
          return m ? m[1] : '';
        };
        const title = getMeta('og:title') || handle;
        const desc = getMeta('og:description') || '';
        const extraMatch = html.match(/<div class="tgme_page_extra">\s*([\s\S]*?)\s*<\/div>/i);
        const extra = extraMatch ? extraMatch[1].replace(/<[^>]+>/g, '').trim() : '';
        const isBot = handle.toLowerCase().endsWith('bot') || html.includes('Start Bot');
        const exists = html.includes('tgme_page_title') && !html.includes('If you have <strong>Telegram</strong>, you can contact <br><strong>@');
        return sendJson(res, 200, {
          ok: true,
          mode,
          handle: '@' + handle,
          exists,
          entityType: isBot ? 'Telegram Bot' : (extra.includes('subscriber') ? 'Channel' : extra.includes('member') ? 'Group' : 'User / Entity'),
          title,
          extra: extra || '@' + handle,
          description: desc,
          url: `https://t.me/${handle}`
        });
      } catch (e) {
        return sendJson(res, 502, { ok: false, error: 'Telegram sorğusu uğursuz oldu: ' + e.message });
      }
    }

    if (mode === 'rdap') {
      const target = rawQ.replace(/^https?:\/\//i, '').split(/[/?#]/)[0].trim();
      const isIp = isValidIPv4(target);
      const isDom = isValidDomain(target);
      if (!isIp && !isDom) {
        return sendJson(res, 400, { ok: false, error: 'RDAP üçün etibarlı domen və ya IPv4 daxil edin.' });
      }
      if (isPrivateOrReservedTarget(target)) {
        return sendJson(res, 400, { ok: false, error: 'Daxili/şəxsi IP və ya lokal domen üçün RDAP sorğusu bloklanıb.' });
      }
      const rdapUrl = `https://rdap.org/${isIp ? 'ip' : 'domain'}/${encodeURIComponent(target)}`;
      try {
        let curUrl = rdapUrl;
        let r = await fetchHttps(curUrl, { timeout: 6000, headers: { Accept: 'application/rdap+json, application/json' } });
        for (let hop = 0; hop < 3 && [301, 302, 307, 308].includes(r.status) && r.headers?.location; hop++) {
          curUrl = new URL(r.headers.location, curUrl).toString();
          r = await fetchHttps(curUrl, { timeout: 6000, headers: { Accept: 'application/rdap+json, application/json' } });
        }
        if (r.status !== 200) {
          return sendJson(res, 200, { ok: true, mode, query: target, type: isIp ? 'IPv4' : 'Domain', note: `RDAP status ${r.status}`, rdapUrl: curUrl });
        }
        const parsed = JSON.parse(r.data);
        const events = (parsed.events || []).map(ev => `${ev.eventAction}: ${ev.eventDate}`);
        const nameservers = (parsed.nameservers || []).map(ns => ns.ldhName).filter(Boolean);
        return sendJson(res, 200, {
          ok: true,
          mode,
          query: target,
          type: isIp ? 'IPv4' : 'Domain',
          handle: parsed.handle || parsed.name || target,
          status: parsed.status || [],
          events,
          nameservers,
          rdapUrl
        });
      } catch (e) {
        return sendJson(res, 502, { ok: false, error: 'RDAP sorğusu uğursuz oldu: ' + e.message });
      }
    }

    return sendJson(res, 400, { ok: false, error: 'Dəstəklənməyən OSINT rejimi.' });
  }

  // Naməlum API endpoint-ləri üçün JSON 404
  if (pathname.startsWith('/api/')) {
    return sendJson(res, 404, { ok: false, error: 'API endpoint tapılmadı.' });
  }

  // ============================================================================
  // STATİK FAYL XİDMƏTİ (HTML, CSS, JS) — Sərtləşdirilmiş mühafizə
  // ============================================================================
  let decodedPath;
  try {
    decodedPath = decodeURIComponent(pathname);
  } catch (_) {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('400 Bad Request');
  }
  const relPath = decodedPath === '/' ? 'index.html' : decodedPath.replace(/^\/+/, '');
  const lowerRel = relPath.toLowerCase();
  const pathSegments = lowerRel.split('/');

  // Həssas fayllara və qovluqlara girişi blokla (data/, netlify/, server.js, konfiq, gizli fayllar)
  const blockedPrefixes = ['data/', 'parts/', 'netlify/', 'public/', 'netlify.toml', '.'];
  const blockedSegments = new Set(['data', 'netlify', '.git', 'node_modules']);
  const blockedFiles = new Set(['server.js', 'package.json', 'package-lock.json', 'netlify.toml', 'assemble.py', 'make_builder.py', 'start.bat', 'start.ps1', 'readme.md']);
  const blockedExts = new Set(['.py', '.bat', '.ps1', '.sh', '.env', '.log', '.md', '.json', '.toml', '.lock', '.yml', '.yaml']);

  if (
    blockedPrefixes.some(p => lowerRel.startsWith(p)) ||
    lowerRel.includes('/.') ||
    pathSegments.some(seg => blockedSegments.has(seg)) ||
    blockedFiles.has(lowerRel) ||
    blockedExts.has(path.extname(lowerRel))
  ) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8', 'X-Content-Type-Options': 'nosniff' });
    return res.end('403 Forbidden');
  }

  let filePath = path.resolve(ROOT_DIR, relPath);

  // Əgər index.html yoxdursa, index_v5.html-i yoxla
  if ((pathname === '/' || pathname === '/index.html') && !fs.existsSync(filePath)) {
    const v5Path = path.resolve(ROOT_DIR, 'index_v5.html');
    if (fs.existsSync(v5Path)) filePath = v5Path;
  }

  // Directory traversal mühafizəsi (ROOT_DIR + path.sep yoxlaması)
  if (!filePath.startsWith(ROOT_DIR + path.sep)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8', 'X-Content-Type-Options': 'nosniff' });
    return res.end('403 Forbidden');
  }

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8', 'X-Content-Type-Options': 'nosniff' });
      return res.end('404 Not Found — AethelGuard SOC Platform');
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';

    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'Permissions-Policy': 'geolocation=(), microphone=(), camera=()',
      'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
      'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
      'Cross-Origin-Resource-Policy': 'same-origin'
    });

    const stream = fs.createReadStream(filePath);
    stream.pipe(res);
  });
}

let currentPort = Number(process.env.PORT) || 3000;

function startServer(portToTry) {
  server.listen(portToTry, HOST, () => {
    const localUrl = `http://localhost:${portToTry}`;
    console.log('================================================================');
    console.log(' AETHELGUARD ENTERPRISE CYBER DEFENSE & SOC BACKEND v5.0');
    console.log('================================================================');
    console.log(`[✓] Server uğurla işə salındı!`);
    console.log(`[+] Yerli ünvan:   ${localUrl}`);
    console.log(`[+] Şəbəkə ünvanı: http://${HOST}:${portToTry}`);
    console.log(`[+] Real DNS Resolver: AKTİV`);
    console.log(`[+] CISA KEV Bazasının Keşi: AKTİV`);
    console.log(`[+] Fövqəladə Hadisə Bazası: AKTİV`);
    console.log('================================================================');
  });
}

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.log(`[!] Port ${currentPort} məşğuldur, ${currentPort + 1} portuna keçilir...`);
    currentPort++;
    startServer(currentPort);
  } else {
    console.error('[XƏTA] Server xətası:', err);
  }
});

if (require.main === module) {
  startServer(currentPort);
}

module.exports = { server, startServer };
