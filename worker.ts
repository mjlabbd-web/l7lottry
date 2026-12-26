import { createClient, SupabaseClient } from '@supabase/supabase-js';
import {
  LOTTERY_GAMES,
  LOTTERY_INTERVAL_LIST,
  type LotteryGameType,
  type LotteryInterval,
  type LotteryOverrideEntry,
  type LotteryOverridesMap,
  type ServerLotteryDraw,
  evaluateServerLotterySettlement,
  generateHardLotteryDraw,
} from './lotteryEngine.ts';
import {
  COMMISSION_SETTLEMENT_INTERVAL_MS,
  type AgencyCommissionState,
  buildPromotionSummary,
  computeAgencySettlements,
  createEmptyLedgerState,
} from './rebateEngine.ts';

// =====================================================================
// Cloudflare Workers Full-Stack API Entry (Supabase-Backed)
// Handles /api/* requests on *.workers.dev; all other paths serve ./dist
// =====================================================================

interface WorkerEnv {
  ASSETS: {
    fetch: (request: Request | string) => Promise<Response>;
  };
  SUPABASE_URL?: string;
  SUPABASE_ANON_KEY?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  ADMIN_PASSCODE?: string;
  SESSION_SECRET?: string;
}

type WinGoMode = '30s' | '1m' | '3m' | '5m';
const ALL_MODES: WinGoMode[] = ['30s', '1m', '3m', '5m'];

interface HomeBannerItem {
  id: string;
  src: string;
  alt: string;
  to: string;
  active: boolean;
}

interface DepositNumberItem {
  id: string;
  method: 'Nagad' | 'bKash';
  label: string;
  walletNo: string;
  min: number;
  max: number;
  active: boolean;
}

interface SiteSettings {
  siteName: string;
  announcementText: string;
  announcementTitle: string;
  announcementDetail: string;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  registrationEnabled: boolean;
  depositsEnabled: boolean;
  withdrawalsEnabled: boolean;
  wingoEnabled: boolean;
  crashEnabled: boolean;
  superAceEnabled: boolean;
  defaultInviteCode: string;
  minDeposit: number;
  minWithdraw: number;
  banners: HomeBannerItem[];
  depositNumbers?: DepositNumberItem[];
  updatedAt: string;
}

interface WinGoOverrideEntry {
  mode: WinGoMode;
  number: number;
  period?: string | null;
  setAt: string;
}

interface CrashAdminControl {
  nextCrashPoint: number | null;
  hardMode: boolean;
  updatedAt: string;
}

interface UserRow {
  id: string;
  username: string;
  phone: string;
  password_hash: string;
  vip_level: number;
  exp: number;
  invite_code: string;
  referred_by: string | null;
  balance: number;
  total_deposit: number;
  total_withdraw: number;
  has_deposited: boolean;
  is_banned: boolean;
  ban_reason: string | null;
  last_login_at: string | null;
  created_at: string;
}

interface SessionPayload {
  sub: string;
  role: 'user' | 'admin';
  impersonatedByAdmin?: boolean;
  exp: number;
}

const enc = new TextEncoder();
const dec = new TextDecoder();

// Deterministic secret across ALL Cloudflare isolates when SESSION_SECRET isn't explicitly set
let ephemeralSecret: string | null = null;
const derivedSecretCache = new Map<string, string>();
async function getSessionSecret(env: WorkerEnv): Promise<string> {
  const configured = (env.SESSION_SECRET || '').trim();
  if (configured) return configured;
  const seed = (env.SUPABASE_SERVICE_ROLE_KEY || env.ADMIN_PASSCODE || '').trim();
  if (seed) {
    const cached = derivedSecretCache.get(seed);
    if (cached) return cached;
    const digest = await crypto.subtle.digest('SHA-256', enc.encode(`l7_session_v1:${seed}`));
    const hex = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
    derivedSecretCache.set(seed, hex);
    return hex;
  }
  if (!ephemeralSecret) {
    const bytes = new Uint8Array(32);
    crypto.getRandomValues(bytes);
    ephemeralSecret = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return ephemeralSecret;
}

function getSupabase(env: WorkerEnv): SupabaseClient | null {
  const url = (env.SUPABASE_URL || '').trim();
  const key = (env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function createDefaultSite(): SiteSettings {
  return {
    siteName: 'LOTTERY7',
    announcementText:
      "Dear Valued Member, To make depositing easier and faster, we've upgraded our deposit channels · WinGo, K3, 5D Win, L7 Crash & L7 Super Ace are live.",
    announcementTitle: 'Platform Announcement',
    announcementDetail:
      'Welcome to LOTTERY7! Enjoy live WinGo 30s/1m/3m/5m, L7 Crash, L7 Super Ace, and fast bKash/Nagad/USDT deposits & withdrawals.',
    maintenanceMode: false,
    maintenanceMessage: 'Platform is under scheduled maintenance. Please check back shortly.',
    registrationEnabled: true,
    depositsEnabled: true,
    withdrawalsEnabled: true,
    wingoEnabled: true,
    crashEnabled: true,
    superAceEnabled: true,
    defaultInviteCode: '97971872597',
    minDeposit: 100,
    minWithdraw: 200,
    banners: [
      {
        id: 'banner-1',
        src: '/assets/aistudio/IMG_20261221_154613_354_e2a245d7.jpg',
        alt: 'WinGo Bonus Consecutive 6 Wins Get 250',
        to: '/wingo',
        active: true,
      },
      {
        id: 'banner-2',
        src: '/assets/aistudio/IMG_20261221_154612_840_ad9da0e2.jpg',
        alt: '15% Loss Bonus',
        to: '/activity',
        active: true,
      },
      {
        id: 'banner-3',
        src: '/assets/aistudio/IMG_20261221_154612_843_937894e9.jpg',
        alt: 'ADS Fund Invitation Bonus',
        to: '/promotion',
        active: true,
      },
      {
        id: 'banner-4',
        src: '/assets/aistudio/IMG_20261221_154612_845_c7231704.jpg',
        alt: 'Weekly Bonus Extra Daily Invitation Bonus',
        to: '/promotion',
        active: true,
      },
      {
        id: 'banner-5',
        src: '/assets/aistudio/IMG_20261221_154612_982_7c46db2d.jpg',
        alt: 'Active Downline Salary',
        to: '/promotion',
        active: true,
      },
      {
        id: 'banner-6',
        src: '/assets/aistudio/IMG_20261221_154613_355_1625ab1d.jpg',
        alt: 'Second Recharge Bonus',
        to: '/deposit',
        active: true,
      },
      {
        id: 'banner-7',
        src: '/assets/aistudio/IMG_20261221_154613_299_c3a920ed.jpg',
        alt: 'Weekly Bonus Invitation',
        to: '/promotion',
        active: true,
      },
      {
        id: 'banner-8',
        src: '/assets/aistudio/IMG_20261221_154613_072_54a2b921.jpg',
        alt: 'Invitation Bonus',
        to: '/promotion',
        active: true,
      },
    ],
    depositNumbers: [
      { id: 'popopay-psna', method: 'Nagad', label: 'PopoPay-PSNA', walletNo: '01603984471', min: 100, max: 25000, active: true },
      { id: 'onepay-psna', method: 'Nagad', label: 'ONEPAY-PSNA', walletNo: '01603984471', min: 100, max: 30000, active: true },
      { id: 'rolezpayps-na', method: 'Nagad', label: 'RolezPayPS-NA', walletNo: '01603984471', min: 1000, max: 20000, active: true },
      { id: 'oppay-na', method: 'Nagad', label: 'OPPAY-NA', walletNo: '01603984471', min: 100, max: 50000, active: true },
      { id: 'gopay-na', method: 'Nagad', label: 'GOPAY-NA', walletNo: '01603984471', min: 100, max: 50000, active: true },
      { id: 'gopayps-nagad', method: 'Nagad', label: 'GoPayPS-NAGAD', walletNo: '01603984471', min: 100, max: 50000, active: true },
      { id: 'ttpay-nagad', method: 'Nagad', label: 'TTPay-NAGAD', walletNo: '01603984471', min: 200, max: 50000, active: true },
      { id: 'oppay-bk', method: 'bKash', label: 'OPPAY-BK', walletNo: '01604209009', min: 300, max: 30000, active: true },
      { id: 'gopay-bk', method: 'bKash', label: 'GOPAY-BK', walletNo: '01604209009', min: 500, max: 50000, active: true },
      { id: 'rolezpayps-bk', method: 'bKash', label: 'RolezPayPS-BK', walletNo: '01604209009', min: 1000, max: 20000, active: true },
      { id: 'onepay-psbk', method: 'bKash', label: 'ONEPAY-PSBK', walletNo: '01604209009', min: 300, max: 30000, active: true },
      { id: 'gopayps-bkash', method: 'bKash', label: 'GoPayPS-BKASH', walletNo: '01604209009', min: 500, max: 50000, active: true },
      { id: 'popopay-psbk', method: 'bKash', label: 'PopoPay-PSBK', walletNo: '01604209009', min: 300, max: 25000, active: true },
      { id: 'soarpay-psbk', method: 'bKash', label: 'SoarPay-PSBK', walletNo: '01604209009', min: 1000, max: 10000, active: true },
    ],
    updatedAt: new Date().toISOString(),
  };
}

// =====================================================================
// Web Crypto Utilities (PBKDF2 Password Hashing + HMAC Session Tokens)
// =====================================================================
function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function hexToBytes(hex: string): Uint8Array<ArrayBuffer> {
  const buf = new ArrayBuffer(Math.floor(hex.length / 2));
  const out = new Uint8Array(buf);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function timingSafeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

function base64UrlEncode(input: Uint8Array | string): string {
  const bytes = typeof input === 'string' ? enc.encode(input) : input;
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlDecode(str: string): string {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return dec.decode(bytes);
}

async function hashPassword(plain: string): Promise<string> {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const key = await crypto.subtle.importKey('raw', enc.encode(plain), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
    key,
    256
  );
  return `pbkdf2:${bytesToHex(salt)}:${bytesToHex(new Uint8Array(bits))}`;
}

async function verifyPassword(plain: string, stored: string): Promise<boolean> {
  const parts = stored.split(':');
  if (parts.length !== 3 || parts[0] !== 'pbkdf2') return false;
  const [, saltHex, hashHex] = parts;
  if (!saltHex || !hashHex) return false;
  try {
    const salt = hexToBytes(saltHex);
    const expected = hexToBytes(hashHex);
    const key = await crypto.subtle.importKey('raw', enc.encode(plain), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits(
      { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
      key,
      256
    );
    return timingSafeEqualBytes(new Uint8Array(bits), expected);
  } catch {
    return false;
  }
}

async function verifyPlainSecret(input: string, expected: string): Promise<boolean> {
  const [a, b] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(input)),
    crypto.subtle.digest('SHA-256', enc.encode(expected)),
  ]);
  return timingSafeEqualBytes(new Uint8Array(a), new Uint8Array(b));
}

async function signToken(
  env: WorkerEnv,
  payload: Omit<SessionPayload, 'exp'>,
  ttlSeconds = 60 * 60 * 24 * 7
): Promise<string> {
  const full: SessionPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const body = base64UrlEncode(JSON.stringify(full));
  const secret = await getSessionSecret(env);
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(body));
  return `${body}.${base64UrlEncode(new Uint8Array(sig))}`;
}

async function verifyToken(env: WorkerEnv, token: string | null): Promise<SessionPayload | null> {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  try {
    const secret = await getSessionSecret(env);
    const key = await crypto.subtle.importKey(
      'raw',
      enc.encode(secret),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign']
    );
    const expectedSig = base64UrlEncode(
      new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(body)))
    );
    if (!timingSafeEqualBytes(enc.encode(sig), enc.encode(expectedSig))) return null;
    const parsed = JSON.parse(base64UrlDecode(body)) as SessionPayload;
    if (!parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function parseCookies(req: Request): Record<string, string> {
  const header = req.headers.get('cookie') || '';
  const map: Record<string, string> = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    try {
      map[k] = decodeURIComponent(v);
    } catch {
      map[k] = v;
    }
  }
  return map;
}

function extractBearer(req: Request): string | null {
  const auth = req.headers.get('authorization');
  if (auth && auth.startsWith('Bearer ')) {
    const t = auth.slice(7).trim();
    if (t) return t;
  }
  return null;
}

function buildCookieHeader(name: string, value: string, maxAgeSec: number, req: Request): string {
  const url = new URL(req.url);
  if (url.protocol === 'https:') {
    return `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${maxAgeSec}; HttpOnly; Secure; SameSite=None; Partitioned`;
  }
  return `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${maxAgeSec}; HttpOnly; SameSite=Lax`;
}

function verifyCsrf(req: Request): boolean {
  if (extractBearer(req)) return true;
  if (req.headers.get('x-requested-with') === 'L7Client') return true;
  const origin = req.headers.get('origin');
  if (!origin) return true;
  try {
    return new URL(origin).host === new URL(req.url).host;
  } catch {
    return false;
  }
}

function sanitizeSafeUrl(raw: string, fallback = '/'): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return fallback;
  if (trimmed.startsWith('/')) {
    return trimmed.startsWith('//') ? fallback : trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.toString() : fallback;
  } catch {
    return fallback;
  }
}

function getClientIpW(req: Request): string {
  const cfIp = req.headers.get('cf-connecting-ip');
  if (cfIp && cfIp.trim()) return cfIp.trim().slice(0, 64);
  const xff = req.headers.get('x-forwarded-for');
  if (xff && xff.trim()) {
    const first = xff.split(',')[0].trim();
    if (first) return first.slice(0, 64);
  }
  return 'unknown';
}

function isLoopbackIpW(ip: string): boolean {
  const clean = ip.toLowerCase();
  return (
    clean === '127.0.0.1' ||
    clean === '::1' ||
    clean === '::ffff:127.0.0.1' ||
    clean === 'localhost' ||
    clean === 'unknown'
  );
}

function getDeviceIdW(req: Request): string {
  const raw = req.headers.get('x-device-id') || '';
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  return cleaned.length >= 6 ? cleaned : '';
}

const workerRateBuckets = new Map<string, number[]>();
function checkRateLimitW(ip: string, bucket: string, maxRequests: number, windowMs: number): boolean {
  const key = `${bucket}:${ip}`;
  const now = Date.now();
  const prev = (workerRateBuckets.get(key) || []).filter((t) => now - t < windowMs);
  if (prev.length >= maxRequests) {
    workerRateBuckets.set(key, prev);
    return false;
  }
  prev.push(now);
  workerRateBuckets.set(key, prev);
  if (workerRateBuckets.size > 3000) {
    for (const [k, arr] of workerRateBuckets.entries()) {
      const kept = arr.filter((t) => now - t < windowMs);
      if (kept.length === 0) workerRateBuckets.delete(k);
    }
  }
  return true;
}

interface IpRegistryEntry {
  ip: string;
  deviceId: string;
  createdAt: string;
  lastSeenAt: string;
}

interface ActiveStakeEntry {
  openStake: number;
  winBudget: number;
  lastBet: number;
  updatedAt: number;
}

function json(data: unknown, status = 200, extraHeaders?: Record<string, string>): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store, no-cache, must-revalidate',
      Pragma: 'no-cache',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
      ...(extraHeaders || {}),
    },
  });
}

function safeRandomInt(maxExclusive: number): number {
  const limit = Math.floor(0x100000000 / maxExclusive) * maxExclusive;
  const buf = new Uint32Array(1);
  let r = 0;
  do {
    crypto.getRandomValues(buf);
    r = buf[0];
  } while (r >= limit);
  return r % maxExclusive;
}

function makeOrderNo(prefix: string): string {
  return `${prefix}${Date.now()}${100 + safeRandomInt(900)}`;
}

interface GiftCodeRecord {
  id: string;
  code: string;
  amount: number;
  maxUses: number;
  turnoverMultiplier?: number;
  usedBy: string[];
  active: boolean;
  note?: string;
  createdAt: string;
}

interface UserTurnoverEntry {
  required: number;
  completed: number;
}

interface BankCardEntry {
  provider: 'BKASH' | 'NAGAD';
  holderName: string;
  walletNumber: string;
  maskedNumber: string;
  createdAt: string;
}

type VipClaimsMap = Record<string, number>;

const VIP_TIERS: { level: number; targetBet: number; bonus: number }[] = [
  { level: 1, targetBet: 1000, bonus: 20 },
  { level: 2, targetBet: 50000, bonus: 60 },
  { level: 3, targetBet: 200000, bonus: 120 },
  { level: 4, targetBet: 500000, bonus: 580 },
];
const VIP_MONTHLY_COOLDOWN_MS = 30 * 24 * 60 * 60 * 1000;

interface FirstDepositBonusRecord {
  tier: number;
  bonus: number;
  depositAmount: number;
  claimedAt: string;
}

const FIRST_DEPOSIT_BONUS_TIERS: { min: number; bonus: number }[] = [
  { min: 1000, bonus: 50 },
  { min: 500, bonus: 25 },
  { min: 100, bonus: 5 },
];

function matchFirstDepositTierW(amount: number): { min: number; bonus: number } | null {
  for (const tier of FIRST_DEPOSIT_BONUS_TIERS) {
    if (amount >= tier.min) return tier;
  }
  return null;
}

function maskWalletNumberW(num: string): string {
  const digits = num.replace(/\D/g, '');
  if (digits.length < 7) return digits;
  return `${digits.slice(0, 3)}****${digits.slice(-3)}`;
}

async function getBankCardsMapW(supa: SupabaseClient): Promise<Record<string, BankCardEntry[]>> {
  return getStateKey<Record<string, BankCardEntry[]>>(supa, 'bank_cards', {});
}

async function getVipClaimsMapW(supa: SupabaseClient): Promise<Record<string, VipClaimsMap>> {
  return getStateKey<Record<string, VipClaimsMap>>(supa, 'vip_claims', {});
}

async function getFirstDepositBonusesMapW(
  supa: SupabaseClient
): Promise<Record<string, FirstDepositBonusRecord>> {
  return getStateKey<Record<string, FirstDepositBonusRecord>>(supa, 'first_deposit_bonuses', {});
}

async function getTurnoverMap(supa: SupabaseClient): Promise<Record<string, UserTurnoverEntry>> {
  return getStateKey<Record<string, UserTurnoverEntry>>(supa, 'user_turnover', {});
}

function calcTurnover(map: Record<string, UserTurnoverEntry>, userId: string) {
  const e = map[userId] || { required: 0, completed: 0 };
  const required = Number(Number(e.required || 0).toFixed(2));
  const completed = Number(Number(e.completed || 0).toFixed(2));
  const remaining = Math.max(0, Number((required - completed).toFixed(2)));
  return { required, completed, remaining };
}

const ADMIN_NOTE_MARKER = ' | Admin Note: ';

function extractAdminNote(note: string | null | undefined): string {
  const raw = String(note || '');
  const idx = raw.lastIndexOf(ADMIN_NOTE_MARKER);
  if (idx !== -1) return raw.slice(idx + ADMIN_NOTE_MARKER.length).trim();
  if (raw.startsWith('Admin Note: ')) return raw.slice('Admin Note: '.length).trim();
  return '';
}

function applyAdminNoteToNote(existingNote: string | null | undefined, adminNote: string): string {
  const raw = String(existingNote || '');
  const idx = raw.lastIndexOf(ADMIN_NOTE_MARKER);
  const base =
    idx !== -1
      ? raw.slice(0, idx).trim()
      : raw.startsWith('Admin Note: ')
        ? ''
        : raw.trim();
  if (!adminNote) return base;
  return base ? `${base}${ADMIN_NOTE_MARKER}${adminNote}` : `Admin Note: ${adminNote}`;
}

async function addRequiredTurnoverW(
  supa: SupabaseClient,
  userId: string,
  baseAmount: number,
  multiplier = 1
) {
  const map = await getTurnoverMap(supa);
  const prev = map[userId] || { required: 0, completed: 0 };
  const safeMult = Number.isFinite(multiplier) && multiplier >= 0 ? multiplier : 1;
  const prevReq = Number(prev.required || 0);
  const prevComp = Number(prev.completed || 0);
  const baseRequired = Math.max(prevReq, prevComp);
  map[userId] = {
    required: Number((baseRequired + baseAmount * safeMult).toFixed(2)),
    completed: Number(prevComp.toFixed(2)),
  };
  await setStateKey(supa, 'user_turnover', map);
  return calcTurnover(map, userId);
}

async function addCompletedTurnoverW(supa: SupabaseClient, userId: string, betAmount: number) {
  const map = await getTurnoverMap(supa);
  const prev = map[userId] || { required: 0, completed: 0 };
  map[userId] = {
    required: Number(Number(prev.required || 0).toFixed(2)),
    completed: Math.max(0, Number((Number(prev.completed || 0) + betAmount).toFixed(2))),
  };
  await setStateKey(supa, 'user_turnover', map);
  return calcTurnover(map, userId);
}

async function bumpAdminTick(supa: SupabaseClient) {
  await supa.from('l7_platform_state').upsert({
    key: 'admin_tick',
    value: { at: Date.now() },
    updated_at: new Date().toISOString(),
  });
}

function toSafeUser(
  u: UserRow,
  turnover?: { required: number; completed: number; remaining: number },
  bankCards?: BankCardEntry[],
  vipClaims?: VipClaimsMap,
  firstDepositBonus?: FirstDepositBonusRecord | null
) {
  return {
    id: u.id,
    username: u.username,
    phone: u.phone,
    vipLevel: Number(u.vip_level ?? 0),
    exp: Number(u.exp ?? 0),
    inviteCode: u.invite_code,
    referredBy: u.referred_by,
    balance: Number(Number(u.balance ?? 0).toFixed(2)),
    totalDeposit: Number(Number(u.total_deposit ?? 0).toFixed(2)),
    totalWithdraw: Number(Number(u.total_withdraw ?? 0).toFixed(2)),
    hasDeposited: Boolean(u.has_deposited),
    isBanned: Boolean(u.is_banned),
    banReason: u.ban_reason,
    lastLoginAt: u.last_login_at,
    createdAt: u.created_at,
    ...(turnover
      ? {
          requiredTurnover: turnover.required,
          completedTurnover: turnover.completed,
          remainingTurnover: turnover.remaining,
        }
      : {}),
    ...(bankCards ? { bankCards } : {}),
    ...(vipClaims ? { vipClaims } : {}),
    ...(firstDepositBonus !== undefined ? { firstDepositBonus } : {}),
  };
}

function formatTs(iso?: string): string {
  const d = iso ? new Date(iso) : new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(
    d.getMinutes()
  )}:${pad(d.getSeconds())}`;
}

function getColorsForNumber(num: number): ('green' | 'red' | 'violet')[] {
  if (num === 0) return ['red', 'violet'];
  if (num === 5) return ['green', 'violet'];
  if ([1, 3, 7, 9].includes(num)) return ['green'];
  return ['red'];
}

function getSizeForNumber(num: number): 'Big' | 'Small' {
  return num >= 5 ? 'Big' : 'Small';
}

function evaluateSelectionWin(selection: string, num: number, size: 'Big' | 'Small', colors: string[]): number {
  if (selection === 'Green') return num === 5 ? 1.5 : colors.includes('green') ? 2 : 0;
  if (selection === 'Red') return num === 0 ? 1.5 : colors.includes('red') ? 2 : 0;
  if (selection === 'Violet') return colors.includes('violet') ? 4.5 : 0;
  if (selection === 'Big') return size === 'Big' ? 2 : 0;
  if (selection === 'Small') return size === 'Small' ? 2 : 0;
  const n = Number(selection);
  return !Number.isNaN(n) && n === num ? 9 : 0;
}

const WINGO_WIN_FEE_RATE = 0.02;

function calculateWinGoWinFee(amount: number, mult: number): number {
  if (mult <= 0 || amount <= 0) return 0;
  return Number((amount * mult * WINGO_WIN_FEE_RATE).toFixed(2));
}

function calculateWinGoNetPayout(amount: number, mult: number): number {
  if (mult <= 0 || amount <= 0) return 0;
  return Number((amount * mult * (1 - WINGO_WIN_FEE_RATE)).toFixed(2));
}

// =====================================================================
// Supabase Platform State Helpers
// =====================================================================
async function getStateKey<T>(supa: SupabaseClient | null, key: string, fallback: T): Promise<T> {
  if (!supa) return fallback;
  try {
    const { data } = await supa
      .from('l7_platform_state')
      .select('value')
      .eq('key', key)
      .maybeSingle();
    if (data && data.value !== null && data.value !== undefined) {
      return data.value as T;
    }
  } catch {
    // fallback safely
  }
  return fallback;
}

async function getStateKeysBatch(
  supa: SupabaseClient | null,
  keys: string[]
): Promise<Record<string, unknown>> {
  const out: Record<string, unknown> = {};
  if (!supa || keys.length === 0) return out;
  try {
    const { data } = await supa
      .from('l7_platform_state')
      .select('key, value')
      .in('key', keys);
    if (data) {
      for (const row of data) {
        if (row && row.key && row.value !== null && row.value !== undefined) {
          out[String(row.key)] = row.value;
        }
      }
    }
  } catch {
    // fallback safely
  }
  return out;
}

let publicPayloadCache: { at: number; data: Record<string, unknown> } | null = null;
let liveWinsCache: { at: number; data: { ok: true; wins: unknown[]; topPlayers: unknown[] } } | null = null;

function invalidatePublicCacheW(): void {
  publicPayloadCache = null;
}

async function setStateKey(supa: SupabaseClient, key: string, value: unknown): Promise<void> {
  await supa.from('l7_platform_state').upsert({
    key,
    value,
    updated_at: new Date().toISOString(),
  });
  if (key === 'site_settings' || key === 'crash_control') {
    invalidatePublicCacheW();
  }
}

const WORKER_DHAKA_OFFSET_MS = 6 * 3600 * 1000;
const WINGO_BET_RETENTION_MS = 24 * 60 * 60 * 1000;
let lastWingoBetPruneAt = 0;

function isExpiredWingoBetW(row: {
  status?: unknown;
  selection?: unknown;
  created_at?: unknown;
}, nowMs = Date.now()): boolean {
  if (String(row.status || '') === 'Pending') return false;
  const sel = String(row.selection || '').toUpperCase();
  if (sel.startsWith('K3:') || sel.startsWith('5D:') || sel.startsWith('TRX:')) return false;
  const ms = Date.parse(String(row.created_at || ''));
  if (!Number.isFinite(ms)) return false;
  return nowMs - ms >= WINGO_BET_RETENTION_MS;
}

async function pruneExpiredWingoBetsW(supa: SupabaseClient | null, force = false): Promise<void> {
  if (!supa) return;
  const nowMs = Date.now();
  if (!force && nowMs - lastWingoBetPruneAt < 30 * 60 * 1000) return;
  lastWingoBetPruneAt = nowMs;
  try {
    const cutoffIso = new Date(nowMs - WINGO_BET_RETENTION_MS).toISOString();
    await supa
      .from('l7_bets')
      .delete()
      .neq('status', 'Pending')
      .not('selection', 'ilike', 'K3:%')
      .not('selection', 'ilike', '5D:%')
      .not('selection', 'ilike', 'TRX:%')
      .lt('created_at', cutoffIso);
  } catch {
    // ignore cleanup failure so user traffic is never interrupted
  }
}
const WORKER_MODE_DURATION_SEC: Record<WinGoMode, number> = {
  '30s': 30,
  '1m': 60,
  '3m': 180,
  '5m': 300,
};

function getWorkerDhakaPeriodId(mode: WinGoMode, offset = 0): string {
  const duration = WORKER_MODE_DURATION_SEC[mode] || 30;
  const durationMs = duration * 1000;
  const baseSlotStartMs =
    Math.floor((Date.now() + WORKER_DHAKA_OFFSET_MS) / durationMs) * durationMs;
  const target = new Date(baseSlotStartMs + offset * durationMs);
  const datePart = `${target.getUTCFullYear()}${String(target.getUTCMonth() + 1).padStart(
    2,
    '0'
  )}${String(target.getUTCDate()).padStart(2, '0')}`;
  const secondsToday =
    target.getUTCHours() * 3600 + target.getUTCMinutes() * 60 + target.getUTCSeconds();
  const modeCode = mode === '30s' ? '10' : mode === '1m' ? '20' : mode === '3m' ? '30' : '40';
  const slot = Math.floor(secondsToday / duration) + 51800;
  return `${datePart}${modeCode}${String(slot).padStart(7, '0')}`;
}

async function getRecentResults(supa: SupabaseClient | null) {
  const out: Record<WinGoMode, Array<{ period: string; number: number; size: 'Big' | 'Small'; colors: ('green' | 'red' | 'violet')[]; timestamp: string }>> = {
    '30s': [],
    '1m': [],
    '3m': [],
    '5m': [],
  };
  if (!supa) return out;
  const maxCompleted: Record<WinGoMode, string> = {
    '30s': getWorkerDhakaPeriodId('30s', -1),
    '1m': getWorkerDhakaPeriodId('1m', -1),
    '3m': getWorkerDhakaPeriodId('3m', -1),
    '5m': getWorkerDhakaPeriodId('5m', -1),
  };
  try {
    const { data } = await supa
      .from('l7_wingo_results')
      .select('mode, period, number, size, colors, created_at')
      .order('created_at', { ascending: false })
      .limit(120);
    if (data) {
      const sorted = [...data].sort((a, b) =>
        String(b.period).localeCompare(String(a.period))
      );
      const seenKeys = new Set<string>();
      for (const r of sorted) {
        const mode = String(r.mode) as WinGoMode;
        const period = String(r.period);
        const dedupeKey = `${mode}:${period}`;
        if (seenKeys.has(dedupeKey)) continue;
        seenKeys.add(dedupeKey);
        if (out[mode] && out[mode].length < 50 && period <= maxCompleted[mode]) {
          out[mode].push({
            period,
            number: Number(r.number),
            size: String(r.size) as 'Big' | 'Small',
            colors: (r.colors as ('green' | 'red' | 'violet')[]) || getColorsForNumber(Number(r.number)),
            timestamp: r.created_at ? new Date(String(r.created_at)).toLocaleTimeString() : new Date().toLocaleTimeString(),
          });
        }
      }
    }
  } catch {
    // ignore if table not initialized yet
  }
  return out;
}

function resolvePublicBannersW(banners: SiteSettings['banners'] | undefined): SiteSettings['banners'] {
  const defaults = createDefaultSite().banners;
  if (!Array.isArray(banners) || banners.length === 0) return defaults;
  const legacyOnly = banners.every(
    (b) =>
      b.src.includes('/assets/banners/home_video_banner.png') ||
      b.src.includes('IMG-20261216-WA0024_4a6a2808.jpg')
  );
  return legacyOnly ? defaults : banners;
}

function resolvePublicDepositNumbersW(
  depositNumbers: SiteSettings['depositNumbers'] | undefined
): DepositNumberItem[] {
  if (Array.isArray(depositNumbers)) return depositNumbers;
  return createDefaultSite().depositNumbers || [];
}

async function buildPublicPayload(supa: SupabaseClient | null) {
  const nowMs = Date.now();
  if (publicPayloadCache && nowMs - publicPayloadCache.at < 5_000) {
    return { ...publicPayloadCache.data, serverTimeMs: nowMs };
  }
  const [stateMap, recentResults] = await Promise.all([
    getStateKeysBatch(supa, ['site_settings', 'crash_control']),
    getRecentResults(supa),
  ]);
  const siteRaw = (stateMap.site_settings as Partial<SiteSettings>) || {};
  const crash = (stateMap.crash_control as CrashAdminControl) || {
    nextCrashPoint: null,
    hardMode: true,
    updatedAt: new Date().toISOString(),
  };
  const mergedSite = { ...createDefaultSite(), ...siteRaw };
  mergedSite.banners = resolvePublicBannersW(siteRaw.banners);
  mergedSite.depositNumbers = resolvePublicDepositNumbersW(siteRaw.depositNumbers);
  const payload = {
    site: mergedSite,
    wingoOverridesActive: {
      '30s': false,
      '1m': false,
      '3m': false,
      '5m': false,
    },
    crashControl: { hardMode: crash.hardMode !== false },
    supabaseEnabled: Boolean(supa),
    recentResults,
    serverTimeMs: nowMs,
  };
  if (supa) {
    publicPayloadCache = { at: nowMs, data: payload };
  }
  return payload;
}

async function getAuthUser(req: Request, env: WorkerEnv, supa: SupabaseClient | null) {
  const cookies = parseCookies(req);
  const token = extractBearer(req) || cookies.l7_user_session || null;
  const session = await verifyToken(env, token);
  if (!session || session.role !== 'user' || !supa) return null;
  const { data } = await supa.from('l7_users').select('*').eq('id', session.sub).maybeSingle();
  if (!data) return null;
  return { session, user: data as UserRow };
}

async function getAuthAdmin(req: Request, env: WorkerEnv) {
  const cookies = parseCookies(req);
  const token = extractBearer(req) || cookies.l7_admin_session || null;
  const session = await verifyToken(env, token);
  if (!session || session.role !== 'admin') return null;
  return session;
}

async function readJson(req: Request): Promise<Record<string, unknown>> {
  try {
    return (await req.json()) as Record<string, unknown>;
  } catch {
    return {};
  }
}

// =====================================================================
// Main Cloudflare Worker Fetch Handler
// =====================================================================
export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);
    const pathname = url.pathname;

    // Serve static frontend assets for all non-API routes
    if (!pathname.startsWith('/api/')) {
      return env.ASSETS.fetch(request);
    }

    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method) && !verifyCsrf(request)) {
      return json({ ok: false, error: 'Forbidden origin' }, 403);
    }

    const supa = getSupabase(env);
    const supabaseUrl = (env.SUPABASE_URL || '').trim();
    const supabaseAnonKey = (env.SUPABASE_ANON_KEY || '').trim();
    const adminPasscodeEnv = (env.ADMIN_PASSCODE || '').trim();

    // ---- Public Config (NEVER exposes service role key or admin passcode) ----
    if (pathname === '/api/config/public' && request.method === 'GET') {
      return json({
        supabaseUrl: supabaseUrl && supabaseAnonKey ? supabaseUrl : '',
        supabaseAnonKey: supabaseUrl && supabaseAnonKey ? supabaseAnonKey : '',
        realtimeMode: supa ? 'supabase' : 'workers-no-db',
        sseEnabled: false,
      });
    }

    // ---- Public Site Settings & Recent Draws ----
    if (pathname === '/api/site' && request.method === 'GET') {
      return json({ ok: true, ...(await buildPublicPayload(supa)) });
    }

    // ---- Public Live Winning Feed & Top Players (masked, no PII) ----
    if (pathname === '/api/live-wins' && request.method === 'GET') {
      if (!supa) {
        return json({ ok: true, wins: [], topPlayers: [] });
      }
      const nowMs = Date.now();
      if (liveWinsCache && nowMs - liveWinsCache.at < 30_000) {
        return json(liveWinsCache.data);
      }
      const maskMember = (uid: string) => {
        const clean = String(uid || '000').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
        return `Mem***${clean.slice(-3).padStart(3, '0')}`;
      };
      const { data: wonBets } = await supa
        .from('l7_bets')
        .select('id, user_id, mode, payout')
        .eq('status', 'Won')
        .gt('payout', 0)
        .order('created_at', { ascending: false })
        .limit(80);

      const rows = (wonBets || []) as { id: string; user_id: string; mode: string; payout: number }[];
      const wins = rows.slice(0, 20).map((b) => {
        const modeLower = String(b.mode || '').toLowerCase();
        const gameKey = modeLower.includes('k3')
          ? 'k3'
          : modeLower.includes('5d')
            ? '5d'
            : modeLower.includes('trx')
              ? 'trx'
              : modeLower.includes('crash') || modeLower.includes('aviator')
                ? 'crash'
                : modeLower.includes('slot') || modeLower.includes('ace')
                  ? 'slot'
                  : 'wingo';
        return {
          id: b.id,
          user: maskMember(b.user_id),
          amount: Number(Number(b.payout).toFixed(2)),
          game: gameKey,
        };
      });

      const totals = new Map<string, number>();
      for (const b of rows) {
        totals.set(b.user_id, (totals.get(b.user_id) || 0) + Number(b.payout));
      }
      const topPlayers = Array.from(totals.entries())
        .map(([uid, amount]) => ({ user: maskMember(uid), amount: Number(amount.toFixed(2)) }))
        .sort((a, b) => b.amount - a.amount)
        .slice(0, 7);

      const resp = { ok: true as const, wins, topPlayers };
      liveWinsCache = { at: nowMs, data: resp };
      return json(resp);
    }

    // ---- Stop EventSource reconnect loops on stateless Workers (instant sync uses Supabase Realtime) ----
    if (pathname === '/api/stream' && request.method === 'GET') {
      return new Response(null, {
        status: 204,
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate',
        },
      });
    }

    // ---- Shared Atomic Bet Settlement Helpers (Worker / Supabase) ----
    const getModeDurationMsW = (mode: string): number => {
      if (mode === '30s') return 30_000;
      if (mode === '1m') return 60_000;
      if (mode === '3m') return 180_000;
      if (mode === '5m') return 300_000;
      if (mode === '10m') return 600_000;
      return 60_000;
    };

    const parseLotteryPrefixW = (selection: string): LotteryGameType | null => {
      const up = String(selection || '').toUpperCase();
      if (up.startsWith('K3:')) return 'k3';
      if (up.startsWith('5D:')) return '5d';
      if (up.startsWith('TRX:')) return 'trx';
      return null;
    };

    const isBetRoundEndedW = (mode: string, createdAt: string | null | undefined, nowMs = Date.now()): boolean => {
      if (!createdAt) return false;
      const ms = Date.parse(String(createdAt));
      if (!Number.isFinite(ms)) return false;
      const durMs = getModeDurationMsW(mode);
      return nowMs >= Math.floor(ms / durMs) * durMs + durMs;
    };

    const settlePendingWinGoBetsW = async (
      db: SupabaseClient,
      mode: WinGoMode,
      period: string,
      num: number,
      size: 'Big' | 'Small',
      colors: ('green' | 'red' | 'violet')[]
    ): Promise<number> => {
      const { data: pendingBets } = await db
        .from('l7_bets')
        .select('*')
        .eq('mode', mode)
        .eq('period', period)
        .eq('status', 'Pending');
      if (!pendingBets || pendingBets.length === 0) return 0;

      let settledCount = 0;
      for (const b of pendingBets) {
        if (parseLotteryPrefixW(String(b.selection))) continue;
        const mult = evaluateSelectionWin(String(b.selection), num, size, colors);
        const fee = calculateWinGoWinFee(Number(b.amount), mult);
        const payout = calculateWinGoNetPayout(Number(b.amount), mult);
        const { data: locked } = await db
          .from('l7_bets')
          .update({ status: payout > 0 ? 'Won' : 'Lost', payout })
          .eq('id', b.id)
          .eq('status', 'Pending')
          .select('id')
          .maybeSingle();
        if (!locked) continue;
        settledCount += 1;
        if (payout > 0) {
          const { data: uRow } = await db
            .from('l7_users')
            .select('balance')
            .eq('id', b.user_id)
            .maybeSingle();
          if (uRow) {
            await db
              .from('l7_users')
              .update({ balance: Number((Number(uRow.balance) + payout).toFixed(2)) })
              .eq('id', b.user_id);
          }
          await db.from('l7_transactions').insert({
            id: makeOrderNo('WIN'),
            user_id: b.user_id,
            type: 'Game Win',
            method: `WinGo ${mode}`,
            amount: payout,
            status: 'Completed',
            note: `WinGo ${mode} payout for period ${period} (Result #${num}, 2% charge: -৳${fee.toFixed(2)})`,
          });
        }
      }
      if (settledCount > 0) await bumpAdminTick(db);
      return settledCount;
    };

    const resolveWinGoDrawW = async (db: SupabaseClient, mode: WinGoMode, period: string) => {
      const { data: existingRows } = await db
        .from('l7_wingo_results')
        .select('*')
        .eq('mode', mode)
        .eq('period', period)
        .order('created_at', { ascending: true })
        .limit(1);
      const existing = existingRows?.[0] || null;

      if (existing) {
        await settlePendingWinGoBetsW(
          db,
          mode,
          period,
          Number(existing.number),
          existing.size as 'Big' | 'Small',
          existing.colors as ('green' | 'red' | 'violet')[]
        );
        return {
          period: String(existing.period),
          number: Number(existing.number),
          size: existing.size as 'Big' | 'Small',
          colors: existing.colors as ('green' | 'red' | 'violet')[],
          timestamp: new Date(String(existing.created_at)).toLocaleTimeString(),
        };
      }

      const { data: pendingBets } = await db
        .from('l7_bets')
        .select('*')
        .eq('mode', mode)
        .eq('period', period)
        .eq('status', 'Pending');
      const wingoPending = (pendingBets || []).filter((b) => !parseLotteryPrefixW(String(b.selection)));

      const overrides = await getStateKey<Partial<Record<WinGoMode, WinGoOverrideEntry>>>(
        db,
        'wingo_overrides',
        {}
      );
      const ov = overrides[mode];
      let num = safeRandomInt(10);
      let isManipulated = false;
      let consumedOverridePeriod: string | null = null;
      let expiredOverridePeriod: string | null = null;

      const ovMatches =
        Boolean(ov) &&
        (ov!.period ? ov!.period === period : period >= getWorkerDhakaPeriodId(mode, -1));

      if (ov && ovMatches) {
        num = Math.max(0, Math.min(9, Math.floor(ov.number)));
        isManipulated = true;
        consumedOverridePeriod = ov.period || period;
      } else if (ov && ov.period && ov.period < period) {
        expiredOverridePeriod = ov.period;
      }

      if (!isManipulated && wingoPending.length > 0) {
        const totalStake = wingoPending.reduce((sum, b) => sum + Number(b.amount || 0), 0);
        const scored: { num: number; payout: number }[] = [];
        for (let n = 0; n <= 9; n++) {
          const cSize = getSizeForNumber(n);
          const cColors = getColorsForNumber(n);
          let payout = 0;
          for (const b of wingoPending) {
            const mult = evaluateSelectionWin(String(b.selection), n, cSize, cColors);
            if (mult > 0) payout += calculateWinGoNetPayout(Number(b.amount), mult);
          }
          scored.push({ num: n, payout: Number(payout.toFixed(2)) });
        }
        const minPayout = Math.min(...scored.map((s) => s.payout));
        const lowestGroup = scored.filter((s) => s.payout === minPayout);
        if (safeRandomInt(100) >= 88) {
          const controlledGroup = scored.filter((s) => s.payout <= totalStake * 1.15);
          num =
            controlledGroup.length > 0
              ? controlledGroup[safeRandomInt(controlledGroup.length)].num
              : lowestGroup[safeRandomInt(lowestGroup.length)].num;
        } else {
          num = lowestGroup[safeRandomInt(lowestGroup.length)].num;
        }
      }

      const size = getSizeForNumber(num);
      const colors = getColorsForNumber(num);

      // Persist the authoritative draw BEFORE clearing wingo_overrides so concurrent
      // requests can never observe an empty override AND an empty result row.
      const upsertRes = await db.from('l7_wingo_results').upsert(
        {
          mode,
          period,
          number: num,
          size,
          colors,
          is_manipulated: isManipulated,
        },
        { onConflict: 'mode,period', ignoreDuplicates: true }
      );

      // Fallback if table was manually created without the composite PK (mode, period)
      if (upsertRes.error) {
        await db.from('l7_wingo_results').insert({
          mode,
          period,
          number: num,
          size,
          colors,
          is_manipulated: isManipulated,
        });
      }
      invalidatePublicCacheW();

      // Re-read the earliest authoritative row so all users receive the exact same result
      const { data: persistedRows } = await db
        .from('l7_wingo_results')
        .select('*')
        .eq('mode', mode)
        .eq('period', period)
        .order('created_at', { ascending: true })
        .limit(1);
      const persisted = persistedRows?.[0] || null;

      // Clear only the exact override that was consumed or expired (never wipe a newer override)
      if (consumedOverridePeriod || expiredOverridePeriod) {
        const latestOverrides = await getStateKey<Partial<Record<WinGoMode, WinGoOverrideEntry>>>(
          db,
          'wingo_overrides',
          {}
        );
        const curOv = latestOverrides[mode];
        if (
          curOv &&
          ((consumedOverridePeriod && (!curOv.period || curOv.period === consumedOverridePeriod)) ||
            (expiredOverridePeriod && curOv.period === expiredOverridePeriod))
        ) {
          delete latestOverrides[mode];
          await setStateKey(db, 'wingo_overrides', latestOverrides);
        }
      }

      const finalNum = persisted ? Number(persisted.number) : num;
      const finalSize = persisted ? (persisted.size as 'Big' | 'Small') : size;
      const finalColors = persisted
        ? (persisted.colors as ('green' | 'red' | 'violet')[])
        : colors;
      const finalTs = persisted
        ? new Date(String(persisted.created_at)).toLocaleTimeString()
        : new Date().toLocaleTimeString();

      await settlePendingWinGoBetsW(db, mode, period, finalNum, finalSize, finalColors);
      return { period, number: finalNum, size: finalSize, colors: finalColors, timestamp: finalTs };
    };

    const settlePendingLotteryBetsW = async (
      db: SupabaseClient,
      game: LotteryGameType,
      mode: LotteryInterval,
      period: string,
      draw: ServerLotteryDraw
    ): Promise<number> => {
      const prefix = `${game.toUpperCase()}:`;
      const { data: pendingBets } = await db
        .from('l7_bets')
        .select('*')
        .eq('period', period)
        .eq('status', 'Pending')
        .ilike('selection', `${prefix}%`);
      if (!pendingBets || pendingBets.length === 0) return 0;

      let settledCount = 0;
      for (const b of pendingBets) {
        const { payout, fee } = evaluateServerLotterySettlement(
          draw,
          String(b.selection),
          Number(b.amount)
        );
        const { data: locked } = await db
          .from('l7_bets')
          .update({ status: payout > 0 ? 'Won' : 'Lost', payout })
          .eq('id', b.id)
          .eq('status', 'Pending')
          .select('id')
          .maybeSingle();
        if (!locked) continue;
        settledCount += 1;
        if (payout > 0) {
          const { data: uRow } = await db
            .from('l7_users')
            .select('balance')
            .eq('id', b.user_id)
            .maybeSingle();
          if (uRow) {
            await db
              .from('l7_users')
              .update({ balance: Number((Number(uRow.balance) + payout).toFixed(2)) })
              .eq('id', b.user_id);
          }
          await db.from('l7_transactions').insert({
            id: makeOrderNo('WIN'),
            user_id: b.user_id,
            type: 'Game Win',
            method: `${game.toUpperCase()} ${mode}`,
            amount: payout,
            status: 'Completed',
            note: `${game.toUpperCase()} ${mode} payout for period ${period} (2% charge: -৳${fee.toFixed(2)})`,
          });
        }
      }
      if (settledCount > 0) await bumpAdminTick(db);
      return settledCount;
    };

    const resolveLotteryDrawW = async (
      db: SupabaseClient,
      game: LotteryGameType,
      mode: LotteryInterval,
      period: string
    ): Promise<ServerLotteryDraw> => {
      const key = `${game}:${mode}:${period}`;
      const cached = await getStateKey<Record<string, ServerLotteryDraw>>(db, 'lottery_results', {});
      if (cached[key]) {
        await settlePendingLotteryBetsW(db, game, mode, period, cached[key]);
        return cached[key];
      }
      const prefix = `${game.toUpperCase()}:`;
      const { data: pendingBets } = await db
        .from('l7_bets')
        .select('*')
        .eq('period', period)
        .eq('status', 'Pending')
        .ilike('selection', `${prefix}%`);

      const overridesMap = await getStateKey<LotteryOverridesMap>(db, 'lottery_overrides', {});
      const overrideKey = `${game}:${mode}`;
      let forcedOverride: LotteryOverrideEntry | null = null;
      if (overridesMap[overrideKey]) {
        forcedOverride = overridesMap[overrideKey];
        delete overridesMap[overrideKey];
        await setStateKey(db, 'lottery_overrides', overridesMap);
      }

      const forcedTrx: number | null = null;

      const draw = generateHardLotteryDraw(
        game,
        mode,
        period,
        (pendingBets || []).map((b) => ({
          selection: String(b.selection),
          amount: Number(b.amount),
        })),
        safeRandomInt,
        forcedTrx,
        forcedOverride
      );

      const nextCache: Record<string, ServerLotteryDraw> = { ...cached, [key]: draw };
      const cacheKeys = Object.keys(nextCache);
      if (cacheKeys.length > 220) {
        for (const old of cacheKeys.slice(0, cacheKeys.length - 180)) delete nextCache[old];
      }
      await setStateKey(db, 'lottery_results', nextCache);
      await settlePendingLotteryBetsW(db, game, mode, period, draw);
      return draw;
    };

    const settleOverdueBetsW = async (db: SupabaseClient, userId?: string): Promise<boolean> => {
      let query = db
        .from('l7_bets')
        .select('id, user_id, mode, period, selection, created_at')
        .eq('status', 'Pending')
        .order('created_at', { ascending: false })
        .limit(80);
      if (userId) query = query.eq('user_id', userId);
      const { data: pendingRows } = await query;
      if (!pendingRows || pendingRows.length === 0) return false;

      const nowMs = Date.now();
      const seen = new Set<string>();
      let touched = false;
      for (const row of pendingRows) {
        const modeStr = String(row.mode || '30s');
        if (!isBetRoundEndedW(modeStr, row.created_at, nowMs)) continue;
        const game = parseLotteryPrefixW(String(row.selection || ''));
        if (game) {
          const lotMode = (LOTTERY_INTERVAL_LIST.includes(modeStr as LotteryInterval)
            ? modeStr
            : '1m') as LotteryInterval;
          const k = `${game}:${lotMode}:${row.period}`;
          if (seen.has(k)) continue;
          seen.add(k);
          await resolveLotteryDrawW(db, game, lotMode, String(row.period));
          touched = true;
        } else {
          const winMode = (ALL_MODES.includes(modeStr as WinGoMode) ? modeStr : '30s') as WinGoMode;
          const k = `wg:${winMode}:${row.period}`;
          if (seen.has(k)) continue;
          seen.add(k);
          await resolveWinGoDrawW(db, winMode, String(row.period));
          touched = true;
        }
      }
      return touched;
    };

    // ---- Authoritative WinGo Draw Result ----
    if (pathname === '/api/wingo/result' && request.method === 'GET') {
      const mode = (url.searchParams.get('mode') || '30s') as WinGoMode;
      const period = (url.searchParams.get('period') || '').trim();
      if (!ALL_MODES.includes(mode) || !/^\d{10,24}$/.test(period)) {
        return json({ ok: false, error: 'Invalid mode or period' }, 400);
      }

      const maxCompleted = getWorkerDhakaPeriodId(mode, -1);
      if (period > maxCompleted) {
        return json(
          { ok: false, pending: true, serverTimeMs: Date.now(), error: 'Round is still in progress' },
          202
        );
      }

      if (supa) {
        const result = await resolveWinGoDrawW(supa, mode, period);
        return json({ ok: true, serverTimeMs: Date.now(), result });
      }

      const fallbackNum = safeRandomInt(10);
      return json({
        ok: true,
        result: {
          period,
          number: fallbackNum,
          size: getSizeForNumber(fallbackNum),
          colors: getColorsForNumber(fallbackNum),
          timestamp: new Date().toLocaleTimeString(),
        },
      });
    }

    // ---- Authoritative K3 / 5D / TrxWinGo Draw Result ----
    if (pathname === '/api/lottery/result' && request.method === 'GET') {
      const game = (url.searchParams.get('game') || '') as LotteryGameType;
      const mode = (url.searchParams.get('mode') || '1m') as LotteryInterval;
      const period = (url.searchParams.get('period') || '').trim();
      if (!LOTTERY_GAMES.includes(game) || !LOTTERY_INTERVAL_LIST.includes(mode) || !/^\d{10,24}$/.test(period)) {
        return json({ ok: false, error: 'Invalid game, mode, or period' }, 400);
      }
      if (supa) {
        const result = await resolveLotteryDrawW(supa, game, mode, period);
        return json({ ok: true, result });
      }
      const fallback = generateHardLotteryDraw(game, mode, period, [], safeRandomInt, null);
      return json({ ok: true, result: fallback });
    }

    // ---- Crash Next Target ----
    if (pathname === '/api/crash/next-target' && request.method === 'POST') {
      if (!supa) return json({ ok: true, forcedCrashPoint: null, hardMode: true });
      const crash = await getStateKey<CrashAdminControl>(supa, 'crash_control', {
        nextCrashPoint: null,
        hardMode: true,
        updatedAt: new Date().toISOString(),
      });
      if (crash.nextCrashPoint !== null) {
        const forced = crash.nextCrashPoint;
        crash.nextCrashPoint = null;
        crash.updatedAt = new Date().toISOString();
        await setStateKey(supa, 'crash_control', crash);
        return json({ ok: true, forcedCrashPoint: forced, hardMode: crash.hardMode });
      }
      return json({ ok: true, forcedCrashPoint: null, hardMode: crash.hardMode });
    }

    // =====================================================================
    // User Auth Endpoints
    // =====================================================================
    if (pathname === '/api/auth/me' && request.method === 'GET') {
      const auth = await getAuthUser(request, env, supa);
      if (!auth || !supa) {
        return json({ ok: true, user: null, transactions: [], bets: [] });
      }
      await pruneExpiredWingoBetsW(supa);
      let [txRes, betRes, stateMap] = await Promise.all([
        supa.from('l7_transactions').select('*').eq('user_id', auth.user.id).order('created_at', { ascending: false }).limit(100),
        supa.from('l7_bets').select('*').eq('user_id', auth.user.id).order('created_at', { ascending: false }).limit(100),
        getStateKeysBatch(supa, ['user_turnover', 'bank_cards', 'vip_claims', 'first_deposit_bonuses']),
      ]);
      const nowMs = Date.now();
      const hasOverduePending = (betRes.data || []).some(
        (b) => String(b.status) === 'Pending' && isBetRoundEndedW(String(b.mode || '30s'), b.created_at, nowMs)
      );
      let latestUser: UserRow = auth.user;
      if (hasOverduePending) {
        const didSettle = await settleOverdueBetsW(supa, auth.user.id);
        if (didSettle) {
          const [uRes, freshTxRes, freshBetRes] = await Promise.all([
            supa.from('l7_users').select('*').eq('id', auth.user.id).maybeSingle(),
            supa.from('l7_transactions').select('*').eq('user_id', auth.user.id).order('created_at', { ascending: false }).limit(100),
            supa.from('l7_bets').select('*').eq('user_id', auth.user.id).order('created_at', { ascending: false }).limit(100),
          ]);
          latestUser = (uRes.data as UserRow | null) || auth.user;
          txRes = freshTxRes;
          betRes = freshBetRes;
        }
      }
      const turnoverMap = (stateMap.user_turnover as Record<string, UserTurnoverEntry>) || {};
      const bankCardsMap = (stateMap.bank_cards as Record<string, BankCardEntry[]>) || {};
      const vipClaimsMap = (stateMap.vip_claims as Record<string, VipClaimsMap>) || {};
      const fdbMap = (stateMap.first_deposit_bonuses as Record<string, FirstDepositBonusRecord>) || {};
      return json({
        ok: true,
        user: toSafeUser(
          latestUser,
          calcTurnover(turnoverMap, auth.user.id),
          bankCardsMap[auth.user.id] || [],
          vipClaimsMap[auth.user.id] || {},
          fdbMap[auth.user.id] || null
        ),
        impersonatedByAdmin: Boolean(auth.session.impersonatedByAdmin),
        transactions: (txRes.data || []).map((t) => ({
          id: t.id,
          type: t.type,
          method: t.method,
          channel: t.channel || undefined,
          amount: Number(t.amount),
          receivedAmount: t.received_amount !== null ? Number(t.received_amount) : undefined,
          status: t.status,
          timestamp: formatTs(t.created_at),
          note: t.note || '',
          remark: t.remark || extractAdminNote(t.note) || '',
        })),
        bets: (betRes.data || [])
          .filter((b) => !isExpiredWingoBetW(b))
          .map((b) => ({
            id: b.id,
            mode: b.mode,
            period: b.period,
            selection: b.selection,
            multiplier: Number(b.multiplier),
            amount: Number(b.amount),
            status: b.status,
            payout: Number(b.payout),
            timestamp: formatTs(b.created_at),
          })),
      });
    }

    if (pathname === '/api/auth/register' && request.method === 'POST') {
      const clientIp = getClientIpW(request);
      const deviceId = getDeviceIdW(request);
      if (!checkRateLimitW(clientIp, 'register', 6, 10 * 60 * 1000)) {
        return json({ ok: false, error: 'Too many registration attempts. Try again later.' }, 429);
      }
      if (!supa) return json({ ok: false, error: 'Database not configured. Add Supabase env vars.' }, 503);
      const siteRaw = await getStateKey<Partial<SiteSettings>>(supa, 'site_settings', {});
      const site = { ...createDefaultSite(), ...siteRaw };
      if (!site.registrationEnabled) {
        return json({ ok: false, error: 'Registration is currently paused by admin.' }, 403);
      }

      const body = await readJson(request);
      const phone = String(body.phone || '').replace(/\s+/g, '');
      const password = String(body.password || '');
      const confirmPassword = String(body.confirmPassword || '');
      const inviteCodeRaw = String(body.inviteCode || '').trim();

      if (!/^[0-9+]{8,15}$/.test(phone)) {
        return json({ ok: false, error: 'Please enter a valid phone number (8-15 digits).' }, 400);
      }
      if (password.length < 6) {
        return json({ ok: false, error: 'Password must be at least 6 characters.' }, 400);
      }
      if (password !== confirmPassword) {
        return json({ ok: false, error: 'Password and Confirm Password do not match.' }, 400);
      }

      const MAX_ACCOUNTS_PER_PHONE = 4;
      const { data: existingPhoneRows } = await supa
        .from('l7_users')
        .select('id')
        .eq('phone', phone);
      if ((existingPhoneRows || []).length >= MAX_ACCOUNTS_PER_PHONE) {
        return json(
          {
            ok: false,
            error: `একটি ফোন নম্বর দিয়ে সর্বোচ্চ ${MAX_ACCOUNTS_PER_PHONE}টি অ্যাকাউন্ট নিবন্ধন করা যাবে।`,
          },
          409
        );
      }

      const ipRegistry = await getStateKey<Record<string, IpRegistryEntry>>(supa, 'ip_registry', {});
      const existingEntries = Object.values(ipRegistry);
      if (
        deviceId &&
        deviceId !== 'dev_fallback' &&
        existingEntries.filter((e) => e.deviceId === deviceId).length >= MAX_ACCOUNTS_PER_PHONE
      ) {
        return json(
          {
            ok: false,
            error: `একটি ডিভাইস থেকে সর্বোচ্চ ${MAX_ACCOUNTS_PER_PHONE}টি অ্যাকাউন্ট নিবন্ধন করা যাবে।`,
          },
          403
        );
      }
      if (
        !isLoopbackIpW(clientIp) &&
        existingEntries.filter((e) => e.ip === clientIp).length >= MAX_ACCOUNTS_PER_PHONE
      ) {
        return json(
          {
            ok: false,
            error: `একটি IP থেকে সর্বোচ্চ ${MAX_ACCOUNTS_PER_PHONE}টি অ্যাকাউন্ট নিবন্ধন করা যাবে।`,
          },
          403
        );
      }

      const nowIso = new Date().toISOString();
      const passwordHash = await hashPassword(password);
      let newUser: UserRow | null = null;
      let insertError: { message: string; code?: string } | null = null;

      for (let attempt = 0; attempt < 8; attempt++) {
        const candidateId =
          attempt >= 5
            ? String(10000000 + safeRandomInt(90000000))
            : String(100000 + safeRandomInt(9000000));
        const candidateInvite = `L7${candidateId}${
          attempt >= 3 ? 1000 + safeRandomInt(9000) : 100 + safeRandomInt(900)
        }`;
        const { data: clash } = await supa
          .from('l7_users')
          .select('id')
          .or(`id.eq.${candidateId},invite_code.eq.${candidateInvite}`)
          .limit(1);
        if (clash && clash.length > 0) continue;

        const rawReferrer = inviteCodeRaw || site.defaultInviteCode || null;
        const safeReferrer =
          rawReferrer &&
          rawReferrer.toUpperCase() !== candidateInvite.toUpperCase() &&
          rawReferrer !== candidateId
            ? rawReferrer
            : null;

        const candidate: UserRow = {
          id: candidateId,
          username: `User${candidateId}`,
          phone,
          password_hash: passwordHash,
          vip_level: 0,
          exp: 0,
          invite_code: candidateInvite,
          referred_by: safeReferrer,
          balance: 0,
          total_deposit: 0,
          total_withdraw: 0,
          has_deposited: false,
          is_banned: false,
          ban_reason: null,
          last_login_at: nowIso,
          created_at: nowIso,
        };
        const { error } = await supa.from('l7_users').insert(candidate);
        if (!error) {
          newUser = candidate;
          insertError = null;
          break;
        }
        insertError = error;
        if (error.code !== '23505') break;
      }

      if (!newUser) {
        return json(
          { ok: false, error: insertError?.message || 'Could not generate unique account ID. Please retry.' },
          500
        );
      }
      const id = newUser.id;

      ipRegistry[id] = {
        ip: clientIp,
        deviceId: deviceId || 'unknown',
        createdAt: nowIso,
        lastSeenAt: nowIso,
      };
      await setStateKey(supa, 'ip_registry', ipRegistry);
      await bumpAdminTick(supa);

      const token = await signToken(env, { sub: newUser.id, role: 'user' });
      return json(
        {
          ok: true,
          user: toSafeUser(newUser, { required: 0, completed: 0, remaining: 0 }, [], {}, null),
          token,
        },
        201,
        { 'Set-Cookie': buildCookieHeader('l7_user_session', token, 60 * 60 * 24 * 7, request) }
      );
    }

    if (pathname === '/api/auth/login' && request.method === 'POST') {
      const clientIp = getClientIpW(request);
      const deviceId = getDeviceIdW(request);
      if (!checkRateLimitW(clientIp, 'user_login', 12, 10 * 60 * 1000)) {
        return json({ ok: false, error: 'Too many login attempts. Please wait a few minutes.' }, 429);
      }
      if (!supa) return json({ ok: false, error: 'Database not configured. Add Supabase env vars.' }, 503);
      const body = await readJson(request);
      const phone = String(body.phone || '').replace(/\s+/g, '');
      const password = String(body.password || '');

      const { data: phoneUsers } = await supa.from('l7_users').select('*').eq('phone', phone);
      let user: UserRow | null = null;
      for (const candidate of (phoneUsers || []) as UserRow[]) {
        if (await verifyPassword(password, String(candidate.password_hash))) {
          user = candidate;
          break;
        }
      }
      if (!user) {
        return json({ ok: false, error: 'Invalid phone number or password.' }, 401);
      }
      if (user.is_banned) {
        return json(
          {
            ok: false,
            error: user.ban_reason
              ? `Your account is banned: ${user.ban_reason}`
              : 'Your account has been banned by administrator.',
          },
          403
        );
      }

      const nowIso = new Date().toISOString();
      await supa.from('l7_users').update({ last_login_at: nowIso }).eq('id', user.id);

      const ipRegistry = await getStateKey<Record<string, IpRegistryEntry>>(supa, 'ip_registry', {});
      const prevReg = ipRegistry[user.id];
      ipRegistry[user.id] = {
        ip: prevReg?.ip && !isLoopbackIpW(prevReg.ip) ? prevReg.ip : clientIp,
        deviceId: prevReg?.deviceId && prevReg.deviceId !== 'unknown' ? prevReg.deviceId : deviceId || 'unknown',
        createdAt: prevReg?.createdAt || String(user.created_at || nowIso),
        lastSeenAt: nowIso,
      };
      await setStateKey(supa, 'ip_registry', ipRegistry);

      const [txRes, betRes] = await Promise.all([
        supa.from('l7_transactions').select('*').eq('user_id', user.id).order('created_at', { ascending: false }).limit(100),
        supa.from('l7_bets').select('*').eq('user_id', user.id).order('created_at', { ascending: false }).limit(100),
      ]);

      const [turnoverMapL, bankCardsMapL, vipClaimsMapL, fdbMapL] = await Promise.all([
        getTurnoverMap(supa),
        getBankCardsMapW(supa),
        getVipClaimsMapW(supa),
        getFirstDepositBonusesMapW(supa),
      ]);
      const token = await signToken(env, { sub: user.id, role: 'user' });
      return json(
        {
          ok: true,
          user: toSafeUser(
            { ...(user as UserRow), last_login_at: nowIso },
            calcTurnover(turnoverMapL, user.id),
            bankCardsMapL[user.id] || [],
            vipClaimsMapL[user.id] || {},
            fdbMapL[user.id] || null
          ),
          token,
          transactions: (txRes.data || []).map((t) => ({
            id: t.id,
            type: t.type,
            method: t.method,
            channel: t.channel || undefined,
            amount: Number(t.amount),
            status: t.status,
            timestamp: formatTs(t.created_at),
            note: t.note || '',
            remark: t.remark || extractAdminNote(t.note) || '',
          })),
          bets: (betRes.data || [])
            .filter((b) => !isExpiredWingoBetW(b))
            .map((b) => ({
            id: b.id,
            mode: b.mode,
            period: b.period,
            selection: b.selection,
            multiplier: Number(b.multiplier),
            amount: Number(b.amount),
            status: b.status,
            payout: Number(b.payout),
            timestamp: formatTs(b.created_at),
          })),
        },
        200,
        { 'Set-Cookie': buildCookieHeader('l7_user_session', token, 60 * 60 * 24 * 7, request) }
      );
    }

    if (pathname === '/api/auth/logout' && request.method === 'POST') {
      return json({ ok: true }, 200, {
        'Set-Cookie': buildCookieHeader('l7_user_session', '', 0, request),
      });
    }

    // =====================================================================
    // Promotion / 6-Level Referral & 12h Auto-Commission Summary Route
    // =====================================================================
    if (pathname === '/api/promotion/summary' && request.method === 'GET') {
      const auth = await getAuthUser(request, env, supa);
      if (!auth || !supa) return json({ ok: false, error: 'Please sign in first.' }, 401);
      const user = auth.user;
      if (user.is_banned && !auth.session.impersonatedByAdmin) {
        return json({ ok: false, error: user.ban_reason || 'Your account is banned.' }, 403);
      }

      const [usersRes, txRes, betRes, rawLedger] = await Promise.all([
        supa.from('l7_users').select('id, username, phone, invite_code, referred_by, balance, total_deposit, has_deposited, created_at'),
        supa.from('l7_transactions').select('id, user_id, type, method, amount, received_amount, status, created_at').order('created_at', { ascending: false }).limit(1500),
        supa.from('l7_bets').select('id, user_id, amount, created_at').order('created_at', { ascending: false }).limit(1500),
        getStateKey<AgencyCommissionState | null>(supa, 'agency_commission_state', null),
      ]);

      const now = Date.now();
      let ledger: AgencyCommissionState = rawLedger && typeof rawLedger.lastRunAt === 'number'
        ? rawLedger
        : createEmptyLedgerState(now);

      const normUsers = (usersRes.data || []).map((u) => ({
        id: String(u.id),
        username: String(u.username || ''),
        phone: String(u.phone || ''),
        inviteCode: String(u.invite_code || ''),
        referredBy: u.referred_by ? String(u.referred_by) : null,
        totalDeposit: Number(u.total_deposit || 0),
        hasDeposited: Boolean(u.has_deposited),
        createdAt: String(u.created_at || ''),
      }));
      const normTxs = (txRes.data || []).map((t) => ({
        id: String(t.id),
        userId: String(t.user_id),
        type: String(t.type),
        method: String(t.method || ''),
        amount: Number(t.amount || 0),
        receivedAmount: t.received_amount !== null && t.received_amount !== undefined ? Number(t.received_amount) : undefined,
        status: String(t.status || ''),
        timestamp: formatTs(t.created_at),
      }));
      const normBets = (betRes.data || []).map((b) => ({
        id: String(b.id),
        userId: String(b.user_id),
        amount: Number(b.amount || 0),
        timestamp: formatTs(b.created_at),
      }));

      let updatedCurrentUser: UserRow | null = null;
      if (!rawLedger) {
        await setStateKey(supa, 'agency_commission_state', ledger);
      } else if (now - Number(ledger.lastRunAt || 0) >= COMMISSION_SETTLEMENT_INTERVAL_MS) {
        const { payouts, nextState } = computeAgencySettlements(
          normUsers,
          normTxs,
          normBets,
          ledger,
          now,
          () => makeOrderNo('REB')
        );
        ledger = nextState;
        await setStateKey(supa, 'agency_commission_state', ledger);

        for (const p of payouts) {
          const { data: agent } = await supa
            .from('l7_users')
            .select('*')
            .eq('id', p.userId)
            .maybeSingle();
          if (!agent || !agent.has_deposited || Number(agent.total_deposit || 0) <= 0) continue;
          const nextBal = Number((Number(agent.balance) + p.amount).toFixed(2));
          await supa.from('l7_users').update({ balance: nextBal }).eq('id', p.userId);
          const levelSummary = Object.entries(p.levelBreakdown)
            .map(([k, v]) => `${k}: ৳${Number(v).toFixed(2)}`)
            .join(', ');
          await supa.from('l7_transactions').insert({
            id: p.id,
            user_id: p.userId,
            type: 'Bonus',
            method: 'One-Click rebate',
            amount: p.amount,
            status: 'Completed',
            note: `12h Auto Rebate Commission (${p.periodLabel})${levelSummary ? ` · ${levelSummary}` : ''}`,
          });
          if (p.userId === user.id) {
            updatedCurrentUser = { ...(agent as UserRow), balance: nextBal };
          }
        }
        if (payouts.length > 0) await bumpAdminTick(supa);
      }

      const summary = buildPromotionSummary(user.id, normUsers, normTxs, normBets, ledger, now);
      let safeUser = undefined;
      if (updatedCurrentUser) {
        const [turnoverMap, cardsMap, vipMap, fdbMap] = await Promise.all([
          getTurnoverMap(supa),
          getBankCardsMapW(supa),
          getVipClaimsMapW(supa),
          getFirstDepositBonusesMapW(supa),
        ]);
        safeUser = toSafeUser(
          updatedCurrentUser,
          calcTurnover(turnoverMap, user.id),
          cardsMap[user.id] || [],
          vipMap[user.id] || {},
          fdbMap[user.id] || null
        );
      }
      return json({
        ok: true,
        summary,
        user: safeUser,
        settledNow: Boolean(updatedCurrentUser),
      });
    }

    // =====================================================================
    // User Wallet & Bets Routes
    // =====================================================================
    if (
      pathname.startsWith('/api/wallet/') ||
      pathname.startsWith('/api/bets/') ||
      pathname.startsWith('/api/vip/')
    ) {
      const auth = await getAuthUser(request, env, supa);
      if (!auth || !supa) return json({ ok: false, error: 'Please sign in first.' }, 401);
      const user = auth.user;
      if (user.is_banned && !auth.session.impersonatedByAdmin) {
        return json({ ok: false, error: user.ban_reason || 'Your account is banned.' }, 403);
      }

      const body = await readJson(request);
      const siteRaw = await getStateKey<Partial<SiteSettings>>(supa, 'site_settings', {});
      const site = { ...createDefaultSite(), ...siteRaw };

      if (pathname === '/api/wallet/deposit' && request.method === 'POST') {
        if (!site.depositsEnabled) return json({ ok: false, error: 'Deposits are paused by admin.' }, 403);
        const amount = Number(body.amount);
        const method = String(body.method || 'bKash').slice(0, 40);
        const channel = String(body.channel || 'Official').slice(0, 90);
        if (!Number.isFinite(amount) || amount <= 0 || amount > 5_000_000) {
          return json({ ok: false, error: 'Invalid deposit amount.' }, 400);
        }
        const received = method.toLowerCase().includes('usdt') ? Number((amount * 1.02).toFixed(2)) : null;

        // Pending until Admin approves in Admin Panel
        const txId = makeOrderNo('RC');
        const note = `${method} (${channel}) awaiting admin approval`;
        await supa.from('l7_transactions').insert({
          id: txId,
          user_id: user.id,
          type: 'Deposit',
          method,
          channel,
          amount: Number(amount.toFixed(2)),
          received_amount: received,
          status: 'Pending',
          note,
        });
        await bumpAdminTick(supa);
        const turnoverMap = await getTurnoverMap(supa);
        return json({
          ok: true,
          user: toSafeUser(user, calcTurnover(turnoverMap, user.id)),
          transaction: {
            id: txId,
            type: 'Deposit',
            method,
            channel,
            amount: Number(amount.toFixed(2)),
            receivedAmount: received ?? undefined,
            status: 'Pending',
            timestamp: formatTs(),
            note,
          },
        });
      }

      if (pathname === '/api/wallet/bank-card' && request.method === 'POST') {
        const provider = String(body.provider || '').trim().toUpperCase();
        const holderName = String(body.holderName || '').trim().slice(0, 60);
        const walletNumber = String(body.walletNumber || '').replace(/\s+/g, '');
        const password = String(body.password || '');

        if (provider !== 'BKASH' && provider !== 'NAGAD') {
          return json({ ok: false, error: 'Select BKASH or NAGAD.' }, 400);
        }
        if (holderName.length < 2) {
          return json({ ok: false, error: 'সঠিক নাম লিখুন।' }, 400);
        }
        if (!/^01[3-9]\d{8}$/.test(walletNumber)) {
          return json({ ok: false, error: `সঠিক ১১ সংখ্যার ${provider} নাম্বার দিন।` }, 400);
        }
        const passOk = password ? await verifyPassword(password, user.password_hash) : false;
        if (!passOk) {
          return json({ ok: false, error: 'পাসওয়ার্ড সঠিক নয়।' }, 400);
        }

        const [cardsMap, turnoverMap, vipMap] = await Promise.all([
          getBankCardsMapW(supa),
          getTurnoverMap(supa),
          getVipClaimsMapW(supa),
        ]);
        const existing = Array.isArray(cardsMap[user.id]) ? cardsMap[user.id] : [];
        if (existing.length >= 2) {
          return json({ ok: false, error: 'সর্বোচ্চ ২টি ব্যাংক কার্ড সেটআপ সম্পন্ন হয়েছে। আর পরিবর্তন করা যাবে না।' }, 400);
        }
        if (existing.some((c) => c.provider === provider)) {
          return json({ ok: false, error: `${provider} ব্যাংক কার্ড আগেই সেটআপ করা হয়েছে এবং পরিবর্তনযোগ্য নয়।` }, 400);
        }

        const entry: BankCardEntry = {
          provider: provider as 'BKASH' | 'NAGAD',
          holderName,
          walletNumber,
          maskedNumber: maskWalletNumberW(walletNumber),
          createdAt: new Date().toISOString(),
        };
        cardsMap[user.id] = [...existing, entry];
        await setStateKey(supa, 'bank_cards', cardsMap);

        return json({
          ok: true,
          bankCards: cardsMap[user.id],
          user: toSafeUser(user, calcTurnover(turnoverMap, user.id), cardsMap[user.id], vipMap[user.id] || {}),
        });
      }

      if (pathname === '/api/vip/claim' && request.method === 'POST') {
        if (!user.has_deposited || Number(user.total_deposit || 0) <= 0) {
          return json(
            { ok: false, error: 'ডিপোজিট সম্পূর্ণ না করা পর্যন্ত কোনো বোনাস নেওয়া যাবে না।' },
            400
          );
        }
        const level = Math.floor(Number(body.level));
        const tier = VIP_TIERS.find((t) => t.level === level);
        if (!tier) return json({ ok: false, error: 'Invalid VIP level.' }, 400);

        const [turnoverMap, vipMap, cardsMap] = await Promise.all([
          getTurnoverMap(supa),
          getVipClaimsMapW(supa),
          getBankCardsMapW(supa),
        ]);
        const t = calcTurnover(turnoverMap, user.id);
        if (t.completed < tier.targetBet) {
          return json(
            { ok: false, error: `VIP${level} আনলক করতে মোট ৳${tier.targetBet.toLocaleString()} বেটিং সম্পূর্ণ করুন।` },
            400
          );
        }
        const userClaims = vipMap[user.id] || {};
        const lastClaim = Number(userClaims[String(level)] || 0);
        if (lastClaim > 0 && Date.now() - lastClaim < VIP_MONTHLY_COOLDOWN_MS) {
          const daysLeft = Math.ceil((lastClaim + VIP_MONTHLY_COOLDOWN_MS - Date.now()) / (24 * 60 * 60 * 1000));
          return json(
            { ok: false, error: `VIP${level} বোনাস আবার কালেক্ট করতে ${daysLeft} দিন বাকি আছে।` },
            400
          );
        }

        const { data: freshUser } = await supa.from('l7_users').select('*').eq('id', user.id).maybeSingle();
        if (!freshUser) return json({ ok: false, error: 'Account not found.' }, 404);

        userClaims[String(level)] = Date.now();
        vipMap[user.id] = userClaims;
        await setStateKey(supa, 'vip_claims', vipMap);

        const nextBalance = Number((Number(freshUser.balance) + tier.bonus).toFixed(2));
        const nextVip = Math.max(Number(freshUser.vip_level || 0), level);
        await supa.from('l7_users').update({ balance: nextBalance, vip_level: nextVip }).eq('id', user.id);

        const txId = makeOrderNo('VIP');
        const note = `VIP${level} monthly bonus collected (next in 30 days)`;
        await supa.from('l7_transactions').insert({
          id: txId,
          user_id: user.id,
          type: 'Bonus',
          method: `VIP${level} Reward`,
          amount: tier.bonus,
          status: 'Completed',
          note,
        });
        await bumpAdminTick(supa);

        return json({
          ok: true,
          bonus: tier.bonus,
          user: toSafeUser(
            { ...freshUser, balance: nextBalance, vip_level: nextVip },
            t,
            cardsMap[user.id] || [],
            userClaims
          ),
        });
      }

      if (pathname === '/api/wallet/withdraw' && request.method === 'POST') {
        if (!site.withdrawalsEnabled) return json({ ok: false, error: 'Withdrawals are paused by admin.' }, 403);
        const amount = Number(body.amount);
        const method = String(body.method || 'E-Wallet').slice(0, 40);
        const account = String(body.account || '').slice(0, 80);
        if (!Number.isFinite(amount) || amount <= 0) {
          return json({ ok: false, error: 'Enter a valid withdrawal amount.' }, 400);
        }
        const [turnoverMap, cardsMap, vipMap] = await Promise.all([
          getTurnoverMap(supa),
          getBankCardsMapW(supa),
          getVipClaimsMapW(supa),
        ]);
        if (!user.has_deposited || Number(user.total_deposit || 0) <= 0) {
          return json({ ok: false, error: 'উত্তোলনের আগে ডিপোজিট সম্পূর্ণ করুন।' }, 400);
        }
        const cards = Array.isArray(cardsMap[user.id]) ? cardsMap[user.id] : [];
        if (cards.length === 0) {
          return json({ ok: false, error: 'উত্তোলনের আগে ব্যাংক কার্ড সেটআপ করুন।' }, 400);
        }
        const matchedCard = cards.find((c) => account.toUpperCase().includes(c.provider)) || cards[0];

        const t = calcTurnover(turnoverMap, user.id);
        if (t.remaining > 0) {
          return json(
            {
              ok: false,
              error: `টার্নওভার সম্পূর্ণ হয়নি! (Completed: ৳${t.completed.toFixed(2)}, Target: ৳${t.required.toFixed(2)}, Remaining: ৳${t.remaining.toFixed(2)})`,
            },
            400
          );
        }
        if (amount > Number(user.balance)) {
          return json({ ok: false, error: 'Insufficient wallet balance.' }, 400);
        }
        const nextBalance = Number((Number(user.balance) - amount).toFixed(2));
        const nextWithdraw = Number((Number(user.total_withdraw) + amount).toFixed(2));

        await supa
          .from('l7_users')
          .update({ balance: nextBalance, total_withdraw: nextWithdraw })
          .eq('id', user.id);

        const payoutChannel = `${matchedCard.provider} · ${matchedCard.walletNumber} (${matchedCard.holderName})`;
        await supa.from('l7_transactions').insert({
          id: makeOrderNo('WD'),
          user_id: user.id,
          type: 'Withdraw',
          method,
          channel: payoutChannel,
          amount,
          status: 'Pending',
          note: `${matchedCard.provider} withdrawal to ${matchedCard.walletNumber}`,
        });
        await bumpAdminTick(supa);

        return json({
          ok: true,
          user: toSafeUser(
            { ...user, balance: nextBalance, total_withdraw: nextWithdraw },
            t,
            cards,
            vipMap[user.id] || {}
          ),
        });
      }

      if (pathname === '/api/wallet/gift/redeem' && request.method === 'POST') {
        const clientIp = getClientIpW(request);
        if (!checkRateLimitW(clientIp, 'gift_redeem', 10, 5 * 60 * 1000)) {
          return json({ ok: false, error: 'Too many gift code attempts. Please wait a few minutes.' }, 429);
        }
        if (!user.has_deposited || Number(user.total_deposit || 0) <= 0) {
          return json(
            {
              ok: false,
              error: 'ডিপোজিট সম্পূর্ণ না করা পর্যন্ত কোনো বোনাস বা গিফট কোড ব্যবহার করা যাবে না।',
            },
            400
          );
        }
        const code = String(body.code || '').trim().toUpperCase();
        if (!code) return json({ ok: false, error: 'Please enter a gift code.' }, 400);

        const giftState = await getStateKey<{ codes?: GiftCodeRecord[] }>(supa, 'gift_codes', { codes: [] });
        const codes = Array.isArray(giftState.codes) ? giftState.codes : [];
        const gift = codes.find((g) => String(g.code).toUpperCase() === code);
        if (!gift) return json({ ok: false, error: 'Invalid gift code.' }, 404);
        if (!gift.active) return json({ ok: false, error: 'This gift code is currently disabled.' }, 400);
        if ((gift.usedBy || []).includes(user.id)) {
          return json({ ok: false, error: 'You have already redeemed this gift code.' }, 400);
        }
        if ((gift.usedBy || []).length >= Number(gift.maxUses || 1)) {
          return json({ ok: false, error: 'This gift code has reached its maximum redemptions.' }, 400);
        }

        const { data: freshUser } = await supa.from('l7_users').select('*').eq('id', user.id).maybeSingle();
        if (!freshUser) return json({ ok: false, error: 'Account not found.' }, 404);

        gift.usedBy = [...(gift.usedBy || []), user.id];
        await setStateKey(supa, 'gift_codes', { codes });

        const reward = Number(Number(gift.amount).toFixed(2));
        const turnoverMult =
          typeof gift.turnoverMultiplier === 'number' &&
          Number.isFinite(gift.turnoverMultiplier) &&
          gift.turnoverMultiplier >= 0
            ? gift.turnoverMultiplier
            : 15;
        const nextBalance = Number((Number(freshUser.balance) + reward).toFixed(2));
        await supa.from('l7_users').update({ balance: nextBalance }).eq('id', user.id);

        const txId = makeOrderNo('GFT');
        const note =
          turnoverMult > 0
            ? `Gift code redeemed · ${turnoverMult}x turnover (৳${(reward * turnoverMult).toFixed(2)}) added`
            : 'Gift code redeemed · No turnover required';
        await supa.from('l7_transactions').insert({
          id: txId,
          user_id: user.id,
          type: 'Bonus',
          method: `Gift Code (${gift.code})`,
          amount: reward,
          status: 'Completed',
          note,
        });

        const t =
          turnoverMult > 0
            ? await addRequiredTurnoverW(supa, user.id, reward, turnoverMult)
            : calcTurnover(await getTurnoverMap(supa), user.id);
        await bumpAdminTick(supa);

        return json({
          ok: true,
          amount: reward,
          turnoverMultiplier: turnoverMult,
          addedTurnover: Number((reward * turnoverMult).toFixed(2)),
          user: toSafeUser({ ...freshUser, balance: nextBalance }, t),
          transaction: {
            id: txId,
            type: 'Bonus',
            method: `Gift Code (${gift.code})`,
            amount: reward,
            status: 'Completed',
            timestamp: formatTs(),
            note,
          },
        });
      }

      if (pathname === '/api/bets/wingo' && request.method === 'POST') {
        if (!site.wingoEnabled) return json({ ok: false, error: 'WinGo is paused by admin.' }, 403);
        if (!user.has_deposited || Number(user.total_deposit || 0) <= 0) return json({ ok: false, error: 'Please deposit first.' }, 400);
        const mode = String(body.mode || '30s') as WinGoMode;
        const period = String(body.period || '').trim();
        const selection = String(body.selection || '').slice(0, 20);
        const multiplier = Math.max(1, Math.min(1000, Math.floor(Number(body.multiplier || 1))));
        const amount = Number(body.amount);

        if (!ALL_MODES.includes(mode) || !/^\d{10,24}$/.test(period) || !Number.isFinite(amount) || amount <= 0 || amount > Number(user.balance)) {
          return json({ ok: false, error: 'Invalid bet or insufficient balance.' }, 400);
        }

        const nextBalance = Number((Number(user.balance) - amount).toFixed(2));
        const nextExp = Number(user.exp) + Math.round(amount * 10);
        await supa.from('l7_users').update({ balance: nextBalance, exp: nextExp }).eq('id', user.id);

        await supa.from('l7_bets').insert({
          id: makeOrderNo('BET'),
          user_id: user.id,
          mode,
          period,
          selection,
          multiplier,
          amount,
          status: 'Pending',
          payout: 0,
        });

        await supa.from('l7_transactions').insert({
          id: makeOrderNo('PLY'),
          user_id: user.id,
          type: 'Game Play',
          method: `WinGo ${mode}`,
          amount,
          status: 'Completed',
          note: `Entry on ${selection} (x${multiplier}) · ${period}`,
        });

        const t = await addCompletedTurnoverW(supa, user.id, amount);
        await bumpAdminTick(supa);
        return json({ ok: true, user: toSafeUser({ ...user, balance: nextBalance, exp: nextExp }, t) });
      }

      if (pathname === '/api/bets/lottery' && request.method === 'POST') {
        if (!site.wingoEnabled) return json({ ok: false, error: 'Lottery games are paused by admin.' }, 403);
        if (!user.has_deposited || Number(user.total_deposit || 0) <= 0) return json({ ok: false, error: 'Please deposit first.' }, 400);
        const game = String(body.game || '') as LotteryGameType;
        const mode = String(body.mode || '1m') as LotteryInterval;
        const period = String(body.period || '').trim();
        const selection = String(body.selection || '').slice(0, 40);
        const multiplier = Math.max(1, Math.min(1000, Math.floor(Number(body.multiplier || 1))));
        const amount = Number(body.amount);

        if (
          !LOTTERY_GAMES.includes(game) ||
          !LOTTERY_INTERVAL_LIST.includes(mode) ||
          !/^\d{10,24}$/.test(period) ||
          !selection.startsWith(`${game.toUpperCase()}:`) ||
          !Number.isFinite(amount) ||
          amount <= 0 ||
          amount > Number(user.balance)
        ) {
          return json({ ok: false, error: 'Invalid bet or insufficient balance.' }, 400);
        }

        const nextBalance = Number((Number(user.balance) - amount).toFixed(2));
        const nextExp = Number(user.exp) + Math.round(amount * 10);
        await supa.from('l7_users').update({ balance: nextBalance, exp: nextExp }).eq('id', user.id);

        await supa.from('l7_bets').insert({
          id: makeOrderNo('BET'),
          user_id: user.id,
          mode,
          period,
          selection,
          multiplier,
          amount,
          status: 'Pending',
          payout: 0,
        });

        await supa.from('l7_transactions').insert({
          id: makeOrderNo('PLY'),
          user_id: user.id,
          type: 'Game Play',
          method: `${game.toUpperCase()} ${mode}`,
          amount,
          status: 'Completed',
          note: `Entry on ${selection} (x${multiplier}) · ${period}`,
        });

        const t = await addCompletedTurnoverW(supa, user.id, amount);
        await bumpAdminTick(supa);
        return json({ ok: true, user: toSafeUser({ ...user, balance: nextBalance, exp: nextExp }, t) });
      }

      if (pathname === '/api/bets/sync-tx' && request.method === 'POST') {
        if (!user.has_deposited || Number(user.total_deposit || 0) <= 0) {
          return json({ ok: false, error: 'Please make a deposit before playing.' }, 403);
        }
        const kind = String(body.kind || '');
        const amount = Number(body.amount);
        const method = String(body.method || 'Game').slice(0, 50);
        const note = String(body.note || '').slice(0, 140);
        if (!['bet', 'win', 'refund'].includes(kind) || !Number.isFinite(amount) || amount <= 0 || amount > 100_000) {
          return json({ ok: false, error: 'Invalid payload.' }, 400);
        }
        const { data: freshUser, error: fetchErr } = await supa
          .from('l7_users')
          .select('*')
          .eq('id', user.id)
          .maybeSingle();
        if (fetchErr || !freshUser) {
          return json({ ok: false, error: 'Account sync failed.' }, 500);
        }
        const stakesMap = await getStateKey<Record<string, ActiveStakeEntry>>(supa, 'active_stakes', {});
        const nowMs = Date.now();
        const prevStake = stakesMap[user.id];
        const stakeFresh = prevStake && nowMs - prevStake.updatedAt < 15 * 60 * 1000;
        const openStake = stakeFresh ? Number(prevStake.openStake || 0) : 0;
        const winBudget = stakeFresh ? Number(prevStake.winBudget || 0) : 0;
        const lastBet = stakeFresh ? Number(prevStake.lastBet || 0) : 0;
        const isCrash = method.toLowerCase().includes('crash');
        const maxMultiplier = isCrash ? 50 : 20;

        let nextBalance = Number(freshUser.balance);
        let nextExp = Number(freshUser.exp);
        if (kind === 'bet') {
          if (amount > nextBalance) return json({ ok: false, error: 'Insufficient balance.' }, 400);
          nextBalance = Number((nextBalance - amount).toFixed(2));
          nextExp += Math.max(1, Math.round(amount * 10));
          stakesMap[user.id] = {
            openStake: Number((openStake + amount).toFixed(2)),
            winBudget: Number(Math.min(200_000, winBudget + amount * maxMultiplier).toFixed(2)),
            lastBet: Number(amount.toFixed(2)),
            updatedAt: nowMs,
          };
        } else if (kind === 'refund') {
          if (openStake <= 0 || amount > Number((openStake + 0.01).toFixed(2))) {
            return json({ ok: false, error: 'No matching active bet to refund.' }, 400);
          }
          nextBalance = Number((nextBalance + amount).toFixed(2));
          stakesMap[user.id] = {
            openStake: Math.max(0, Number((openStake - amount).toFixed(2))),
            winBudget: Math.max(0, Number((winBudget - amount * maxMultiplier).toFixed(2))),
            lastBet,
            updatedAt: nowMs,
          };
        } else {
          if (winBudget <= 0 || amount > Number((winBudget + 0.01).toFixed(2))) {
            return json({ ok: false, error: 'Payout exceeds verified wager limit.' }, 400);
          }
          nextBalance = Number((nextBalance + amount).toFixed(2));
          stakesMap[user.id] = {
            openStake: Math.max(0, Number((openStake - Math.min(openStake, lastBet)).toFixed(2))),
            winBudget: Math.max(0, Number((winBudget - amount).toFixed(2))),
            lastBet: openStake > lastBet ? lastBet : 0,
            updatedAt: nowMs,
          };
        }
        const { error: updErr } = await supa
          .from('l7_users')
          .update({ balance: nextBalance, exp: nextExp })
          .eq('id', user.id);
        if (updErr) {
          return json({ ok: false, error: 'Failed to update Supabase balance.' }, 500);
        }
        const { error: txErr } = await supa.from('l7_transactions').insert({
          id: makeOrderNo(kind === 'bet' ? 'GMB' : kind === 'win' ? 'GMW' : 'GMR'),
          user_id: user.id,
          type: kind === 'bet' ? 'Game Play' : kind === 'win' ? 'Game Win' : 'Bonus',
          method,
          amount: Number(amount.toFixed(2)),
          status: 'Completed',
          note,
        });
        if (txErr) {
          return json({ ok: false, error: 'Failed to record Supabase transaction.' }, 500);
        }
        await setStateKey(supa, 'active_stakes', stakesMap);
        const t =
          kind === 'bet'
            ? await addCompletedTurnoverW(supa, user.id, amount)
            : kind === 'refund'
              ? await addCompletedTurnoverW(supa, user.id, -amount)
              : calcTurnover(await getTurnoverMap(supa), user.id);
        await bumpAdminTick(supa);
        return json({ ok: true, user: toSafeUser({ ...freshUser, balance: nextBalance, exp: nextExp }, t) });
      }
    }

    // =====================================================================
    // Admin Auth Endpoints
    // =====================================================================
    if (pathname === '/api/admin/status' && request.method === 'GET') {
      const admin = await getAuthAdmin(request, env);
      const savedAuth = await getStateKey<{ hash?: string }>(supa, 'admin_auth', {});
      return json({
        ok: true,
        authenticated: Boolean(admin),
        needsSetup: !adminPasscodeEnv && !savedAuth.hash,
        usingEnvPasscode: Boolean(adminPasscodeEnv),
        storageMode: supa ? 'supabase' : 'workers-no-db',
      });
    }

    if (pathname === '/api/admin/setup' && request.method === 'POST') {
      if (!supa) {
        return json(
          { ok: false, error: 'Add SUPABASE_URL, SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY in Cloudflare Variables & Secrets first.' },
          503
        );
      }
      const savedAuth = await getStateKey<{ hash?: string }>(supa, 'admin_auth', {});
      if (adminPasscodeEnv || savedAuth.hash) {
        return json({ ok: false, error: 'Admin password is already configured.' }, 403);
      }
      const body = await readJson(request);
      const password = String(body.password || '');
      const confirmPassword = String(body.confirmPassword || '');
      if (password.length < 6) return json({ ok: false, error: 'Minimum 6 characters required.' }, 400);
      if (password !== confirmPassword) return json({ ok: false, error: 'Passwords do not match.' }, 400);

      const hash = await hashPassword(password);
      await setStateKey(supa, 'admin_auth', { hash });
      const token = await signToken(env, { sub: 'admin', role: 'admin' }, 60 * 60 * 12);
      return json({ ok: true, token }, 200, {
        'Set-Cookie': buildCookieHeader('l7_admin_session', token, 60 * 60 * 12, request),
      });
    }

    if (pathname === '/api/admin/login' && request.method === 'POST') {
      const clientIp = getClientIpW(request);
      if (!checkRateLimitW(clientIp, 'admin_login', 8, 10 * 60 * 1000)) {
        return json({ ok: false, error: 'Too many admin login attempts. Wait 10 minutes.' }, 429);
      }
      const body = await readJson(request);
      const password = String(body.password || '');
      if (!password) return json({ ok: false, error: 'Enter admin password.' }, 400);

      let valid = false;
      if (adminPasscodeEnv) {
        valid = await verifyPlainSecret(password, adminPasscodeEnv);
      } else {
        const savedAuth = await getStateKey<{ hash?: string }>(supa, 'admin_auth', {});
        if (!savedAuth.hash) return json({ ok: false, error: 'Complete initial admin setup first.' }, 400);
        valid = await verifyPassword(password, savedAuth.hash);
      }
      if (!valid) return json({ ok: false, error: 'Incorrect admin password.' }, 401);

      const token = await signToken(env, { sub: 'admin', role: 'admin' }, 60 * 60 * 12);
      return json({ ok: true, token }, 200, {
        'Set-Cookie': buildCookieHeader('l7_admin_session', token, 60 * 60 * 12, request),
      });
    }

    if (pathname === '/api/admin/logout' && request.method === 'POST') {
      return json({ ok: true }, 200, {
        'Set-Cookie': buildCookieHeader('l7_admin_session', '', 0, request),
      });
    }

    // =====================================================================
    // Protected Admin Controller Endpoints
    // =====================================================================
    if (pathname.startsWith('/api/admin/')) {
      const admin = await getAuthAdmin(request, env);
      if (!admin) return json({ ok: false, error: 'Admin authentication required.' }, 401);
      if (!supa) {
        return json(
          { ok: false, error: 'Supabase is not connected yet. Set SUPABASE_URL, SUPABASE_ANON_KEY & SUPABASE_SERVICE_ROLE_KEY.' },
          503
        );
      }

      const body = request.method === 'POST' ? await readJson(request) : {};

      if (pathname === '/api/admin/overview' && request.method === 'GET') {
        await pruneExpiredWingoBetsW(supa);
        let [usersRes, txRes, betRes, stateMap] = await Promise.all([
          supa.from('l7_users').select('*').order('created_at', { ascending: false }),
          supa.from('l7_transactions').select('*').order('created_at', { ascending: false }).limit(500),
          supa.from('l7_bets').select('*').order('created_at', { ascending: false }).limit(500),
          getStateKeysBatch(supa, [
            'site_settings',
            'wingo_overrides',
            'lottery_overrides',
            'ip_registry',
            'crash_control',
            'gift_codes',
            'user_turnover',
          ]),
        ]);
        const nowMs = Date.now();
        const hasOverduePending = (betRes.data || []).some(
          (b) => String(b.status) === 'Pending' && isBetRoundEndedW(String(b.mode || '30s'), b.created_at, nowMs)
        );
        if (hasOverduePending) {
          const didSettle = await settleOverdueBetsW(supa);
          if (didSettle) {
            [usersRes, txRes, betRes] = await Promise.all([
              supa.from('l7_users').select('*').order('created_at', { ascending: false }),
              supa.from('l7_transactions').select('*').order('created_at', { ascending: false }).limit(500),
              supa.from('l7_bets').select('*').order('created_at', { ascending: false }).limit(500),
            ]);
          }
        }
        const siteRaw = (stateMap.site_settings as Partial<SiteSettings>) || {};
        const wingoOverrides = (stateMap.wingo_overrides as Partial<Record<WinGoMode, WinGoOverrideEntry>>) || {};
        const lotteryOverrides = (stateMap.lottery_overrides as LotteryOverridesMap) || {};
        const ipRegistry = (stateMap.ip_registry as Record<string, IpRegistryEntry>) || {};
        const crashControl = (stateMap.crash_control as CrashAdminControl) || {
          nextCrashPoint: null,
          hardMode: true,
          updatedAt: new Date().toISOString(),
        };
        const giftRaw = (stateMap.gift_codes as { codes?: GiftCodeRecord[] }) || { codes: [] };
        const turnoverMap = (stateMap.user_turnover as Record<string, UserTurnoverEntry>) || {};

        const users = (usersRes.data || []) as UserRow[];
        const userMap = new Map(users.map((u) => [u.id, u]));
        const txs = txRes.data || [];
        const bets = (betRes.data || []).filter((b) => !isExpiredWingoBetW(b));

        return json({
          ok: true,
          stats: {
            totalUsers: users.length,
            totalDepositUsers: users.filter((u) => u.has_deposited || Number(u.total_deposit) > 0).length,
            bannedUsers: users.filter((u) => u.is_banned).length,
            totalDepositAmount: Number(users.reduce((s, u) => s + Number(u.total_deposit || 0), 0).toFixed(2)),
            totalWithdrawAmount: Number(users.reduce((s, u) => s + Number(u.total_withdraw || 0), 0).toFixed(2)),
            totalUserBalances: Number(users.reduce((s, u) => s + Number(u.balance || 0), 0).toFixed(2)),
            totalBetsCount: bets.length,
            pendingWithdrawCount: txs.filter(
              (t) => t.type === 'Withdraw' && String(t.status).toLowerCase().includes('pending')
            ).length,
            pendingDepositCount: txs.filter(
              (t) => t.type === 'Deposit' && String(t.status).toLowerCase().includes('pending')
            ).length,
          },
          users: users.map((u) => {
            const reg = ipRegistry[u.id];
            return {
              ...toSafeUser(u, calcTurnover(turnoverMap, u.id)),
              ip: reg?.ip || null,
              deviceId: reg?.deviceId || null,
            };
          }),
          transactions: txs.map((t) => ({
            id: t.id,
            userId: t.user_id,
            username: userMap.get(t.user_id)?.username || t.user_id,
            phone: userMap.get(t.user_id)?.phone || '',
            type: t.type,
            method: t.method,
            channel: t.channel || undefined,
            amount: Number(t.amount),
            receivedAmount: t.received_amount !== null ? Number(t.received_amount) : undefined,
            status: t.status,
            timestamp: formatTs(t.created_at),
            note: t.note || '',
            remark: t.remark || extractAdminNote(t.note) || '',
          })),
          bets: bets.map((b) => ({
            id: b.id,
            userId: b.user_id,
            username: userMap.get(b.user_id)?.username || b.user_id,
            mode: b.mode,
            period: b.period,
            selection: b.selection,
            multiplier: Number(b.multiplier),
            amount: Number(b.amount),
            status: b.status,
            payout: Number(b.payout),
            timestamp: formatTs(b.created_at),
          })),
          site: {
            ...createDefaultSite(),
            ...siteRaw,
            depositNumbers: resolvePublicDepositNumbersW(siteRaw.depositNumbers),
          },
          wingoOverrides,
          lotteryOverrides,
          crashControl,
          giftCodes: Array.isArray(giftRaw.codes) ? giftRaw.codes : [],
          storageMode: 'supabase',
          supabaseConfigured: true,
          supabaseUrlPresent: Boolean(supabaseUrl),
          supabaseAnonPresent: Boolean(supabaseAnonKey),
          supabaseServicePresent: Boolean(env.SUPABASE_SERVICE_ROLE_KEY),
          adminPasscodeFromEnv: Boolean(adminPasscodeEnv),
          serverTimeMs: Date.now(),
        });
      }

      if (pathname === '/api/admin/wingo/override' && request.method === 'POST') {
        const mode = String(body.mode || '30s') as WinGoMode;
        if (!ALL_MODES.includes(mode)) return json({ ok: false, error: 'Invalid mode.' }, 400);
        const overrides = await getStateKey<Partial<Record<WinGoMode, WinGoOverrideEntry>>>(
          supa,
          'wingo_overrides',
          {}
        );
        const rawNum = body.number;
        const activePeriod = getWorkerDhakaPeriodId(mode, 0);
        if (rawNum === null || rawNum === undefined || rawNum === '') {
          delete overrides[mode];
        } else {
          const num = Math.floor(Number(rawNum));
          if (!Number.isFinite(num) || num < 0 || num > 9) {
            return json({ ok: false, error: 'Number must be 0–9.' }, 400);
          }
          const rawPeriod = body.period ? String(body.period).trim() : null;
          const targetPeriod =
            rawPeriod && /^\d{10,24}$/.test(rawPeriod) && rawPeriod >= activePeriod
              ? rawPeriod
              : activePeriod;
          overrides[mode] = {
            mode,
            number: num,
            period: targetPeriod,
            setAt: new Date().toISOString(),
          };
          await setStateKey(supa, 'wingo_overrides', overrides);
          await supa
            .from('l7_wingo_results')
            .delete()
            .eq('mode', mode)
            .eq('period', targetPeriod);
          await bumpAdminTick(supa);
          return json({ ok: true, wingoOverrides: overrides, serverTimeMs: Date.now() });
        }
        await setStateKey(supa, 'wingo_overrides', overrides);
        await bumpAdminTick(supa);
        return json({ ok: true, wingoOverrides: overrides, serverTimeMs: Date.now() });
      }

      if (pathname === '/api/admin/lottery/override' && request.method === 'POST') {
        const game = String(body.game || '') as LotteryGameType;
        const mode = String(body.mode || '1m') as LotteryInterval;
        if (!LOTTERY_GAMES.includes(game) || !LOTTERY_INTERVAL_LIST.includes(mode)) {
          return json({ ok: false, error: 'Invalid lottery game or mode.' }, 400);
        }
        const overridesMap = await getStateKey<LotteryOverridesMap>(supa, 'lottery_overrides', {});
        const key = `${game}:${mode}`;

        if (body.clear === true) {
          delete overridesMap[key];
        } else if (game === 'k3') {
          const dice = body.dice;
          if (!Array.isArray(dice) || dice.length !== 3) {
            return json({ ok: false, error: 'Provide exactly 3 dice values (1–6).' }, 400);
          }
          const parsed = dice.map((d) => Math.floor(Number(d))) as [number, number, number];
          if (parsed.some((d) => !Number.isFinite(d) || d < 1 || d > 6)) {
            return json({ ok: false, error: 'Each die must be between 1 and 6.' }, 400);
          }
          overridesMap[key] = { game, mode, dice: parsed, setAt: new Date().toISOString() };
        } else if (game === '5d') {
          const digits = body.digits;
          if (!Array.isArray(digits) || digits.length !== 5) {
            return json({ ok: false, error: 'Provide exactly 5 digits (0–9).' }, 400);
          }
          const parsed = digits.map((d) => Math.floor(Number(d))) as [number, number, number, number, number];
          if (parsed.some((d) => !Number.isFinite(d) || d < 0 || d > 9)) {
            return json({ ok: false, error: 'Each digit must be between 0 and 9.' }, 400);
          }
          overridesMap[key] = { game, mode, digits: parsed, setAt: new Date().toISOString() };
        } else {
          const num = Math.floor(Number(body.number));
          if (!Number.isFinite(num) || num < 0 || num > 9) {
            return json({ ok: false, error: 'TrxWinGo number must be between 0 and 9.' }, 400);
          }
          overridesMap[key] = { game, mode, number: num, setAt: new Date().toISOString() };
        }
        await setStateKey(supa, 'lottery_overrides', overridesMap);
        await bumpAdminTick(supa);
        return json({ ok: true, lotteryOverrides: overridesMap });
      }

      if (pathname === '/api/admin/crash/control' && request.method === 'POST') {
        const current = await getStateKey<CrashAdminControl>(supa, 'crash_control', {
          nextCrashPoint: null,
          hardMode: true,
          updatedAt: new Date().toISOString(),
        });
        if (body.nextCrashPoint === null || body.nextCrashPoint === undefined || body.nextCrashPoint === '') {
          current.nextCrashPoint = null;
        } else {
          const v = Number(body.nextCrashPoint);
          if (!Number.isFinite(v) || v < 1 || v > 500) {
            return json({ ok: false, error: 'Crash point must be between 1.00 and 500.' }, 400);
          }
          current.nextCrashPoint = Number(v.toFixed(2));
        }
        if (typeof body.hardMode === 'boolean') current.hardMode = body.hardMode;
        current.updatedAt = new Date().toISOString();
        await setStateKey(supa, 'crash_control', current);
        return json({ ok: true, crashControl: current });
      }

      if (pathname === '/api/admin/site' && request.method === 'POST') {
        const siteRaw = await getStateKey<Partial<SiteSettings>>(supa, 'site_settings', {});
        const next: SiteSettings = { ...createDefaultSite(), ...siteRaw };

        if (typeof body.siteName === 'string' && body.siteName.trim()) next.siteName = body.siteName.trim().slice(0, 40);
        if (typeof body.announcementText === 'string') next.announcementText = body.announcementText.trim().slice(0, 400);
        if (typeof body.announcementTitle === 'string') next.announcementTitle = body.announcementTitle.trim().slice(0, 100);
        if (typeof body.announcementDetail === 'string') next.announcementDetail = body.announcementDetail.trim().slice(0, 1000);
        if (typeof body.maintenanceMessage === 'string') next.maintenanceMessage = body.maintenanceMessage.trim().slice(0, 300);
        if (typeof body.defaultInviteCode === 'string') next.defaultInviteCode = body.defaultInviteCode.trim().slice(0, 32);

        for (const k of [
          'maintenanceMode',
          'registrationEnabled',
          'depositsEnabled',
          'withdrawalsEnabled',
          'wingoEnabled',
          'crashEnabled',
          'superAceEnabled',
        ] as (keyof SiteSettings)[]) {
          if (typeof body[k] === 'boolean') (next as unknown as Record<string, unknown>)[k] = body[k];
        }
        if (body.minDeposit !== undefined && Number.isFinite(Number(body.minDeposit))) {
          next.minDeposit = Math.max(1, Number(body.minDeposit));
        }
        if (body.minWithdraw !== undefined && Number.isFinite(Number(body.minWithdraw))) {
          next.minWithdraw = Math.max(1, Number(body.minWithdraw));
        }
        if (Array.isArray(body.banners)) {
          next.banners = body.banners.slice(0, 12).map((b: Partial<HomeBannerItem>, idx: number) => ({
            id: String(b.id || `banner-${Date.now()}-${idx}`).slice(0, 60),
            src: sanitizeSafeUrl(String(b.src || ''), '/assets/banners/home_video_banner.png'),
            alt: String(b.alt || 'Homepage Banner').slice(0, 160),
            to: sanitizeSafeUrl(String(b.to || '/activity'), '/activity'),
            active: b.active !== false,
          }));
        }
        if (Array.isArray(body.depositNumbers)) {
          next.depositNumbers = body.depositNumbers
            .slice(0, 40)
            .map((d: Partial<DepositNumberItem>, idx: number) => {
              const method: 'Nagad' | 'bKash' = d.method === 'bKash' ? 'bKash' : 'Nagad';
              const min = Math.max(1, Math.floor(Number(d.min) || 100));
              const max = Math.max(min, Math.floor(Number(d.max) || 50000));
              return {
                id: String(d.id || `dep-${method.toLowerCase()}-${Date.now()}-${idx}`).slice(0, 60),
                method,
                label: String(d.label || `${method} Agent`).trim().slice(0, 40) || `${method} Agent`,
                walletNo: String(d.walletNo || '').replace(/\s+/g, '').slice(0, 20),
                min,
                max,
                active: d.active !== false,
              };
            })
            .filter((d: DepositNumberItem) => d.walletNo.length >= 6);
        }
        next.updatedAt = new Date().toISOString();
        await setStateKey(supa, 'site_settings', next);
        await bumpAdminTick(supa);
        return json({ ok: true, site: next });
      }

      // User dynamic routes: /api/admin/users/:id/(balance|ban|update|impersonate)
      const userMatch = pathname.match(/^\/api\/admin\/users\/([^/]+)\/(balance|ban|update|impersonate)$/);
      if (userMatch && request.method === 'POST') {
        const [, targetId, action] = userMatch;
        const { data: uData } = await supa.from('l7_users').select('*').eq('id', targetId).maybeSingle();
        if (!uData) return json({ ok: false, error: 'User not found.' }, 404);
        const u = uData as UserRow;

        if (action === 'balance') {
          const mode = String(body.mode || 'add');
          const amt = Number(body.amount);
          const note = String(body.note || 'Admin adjustment').slice(0, 140);
          if (!Number.isFinite(amt) || amt < 0) return json({ ok: false, error: 'Invalid amount.' }, 400);

          let nextBal = Number(u.balance);
          let nextDep = Number(u.total_deposit);
          let hasDep = Boolean(u.has_deposited);
          let delta = 0;

          if (mode === 'add') {
            delta = amt;
            nextBal = Number((nextBal + amt).toFixed(2));
            if (body.countAsDeposit && amt > 0) {
              hasDep = true;
              nextDep = Number((nextDep + amt).toFixed(2));
            }
          } else if (mode === 'deduct') {
            nextBal = Math.max(0, Number((nextBal - amt).toFixed(2)));
            delta = nextBal - Number(u.balance);
          } else {
            delta = Number((amt - nextBal).toFixed(2));
            nextBal = Number(amt.toFixed(2));
          }

          await supa
            .from('l7_users')
            .update({ balance: nextBal, total_deposit: nextDep, has_deposited: hasDep })
            .eq('id', u.id);

          const updatedTurnover =
            mode === 'add' && body.countAsDeposit && amt > 0
              ? await addRequiredTurnoverW(supa, u.id, amt, 1)
              : calcTurnover(await getTurnoverMap(supa), u.id);

          await supa.from('l7_transactions').insert({
            id: makeOrderNo('ADM'),
            user_id: u.id,
            type: delta >= 0 ? 'Bonus' : 'Withdraw',
            method: 'Admin Control',
            amount: Math.abs(Number(delta.toFixed(2))),
            status: 'Completed',
            note,
          });
          await bumpAdminTick(supa);
          return json({
            ok: true,
            user: toSafeUser(
              { ...u, balance: nextBal, total_deposit: nextDep, has_deposited: hasDep },
              updatedTurnover
            ),
          });
        }

        if (action === 'ban') {
          const banned = Boolean(body.banned);
          const reason = banned ? String(body.reason || 'Policy violation').slice(0, 180) : null;
          await supa.from('l7_users').update({ is_banned: banned, ban_reason: reason }).eq('id', u.id);
          return json({ ok: true, user: toSafeUser({ ...u, is_banned: banned, ban_reason: reason }) });
        }

        if (action === 'update') {
          const patch: Record<string, unknown> = {};
          if (typeof body.username === 'string' && body.username.trim()) patch.username = body.username.trim().slice(0, 40);
          if (typeof body.phone === 'string' && /^[0-9+]{8,15}$/.test(body.phone.trim())) patch.phone = body.phone.trim();
          if (body.vipLevel !== undefined) patch.vip_level = Math.max(0, Math.min(10, Math.floor(Number(body.vipLevel))));
          if (body.exp !== undefined) patch.exp = Math.max(0, Math.floor(Number(body.exp)));
          if (typeof body.hasDeposited === 'boolean') patch.has_deposited = body.hasDeposited;
          if (typeof body.newPassword === 'string' && body.newPassword.length >= 6) {
            patch.password_hash = await hashPassword(body.newPassword);
          }
          await supa.from('l7_users').update(patch).eq('id', u.id);
          return json({ ok: true });
        }

        if (action === 'impersonate') {
          const token = await signToken(env, { sub: u.id, role: 'user', impersonatedByAdmin: true }, 60 * 60 * 2);
          const [txRes, betRes] = await Promise.all([
            supa.from('l7_transactions').select('*').eq('user_id', u.id).order('created_at', { ascending: false }).limit(100),
            supa.from('l7_bets').select('*').eq('user_id', u.id).order('created_at', { ascending: false }).limit(100),
          ]);
          return json(
            {
              ok: true,
              user: toSafeUser(u),
              token,
              transactions: (txRes.data || []).map((t) => ({
                id: t.id,
                type: t.type,
                method: t.method,
                amount: Number(t.amount),
                status: t.status,
                timestamp: formatTs(t.created_at),
                note: t.note || '',
                remark: t.remark || extractAdminNote(t.note) || '',
              })),
              bets: (betRes.data || [])
                .filter((b) => !isExpiredWingoBetW(b))
                .map((b) => ({
                id: b.id,
                mode: b.mode,
                period: b.period,
                selection: b.selection,
                multiplier: Number(b.multiplier),
                amount: Number(b.amount),
                status: b.status,
                payout: Number(b.payout),
                timestamp: formatTs(b.created_at),
              })),
            },
            200,
            { 'Set-Cookie': buildCookieHeader('l7_user_session', token, 60 * 60 * 2, request) }
          );
        }
      }

      const txMatch = pathname.match(/^\/api\/admin\/transactions\/([^/]+)\/status$/);
      if (txMatch && request.method === 'POST') {
        const txId = txMatch[1];
        const status = String(body.status || '');
        if (!['Completed', 'Rejected', 'Pending'].includes(status)) {
          return json({ ok: false, error: 'Invalid status.' }, 400);
        }
        const adminNote = String(body.note ?? body.remark ?? '').trim().slice(0, 300);
        const { data: tx } = await supa.from('l7_transactions').select('*').eq('id', txId).maybeSingle();
        if (!tx) return json({ ok: false, error: 'Transaction not found.' }, 404);

        const nextNote = adminNote ? applyAdminNoteToNote(tx.note, adminNote) : tx.note;
        if (tx.status === status) {
          if (adminNote) {
            const upd = await supa
              .from('l7_transactions')
              .update({ note: nextNote, remark: adminNote })
              .eq('id', txId);
            if (upd.error) {
              await supa.from('l7_transactions').update({ note: nextNote }).eq('id', txId);
            }
            await bumpAdminTick(supa);
          }
          return json({ ok: true });
        }

        const patch: Record<string, unknown> = { status };
        if (adminNote) {
          patch.note = nextNote;
          patch.remark = adminNote;
        }
        let { data: lockedRow, error: lockErr } = await supa
          .from('l7_transactions')
          .update(patch)
          .eq('id', txId)
          .eq('status', tx.status)
          .select('id')
          .maybeSingle();
        if (lockErr && adminNote) {
          const fallback = await supa
            .from('l7_transactions')
            .update({ status, note: nextNote })
            .eq('id', txId)
            .eq('status', tx.status)
            .select('id')
            .maybeSingle();
          lockedRow = fallback.data;
        }
        if (!lockedRow) {
          return json({ ok: false, error: 'Transaction status already updated.' }, 409);
        }

        // Approve pending Deposit -> credit balance immediately, add 1x deposit amount turnover, and auto-credit First Deposit Bonus once
        if (tx.type === 'Deposit' && tx.status === 'Pending' && status === 'Completed') {
          const { data: owner } = await supa
            .from('l7_users')
            .select('balance, total_deposit, has_deposited')
            .eq('id', tx.user_id)
            .maybeSingle();
          if (owner) {
            const credited = Number((tx.received_amount !== null ? Number(tx.received_amount) : Number(tx.amount)).toFixed(2));
            const baseDeposit = Number(tx.amount);
            const isFirstDeposit = !owner.has_deposited && Number(owner.total_deposit || 0) <= 0;
            const fdbMap = isFirstDeposit ? await getFirstDepositBonusesMapW(supa) : {};
            const matchedTier =
              isFirstDeposit && !fdbMap[tx.user_id]
                ? matchFirstDepositTierW(baseDeposit)
                : null;

            await supa
              .from('l7_users')
              .update({
                balance: Number((Number(owner.balance) + credited + (matchedTier ? matchedTier.bonus : 0)).toFixed(2)),
                total_deposit: Number((Number(owner.total_deposit) + credited).toFixed(2)),
                has_deposited: true,
              })
              .eq('id', tx.user_id);
            await addRequiredTurnoverW(supa, tx.user_id, Math.max(baseDeposit, credited), 1);

            if (matchedTier) {
              fdbMap[tx.user_id] = {
                tier: matchedTier.min,
                bonus: matchedTier.bonus,
                depositAmount: Number(baseDeposit.toFixed(2)),
                claimedAt: new Date().toISOString(),
              };
              await setStateKey(supa, 'first_deposit_bonuses', fdbMap);
              await supa.from('l7_transactions').insert({
                id: makeOrderNo('FDB'),
                user_id: tx.user_id,
                type: 'Bonus',
                method: 'First Deposit Bonus',
                amount: matchedTier.bonus,
                status: 'Completed',
                note: `First deposit bonus (৳${matchedTier.min} deposit → +৳${matchedTier.bonus})`,
              });
            }
          }
        }

        if (tx.type === 'Withdraw' && tx.status === 'Pending' && status === 'Rejected') {
          const { data: owner } = await supa
            .from('l7_users')
            .select('balance, total_withdraw')
            .eq('id', tx.user_id)
            .maybeSingle();
          if (owner) {
            await supa
              .from('l7_users')
              .update({
                balance: Number((Number(owner.balance) + Number(tx.amount)).toFixed(2)),
                total_withdraw: Math.max(0, Number((Number(owner.total_withdraw) - Number(tx.amount)).toFixed(2))),
              })
              .eq('id', tx.user_id);
          }
        }
        await bumpAdminTick(supa);
        return json({ ok: true });
      }

      // ---- Admin Gift Code Management ----
      if (pathname === '/api/admin/gift-codes' && request.method === 'GET') {
        const giftState = await getStateKey<{ codes?: GiftCodeRecord[] }>(supa, 'gift_codes', { codes: [] });
        return json({ ok: true, giftCodes: Array.isArray(giftState.codes) ? giftState.codes : [] });
      }

      if (pathname === '/api/admin/gift-codes' && request.method === 'POST') {
        const amount = Number(body.amount);
        const maxUses = Math.max(1, Math.min(10_000, Math.floor(Number(body.maxUses || 1))));
        const rawMult = body.turnoverMultiplier;
        const turnoverMultiplier =
          rawMult !== undefined && rawMult !== '' && Number.isFinite(Number(rawMult))
            ? Math.max(0, Math.min(50, Number(Number(rawMult).toFixed(2))))
            : 15;
        const note = String(body.note || '').slice(0, 120);
        let code = String(body.code || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
        if (!Number.isFinite(amount) || amount <= 0 || amount > 1_000_000) {
          return json({ ok: false, error: 'Enter a valid gift code amount.' }, 400);
        }
        if (!code) {
          const bytes = new Uint8Array(4);
          crypto.getRandomValues(bytes);
          code = `L7${Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
        }
        const giftState = await getStateKey<{ codes?: GiftCodeRecord[] }>(supa, 'gift_codes', { codes: [] });
        const codes = Array.isArray(giftState.codes) ? giftState.codes : [];
        if (codes.some((g) => String(g.code).toUpperCase() === code)) {
          return json({ ok: false, error: 'That gift code already exists.' }, 409);
        }
        const record: GiftCodeRecord = {
          id: makeOrderNo('GC'),
          code,
          amount: Number(amount.toFixed(2)),
          maxUses,
          turnoverMultiplier,
          usedBy: [],
          active: true,
          note,
          createdAt: formatTs(),
        };
        codes.unshift(record);
        await setStateKey(supa, 'gift_codes', { codes });
        await bumpAdminTick(supa);
        return json({ ok: true, giftCode: record, giftCodes: codes });
      }

      const gcToggleMatch = pathname.match(/^\/api\/admin\/gift-codes\/([^/]+)\/toggle$/);
      if (gcToggleMatch && request.method === 'POST') {
        const giftState = await getStateKey<{ codes?: GiftCodeRecord[] }>(supa, 'gift_codes', { codes: [] });
        const codes = Array.isArray(giftState.codes) ? giftState.codes : [];
        const target = codes.find((g) => g.id === gcToggleMatch[1]);
        if (!target) return json({ ok: false, error: 'Gift code not found.' }, 404);
        target.active = !target.active;
        await setStateKey(supa, 'gift_codes', { codes });
        await bumpAdminTick(supa);
        return json({ ok: true, giftCodes: codes });
      }

      const gcDeleteMatch = pathname.match(/^\/api\/admin\/gift-codes\/([^/]+)$/);
      if (gcDeleteMatch && request.method === 'DELETE') {
        const giftState = await getStateKey<{ codes?: GiftCodeRecord[] }>(supa, 'gift_codes', { codes: [] });
        const codes = (Array.isArray(giftState.codes) ? giftState.codes : []).filter((g) => g.id !== gcDeleteMatch[1]);
        await setStateKey(supa, 'gift_codes', { codes });
        await bumpAdminTick(supa);
        return json({ ok: true, giftCodes: codes });
      }

      // ---- Admin Reset All Registered Users (keeps site settings, banners, admin auth & gift codes) ----
      if (pathname === '/api/admin/users/reset-all' && request.method === 'POST') {
        const confirm = String(body.confirm || '').trim();
        if (confirm !== 'DELETE_ALL_USERS') {
          return json({ ok: false, error: 'Confirmation phrase DELETE_ALL_USERS is required.' }, 400);
        }
        const { count } = await supa
          .from('l7_users')
          .select('id', { count: 'exact', head: true });
        await supa.from('l7_bets').delete().neq('id', '__none__');
        await supa.from('l7_transactions').delete().neq('id', '__none__');
        await supa.from('l7_users').delete().neq('id', '__none__');
        const giftState = await getStateKey<{ codes?: GiftCodeRecord[] }>(supa, 'gift_codes', { codes: [] });
        const resetCodes = (Array.isArray(giftState.codes) ? giftState.codes : []).map((g) => ({
          ...g,
          usedBy: [],
        }));
        await Promise.all([
          setStateKey(supa, 'user_turnover', {}),
          setStateKey(supa, 'bank_cards', {}),
          setStateKey(supa, 'vip_claims', {}),
          setStateKey(supa, 'first_deposit_bonuses', {}),
          setStateKey(supa, 'agency_commission_state', createEmptyLedgerState()),
          setStateKey(supa, 'ip_registry', {}),
          setStateKey(supa, 'active_stakes', {}),
          setStateKey(supa, 'gift_codes', { codes: resetCodes }),
          bumpAdminTick(supa),
        ]);
        return json({ ok: true, deletedCount: Number(count || 0) });
      }
    }

    return json({ ok: false, error: 'Not found' }, 404);
  },
};
