import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import express, { Request, Response, NextFunction } from 'express';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { createServer as createViteServer } from 'vite';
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

dotenv.config();

// =====================================================================
// Types
// =====================================================================
type WinGoMode = '30s' | '1m' | '3m' | '5m';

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

interface StoredUser {
  id: string;
  username: string;
  phone: string;
  passwordHash: string;
  vipLevel: number;
  exp: number;
  inviteCode: string;
  referredBy: string | null;
  balance: number;
  totalDeposit: number;
  totalWithdraw: number;
  hasDeposited: boolean;
  isBanned: boolean;
  banReason: string | null;
  lastLoginAt: string | null;
  createdAt: string;
}

interface StoredTransaction {
  id: string;
  userId: string;
  type: 'Deposit' | 'Withdraw' | 'Game Play' | 'Game Win' | 'Bonus';
  method: string;
  channel?: string;
  amount: number;
  receivedAmount?: number;
  status: string;
  timestamp: string;
  note: string;
  remark?: string;
}

interface StoredBet {
  id: string;
  userId: string;
  mode: WinGoMode;
  period: string;
  selection: string;
  multiplier: number;
  amount: number;
  status: 'Pending' | 'Won' | 'Lost';
  payout: number;
  timestamp: string;
}

interface WinGoDrawRecord {
  period: string;
  mode: WinGoMode;
  number: number;
  size: 'Big' | 'Small';
  colors: ('green' | 'red' | 'violet')[];
  timestamp: string;
  isManipulated: boolean;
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

function matchFirstDepositTier(amount: number): { min: number; bonus: number } | null {
  for (const tier of FIRST_DEPOSIT_BONUS_TIERS) {
    if (amount >= tier.min) return tier;
  }
  return null;
}

function maskWalletNumber(num: string): string {
  const digits = num.replace(/\D/g, '');
  if (digits.length < 7) return digits;
  return `${digits.slice(0, 3)}****${digits.slice(-3)}`;
}

interface StoreSnapshot {
  adminPasswordHash: string | null;
  site: SiteSettings;
  wingoOverrides: Partial<Record<WinGoMode, WinGoOverrideEntry>>;
  lotteryOverrides: LotteryOverridesMap;
  wingoResults: Record<string, WinGoDrawRecord>; // key = `${mode}:${period}`
  crashControl: CrashAdminControl;
  giftCodes: GiftCodeRecord[];
  userTurnover: Record<string, UserTurnoverEntry>;
  bankCards: Record<string, BankCardEntry[]>;
  vipClaims: Record<string, VipClaimsMap>;
  firstDepositBonuses: Record<string, FirstDepositBonusRecord>;
  agencyCommission: AgencyCommissionState;
  ipRegistry: Record<string, IpRegistryEntry>;
  activeStakes: Record<string, ActiveStakeEntry>;
  users: StoredUser[];
  transactions: StoredTransaction[];
  bets: StoredBet[];
}

// =====================================================================
// Configuration & Secrets (server-side only)
// =====================================================================
const PORT = Number(process.env.PORT || 3000);
const SUPABASE_URL = (process.env.SUPABASE_URL || '').trim();
const SUPABASE_ANON_KEY = (process.env.SUPABASE_ANON_KEY || '').trim();
const SUPABASE_SERVICE_ROLE_KEY = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
const ADMIN_PASSCODE_ENV = (process.env.ADMIN_PASSCODE || '').trim();
const SESSION_SECRET =
  (process.env.SESSION_SECRET || '').trim() ||
  (SUPABASE_SERVICE_ROLE_KEY || ADMIN_PASSCODE_ENV
    ? crypto
        .createHash('sha256')
        .update(`l7_session_v1:${SUPABASE_SERVICE_ROLE_KEY || ADMIN_PASSCODE_ENV}`)
        .digest('hex')
    : crypto.randomBytes(32).toString('hex'));

const HAS_SUPABASE = Boolean(SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY);
const supabaseAdmin: SupabaseClient | null = HAS_SUPABASE
  ? createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
  : null;

const DATA_DIR = path.resolve(process.cwd(), '.data');
const STORE_PATH = path.resolve(DATA_DIR, 'l7-store.json');

const ALL_MODES: WinGoMode[] = ['30s', '1m', '3m', '5m'];

// =====================================================================
// Security Helpers
// =====================================================================
function hashPassword(plain: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plain, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(plain: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  try {
    const derived = crypto.scryptSync(plain, salt, 64);
    const expected = Buffer.from(keyHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function verifyPlainSecret(input: string, expected: string): boolean {
  const a = crypto.createHash('sha256').update(input).digest();
  const b = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

function sanitizeSafeUrl(raw: string, fallback = '/'): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return fallback;
  if (trimmed.startsWith('/')) {
    // Reject protocol-relative //evil.com
    if (trimmed.startsWith('//')) return fallback;
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return fallback;
  } catch {
    return fallback;
  }
}

function getClientIp(req: Request): string {
  const cfIp = req.headers['cf-connecting-ip'];
  if (typeof cfIp === 'string' && cfIp.trim()) return cfIp.trim().slice(0, 64);
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) {
    const first = xff.split(',')[0].trim();
    if (first) return first.slice(0, 64);
  }
  const sock = req.socket?.remoteAddress || '';
  return String(sock || 'unknown').slice(0, 64);
}

function isLoopbackIp(ip: string): boolean {
  const clean = ip.toLowerCase();
  return (
    clean === '127.0.0.1' ||
    clean === '::1' ||
    clean === '::ffff:127.0.0.1' ||
    clean === 'localhost' ||
    clean === 'unknown'
  );
}

function getDeviceId(req: Request): string {
  const raw = req.headers['x-device-id'];
  if (typeof raw !== 'string') return '';
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  return cleaned.length >= 6 ? cleaned : '';
}

// Sliding-window in-memory rate limiter
const rateBuckets = new Map<string, number[]>();
function checkRateLimit(ip: string, bucket: string, maxRequests: number, windowMs: number): boolean {
  const key = `${bucket}:${ip}`;
  const now = Date.now();
  const prev = (rateBuckets.get(key) || []).filter((t) => now - t < windowMs);
  if (prev.length >= maxRequests) {
    rateBuckets.set(key, prev);
    return false;
  }
  prev.push(now);
  rateBuckets.set(key, prev);
  if (rateBuckets.size > 5000) {
    for (const [k, arr] of rateBuckets.entries()) {
      const kept = arr.filter((t) => now - t < windowMs);
      if (kept.length === 0) rateBuckets.delete(k);
    }
  }
  return true;
}

function getTurnover(userId: string): { required: number; completed: number; remaining: number } {
  const entry = store.userTurnover?.[userId] || { required: 0, completed: 0 };
  const required = Number(Number(entry.required || 0).toFixed(2));
  const completed = Number(Number(entry.completed || 0).toFixed(2));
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

function addRequiredTurnover(userId: string, baseAmount: number, multiplier = 1) {
  if (!store.userTurnover) store.userTurnover = {};
  const prev = store.userTurnover[userId] || { required: 0, completed: 0 };
  const safeMult = Number.isFinite(multiplier) && multiplier >= 0 ? multiplier : 1;
  const prevReq = Number(prev.required || 0);
  const prevComp = Number(prev.completed || 0);
  const baseRequired = Math.max(prevReq, prevComp);
  store.userTurnover[userId] = {
    required: Number((baseRequired + baseAmount * safeMult).toFixed(2)),
    completed: Number(prevComp.toFixed(2)),
  };
  void syncPlatformKeyToSupabase('user_turnover', store.userTurnover);
}

function addCompletedTurnover(userId: string, betAmount: number) {
  if (!store.userTurnover) store.userTurnover = {};
  const prev = store.userTurnover[userId] || { required: 0, completed: 0 };
  store.userTurnover[userId] = {
    required: Number(prev.required.toFixed(2)),
    completed: Math.max(0, Number((prev.completed + betAmount).toFixed(2))),
  };
  void syncPlatformKeyToSupabase('user_turnover', store.userTurnover);
}

function getBankCards(userId: string): BankCardEntry[] {
  if (!store.bankCards) store.bankCards = {};
  return Array.isArray(store.bankCards[userId]) ? store.bankCards[userId] : [];
}

function getVipClaims(userId: string): VipClaimsMap {
  if (!store.vipClaims) store.vipClaims = {};
  return store.vipClaims[userId] || {};
}

function getFirstDepositBonus(userId: string): FirstDepositBonusRecord | null {
  if (!store.firstDepositBonuses) store.firstDepositBonuses = {};
  return store.firstDepositBonuses[userId] || null;
}

function toSafeUser(u: StoredUser) {
  const t = getTurnover(u.id);
  return {
    id: u.id,
    username: u.username,
    phone: u.phone,
    vipLevel: u.vipLevel,
    exp: u.exp,
    inviteCode: u.inviteCode,
    referredBy: u.referredBy,
    balance: Number(u.balance.toFixed(2)),
    totalDeposit: Number(u.totalDeposit.toFixed(2)),
    totalWithdraw: Number(u.totalWithdraw.toFixed(2)),
    hasDeposited: u.hasDeposited,
    isBanned: u.isBanned,
    banReason: u.banReason,
    lastLoginAt: u.lastLoginAt,
    createdAt: u.createdAt,
    requiredTurnover: t.required,
    completedTurnover: t.completed,
    remainingTurnover: t.remaining,
    bankCards: getBankCards(u.id),
    vipClaims: getVipClaims(u.id),
    firstDepositBonus: getFirstDepositBonus(u.id),
  };
}

function formatNowTs(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(
    now.getHours()
  )}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
}

function makeOrderNo(prefix: string): string {
  return `${prefix}${Date.now()}${crypto.randomInt(100, 999)}`;
}

// =====================================================================
// Token Sessions (HMAC-signed + in-memory revocation)
// =====================================================================
interface SessionPayload {
  sub: string;
  role: 'user' | 'admin';
  impersonatedByAdmin?: boolean;
  exp: number;
}

const revokedTokens = new Set<string>();

function signToken(payload: Omit<SessionPayload, 'exp'>, ttlSeconds = 60 * 60 * 24 * 7): string {
  const full: SessionPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const body = Buffer.from(JSON.stringify(full)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  return `${body}.${sig}`;
}

function verifyToken(token: string | undefined | null): SessionPayload | null {
  if (!token || revokedTokens.has(token)) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function parseCookies(req: Request): Record<string, string> {
  const header = req.headers.cookie || '';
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
  const auth = req.headers.authorization;
  if (auth && auth.startsWith('Bearer ')) {
    const tok = auth.slice(7).trim();
    if (tok) return tok;
  }
  return null;
}

function setSessionCookie(res: Response, name: string, value: string, maxAgeSec: number, req: Request) {
  const isSecure = req.secure || req.headers['x-forwarded-proto'] === 'https';
  if (isSecure) {
    res.setHeader(
      'Set-Cookie',
      [
        ...getExistingSetCookies(res),
        `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${maxAgeSec}; HttpOnly; Secure; SameSite=None; Partitioned`,
      ]
    );
  } else {
    res.setHeader(
      'Set-Cookie',
      [
        ...getExistingSetCookies(res),
        `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${maxAgeSec}; HttpOnly; SameSite=Lax`,
      ]
    );
  }
}

function clearSessionCookie(res: Response, name: string, req: Request) {
  setSessionCookie(res, name, '', 0, req);
}

function getExistingSetCookies(res: Response): string[] {
  const current = res.getHeader('Set-Cookie');
  if (!current) return [];
  return Array.isArray(current) ? current.map(String) : [String(current)];
}

function getUserFromRequest(req: Request): { session: SessionPayload; token: string; user: StoredUser } | null {
  const cookies = parseCookies(req);
  const bearer = extractBearer(req);
  const token = bearer || cookies.l7_user_session || null;
  const session = verifyToken(token);
  if (!session || session.role !== 'user' || !token) return null;
  const user = store.users.find((u) => u.id === session.sub);
  if (!user) return null;
  return { session, token, user };
}

function getAdminFromRequest(req: Request): { session: SessionPayload; token: string } | null {
  const cookies = parseCookies(req);
  const bearer = extractBearer(req);
  const token = bearer || cookies.l7_admin_session || null;
  const session = verifyToken(token);
  if (!session || session.role !== 'admin' || !token) return null;
  return { session, token };
}

// CSRF guard for cookie-authenticated mutations
function verifyCsrf(req: Request): boolean {
  if (extractBearer(req)) return true; // Bearer tokens aren't sent automatically by browsers
  const xrw = req.headers['x-requested-with'];
  if (xrw === 'L7Client') return true;
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] || req.headers.host || '') as string;
  if (!origin) return true;
  try {
    const o = new URL(origin);
    return o.host === host.split(',')[0].trim();
  } catch {
    return false;
  }
}

// =====================================================================
// Default State & Persistence (Local JSON + Optional Supabase Mirror)
// =====================================================================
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

function createInitialStore(): StoreSnapshot {
  return {
    adminPasswordHash: null,
    site: createDefaultSite(),
    wingoOverrides: {},
    lotteryOverrides: {},
    wingoResults: {},
    crashControl: {
      nextCrashPoint: null,
      hardMode: true,
      updatedAt: new Date().toISOString(),
    },
    giftCodes: [],
    userTurnover: {},
    bankCards: {},
    vipClaims: {},
    firstDepositBonuses: {},
    agencyCommission: createEmptyLedgerState(),
    ipRegistry: {},
    activeStakes: {},
    users: [],
    transactions: [],
    bets: [],
  };
}

let store: StoreSnapshot = createInitialStore();
let saveTimer: NodeJS.Timeout | null = null;

function loadLocalStore() {
  try {
    if (fs.existsSync(STORE_PATH)) {
      const raw = fs.readFileSync(STORE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as Partial<StoreSnapshot>;
      store = {
        ...createInitialStore(),
        ...parsed,
        site: {
          ...createDefaultSite(),
          ...(parsed.site || {}),
        },
      };
    }
  } catch (err) {
    console.warn('Warning: could not read local store, starting fresh:', err);
  }
}

function scheduleLocalSave() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      fs.writeFileSync(STORE_PATH, JSON.stringify(store, null, 2), 'utf8');
    } catch (err) {
      console.warn('Warning: could not write local store:', err);
    }
  }, 150);
}

// Mirror to Supabase if keys are configured
async function hydrateFromSupabase() {
  if (!supabaseAdmin) return;
  try {
    const [stateRes, usersRes, txRes, betsRes, resRes] = await Promise.all([
      supabaseAdmin.from('l7_platform_state').select('key, value'),
      supabaseAdmin.from('l7_users').select('*').order('created_at', { ascending: false }),
      supabaseAdmin.from('l7_transactions').select('*').order('created_at', { ascending: false }).limit(500),
      supabaseAdmin.from('l7_bets').select('*').order('created_at', { ascending: false }).limit(500),
      supabaseAdmin.from('l7_wingo_results').select('*').order('created_at', { ascending: false }).limit(240),
    ]);

    if (stateRes.data) {
      for (const row of stateRes.data) {
        if (row.key === 'site_settings' && row.value) {
          store.site = { ...createDefaultSite(), ...(row.value as Partial<SiteSettings>) };
        } else if (row.key === 'wingo_overrides' && row.value) {
          store.wingoOverrides = row.value as Partial<Record<WinGoMode, WinGoOverrideEntry>>;
        } else if (row.key === 'lottery_overrides' && row.value) {
          store.lotteryOverrides = row.value as LotteryOverridesMap;
        } else if (row.key === 'ip_registry' && row.value) {
          store.ipRegistry = row.value as Record<string, IpRegistryEntry>;
        } else if (row.key === 'active_stakes' && row.value) {
          store.activeStakes = row.value as Record<string, ActiveStakeEntry>;
        } else if (row.key === 'crash_control' && row.value) {
          store.crashControl = row.value as CrashAdminControl;
        } else if (row.key === 'gift_codes' && row.value) {
          const val = row.value as { codes?: GiftCodeRecord[] };
          store.giftCodes = Array.isArray(val.codes) ? val.codes : [];
        } else if (row.key === 'user_turnover' && row.value) {
          store.userTurnover = row.value as Record<string, UserTurnoverEntry>;
        } else if (row.key === 'bank_cards' && row.value) {
          store.bankCards = row.value as Record<string, BankCardEntry[]>;
        } else if (row.key === 'vip_claims' && row.value) {
          store.vipClaims = row.value as Record<string, VipClaimsMap>;
        } else if (row.key === 'first_deposit_bonuses' && row.value) {
          store.firstDepositBonuses = row.value as Record<string, FirstDepositBonusRecord>;
        } else if (row.key === 'agency_commission_state' && row.value) {
          store.agencyCommission = row.value as AgencyCommissionState;
        } else if (row.key === 'admin_auth' && row.value && typeof (row.value as { hash?: string }).hash === 'string') {
          store.adminPasswordHash = (row.value as { hash: string }).hash;
        }
      }
    }

    if (usersRes.data) {
      store.users = usersRes.data.map((u: Record<string, unknown>) => ({
        id: String(u.id),
        username: String(u.username),
        phone: String(u.phone),
        passwordHash: String(u.password_hash),
        vipLevel: Number(u.vip_level ?? 1),
        exp: Number(u.exp ?? 0),
        inviteCode: String(u.invite_code),
        referredBy: u.referred_by ? String(u.referred_by) : null,
        balance: Number(u.balance ?? 0),
        totalDeposit: Number(u.total_deposit ?? 0),
        totalWithdraw: Number(u.total_withdraw ?? 0),
        hasDeposited: Boolean(u.has_deposited),
        isBanned: Boolean(u.is_banned),
        banReason: u.ban_reason ? String(u.ban_reason) : null,
        lastLoginAt: u.last_login_at ? String(u.last_login_at) : null,
        createdAt: String(u.created_at || new Date().toISOString()),
      }));
    }

    if (txRes.data) {
      store.transactions = txRes.data.map((t: Record<string, unknown>) => ({
        id: String(t.id),
        userId: String(t.user_id),
        type: String(t.type) as StoredTransaction['type'],
        method: String(t.method),
        channel: t.channel ? String(t.channel) : undefined,
        amount: Number(t.amount ?? 0),
        receivedAmount: t.received_amount !== null && t.received_amount !== undefined ? Number(t.received_amount) : undefined,
        status: String(t.status || 'Completed'),
        timestamp: String(t.created_at || formatNowTs()),
        note: String(t.note || ''),
        remark: t.remark ? String(t.remark) : extractAdminNote(String(t.note || '')) || undefined,
      }));
    }

    if (betsRes.data) {
      store.bets = betsRes.data.map((b: Record<string, unknown>) => ({
        id: String(b.id),
        userId: String(b.user_id),
        mode: String(b.mode) as WinGoMode,
        period: String(b.period),
        selection: String(b.selection),
        multiplier: Number(b.multiplier ?? 1),
        amount: Number(b.amount ?? 0),
        status: String(b.status) as StoredBet['status'],
        payout: Number(b.payout ?? 0),
        timestamp: String(b.created_at || formatNowTs()),
      }));
    }

    if (resRes.data) {
      for (const r of resRes.data as Record<string, unknown>[]) {
        const key = `${String(r.mode)}:${String(r.period)}`;
        store.wingoResults[key] = {
          period: String(r.period),
          mode: String(r.mode) as WinGoMode,
          number: Number(r.number),
          size: String(r.size) as 'Big' | 'Small',
          colors: (r.colors as ('green' | 'red' | 'violet')[]) || getColorsForNumber(Number(r.number)),
          timestamp: String(r.created_at || new Date().toLocaleTimeString()),
          isManipulated: Boolean(r.is_manipulated),
        };
      }
    }

    scheduleLocalSave();
  } catch (err) {
    console.warn('Supabase hydration skipped/failed (run supabase_schema.sql first):', err);
  }
}

async function syncPlatformKeyToSupabase(key: string, value: unknown) {
  if (!supabaseAdmin) return;
  try {
    await supabaseAdmin.from('l7_platform_state').upsert({
      key,
      value,
      updated_at: new Date().toISOString(),
    });
  } catch (err) {
    console.warn(`Supabase sync failed for state key "${key}":`, err);
  }
}

async function syncUserToSupabase(u: StoredUser) {
  if (!supabaseAdmin) return;
  try {
    await supabaseAdmin.from('l7_users').upsert({
      id: u.id,
      username: u.username,
      phone: u.phone,
      password_hash: u.passwordHash,
      vip_level: u.vipLevel,
      exp: u.exp,
      invite_code: u.inviteCode,
      referred_by: u.referredBy,
      balance: u.balance,
      total_deposit: u.totalDeposit,
      total_withdraw: u.totalWithdraw,
      has_deposited: u.hasDeposited,
      is_banned: u.isBanned,
      ban_reason: u.banReason,
      last_login_at: u.lastLoginAt,
      created_at: u.createdAt,
    });
  } catch (err) {
    console.warn('Supabase user sync failed:', err);
  }
}

async function syncTxToSupabase(tx: StoredTransaction) {
  if (!supabaseAdmin) return;
  try {
    await supabaseAdmin.from('l7_transactions').upsert({
      id: tx.id,
      user_id: tx.userId,
      type: tx.type,
      method: tx.method,
      channel: tx.channel || null,
      amount: tx.amount,
      received_amount: tx.receivedAmount ?? null,
      status: tx.status,
      note: tx.note,
      remark: tx.remark || null,
    });
  } catch (err) {
    console.warn('Supabase tx sync failed:', err);
  }
}

async function syncBetToSupabase(bet: StoredBet) {
  if (!supabaseAdmin) return;
  try {
    await supabaseAdmin.from('l7_bets').upsert({
      id: bet.id,
      user_id: bet.userId,
      mode: bet.mode,
      period: bet.period,
      selection: bet.selection,
      multiplier: bet.multiplier,
      amount: bet.amount,
      status: bet.status,
      payout: bet.payout,
    });
  } catch (err) {
    console.warn('Supabase bet sync failed:', err);
  }
}

async function syncWingoResultToSupabase(draw: WinGoDrawRecord) {
  if (!supabaseAdmin) return;
  try {
    await supabaseAdmin.from('l7_wingo_results').upsert({
      mode: draw.mode,
      period: draw.period,
      number: draw.number,
      size: draw.size,
      colors: draw.colors,
      is_manipulated: draw.isManipulated,
    });
  } catch (err) {
    console.warn('Supabase wingo result sync failed:', err);
  }
}

// =====================================================================
// WinGo Authoritative Resolution
// =====================================================================
function getColorsForNumber(num: number): ('green' | 'red' | 'violet')[] {
  if (num === 0) return ['red', 'violet'];
  if (num === 5) return ['green', 'violet'];
  if ([1, 3, 7, 9].includes(num)) return ['green'];
  return ['red'];
}

function getSizeForNumber(num: number): 'Big' | 'Small' {
  return num >= 5 ? 'Big' : 'Small';
}

function evaluateSelectionWin(selection: string, result: WinGoDrawRecord): number {
  if (selection === 'Green') {
    if (result.number === 5) return 1.5;
    if (result.colors.includes('green')) return 2;
    return 0;
  }
  if (selection === 'Red') {
    if (result.number === 0) return 1.5;
    if (result.colors.includes('red')) return 2;
    return 0;
  }
  if (selection === 'Violet') {
    return result.colors.includes('violet') ? 4.5 : 0;
  }
  if (selection === 'Big') return result.size === 'Big' ? 2 : 0;
  if (selection === 'Small') return result.size === 'Small' ? 2 : 0;
  const n = Number(selection);
  if (!Number.isNaN(n) && n === result.number) return 9;
  return 0;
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

function chooseHardMarketNumber(pendingBets: StoredBet[]): number {
  if (pendingBets.length === 0) {
    return crypto.randomInt(0, 10);
  }
  const totalStake = pendingBets.reduce((sum, b) => sum + Number(b.amount || 0), 0);
  const scored: { num: number; payout: number }[] = [];

  for (let n = 0; n <= 9; n++) {
    const candidate: WinGoDrawRecord = {
      period: '',
      mode: '30s',
      number: n,
      size: getSizeForNumber(n),
      colors: getColorsForNumber(n),
      timestamp: '',
      isManipulated: false,
    };
    let payout = 0;
    for (const bet of pendingBets) {
      const mult = evaluateSelectionWin(bet.selection, candidate);
      if (mult > 0) payout += calculateWinGoNetPayout(Number(bet.amount), mult);
    }
    scored.push({ num: n, payout: Number(payout.toFixed(2)) });
  }

  const minPayout = Math.min(...scored.map((s) => s.payout));
  const lowestGroup = scored.filter((s) => s.payout === minPayout);

  // 88% strict lowest-payout (DKWin / AmarClub / HGNice hard market),
  // 12% controlled tease strictly <= 1.15x totalStake (blocks 9x hits & big profits).
  if (crypto.randomInt(0, 100) >= 88) {
    const controlledGroup = scored.filter((s) => s.payout <= totalStake * 1.15);
    if (controlledGroup.length > 0) {
      return controlledGroup[crypto.randomInt(0, controlledGroup.length)].num;
    }
  }
  return lowestGroup[crypto.randomInt(0, lowestGroup.length)].num;
}

function getModeDurationMs(mode: string): number {
  if (mode === '30s') return 30_000;
  if (mode === '1m') return 60_000;
  if (mode === '3m') return 180_000;
  if (mode === '5m') return 300_000;
  if (mode === '10m') return 600_000;
  return 60_000;
}

function parseBetTimestampMs(ts: string | null | undefined): number {
  if (!ts) return NaN;
  const raw = String(ts).trim();
  let isoLike = raw.includes('T') ? raw : raw.replace(' ', 'T');
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(isoLike)) {
    isoLike += 'Z';
  }
  return Date.parse(isoLike);
}

function isBetRoundEnded(mode: string, timestamp: string | null | undefined, nowMs = Date.now()): boolean {
  const createdMs = parseBetTimestampMs(timestamp);
  if (!Number.isFinite(createdMs)) return false;
  const durMs = getModeDurationMs(mode);
  const roundEndMs = Math.floor(createdMs / durMs) * durMs + durMs;
  return nowMs >= roundEndMs;
}

function parseLotteryGamePrefix(selection: string): LotteryGameType | null {
  const up = String(selection || '').toUpperCase();
  if (up.startsWith('K3:')) return 'k3';
  if (up.startsWith('5D:')) return '5d';
  if (up.startsWith('TRX:')) return 'trx';
  return null;
}

function settlePendingWinGoBetsForDraw(mode: WinGoMode, period: string, draw: WinGoDrawRecord): Set<string> {
  const affectedUserIds = new Set<string>();
  for (const bet of store.bets) {
    if (bet.status !== 'Pending') continue;
    if (parseLotteryGamePrefix(bet.selection)) continue;
    if (bet.mode === mode && bet.period === period) {
      const mult = evaluateSelectionWin(bet.selection, draw);
      const fee = calculateWinGoWinFee(bet.amount, mult);
      const payout = calculateWinGoNetPayout(bet.amount, mult);
      bet.status = payout > 0 ? 'Won' : 'Lost';
      bet.payout = payout;
      void syncBetToSupabase(bet);

      const user = store.users.find((u) => u.id === bet.userId);
      if (user && payout > 0) {
        user.balance = Number((user.balance + payout).toFixed(2));
        const tx: StoredTransaction = {
          id: makeOrderNo('WIN'),
          userId: user.id,
          type: 'Game Win',
          method: `WinGo ${mode}`,
          amount: payout,
          status: 'Completed',
          timestamp: formatNowTs(),
          note: `WinGo ${mode} payout for period ${period} (Result #${draw.number}, 2% charge: -৳${fee.toFixed(2)})`,
        };
        store.transactions.unshift(tx);
        void syncUserToSupabase(user);
        void syncTxToSupabase(tx);
      }
      if (user) affectedUserIds.add(user.id);
    }
  }
  return affectedUserIds;
}

function resolveAuthoritativeDraw(mode: WinGoMode, period: string): WinGoDrawRecord {
  const key = `${mode}:${period}`;
  const existing = store.wingoResults[key];
  if (existing) {
    // Always settle any pending bets that arrived right around draw close
    const lateAffected = settlePendingWinGoBetsForDraw(mode, period, existing);
    if (lateAffected.size > 0) {
      scheduleLocalSave();
      void syncPlatformKeyToSupabase('admin_tick', { at: Date.now() });
      for (const uid of lateAffected) {
        const u = store.users.find((x) => x.id === uid);
        if (u) broadcastUserUpdate(u);
      }
      broadcastAdminRefresh();
    }
    return existing;
  }

  const override = store.wingoOverrides[mode];
  let chosenNumber: number;
  let isManipulated = false;

  const overrideMatches =
    Boolean(override) &&
    (override!.period ? override!.period === period : period >= getServerDhakaPeriodId(mode, -1));

  if (override && overrideMatches) {
    chosenNumber = Math.max(0, Math.min(9, Math.floor(override.number)));
    isManipulated = true;
    // Clear one-shot override once consumed by its exact target period
    delete store.wingoOverrides[mode];
    void syncPlatformKeyToSupabase('wingo_overrides', store.wingoOverrides);
  } else {
    // Drop expired override whose target period already passed without matching
    if (override && override.period && override.period < period) {
      delete store.wingoOverrides[mode];
      void syncPlatformKeyToSupabase('wingo_overrides', store.wingoOverrides);
    }
    const pendingForPeriod = store.bets.filter(
      (b) => !parseLotteryGamePrefix(b.selection) && b.mode === mode && b.period === period && b.status === 'Pending'
    );
    chosenNumber = chooseHardMarketNumber(pendingForPeriod);
  }

  const draw: WinGoDrawRecord = {
    period,
    mode,
    number: chosenNumber,
    size: getSizeForNumber(chosenNumber),
    colors: getColorsForNumber(chosenNumber),
    timestamp: new Date().toLocaleTimeString(),
    isManipulated,
  };

  store.wingoResults[key] = draw;
  // Prune old entries beyond ~400 draws
  const keys = Object.keys(store.wingoResults);
  if (keys.length > 420) {
    for (const oldKey of keys.slice(0, keys.length - 400)) {
      delete store.wingoResults[oldKey];
    }
  }

  // Settle ALL users' pending bets for this exact mode+period atomically!
  const affectedUserIds = settlePendingWinGoBetsForDraw(mode, period, draw);

  scheduleLocalSave();
  void syncWingoResultToSupabase(draw);
  if (affectedUserIds.size > 0) {
    void syncPlatformKeyToSupabase('admin_tick', { at: Date.now() });
  }

  broadcastEvent('wingo_result', {
    mode,
    period,
    result: {
      period: draw.period,
      number: draw.number,
      size: draw.size,
      colors: draw.colors,
      timestamp: draw.timestamp,
    },
  });

  for (const uid of affectedUserIds) {
    const u = store.users.find((x) => x.id === uid);
    if (u) broadcastUserUpdate(u);
  }
  broadcastAdminRefresh();

  return draw;
}

const SERVER_DHAKA_OFFSET_MS = 6 * 3600 * 1000;
const SERVER_MODE_DURATION_SEC: Record<WinGoMode, number> = {
  '30s': 30,
  '1m': 60,
  '3m': 180,
  '5m': 300,
};

function getServerDhakaPeriodId(mode: WinGoMode, offset = 0): string {
  const duration = SERVER_MODE_DURATION_SEC[mode] || 30;
  const durationMs = duration * 1000;
  const baseSlotStartMs =
    Math.floor((Date.now() + SERVER_DHAKA_OFFSET_MS) / durationMs) * durationMs;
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

function getRecentResultsByMode(): Record<WinGoMode, WinGoDrawRecord[]> {
  const out: Record<WinGoMode, WinGoDrawRecord[]> = {
    '30s': [],
    '1m': [],
    '3m': [],
    '5m': [],
  };
  const maxCompleted: Record<WinGoMode, string> = {
    '30s': getServerDhakaPeriodId('30s', -1),
    '1m': getServerDhakaPeriodId('1m', -1),
    '3m': getServerDhakaPeriodId('3m', -1),
    '5m': getServerDhakaPeriodId('5m', -1),
  };
  const all = Object.values(store.wingoResults).sort((a, b) =>
    b.period.localeCompare(a.period)
  );
  for (const r of all) {
    if (out[r.mode] && out[r.mode].length < 50 && r.period <= maxCompleted[r.mode]) {
      out[r.mode].push(r);
    }
  }
  return out;
}

// =====================================================================
// Real-Time Server-Sent Events (SSE) Hub
// =====================================================================
interface SseClient {
  id: string;
  res: Response;
  userId: string | null;
  isAdmin: boolean;
}

const sseClients = new Map<string, SseClient>();

function sendSse(client: SseClient, event: string, data: unknown) {
  try {
    client.res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  } catch {
    sseClients.delete(client.id);
  }
}

function broadcastEvent(event: string, data: unknown) {
  for (const client of sseClients.values()) {
    sendSse(client, event, data);
  }
}

function broadcastUserUpdate(user: StoredUser) {
  const safe = toSafeUser(user);
  for (const client of sseClients.values()) {
    if (client.userId === user.id || client.isAdmin) {
      sendSse(client, 'user_updated', { user: safe });
    }
  }
}

function notifyUplines(startUser: StoredUser, maxDepth = 6) {
  const visited = new Set<string>([startUser.id]);
  let current: StoredUser | undefined = startUser;
  for (let depth = 1; depth <= maxDepth && current?.referredBy; depth++) {
    const refUpper: string = current.referredBy.trim().toUpperCase();
    const rawRef: string = current.referredBy.trim();
    const parent: StoredUser | undefined = store.users.find(
      (u) => u.inviteCode.toUpperCase() === refUpper || u.id === rawRef
    );
    if (!parent || visited.has(parent.id)) break;
    visited.add(parent.id);
    broadcastUserUpdate(parent);
    current = parent;
  }
}

function broadcastAdminRefresh() {
  for (const client of sseClients.values()) {
    if (client.isAdmin) {
      sendSse(client, 'admin_refresh', { ts: Date.now() });
    }
  }
}

function resolvePublicBanners(banners: SiteSettings['banners'] | undefined): SiteSettings['banners'] {
  const defaults = createDefaultSite().banners;
  if (!Array.isArray(banners) || banners.length === 0) return defaults;
  const legacyOnly = banners.every(
    (b) =>
      b.src.includes('/assets/banners/home_video_banner.png') ||
      b.src.includes('IMG-20261216-WA0024_4a6a2808.jpg')
  );
  return legacyOnly ? defaults : banners;
}

function resolvePublicDepositNumbers(
  depositNumbers: SiteSettings['depositNumbers'] | undefined
): DepositNumberItem[] {
  if (Array.isArray(depositNumbers)) return depositNumbers;
  return createDefaultSite().depositNumbers || [];
}

function buildPublicPayload() {
  return {
    site: {
      ...store.site,
      banners: resolvePublicBanners(store.site.banners),
      depositNumbers: resolvePublicDepositNumbers(store.site.depositNumbers),
    },
    wingoOverridesActive: {
      '30s': false,
      '1m': false,
      '3m': false,
      '5m': false,
    },
    crashControl: {
      hardMode: store.crashControl.hardMode,
    },
    supabaseEnabled: HAS_SUPABASE,
    recentResults: getRecentResultsByMode(),
    serverTimeMs: Date.now(),
  };
}

function buildAdminOverview() {
  const totalUsers = store.users.length;
  const totalDepositUsers = store.users.filter((u) => u.hasDeposited || u.totalDeposit > 0).length;
  const bannedUsers = store.users.filter((u) => u.isBanned).length;
  const totalDepositAmount = Number(
    store.users.reduce((s, u) => s + Number(u.totalDeposit || 0), 0).toFixed(2)
  );
  const totalWithdrawAmount = Number(
    store.users.reduce((s, u) => s + Number(u.totalWithdraw || 0), 0).toFixed(2)
  );
  const totalUserBalances = Number(
    store.users.reduce((s, u) => s + Number(u.balance || 0), 0).toFixed(2)
  );
  const pendingWithdrawCount = store.transactions.filter(
    (t) => t.type === 'Withdraw' && t.status.toLowerCase().includes('pending')
  ).length;
  const pendingDepositCount = store.transactions.filter(
    (t) => t.type === 'Deposit' && t.status.toLowerCase().includes('pending')
  ).length;

  const userById = new Map(store.users.map((u) => [u.id, u]));

  return {
    stats: {
      totalUsers,
      totalDepositUsers,
      bannedUsers,
      totalDepositAmount,
      totalWithdrawAmount,
      totalUserBalances,
      totalBetsCount: store.bets.length,
      pendingWithdrawCount,
      pendingDepositCount,
    },
    users: store.users.map((u) => {
      const reg = store.ipRegistry?.[u.id];
      return {
        ...toSafeUser(u),
        ip: reg?.ip || null,
        deviceId: reg?.deviceId || null,
      };
    }),
    transactions: store.transactions.slice(0, 500).map((t) => {
      const owner = userById.get(t.userId);
      return {
        ...t,
        username: owner?.username || t.userId,
        phone: owner?.phone || '',
      };
    }),
    bets: store.bets.slice(0, 500).map((b) => {
      const owner = userById.get(b.userId);
      return {
        ...b,
        username: owner?.username || b.userId,
      };
    }),
    site: {
      ...store.site,
      depositNumbers: resolvePublicDepositNumbers(store.site.depositNumbers),
    },
    wingoOverrides: store.wingoOverrides,
    lotteryOverrides: store.lotteryOverrides || {},
    crashControl: store.crashControl,
    giftCodes: store.giftCodes || [],
    storageMode: HAS_SUPABASE ? 'supabase' : 'local-realtime',
    supabaseConfigured: HAS_SUPABASE,
    supabaseUrlPresent: Boolean(SUPABASE_URL),
    supabaseAnonPresent: Boolean(SUPABASE_ANON_KEY),
    supabaseServicePresent: Boolean(SUPABASE_SERVICE_ROLE_KEY),
    adminPasscodeFromEnv: Boolean(ADMIN_PASSCODE_ENV),
    serverTimeMs: Date.now(),
  };
}

// =====================================================================
// Server Initialization
// =====================================================================
async function startServer() {
  loadLocalStore();
  if (HAS_SUPABASE) {
    await hydrateFromSupabase();
  }

  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));

  // Security headers (avoid X-Frame-Options so AI Studio preview iframe works)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  // Require CSRF header/same-origin on state-changing cookie requests
  app.use('/api', (req, res, next) => {
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
      if (!verifyCsrf(req)) {
        res.status(403).json({ ok: false, error: 'Forbidden origin' });
        return;
      }
    }
    next();
  });

  // ---- Public Config (NEVER exposes service role key or admin passcode) ----
  app.get('/api/config/public', (_req, res) => {
    res.json({
      supabaseUrl: SUPABASE_URL && SUPABASE_ANON_KEY ? SUPABASE_URL : '',
      supabaseAnonKey: SUPABASE_URL && SUPABASE_ANON_KEY ? SUPABASE_ANON_KEY : '',
      realtimeMode: HAS_SUPABASE ? 'supabase' : 'local-realtime',
      sseEnabled: true,
    });
  });

  // ---- Public Site Settings & Recent Draws ----
  app.get('/api/site', (_req, res) => {
    res.json({ ok: true, ...buildPublicPayload() });
  });

  // ---- Public Live Winning Feed & Top Players (masked, no PII) ----
  app.get('/api/live-wins', (_req, res) => {
    const maskMember = (uid: string) => {
      const clean = String(uid || '000').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
      return `Mem***${clean.slice(-3).padStart(3, '0')}`;
    };

    const userMap = new Map<string, StoredUser>();
    for (const u of store.users) userMap.set(u.id, u);

    const wins = store.bets
      .filter((b) => b.status === 'Won' && Number(b.payout) > 0)
      .slice(0, 20)
      .map((b) => {
        const u = userMap.get(b.userId);
        const label = u?.username
          ? `${u.username.slice(0, 3)}***${u.username.slice(-3)}`
          : maskMember(b.userId);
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
          user: label,
          amount: Number(Number(b.payout).toFixed(2)),
          game: gameKey,
        };
      });

    const totals = new Map<string, number>();
    for (const b of store.bets) {
      if (b.status === 'Won' && Number(b.payout) > 0) {
        totals.set(b.userId, (totals.get(b.userId) || 0) + Number(b.payout));
      }
    }
    const topPlayers = Array.from(totals.entries())
      .map(([uid, amount]) => {
        const u = userMap.get(uid);
        const label = u?.username
          ? `${u.username.slice(0, 3)}***${u.username.slice(-3)}`
          : maskMember(uid);
        return { user: label, amount: Number(amount.toFixed(2)) };
      })
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 7);

    res.json({ ok: true, wins, topPlayers });
  });

  // ---- Real-Time Server-Sent Events Stream ----
  app.get('/api/stream', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const userAuth = getUserFromRequest(req);
    const adminAuth = getAdminFromRequest(req);

    const clientId = crypto.randomUUID();
    const client: SseClient = {
      id: clientId,
      res,
      userId: userAuth?.user.id || null,
      isAdmin: Boolean(adminAuth),
    };
    sseClients.set(clientId, client);

    sendSse(client, 'site', buildPublicPayload());
    if (userAuth) {
      sendSse(client, 'user_updated', { user: toSafeUser(userAuth.user) });
    }

    const heartbeat = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        clearInterval(heartbeat);
        sseClients.delete(clientId);
      }
    }, 25000);

    req.on('close', () => {
      clearInterval(heartbeat);
      sseClients.delete(clientId);
    });
  });

  // ---- Authoritative WinGo Result Endpoint ----
  app.get('/api/wingo/result', (req, res) => {
    const mode = String(req.query.mode || '30s') as WinGoMode;
    const period = String(req.query.period || '').trim();
    if (!ALL_MODES.includes(mode) || !/^\d{10,24}$/.test(period)) {
      res.status(400).json({ ok: false, error: 'Invalid mode or period' });
      return;
    }
    const maxCompleted = getServerDhakaPeriodId(mode, -1);
    if (period > maxCompleted) {
      res.status(202).json({
        ok: false,
        pending: true,
        serverTimeMs: Date.now(),
        error: 'Round is still in progress',
      });
      return;
    }
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    const draw = resolveAuthoritativeDraw(mode, period);
    res.json({
      ok: true,
      serverTimeMs: Date.now(),
      result: {
        period: draw.period,
        number: draw.number,
        size: draw.size,
        colors: draw.colors,
        timestamp: draw.timestamp,
      },
    });
  });

  // ---- Authoritative K3 / 5D / TrxWinGo Result Helper & Endpoint ----
  const lotteryResultsCache: Record<string, ServerLotteryDraw> = {};

  function settlePendingLotteryBetsForDraw(
    game: LotteryGameType,
    mode: LotteryInterval,
    period: string,
    draw: ServerLotteryDraw
  ): Set<string> {
    const prefix = `${game.toUpperCase()}:`;
    const affectedUserIds = new Set<string>();
    for (const bet of store.bets) {
      if (bet.status !== 'Pending') continue;
      if (bet.period === period && bet.selection.startsWith(prefix)) {
        const { payout, fee } = evaluateServerLotterySettlement(draw, bet.selection, bet.amount);
        bet.status = payout > 0 ? 'Won' : 'Lost';
        bet.payout = payout;
        void syncBetToSupabase(bet);
        const user = store.users.find((u) => u.id === bet.userId);
        if (user && payout > 0) {
          user.balance = Number((user.balance + payout).toFixed(2));
          const tx: StoredTransaction = {
            id: makeOrderNo('WIN'),
            userId: user.id,
            type: 'Game Win',
            method: `${game.toUpperCase()} ${mode}`,
            amount: payout,
            status: 'Completed',
            timestamp: formatNowTs(),
            note: `${game.toUpperCase()} ${mode} payout for period ${period} (2% charge: -৳${fee.toFixed(2)})`,
          };
          store.transactions.unshift(tx);
          void syncUserToSupabase(user);
          void syncTxToSupabase(tx);
        }
        if (user) affectedUserIds.add(user.id);
      }
    }
    return affectedUserIds;
  }

  function resolveAuthoritativeLotteryDraw(
    game: LotteryGameType,
    mode: LotteryInterval,
    period: string
  ): ServerLotteryDraw {
    const key = `${game}:${mode}:${period}`;
    const existing = lotteryResultsCache[key];
    if (existing) {
      const lateAffected = settlePendingLotteryBetsForDraw(game, mode, period, existing);
      if (lateAffected.size > 0) {
        scheduleLocalSave();
        void syncPlatformKeyToSupabase('admin_tick', { at: Date.now() });
        for (const uid of lateAffected) {
          const u = store.users.find((x) => x.id === uid);
          if (u) broadcastUserUpdate(u);
        }
        broadcastAdminRefresh();
      }
      return existing;
    }

    const prefix = `${game.toUpperCase()}:`;
    const pending = store.bets.filter(
      (b) => b.period === period && b.status === 'Pending' && b.selection.startsWith(prefix)
    );
    const overrideKey = `${game}:${mode}`;
    let forcedOverride: LotteryOverrideEntry | null = null;
    if (store.lotteryOverrides?.[overrideKey]) {
      forcedOverride = store.lotteryOverrides[overrideKey];
      delete store.lotteryOverrides[overrideKey];
      void syncPlatformKeyToSupabase('lottery_overrides', store.lotteryOverrides);
      broadcastAdminRefresh();
    }
    const forcedTrx: number | null = null;
    const draw = generateHardLotteryDraw(
      game,
      mode,
      period,
      pending.map((b) => ({ selection: b.selection, amount: b.amount })),
      (max) => crypto.randomInt(0, max),
      forcedTrx,
      forcedOverride
    );
    lotteryResultsCache[key] = draw;
    const keys = Object.keys(lotteryResultsCache);
    if (keys.length > 360) {
      for (const old of keys.slice(0, keys.length - 300)) delete lotteryResultsCache[old];
    }

    const affectedUserIds = settlePendingLotteryBetsForDraw(game, mode, period, draw);
    if (affectedUserIds.size > 0) {
      scheduleLocalSave();
      void syncPlatformKeyToSupabase('admin_tick', { at: Date.now() });
      for (const uid of affectedUserIds) {
        const u = store.users.find((x) => x.id === uid);
        if (u) broadcastUserUpdate(u);
      }
      broadcastAdminRefresh();
    }
    void syncPlatformKeyToSupabase('lottery_results', lotteryResultsCache);
    return draw;
  }

  function settleAllOverduePendingBets(targetUserId?: string) {
    const nowMs = Date.now();
    const seen = new Set<string>();
    for (const bet of [...store.bets]) {
      if (bet.status !== 'Pending') continue;
      if (targetUserId && bet.userId !== targetUserId) continue;
      if (!isBetRoundEnded(bet.mode, bet.timestamp, nowMs)) continue;

      const game = parseLotteryGamePrefix(bet.selection);
      if (game) {
        const lotMode = (LOTTERY_INTERVAL_LIST.includes(bet.mode as LotteryInterval)
          ? bet.mode
          : '1m') as LotteryInterval;
        const key = `${game}:${lotMode}:${bet.period}`;
        if (seen.has(key)) continue;
        seen.add(key);
        resolveAuthoritativeLotteryDraw(game, lotMode, bet.period);
      } else {
        const winMode = (ALL_MODES.includes(bet.mode) ? bet.mode : '30s') as WinGoMode;
        const key = `wg:${winMode}:${bet.period}`;
        if (seen.has(key)) continue;
        seen.add(key);
        resolveAuthoritativeDraw(winMode, bet.period);
      }
    }
  }

  const WINGO_BET_RETENTION_MS = 24 * 60 * 60 * 1000;
  let lastWingoBetPruneMs = 0;

  function isExpiredWingoBet(bet: StoredBet, nowMs = Date.now()): boolean {
    if (bet.status === 'Pending') return false;
    if (parseLotteryGamePrefix(bet.selection)) return false;
    const tsMs = parseBetTimestampMs(bet.timestamp);
    if (!Number.isFinite(tsMs)) return false;
    return nowMs - tsMs >= WINGO_BET_RETENTION_MS;
  }

  function pruneExpiredWingoBets(force = false) {
    const nowMs = Date.now();
    if (!force && nowMs - lastWingoBetPruneMs < 10 * 60 * 1000) return;
    lastWingoBetPruneMs = nowMs;

    const beforeLen = store.bets.length;
    store.bets = store.bets.filter((b) => !isExpiredWingoBet(b, nowMs));
    if (store.bets.length !== beforeLen) {
      scheduleLocalSave();
      broadcastAdminRefresh();
    }

    if (supabaseAdmin) {
      const cutoffIso = new Date(nowMs - WINGO_BET_RETENTION_MS).toISOString();
      void supabaseAdmin
        .from('l7_bets')
        .delete()
        .neq('status', 'Pending')
        .not('selection', 'ilike', 'K3:%')
        .not('selection', 'ilike', '5D:%')
        .not('selection', 'ilike', 'TRX:%')
        .lt('created_at', cutoffIso)
        .then(
          () => {},
          () => {}
        );
    }
  }

  // Real-time background settlement every 2s + 24h WinGo betting history cleanup hourly
  pruneExpiredWingoBets(true);
  setInterval(() => {
    try {
      settleAllOverduePendingBets();
    } catch (err) {
      console.warn('Overdue bet settlement error:', err);
    }
  }, 2000);
  setInterval(() => {
    try {
      pruneExpiredWingoBets(true);
    } catch (err) {
      console.warn('WinGo bet history cleanup error:', err);
    }
  }, 60 * 60 * 1000);

  app.get('/api/lottery/result', (req, res) => {
    const game = String(req.query.game || '') as LotteryGameType;
    const mode = String(req.query.mode || '1m') as LotteryInterval;
    const period = String(req.query.period || '').trim();
    if (!LOTTERY_GAMES.includes(game) || !LOTTERY_INTERVAL_LIST.includes(mode) || !/^\d{10,24}$/.test(period)) {
      res.status(400).json({ ok: false, error: 'Invalid game, mode, or period' });
      return;
    }
    const draw = resolveAuthoritativeLotteryDraw(game, mode, period);
    res.json({ ok: true, result: draw });
  });

  // ---- Crash Next Round Control (reads & consumes forced crash point server-side) ----
  app.post('/api/crash/next-target', (_req, res) => {
    if (store.crashControl.nextCrashPoint !== null) {
      const forced = store.crashControl.nextCrashPoint;
      store.crashControl.nextCrashPoint = null;
      store.crashControl.updatedAt = new Date().toISOString();
      scheduleLocalSave();
      void syncPlatformKeyToSupabase('crash_control', store.crashControl);
      broadcastAdminRefresh();
      res.json({ ok: true, forcedCrashPoint: forced, hardMode: store.crashControl.hardMode });
      return;
    }
    res.json({ ok: true, forcedCrashPoint: null, hardMode: store.crashControl.hardMode });
  });

  // =====================================================================
  // User Authentication Routes (NO Demo Fallback)
  // =====================================================================
  app.get('/api/auth/me', (req, res) => {
    const auth = getUserFromRequest(req);
    if (!auth) {
      res.json({ ok: true, user: null, transactions: [], bets: [] });
      return;
    }
    const u = auth.user;
    // Settle any finished WinGo / K3 / 5D / TRX bets immediately before returning balance & history
    settleAllOverduePendingBets(u.id);
    pruneExpiredWingoBets();
    const userTxs = store.transactions.filter((t) => t.userId === u.id).slice(0, 100);
    const userBets = store.bets
      .filter((b) => b.userId === u.id && !isExpiredWingoBet(b))
      .slice(0, 100);
    res.json({
      ok: true,
      user: toSafeUser(u),
      impersonatedByAdmin: Boolean(auth.session.impersonatedByAdmin),
      transactions: userTxs,
      bets: userBets,
    });
  });

  app.post('/api/auth/register', (req, res) => {
    const clientIp = getClientIp(req);
    const deviceId = getDeviceId(req);
    if (!checkRateLimit(clientIp, 'register', 6, 10 * 60 * 1000)) {
      res.status(429).json({ ok: false, error: 'Too many registration attempts. Try again later.' });
      return;
    }
    if (!store.site.registrationEnabled) {
      res.status(403).json({ ok: false, error: 'Registration is currently paused by admin.' });
      return;
    }
    const phone = String(req.body?.phone || '').replace(/\s+/g, '');
    const password = String(req.body?.password || '');
    const confirmPassword = String(req.body?.confirmPassword || '');
    const inviteCodeRaw = String(req.body?.inviteCode || '').trim();

    if (!/^[0-9+]{8,15}$/.test(phone)) {
      res.status(400).json({ ok: false, error: 'Please enter a valid phone number (8-15 digits).' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ ok: false, error: 'Password must be at least 6 characters.' });
      return;
    }
    if (password !== confirmPassword) {
      res.status(400).json({ ok: false, error: 'Password and Confirm Password do not match.' });
      return;
    }
    const MAX_ACCOUNTS_PER_PHONE = 4;
    const phoneAccounts = store.users.filter((u) => u.phone === phone);
    if (phoneAccounts.length >= MAX_ACCOUNTS_PER_PHONE) {
      res.status(409).json({
        ok: false,
        error: `একটি ফোন নম্বর দিয়ে সর্বোচ্চ ${MAX_ACCOUNTS_PER_PHONE}টি অ্যাকাউন্ট নিবন্ধন করা যাবে।`,
      });
      return;
    }

    if (!store.ipRegistry) store.ipRegistry = {};
    const existingEntries = Object.values(store.ipRegistry);
    if (
      deviceId &&
      deviceId !== 'dev_fallback' &&
      existingEntries.filter((e) => e.deviceId === deviceId).length >= MAX_ACCOUNTS_PER_PHONE
    ) {
      res.status(403).json({
        ok: false,
        error: `একটি ডিভাইস থেকে সর্বোচ্চ ${MAX_ACCOUNTS_PER_PHONE}টি অ্যাকাউন্ট নিবন্ধন করা যাবে।`,
      });
      return;
    }
    if (
      !isLoopbackIp(clientIp) &&
      existingEntries.filter((e) => e.ip === clientIp).length >= MAX_ACCOUNTS_PER_PHONE
    ) {
      res.status(403).json({
        ok: false,
        error: `একটি IP থেকে সর্বোচ্চ ${MAX_ACCOUNTS_PER_PHONE}টি অ্যাকাউন্ট নিবন্ধন করা যাবে।`,
      });
      return;
    }

    let id = String(crypto.randomInt(100000, 9999999));
    let attempts = 0;
    while (store.users.some((u) => u.id === id)) {
      attempts += 1;
      id = attempts > 10
        ? String(crypto.randomInt(10000000, 99999999))
        : String(crypto.randomInt(100000, 9999999));
    }

    let inviteCode = `L7${id}${crypto.randomInt(100, 999)}`;
    while (store.users.some((u) => u.inviteCode.toUpperCase() === inviteCode.toUpperCase())) {
      inviteCode = `L7${id}${crypto.randomInt(1000, 9999)}`;
    }

    const rawReferrer = inviteCodeRaw || store.site.defaultInviteCode || null;
    const referredBy =
      rawReferrer &&
      rawReferrer.toUpperCase() !== inviteCode.toUpperCase() &&
      rawReferrer !== id
        ? rawReferrer
        : null;

    const nowIso = new Date().toISOString();
    const newUser: StoredUser = {
      id,
      username: `User${id}`,
      phone,
      passwordHash: hashPassword(password),
      vipLevel: 0,
      exp: 0,
      inviteCode,
      referredBy,
      balance: 0,
      totalDeposit: 0,
      totalWithdraw: 0,
      hasDeposited: false,
      isBanned: false,
      banReason: null,
      lastLoginAt: nowIso,
      createdAt: nowIso,
    };

    store.users.unshift(newUser);
    store.ipRegistry[id] = {
      ip: clientIp,
      deviceId: deviceId || 'unknown',
      createdAt: nowIso,
      lastSeenAt: nowIso,
    };
    scheduleLocalSave();
    void syncUserToSupabase(newUser);
    void syncPlatformKeyToSupabase('ip_registry', store.ipRegistry);

    const token = signToken({ sub: newUser.id, role: 'user' });
    setSessionCookie(res, 'l7_user_session', token, 60 * 60 * 24 * 7, req);

    // Notify all uplines (up to 6 levels) live so Promotion/Agency updates instantly
    notifyUplines(newUser, 6);

    broadcastAdminRefresh();
    res.status(201).json({
      ok: true,
      user: toSafeUser(newUser),
      token,
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const clientIp = getClientIp(req);
    const deviceId = getDeviceId(req);
    if (!checkRateLimit(clientIp, 'user_login', 12, 10 * 60 * 1000)) {
      res.status(429).json({ ok: false, error: 'Too many login attempts. Please wait a few minutes.' });
      return;
    }
    const phone = String(req.body?.phone || '').replace(/\s+/g, '');
    const password = String(req.body?.password || '');

    if (!phone || !password) {
      res.status(400).json({ ok: false, error: 'Enter both phone number and password.' });
      return;
    }

    const candidates = store.users.filter((u) => u.phone === phone);
    const user = candidates.find((u) => verifyPassword(password, u.passwordHash));
    if (!user) {
      res.status(401).json({ ok: false, error: 'Invalid phone number or password.' });
      return;
    }

    if (user.isBanned) {
      res.status(403).json({
        ok: false,
        error: user.banReason
          ? `Your account is banned: ${user.banReason}`
          : 'Your account has been banned by administrator.',
      });
      return;
    }

    const nowIso = new Date().toISOString();
    user.lastLoginAt = nowIso;
    if (!store.ipRegistry) store.ipRegistry = {};
    const prevReg = store.ipRegistry[user.id];
    store.ipRegistry[user.id] = {
      ip: prevReg?.ip && !isLoopbackIp(prevReg.ip) ? prevReg.ip : clientIp,
      deviceId: prevReg?.deviceId && prevReg.deviceId !== 'unknown' ? prevReg.deviceId : deviceId || 'unknown',
      createdAt: prevReg?.createdAt || user.createdAt,
      lastSeenAt: nowIso,
    };
    scheduleLocalSave();
    void syncUserToSupabase(user);
    void syncPlatformKeyToSupabase('ip_registry', store.ipRegistry);

    const token = signToken({ sub: user.id, role: 'user' });
    setSessionCookie(res, 'l7_user_session', token, 60 * 60 * 24 * 7, req);
    broadcastAdminRefresh();

    res.json({
      ok: true,
      user: toSafeUser(user),
      token,
      transactions: store.transactions.filter((t) => t.userId === user.id).slice(0, 100),
      bets: store.bets.filter((b) => b.userId === user.id && !isExpiredWingoBet(b)).slice(0, 100),
    });
  });

  app.post('/api/auth/logout', (req, res) => {
    const auth = getUserFromRequest(req);
    if (auth) revokedTokens.add(auth.token);
    clearSessionCookie(res, 'l7_user_session', req);
    res.json({ ok: true });
  });

  // =====================================================================
  // Authenticated User Wallet & Bets Routes
  // =====================================================================
  const requireUser = (req: Request, res: Response, next: NextFunction) => {
    const auth = getUserFromRequest(req);
    if (!auth) {
      res.status(401).json({ ok: false, error: 'Please sign in first.' });
      return;
    }
    if (auth.user.isBanned && !auth.session.impersonatedByAdmin) {
      res.status(403).json({
        ok: false,
        error: auth.user.banReason
          ? `Account banned: ${auth.user.banReason}`
          : 'Your account is banned.',
      });
      return;
    }
    (req as Request & { authUser?: StoredUser }).authUser = auth.user;
    next();
  };

  app.post('/api/wallet/deposit', requireUser, (req, res) => {
    if (!store.site.depositsEnabled) {
      res.status(403).json({ ok: false, error: 'Deposits are temporarily paused by admin.' });
      return;
    }
    const user = (req as Request & { authUser: StoredUser }).authUser;
    const amount = Number(req.body?.amount);
    const method = String(req.body?.method || 'bKash').slice(0, 40);
    const channel = String(req.body?.channel || 'Official').slice(0, 90);

    if (!Number.isFinite(amount) || amount <= 0 || amount > 5_000_000) {
      res.status(400).json({ ok: false, error: 'Invalid deposit amount.' });
      return;
    }

    const received = method.toLowerCase().includes('usdt')
      ? Number((amount * 1.02).toFixed(2))
      : undefined;

    // Record deposit as Pending until Admin approves it in the Admin Panel
    const tx: StoredTransaction = {
      id: makeOrderNo('RC'),
      userId: user.id,
      type: 'Deposit',
      method,
      channel,
      amount: Number(amount.toFixed(2)),
      receivedAmount: received,
      status: 'Pending',
      timestamp: formatNowTs(),
      note: `${method} (${channel}) awaiting admin approval`,
    };
    store.transactions.unshift(tx);
    scheduleLocalSave();
    void syncTxToSupabase(tx);
    void syncPlatformKeyToSupabase('admin_tick', { at: Date.now() });

    broadcastUserUpdate(user);
    broadcastAdminRefresh();

    res.json({ ok: true, user: toSafeUser(user), transaction: tx });
  });

  app.post('/api/wallet/bank-card', requireUser, (req, res) => {
    const user = (req as Request & { authUser: StoredUser }).authUser;
    const provider = String(req.body?.provider || '').trim().toUpperCase();
    const holderName = String(req.body?.holderName || '').trim().slice(0, 60);
    const walletNumber = String(req.body?.walletNumber || '').replace(/\s+/g, '');
    const password = String(req.body?.password || '');

    if (provider !== 'BKASH' && provider !== 'NAGAD') {
      res.status(400).json({ ok: false, error: 'Select BKASH or NAGAD.' });
      return;
    }
    if (holderName.length < 2) {
      res.status(400).json({ ok: false, error: 'সঠিক নাম লিখুন।' });
      return;
    }
    if (!/^01[3-9]\d{8}$/.test(walletNumber)) {
      res.status(400).json({ ok: false, error: `সঠিক ১১ সংখ্যার ${provider} নাম্বার দিন।` });
      return;
    }
    if (!password || !verifyPassword(password, user.passwordHash)) {
      res.status(400).json({ ok: false, error: 'পাসওয়ার্ড সঠিক নয়।' });
      return;
    }
    if (!store.bankCards) store.bankCards = {};
    const existing = Array.isArray(store.bankCards[user.id]) ? store.bankCards[user.id] : [];
    if (existing.length >= 2) {
      res.status(400).json({ ok: false, error: 'সর্বোচ্চ ২টি ব্যাংক কার্ড সেটআপ সম্পন্ন হয়েছে। আর পরিবর্তন করা যাবে না।' });
      return;
    }
    if (existing.some((c) => c.provider === provider)) {
      res.status(400).json({ ok: false, error: `${provider} ব্যাংক কার্ড আগেই সেটআপ করা হয়েছে এবং পরিবর্তনযোগ্য নয়।` });
      return;
    }

    const entry: BankCardEntry = {
      provider: provider as 'BKASH' | 'NAGAD',
      holderName,
      walletNumber,
      maskedNumber: maskWalletNumber(walletNumber),
      createdAt: new Date().toISOString(),
    };
    store.bankCards[user.id] = [...existing, entry];
    scheduleLocalSave();
    void syncPlatformKeyToSupabase('bank_cards', store.bankCards);
    broadcastUserUpdate(user);

    res.json({ ok: true, user: toSafeUser(user), bankCards: store.bankCards[user.id] });
  });

  app.post('/api/vip/claim', requireUser, (req, res) => {
    const user = (req as Request & { authUser: StoredUser }).authUser;
    if (!user.hasDeposited || Number(user.totalDeposit || 0) <= 0) {
      res.status(400).json({
        ok: false,
        error: 'ডিপোজিট সম্পূর্ণ না করা পর্যন্ত কোনো বোনাস নেওয়া যাবে না।',
      });
      return;
    }
    const level = Math.floor(Number(req.body?.level));
    const tier = VIP_TIERS.find((t) => t.level === level);
    if (!tier) {
      res.status(400).json({ ok: false, error: 'Invalid VIP level.' });
      return;
    }
    const turnover = getTurnover(user.id);
    if (turnover.completed < tier.targetBet) {
      res.status(400).json({
        ok: false,
        error: `VIP${level} আনলক করতে মোট ৳${tier.targetBet.toLocaleString()} বেটিং সম্পূর্ণ করুন।`,
      });
      return;
    }
    if (!store.vipClaims) store.vipClaims = {};
    const userClaims = store.vipClaims[user.id] || {};
    const lastClaim = Number(userClaims[String(level)] || 0);
    if (lastClaim > 0 && Date.now() - lastClaim < VIP_MONTHLY_COOLDOWN_MS) {
      const daysLeft = Math.ceil((lastClaim + VIP_MONTHLY_COOLDOWN_MS - Date.now()) / (24 * 60 * 60 * 1000));
      res.status(400).json({
        ok: false,
        error: `VIP${level} বোনাস আবার কালেক্ট করতে ${daysLeft} দিন বাকি আছে।`,
      });
      return;
    }

    userClaims[String(level)] = Date.now();
    store.vipClaims[user.id] = userClaims;
    user.balance = Number((user.balance + tier.bonus).toFixed(2));
    user.vipLevel = Math.max(user.vipLevel, level);

    const tx: StoredTransaction = {
      id: makeOrderNo('VIP'),
      userId: user.id,
      type: 'Bonus',
      method: `VIP${level} Reward`,
      amount: tier.bonus,
      status: 'Completed',
      timestamp: formatNowTs(),
      note: `VIP${level} monthly bonus collected (next in 30 days)`,
    };
    store.transactions.unshift(tx);
    scheduleLocalSave();
    void syncPlatformKeyToSupabase('vip_claims', store.vipClaims);
    void syncUserToSupabase(user);
    void syncTxToSupabase(tx);
    void syncPlatformKeyToSupabase('admin_tick', { at: Date.now() });

    broadcastUserUpdate(user);
    broadcastAdminRefresh();

    res.json({ ok: true, bonus: tier.bonus, user: toSafeUser(user), transaction: tx });
  });

  // ---- 6-Level Promotion Summary & 12-Hour Automatic Commission Settlement ----
  function runAgencyCommissionSettlementIfDue(force = false): boolean {
    if (!store.agencyCommission) {
      store.agencyCommission = createEmptyLedgerState();
    }
    const now = Date.now();
    const lastRun = Number(store.agencyCommission.lastRunAt || 0);
    if (!force && now - lastRun < COMMISSION_SETTLEMENT_INTERVAL_MS) {
      return false;
    }
    const { payouts, nextState } = computeAgencySettlements(
      store.users,
      store.transactions,
      store.bets,
      store.agencyCommission,
      now,
      () => makeOrderNo('REB')
    );
    store.agencyCommission = nextState;

    for (const p of payouts) {
      const agent = store.users.find((u) => u.id === p.userId);
      if (!agent || !agent.hasDeposited || Number(agent.totalDeposit || 0) <= 0) continue;
      agent.balance = Number((agent.balance + p.amount).toFixed(2));
      const levelSummary = Object.entries(p.levelBreakdown)
        .map(([k, v]) => `${k}: ৳${Number(v).toFixed(2)}`)
        .join(', ');
      const tx: StoredTransaction = {
        id: p.id,
        userId: agent.id,
        type: 'Bonus',
        method: 'One-Click rebate',
        amount: p.amount,
        status: 'Completed',
        timestamp: formatNowTs(),
        note: `12h Auto Rebate Commission (${p.periodLabel})${levelSummary ? ` · ${levelSummary}` : ''}`,
      };
      store.transactions.unshift(tx);
      void syncUserToSupabase(agent);
      void syncTxToSupabase(tx);
      broadcastUserUpdate(agent);
    }

    scheduleLocalSave();
    void syncPlatformKeyToSupabase('agency_commission_state', store.agencyCommission);
    if (payouts.length > 0) {
      void syncPlatformKeyToSupabase('admin_tick', { at: Date.now() });
      broadcastAdminRefresh();
    }
    return payouts.length > 0;
  }

  // Background check every 10 minutes for due 12-hour commission payouts
  setInterval(() => {
    try {
      runAgencyCommissionSettlementIfDue(false);
    } catch (err) {
      console.warn('Agency commission settlement error:', err);
    }
  }, 10 * 60 * 1000);

  app.get('/api/promotion/summary', requireUser, (req, res) => {
    const user = (req as Request & { authUser: StoredUser }).authUser;
    const paidAny = runAgencyCommissionSettlementIfDue(false);
    const summary = buildPromotionSummary(
      user.id,
      store.users,
      store.transactions,
      store.bets,
      store.agencyCommission || createEmptyLedgerState(),
      Date.now()
    );
    res.json({
      ok: true,
      summary,
      user: paidAny ? toSafeUser(user) : undefined,
      settledNow: paidAny,
    });
  });

  app.post('/api/wallet/withdraw', requireUser, (req, res) => {
    if (!store.site.withdrawalsEnabled) {
      res.status(403).json({ ok: false, error: 'Withdrawals are temporarily paused by admin.' });
      return;
    }
    const user = (req as Request & { authUser: StoredUser }).authUser;
    const amount = Number(req.body?.amount);
    const method = String(req.body?.method || 'E-Wallet').slice(0, 40);
    const account = String(req.body?.account || '').slice(0, 80);

    if (!Number.isFinite(amount) || amount <= 0) {
      res.status(400).json({ ok: false, error: 'Enter a valid withdrawal amount.' });
      return;
    }
    if (!user.hasDeposited || Number(user.totalDeposit || 0) <= 0) {
      res.status(400).json({
        ok: false,
        error: 'উত্তোলনের আগে ডিপোজিট সম্পূর্ণ করুন।',
      });
      return;
    }
    const cards = getBankCards(user.id);
    if (cards.length === 0) {
      res.status(400).json({
        ok: false,
        error: 'উত্তোলনের আগে ব্যাংক কার্ড সেটআপ করুন।',
      });
      return;
    }
    const matchedCard =
      cards.find((c) => account.toUpperCase().includes(c.provider)) || cards[0];

    const turnover = getTurnover(user.id);
    if (turnover.remaining > 0) {
      res.status(400).json({
        ok: false,
        error: `টার্নওভার সম্পূর্ণ হয়নি! (Completed: ৳${turnover.completed.toFixed(2)}, Target: ৳${turnover.required.toFixed(2)}, Remaining: ৳${turnover.remaining.toFixed(2)})`,
      });
      return;
    }
    if (amount > user.balance) {
      res.status(400).json({ ok: false, error: 'Insufficient wallet balance.' });
      return;
    }

    user.balance = Number((user.balance - amount).toFixed(2));
    user.totalWithdraw = Number((user.totalWithdraw + amount).toFixed(2));

    const payoutChannel = `${matchedCard.provider} · ${matchedCard.walletNumber} (${matchedCard.holderName})`;
    const tx: StoredTransaction = {
      id: makeOrderNo('WD'),
      userId: user.id,
      type: 'Withdraw',
      method,
      channel: payoutChannel,
      amount: Number(amount.toFixed(2)),
      status: 'Pending',
      timestamp: formatNowTs(),
      note: `${matchedCard.provider} withdrawal to ${matchedCard.walletNumber}`,
    };
    store.transactions.unshift(tx);
    scheduleLocalSave();
    void syncUserToSupabase(user);
    void syncTxToSupabase(tx);
    void syncPlatformKeyToSupabase('admin_tick', { at: Date.now() });

    broadcastUserUpdate(user);
    broadcastAdminRefresh();

    res.json({ ok: true, user: toSafeUser(user), transaction: tx });
  });

  // Disabled arbitrary client-side bonus endpoint (bonuses must come from Admin or Gift Codes)
  app.post('/api/wallet/bonus', requireUser, (_req, res) => {
    res.status(403).json({ ok: false, error: 'Bonuses can only be claimed via verified Gift Codes or Admin.' });
  });

  app.post('/api/wallet/gift/redeem', requireUser, (req, res) => {
    const clientIp = getClientIp(req);
    if (!checkRateLimit(clientIp, 'gift_redeem', 10, 5 * 60 * 1000)) {
      res.status(429).json({ ok: false, error: 'Too many gift code attempts. Please wait a few minutes.' });
      return;
    }
    const user = (req as Request & { authUser: StoredUser }).authUser;
    if (!user.hasDeposited || Number(user.totalDeposit || 0) <= 0) {
      res.status(400).json({
        ok: false,
        error: 'ডিপোজিট সম্পূর্ণ না করা পর্যন্ত কোনো বোনাস বা গিফট কোড ব্যবহার করা যাবে না।',
      });
      return;
    }
    const code = String(req.body?.code || '').trim().toUpperCase();
    if (!code) {
      res.status(400).json({ ok: false, error: 'Please enter a gift code.' });
      return;
    }
    if (!store.giftCodes) store.giftCodes = [];
    const gift = store.giftCodes.find((g) => g.code.toUpperCase() === code);
    if (!gift) {
      res.status(404).json({ ok: false, error: 'Invalid gift code.' });
      return;
    }
    if (!gift.active) {
      res.status(400).json({ ok: false, error: 'This gift code is currently disabled.' });
      return;
    }
    if (gift.usedBy.includes(user.id)) {
      res.status(400).json({ ok: false, error: 'You have already redeemed this gift code.' });
      return;
    }
    if (gift.usedBy.length >= gift.maxUses) {
      res.status(400).json({ ok: false, error: 'This gift code has reached its maximum redemptions.' });
      return;
    }

    gift.usedBy.push(user.id);
    const reward = Number(Number(gift.amount).toFixed(2));
    const turnoverMult =
      typeof gift.turnoverMultiplier === 'number' && Number.isFinite(gift.turnoverMultiplier) && gift.turnoverMultiplier >= 0
        ? gift.turnoverMultiplier
        : 15;
    user.balance = Number((user.balance + reward).toFixed(2));
    if (turnoverMult > 0) {
      addRequiredTurnover(user.id, reward, turnoverMult);
    }

    const tx: StoredTransaction = {
      id: makeOrderNo('GFT'),
      userId: user.id,
      type: 'Bonus',
      method: `Gift Code (${gift.code})`,
      amount: reward,
      status: 'Completed',
      timestamp: formatNowTs(),
      note:
        turnoverMult > 0
          ? `Gift code redeemed · ${turnoverMult}x turnover (৳${(reward * turnoverMult).toFixed(2)}) added`
          : 'Gift code redeemed · No turnover required',
    };
    store.transactions.unshift(tx);
    scheduleLocalSave();
    void syncPlatformKeyToSupabase('gift_codes', { codes: store.giftCodes });
    void syncUserToSupabase(user);
    void syncTxToSupabase(tx);
    void syncPlatformKeyToSupabase('admin_tick', { at: Date.now() });

    broadcastUserUpdate(user);
    broadcastAdminRefresh();
    res.json({
      ok: true,
      amount: reward,
      turnoverMultiplier: turnoverMult,
      addedTurnover: Number((reward * turnoverMult).toFixed(2)),
      user: toSafeUser(user),
      transaction: tx,
    });
  });

  app.post('/api/bets/wingo', requireUser, (req, res) => {
    if (!store.site.wingoEnabled) {
      res.status(403).json({ ok: false, error: 'WinGo is temporarily paused by admin.' });
      return;
    }
    const user = (req as Request & { authUser: StoredUser }).authUser;
    if (!user.hasDeposited || Number(user.totalDeposit || 0) <= 0) {
      res.status(400).json({ ok: false, error: 'Please make a deposit first before placing any bet.' });
      return;
    }
    const mode = String(req.body?.mode || '30s') as WinGoMode;
    const period = String(req.body?.period || '').trim();
    const selection = String(req.body?.selection || '').slice(0, 20);
    const multiplier = Math.max(1, Math.min(1000, Math.floor(Number(req.body?.multiplier || 1))));
    const amount = Number(req.body?.amount);

    if (!ALL_MODES.includes(mode) || !/^\d{10,24}$/.test(period)) {
      res.status(400).json({ ok: false, error: 'Invalid WinGo mode or period.' });
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0 || amount > user.balance) {
      res.status(400).json({ ok: false, error: 'Insufficient wallet balance.' });
      return;
    }

    user.balance = Number((user.balance - amount).toFixed(2));
    user.exp += Math.round(amount * 10);
    addCompletedTurnover(user.id, amount);

    const bet: StoredBet = {
      id: makeOrderNo('BET'),
      userId: user.id,
      mode,
      period,
      selection,
      multiplier,
      amount: Number(amount.toFixed(2)),
      status: 'Pending',
      payout: 0,
      timestamp: formatNowTs(),
    };
    store.bets.unshift(bet);

    const tx: StoredTransaction = {
      id: makeOrderNo('PLY'),
      userId: user.id,
      type: 'Game Play',
      method: `WinGo ${mode}`,
      amount: Number(amount.toFixed(2)),
      status: 'Completed',
      timestamp: formatNowTs(),
      note: `Entry on ${selection} (x${multiplier}) · ${period}`,
    };
    store.transactions.unshift(tx);

    scheduleLocalSave();
    void syncUserToSupabase(user);
    void syncBetToSupabase(bet);
    void syncTxToSupabase(tx);
    void syncPlatformKeyToSupabase('admin_tick', { at: Date.now() });

    broadcastUserUpdate(user);
    broadcastAdminRefresh();

    res.json({ ok: true, user: toSafeUser(user), bet, transaction: tx });
  });

  app.post('/api/bets/lottery', requireUser, (req, res) => {
    if (!store.site.wingoEnabled) {
      res.status(403).json({ ok: false, error: 'Lottery games are temporarily paused by admin.' });
      return;
    }
    const user = (req as Request & { authUser: StoredUser }).authUser;
    if (!user.hasDeposited || Number(user.totalDeposit || 0) <= 0) {
      res.status(400).json({ ok: false, error: 'Please make a deposit first before placing any bet.' });
      return;
    }
    const game = String(req.body?.game || '') as LotteryGameType;
    const mode = String(req.body?.mode || '1m') as LotteryInterval;
    const period = String(req.body?.period || '').trim();
    const selection = String(req.body?.selection || '').slice(0, 40);
    const multiplier = Math.max(1, Math.min(1000, Math.floor(Number(req.body?.multiplier || 1))));
    const amount = Number(req.body?.amount);

    if (
      !LOTTERY_GAMES.includes(game) ||
      !LOTTERY_INTERVAL_LIST.includes(mode) ||
      !/^\d{10,24}$/.test(period) ||
      !selection.startsWith(`${game.toUpperCase()}:`)
    ) {
      res.status(400).json({ ok: false, error: 'Invalid lottery bet request.' });
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0 || amount > user.balance) {
      res.status(400).json({ ok: false, error: 'Insufficient wallet balance.' });
      return;
    }

    user.balance = Number((user.balance - amount).toFixed(2));
    user.exp += Math.round(amount * 10);
    addCompletedTurnover(user.id, amount);

    const bet: StoredBet = {
      id: makeOrderNo('BET'),
      userId: user.id,
      mode: mode as WinGoMode,
      period,
      selection,
      multiplier,
      amount: Number(amount.toFixed(2)),
      status: 'Pending',
      payout: 0,
      timestamp: formatNowTs(),
    };
    store.bets.unshift(bet);

    const tx: StoredTransaction = {
      id: makeOrderNo('PLY'),
      userId: user.id,
      type: 'Game Play',
      method: `${game.toUpperCase()} ${mode}`,
      amount: Number(amount.toFixed(2)),
      status: 'Completed',
      timestamp: formatNowTs(),
      note: `Entry on ${selection} (x${multiplier}) · ${period}`,
    };
    store.transactions.unshift(tx);

    scheduleLocalSave();
    void syncUserToSupabase(user);
    void syncBetToSupabase(bet);
    void syncTxToSupabase(tx);
    void syncPlatformKeyToSupabase('admin_tick', { at: Date.now() });

    broadcastUserUpdate(user);
    broadcastAdminRefresh();

    res.json({ ok: true, user: toSafeUser(user), bet, transaction: tx });
  });

  app.post('/api/bets/sync-tx', requireUser, (req, res) => {
    const user = (req as Request & { authUser: StoredUser }).authUser;
    if (!user.hasDeposited || Number(user.totalDeposit || 0) <= 0) {
      res.status(403).json({ ok: false, error: 'Please make a deposit before playing.' });
      return;
    }
    const kind = String(req.body?.kind || '');
    const amount = Number(req.body?.amount);
    const method = String(req.body?.method || 'Game').slice(0, 50);
    const note = String(req.body?.note || '').slice(0, 140);

    if (!['bet', 'win', 'refund'].includes(kind) || !Number.isFinite(amount) || amount <= 0 || amount > 100_000) {
      res.status(400).json({ ok: false, error: 'Invalid transaction sync payload.' });
      return;
    }

    if (!store.activeStakes) store.activeStakes = {};
    const nowMs = Date.now();
    const prevStake = store.activeStakes[user.id];
    const stakeFresh = prevStake && nowMs - prevStake.updatedAt < 15 * 60 * 1000;
    const openStake = stakeFresh ? Number(prevStake.openStake || 0) : 0;
    const winBudget = stakeFresh ? Number(prevStake.winBudget || 0) : 0;
    const lastBet = stakeFresh ? Number(prevStake.lastBet || 0) : 0;
    const isCrash = method.toLowerCase().includes('crash');
    const maxMultiplier = isCrash ? 50 : 20;

    if (kind === 'bet') {
      if (amount > user.balance) {
        res.status(400).json({ ok: false, error: 'Insufficient balance.' });
        return;
      }
      user.balance = Number((user.balance - amount).toFixed(2));
      user.exp += Math.max(1, Math.round(amount * 10));
      addCompletedTurnover(user.id, amount);
      store.activeStakes[user.id] = {
        openStake: Number((openStake + amount).toFixed(2)),
        winBudget: Number(Math.min(200_000, winBudget + amount * maxMultiplier).toFixed(2)),
        lastBet: Number(amount.toFixed(2)),
        updatedAt: nowMs,
      };
    } else if (kind === 'refund') {
      if (openStake <= 0 || amount > Number((openStake + 0.01).toFixed(2))) {
        res.status(400).json({ ok: false, error: 'No matching active bet to refund.' });
        return;
      }
      user.balance = Number((user.balance + amount).toFixed(2));
      addCompletedTurnover(user.id, -amount);
      store.activeStakes[user.id] = {
        openStake: Math.max(0, Number((openStake - amount).toFixed(2))),
        winBudget: Math.max(0, Number((winBudget - amount * maxMultiplier).toFixed(2))),
        lastBet,
        updatedAt: nowMs,
      };
    } else {
      if (winBudget <= 0 || amount > Number((winBudget + 0.01).toFixed(2))) {
        res.status(400).json({ ok: false, error: 'Payout exceeds verified wager limit.' });
        return;
      }
      user.balance = Number((user.balance + amount).toFixed(2));
      store.activeStakes[user.id] = {
        openStake: Math.max(0, Number((openStake - Math.min(openStake, lastBet)).toFixed(2))),
        winBudget: Math.max(0, Number((winBudget - amount).toFixed(2))),
        lastBet: openStake > lastBet ? lastBet : 0,
        updatedAt: nowMs,
      };
    }

    const tx: StoredTransaction = {
      id: makeOrderNo(kind === 'bet' ? 'GMB' : kind === 'win' ? 'GMW' : 'GMR'),
      userId: user.id,
      type: kind === 'bet' ? 'Game Play' : kind === 'win' ? 'Game Win' : 'Bonus',
      method,
      amount: Number(amount.toFixed(2)),
      status: 'Completed',
      timestamp: formatNowTs(),
      note,
    };
    store.transactions.unshift(tx);
    scheduleLocalSave();
    void syncUserToSupabase(user);
    void syncTxToSupabase(tx);
    void syncPlatformKeyToSupabase('active_stakes', store.activeStakes);
    void syncPlatformKeyToSupabase('admin_tick', { at: Date.now() });

    broadcastUserUpdate(user);
    broadcastAdminRefresh();
    res.json({ ok: true, user: toSafeUser(user), transaction: tx });
  });

  // =====================================================================
  // Admin Auth & One-Time First-Run Setup
  // =====================================================================
  const requireAdmin = (req: Request, res: Response, next: NextFunction) => {
    const auth = getAdminFromRequest(req);
    if (!auth) {
      res.status(401).json({ ok: false, error: 'Admin authentication required.' });
      return;
    }
    next();
  };

  app.get('/api/admin/status', (req, res) => {
    const auth = getAdminFromRequest(req);
    res.json({
      ok: true,
      authenticated: Boolean(auth),
      needsSetup: !ADMIN_PASSCODE_ENV && !store.adminPasswordHash,
      usingEnvPasscode: Boolean(ADMIN_PASSCODE_ENV),
      storageMode: HAS_SUPABASE ? 'supabase' : 'local-realtime',
    });
  });

  app.post('/api/admin/setup', (req, res) => {
    if (ADMIN_PASSCODE_ENV || store.adminPasswordHash) {
      res.status(403).json({ ok: false, error: 'Admin password is already configured.' });
      return;
    }
    const password = String(req.body?.password || '');
    const confirmPassword = String(req.body?.confirmPassword || '');
    if (password.length < 6) {
      res.status(400).json({ ok: false, error: 'Admin password must be at least 6 characters.' });
      return;
    }
    if (password !== confirmPassword) {
      res.status(400).json({ ok: false, error: 'Passwords do not match.' });
      return;
    }

    const hash = hashPassword(password);
    store.adminPasswordHash = hash;
    scheduleLocalSave();
    void syncPlatformKeyToSupabase('admin_auth', { hash });

    const token = signToken({ sub: 'admin', role: 'admin' }, 60 * 60 * 12);
    setSessionCookie(res, 'l7_admin_session', token, 60 * 60 * 12, req);
    res.json({ ok: true, token });
  });

  app.post('/api/admin/login', (req, res) => {
    const clientIp = getClientIp(req);
    if (!checkRateLimit(clientIp, 'admin_login', 8, 10 * 60 * 1000)) {
      res.status(429).json({ ok: false, error: 'Too many admin login attempts. Wait 10 minutes.' });
      return;
    }
    const password = String(req.body?.password || '');
    if (!password) {
      res.status(400).json({ ok: false, error: 'Enter admin password.' });
      return;
    }

    let valid = false;
    if (ADMIN_PASSCODE_ENV) {
      // Configured env passcode always overrides claimed fallback hash
      valid = verifyPlainSecret(password, ADMIN_PASSCODE_ENV);
    } else if (store.adminPasswordHash) {
      valid = verifyPassword(password, store.adminPasswordHash);
    } else {
      res.status(400).json({ ok: false, error: 'Complete initial admin setup first.' });
      return;
    }

    if (!valid) {
      res.status(401).json({ ok: false, error: 'Incorrect admin password.' });
      return;
    }

    const token = signToken({ sub: 'admin', role: 'admin' }, 60 * 60 * 12);
    setSessionCookie(res, 'l7_admin_session', token, 60 * 60 * 12, req);
    res.json({ ok: true, token });
  });

  app.post('/api/admin/logout', (req, res) => {
    const auth = getAdminFromRequest(req);
    if (auth) revokedTokens.add(auth.token);
    clearSessionCookie(res, 'l7_admin_session', req);
    res.json({ ok: true });
  });

  // =====================================================================
  // Protected Admin Controller Endpoints (A-to-Z Site Control)
  // =====================================================================
  app.get('/api/admin/overview', requireAdmin, (_req, res) => {
    settleAllOverduePendingBets();
    res.json({ ok: true, ...buildAdminOverview() });
  });

  app.post('/api/admin/wingo/override', requireAdmin, (req, res) => {
    const mode = String(req.body?.mode || '30s') as WinGoMode;
    if (!ALL_MODES.includes(mode)) {
      res.status(400).json({ ok: false, error: 'Invalid WinGo mode.' });
      return;
    }
    const rawNum = req.body?.number;
    const rawPeriod = req.body?.period ? String(req.body.period).trim() : null;
    const activePeriod = getServerDhakaPeriodId(mode, 0);

    if (rawNum === null || rawNum === undefined || rawNum === '') {
      delete store.wingoOverrides[mode];
      void syncPlatformKeyToSupabase('wingo_overrides', store.wingoOverrides);
    } else {
      const num = Math.floor(Number(rawNum));
      if (!Number.isFinite(num) || num < 0 || num > 9) {
        res.status(400).json({ ok: false, error: 'Number must be between 0 and 9.' });
        return;
      }
      // Lock strictly to the target active period (never let older periods steal it)
      const targetPeriod =
        rawPeriod && /^\d{10,24}$/.test(rawPeriod) && rawPeriod >= activePeriod
          ? rawPeriod
          : activePeriod;

      store.wingoOverrides[mode] = {
        mode,
        number: num,
        period: targetPeriod,
        setAt: new Date().toISOString(),
      };

      // Remove any prematurely cached draw for this active/future target period after locking override
      void syncPlatformKeyToSupabase('wingo_overrides', store.wingoOverrides);
      const cacheKey = `${mode}:${targetPeriod}`;
      if (store.wingoResults[cacheKey]) {
        delete store.wingoResults[cacheKey];
        if (supabaseAdmin) {
          void supabaseAdmin
            .from('l7_wingo_results')
            .delete()
            .eq('mode', mode)
            .eq('period', targetPeriod);
        }
      }
    }

    scheduleLocalSave();
    void syncPlatformKeyToSupabase('admin_tick', { at: Date.now() });
    broadcastAdminRefresh();

    res.json({ ok: true, wingoOverrides: store.wingoOverrides, serverTimeMs: Date.now() });
  });

  app.post('/api/admin/lottery/override', requireAdmin, (req, res) => {
    const game = String(req.body?.game || '') as LotteryGameType;
    const mode = String(req.body?.mode || '1m') as LotteryInterval;
    if (!LOTTERY_GAMES.includes(game) || !LOTTERY_INTERVAL_LIST.includes(mode)) {
      res.status(400).json({ ok: false, error: 'Invalid lottery game or mode.' });
      return;
    }
    if (!store.lotteryOverrides) store.lotteryOverrides = {};
    const key = `${game}:${mode}`;

    if (req.body?.clear === true) {
      delete store.lotteryOverrides[key];
    } else if (game === 'k3') {
      const dice = req.body?.dice;
      if (!Array.isArray(dice) || dice.length !== 3) {
        res.status(400).json({ ok: false, error: 'Provide exactly 3 dice values (1–6).' });
        return;
      }
      const parsed = dice.map((d) => Math.floor(Number(d))) as [number, number, number];
      if (parsed.some((d) => !Number.isFinite(d) || d < 1 || d > 6)) {
        res.status(400).json({ ok: false, error: 'Each die must be between 1 and 6.' });
        return;
      }
      store.lotteryOverrides[key] = { game, mode, dice: parsed, setAt: new Date().toISOString() };
    } else if (game === '5d') {
      const digits = req.body?.digits;
      if (!Array.isArray(digits) || digits.length !== 5) {
        res.status(400).json({ ok: false, error: 'Provide exactly 5 digits (0–9).' });
        return;
      }
      const parsed = digits.map((d) => Math.floor(Number(d))) as [number, number, number, number, number];
      if (parsed.some((d) => !Number.isFinite(d) || d < 0 || d > 9)) {
        res.status(400).json({ ok: false, error: 'Each digit must be between 0 and 9.' });
        return;
      }
      store.lotteryOverrides[key] = { game, mode, digits: parsed, setAt: new Date().toISOString() };
    } else {
      const num = Math.floor(Number(req.body?.number));
      if (!Number.isFinite(num) || num < 0 || num > 9) {
        res.status(400).json({ ok: false, error: 'TrxWinGo number must be between 0 and 9.' });
        return;
      }
      store.lotteryOverrides[key] = { game, mode, number: num, setAt: new Date().toISOString() };
    }

    scheduleLocalSave();
    void syncPlatformKeyToSupabase('lottery_overrides', store.lotteryOverrides);
    void syncPlatformKeyToSupabase('admin_tick', { at: Date.now() });
    broadcastAdminRefresh();
    res.json({ ok: true, lotteryOverrides: store.lotteryOverrides });
  });

  app.post('/api/admin/crash/control', requireAdmin, (req, res) => {
    const rawPoint = req.body?.nextCrashPoint;
    if (rawPoint === null || rawPoint === undefined || rawPoint === '') {
      store.crashControl.nextCrashPoint = null;
    } else {
      const val = Number(rawPoint);
      if (!Number.isFinite(val) || val < 1.0 || val > 500) {
        res.status(400).json({ ok: false, error: 'Crash point must be between 1.00 and 500.' });
        return;
      }
      store.crashControl.nextCrashPoint = Number(val.toFixed(2));
    }
    if (typeof req.body?.hardMode === 'boolean') {
      store.crashControl.hardMode = req.body.hardMode;
    }
    store.crashControl.updatedAt = new Date().toISOString();

    scheduleLocalSave();
    void syncPlatformKeyToSupabase('crash_control', store.crashControl);
    broadcastEvent('site', buildPublicPayload());
    broadcastAdminRefresh();

    res.json({ ok: true, crashControl: store.crashControl });
  });

  app.post('/api/admin/site', requireAdmin, (req, res) => {
    const body = req.body || {};
    const next: SiteSettings = { ...store.site };

    if (typeof body.siteName === 'string' && body.siteName.trim()) {
      next.siteName = body.siteName.trim().slice(0, 40);
    }
    if (typeof body.announcementText === 'string') {
      next.announcementText = body.announcementText.trim().slice(0, 400);
    }
    if (typeof body.announcementTitle === 'string') {
      next.announcementTitle = body.announcementTitle.trim().slice(0, 100);
    }
    if (typeof body.announcementDetail === 'string') {
      next.announcementDetail = body.announcementDetail.trim().slice(0, 1000);
    }
    if (typeof body.maintenanceMessage === 'string') {
      next.maintenanceMessage = body.maintenanceMessage.trim().slice(0, 300);
    }
    if (typeof body.defaultInviteCode === 'string') {
      next.defaultInviteCode = body.defaultInviteCode.trim().slice(0, 32);
    }

    const boolKeys: (keyof SiteSettings)[] = [
      'maintenanceMode',
      'registrationEnabled',
      'depositsEnabled',
      'withdrawalsEnabled',
      'wingoEnabled',
      'crashEnabled',
      'superAceEnabled',
    ];
    for (const k of boolKeys) {
      if (typeof body[k] === 'boolean') {
        (next as unknown as Record<string, unknown>)[k] = body[k];
      }
    }

    if (body.minDeposit !== undefined) {
      const v = Number(body.minDeposit);
      if (Number.isFinite(v) && v >= 1) next.minDeposit = Number(v.toFixed(2));
    }
    if (body.minWithdraw !== undefined) {
      const v = Number(body.minWithdraw);
      if (Number.isFinite(v) && v >= 1) next.minWithdraw = Number(v.toFixed(2));
    }

    if (Array.isArray(body.banners)) {
      next.banners = body.banners
        .slice(0, 12)
        .map((b: Partial<HomeBannerItem>, idx: number) => ({
          id: String(b.id || `banner-${Date.now()}-${idx}`).slice(0, 60),
          src: sanitizeSafeUrl(String(b.src || ''), '/assets/banners/home_video_banner.png'),
          alt: String(b.alt || 'Homepage Banner').slice(0, 160),
          to: sanitizeSafeUrl(String(b.to || '/activity'), '/activity'),
          active: b.active !== false,
        }))
        .filter((b: HomeBannerItem) => Boolean(b.src));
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
    store.site = next;

    scheduleLocalSave();
    void syncPlatformKeyToSupabase('site_settings', store.site);
    broadcastEvent('site', buildPublicPayload());
    broadcastAdminRefresh();

    res.json({ ok: true, site: store.site });
  });

  app.post('/api/admin/users/:id/balance', requireAdmin, (req, res) => {
    const user = store.users.find((u) => u.id === req.params.id);
    if (!user) {
      res.status(404).json({ ok: false, error: 'User not found.' });
      return;
    }
    const mode = String(req.body?.mode || 'add');
    const amount = Number(req.body?.amount);
    const note = String(req.body?.note || 'Admin balance adjustment').slice(0, 140);

    if (!Number.isFinite(amount) || amount < 0 || amount > 100_000_000) {
      res.status(400).json({ ok: false, error: 'Invalid balance amount.' });
      return;
    }

    let delta = 0;
    if (mode === 'add') {
      delta = amount;
      user.balance = Number((user.balance + amount).toFixed(2));
      if (req.body?.countAsDeposit && amount > 0) {
        user.hasDeposited = true;
        user.totalDeposit = Number((user.totalDeposit + amount).toFixed(2));
        addRequiredTurnover(user.id, amount, 1);
      }
    } else if (mode === 'deduct') {
      const nextBal = Math.max(0, Number((user.balance - amount).toFixed(2)));
      delta = nextBal - user.balance;
      user.balance = nextBal;
    } else if (mode === 'set') {
      delta = Number((amount - user.balance).toFixed(2));
      user.balance = Number(amount.toFixed(2));
    } else {
      res.status(400).json({ ok: false, error: 'Invalid balance operation.' });
      return;
    }

    const tx: StoredTransaction = {
      id: makeOrderNo('ADM'),
      userId: user.id,
      type: delta >= 0 ? 'Bonus' : 'Withdraw',
      method: 'Admin Control',
      amount: Math.abs(Number(delta.toFixed(2))),
      status: 'Completed',
      timestamp: formatNowTs(),
      note,
    };
    store.transactions.unshift(tx);

    scheduleLocalSave();
    void syncUserToSupabase(user);
    void syncTxToSupabase(tx);
    void syncPlatformKeyToSupabase('admin_tick', { at: Date.now() });

    broadcastUserUpdate(user);
    if (mode === 'add' && req.body?.countAsDeposit && amount > 0) {
      notifyUplines(user, 6);
    }
    broadcastAdminRefresh();

    res.json({ ok: true, user: toSafeUser(user) });
  });

  app.post('/api/admin/users/:id/ban', requireAdmin, (req, res) => {
    const user = store.users.find((u) => u.id === req.params.id);
    if (!user) {
      res.status(404).json({ ok: false, error: 'User not found.' });
      return;
    }
    const banned = Boolean(req.body?.banned);
    user.isBanned = banned;
    user.banReason = banned ? String(req.body?.reason || 'Policy violation').slice(0, 180) : null;

    scheduleLocalSave();
    void syncUserToSupabase(user);
    broadcastUserUpdate(user);
    broadcastAdminRefresh();

    res.json({ ok: true, user: toSafeUser(user) });
  });

  app.post('/api/admin/users/:id/update', requireAdmin, (req, res) => {
    const user = store.users.find((u) => u.id === req.params.id);
    if (!user) {
      res.status(404).json({ ok: false, error: 'User not found.' });
      return;
    }
    const body = req.body || {};
    if (typeof body.username === 'string' && body.username.trim()) {
      user.username = body.username.trim().slice(0, 40);
    }
    if (typeof body.phone === 'string' && /^[0-9+]{8,15}$/.test(body.phone.trim())) {
      const candidate = body.phone.trim();
      const collision = store.users.some((u) => u.id !== user.id && u.phone === candidate);
      if (!collision) user.phone = candidate;
    }
    if (body.vipLevel !== undefined) {
      const v = Math.floor(Number(body.vipLevel));
      if (Number.isFinite(v) && v >= 0 && v <= 10) user.vipLevel = v;
    }
    if (body.exp !== undefined) {
      const e = Math.floor(Number(body.exp));
      if (Number.isFinite(e) && e >= 0) user.exp = e;
    }
    if (typeof body.hasDeposited === 'boolean') {
      user.hasDeposited = body.hasDeposited;
    }
    if (typeof body.newPassword === 'string' && body.newPassword.length >= 6) {
      user.passwordHash = hashPassword(body.newPassword);
    }

    scheduleLocalSave();
    void syncUserToSupabase(user);
    broadcastUserUpdate(user);
    broadcastAdminRefresh();

    res.json({ ok: true, user: toSafeUser(user) });
  });

  // One-click Admin Login Into Any User Account
  app.post('/api/admin/users/:id/impersonate', requireAdmin, (req, res) => {
    const user = store.users.find((u) => u.id === req.params.id);
    if (!user) {
      res.status(404).json({ ok: false, error: 'User not found.' });
      return;
    }
    const token = signToken({ sub: user.id, role: 'user', impersonatedByAdmin: true }, 60 * 60 * 2);
    setSessionCookie(res, 'l7_user_session', token, 60 * 60 * 2, req);
    res.json({
      ok: true,
      user: toSafeUser(user),
      token,
      transactions: store.transactions.filter((t) => t.userId === user.id).slice(0, 100),
      bets: store.bets.filter((b) => b.userId === user.id && !isExpiredWingoBet(b)).slice(0, 100),
    });
  });

  app.post('/api/admin/transactions/:txId/status', requireAdmin, (req, res) => {
    const tx = store.transactions.find((t) => t.id === req.params.txId);
    if (!tx) {
      res.status(404).json({ ok: false, error: 'Transaction not found.' });
      return;
    }
    const nextStatus = String(req.body?.status || '').slice(0, 32);
    if (!['Completed', 'Rejected', 'Pending'].includes(nextStatus)) {
      res.status(400).json({ ok: false, error: 'Invalid status.' });
      return;
    }
    const adminNote = String(req.body?.note ?? req.body?.remark ?? '').trim().slice(0, 300);
    const hasAdminNoteField = req.body?.note !== undefined || req.body?.remark !== undefined;
    const prevStatus = tx.status;

    if (prevStatus === nextStatus) {
      if (hasAdminNoteField && adminNote) {
        tx.remark = adminNote;
        tx.note = applyAdminNoteToNote(tx.note, adminNote);
        scheduleLocalSave();
        void syncTxToSupabase(tx);
        void syncPlatformKeyToSupabase('admin_tick', { at: Date.now() });
        const existingOwner = store.users.find((u) => u.id === tx.userId);
        if (existingOwner) broadcastUserUpdate(existingOwner);
        broadcastAdminRefresh();
      }
      res.json({ ok: true, transaction: tx });
      return;
    }
    tx.status = nextStatus;
    if (adminNote) {
      tx.remark = adminNote;
      tx.note = applyAdminNoteToNote(tx.note, adminNote);
    }

    const owner = store.users.find((u) => u.id === tx.userId);

    // Approve pending Deposit -> credit balance immediately, add 1x deposit amount turnover, and auto-credit First Deposit Bonus once
    if (tx.type === 'Deposit' && prevStatus === 'Pending' && nextStatus === 'Completed' && owner) {
      const credited = Number((tx.receivedAmount ?? tx.amount).toFixed(2));
      const baseDeposit = Number(tx.amount);
      const isFirstDeposit = !owner.hasDeposited && Number(owner.totalDeposit || 0) <= 0;
      if (!store.firstDepositBonuses) store.firstDepositBonuses = {};
      const matchedTier =
        isFirstDeposit && !store.firstDepositBonuses[owner.id]
          ? matchFirstDepositTier(baseDeposit)
          : null;

      owner.balance = Number((owner.balance + credited + (matchedTier ? matchedTier.bonus : 0)).toFixed(2));
      owner.totalDeposit = Number((owner.totalDeposit + credited).toFixed(2));
      owner.hasDeposited = true;
      addRequiredTurnover(owner.id, Math.max(baseDeposit, credited), 1);

      if (matchedTier) {
        const record: FirstDepositBonusRecord = {
          tier: matchedTier.min,
          bonus: matchedTier.bonus,
          depositAmount: Number(baseDeposit.toFixed(2)),
          claimedAt: new Date().toISOString(),
        };
        store.firstDepositBonuses[owner.id] = record;
        const bonusTx: StoredTransaction = {
          id: makeOrderNo('FDB'),
          userId: owner.id,
          type: 'Bonus',
          method: 'First Deposit Bonus',
          amount: matchedTier.bonus,
          status: 'Completed',
          timestamp: formatNowTs(),
          note: `First deposit bonus (৳${matchedTier.min} deposit → +৳${matchedTier.bonus})`,
        };
        store.transactions.unshift(bonusTx);
        void syncTxToSupabase(bonusTx);
        void syncPlatformKeyToSupabase('first_deposit_bonuses', store.firstDepositBonuses);
      }

      void syncUserToSupabase(owner);
      broadcastUserUpdate(owner);
      // Push instant Agency/Promotion refresh to all uplines (up to 6 levels)
      notifyUplines(owner, 6);
    }

    // Refund user balance if a pending withdrawal is rejected
    if (tx.type === 'Withdraw' && prevStatus === 'Pending' && nextStatus === 'Rejected' && owner) {
      owner.balance = Number((owner.balance + tx.amount).toFixed(2));
      owner.totalWithdraw = Math.max(0, Number((owner.totalWithdraw - tx.amount).toFixed(2)));
      void syncUserToSupabase(owner);
      broadcastUserUpdate(owner);
    } else if (owner && (prevStatus !== nextStatus)) {
      broadcastUserUpdate(owner);
    }

    scheduleLocalSave();
    void syncTxToSupabase(tx);
    void syncPlatformKeyToSupabase('admin_tick', { at: Date.now() });
    broadcastAdminRefresh();
    res.json({ ok: true, transaction: tx });
  });

  // ---- Admin Gift Code Management ----
  app.get('/api/admin/gift-codes', requireAdmin, (_req, res) => {
    res.json({ ok: true, giftCodes: store.giftCodes || [] });
  });

  app.post('/api/admin/gift-codes', requireAdmin, (req, res) => {
    const amount = Number(req.body?.amount);
    const maxUses = Math.max(1, Math.min(10_000, Math.floor(Number(req.body?.maxUses || 1))));
    const rawMult = req.body?.turnoverMultiplier;
    const turnoverMultiplier =
      rawMult !== undefined && rawMult !== '' && Number.isFinite(Number(rawMult))
        ? Math.max(0, Math.min(50, Number(Number(rawMult).toFixed(2))))
        : 15;
    const note = String(req.body?.note || '').slice(0, 120);
    let code = String(req.body?.code || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');

    if (!Number.isFinite(amount) || amount <= 0 || amount > 1_000_000) {
      res.status(400).json({ ok: false, error: 'Enter a valid gift code amount.' });
      return;
    }
    if (!code) {
      code = `L7${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    }
    if (!store.giftCodes) store.giftCodes = [];
    if (store.giftCodes.some((g) => g.code.toUpperCase() === code)) {
      res.status(409).json({ ok: false, error: 'That gift code already exists.' });
      return;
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
      createdAt: formatNowTs(),
    };
    store.giftCodes.unshift(record);
    scheduleLocalSave();
    void syncPlatformKeyToSupabase('gift_codes', { codes: store.giftCodes });
    void syncPlatformKeyToSupabase('admin_tick', { at: Date.now() });
    broadcastAdminRefresh();
    res.json({ ok: true, giftCode: record, giftCodes: store.giftCodes });
  });

  app.post('/api/admin/gift-codes/:id/toggle', requireAdmin, (req, res) => {
    if (!store.giftCodes) store.giftCodes = [];
    const target = store.giftCodes.find((g) => g.id === req.params.id);
    if (!target) {
      res.status(404).json({ ok: false, error: 'Gift code not found.' });
      return;
    }
    target.active = !target.active;
    scheduleLocalSave();
    void syncPlatformKeyToSupabase('gift_codes', { codes: store.giftCodes });
    broadcastAdminRefresh();
    res.json({ ok: true, giftCodes: store.giftCodes });
  });

  app.delete('/api/admin/gift-codes/:id', requireAdmin, (req, res) => {
    if (!store.giftCodes) store.giftCodes = [];
    store.giftCodes = store.giftCodes.filter((g) => g.id !== req.params.id);
    scheduleLocalSave();
    void syncPlatformKeyToSupabase('gift_codes', { codes: store.giftCodes });
    broadcastAdminRefresh();
    res.json({ ok: true, giftCodes: store.giftCodes });
  });

  // ---- Admin Reset All Registered Users (keeps site settings, banners, admin auth & gift codes) ----
  app.post('/api/admin/users/reset-all', requireAdmin, async (req, res) => {
    const confirm = String(req.body?.confirm || '').trim();
    if (confirm !== 'DELETE_ALL_USERS') {
      res.status(400).json({ ok: false, error: 'Confirmation phrase DELETE_ALL_USERS is required.' });
      return;
    }
    const deletedCount = store.users.length;
    store.users = [];
    store.transactions = [];
    store.bets = [];
    store.userTurnover = {};
    store.bankCards = {};
    store.vipClaims = {};
    store.firstDepositBonuses = {};
    store.agencyCommission = createEmptyLedgerState();
    store.ipRegistry = {};
    store.activeStakes = {};
    if (Array.isArray(store.giftCodes)) {
      store.giftCodes = store.giftCodes.map((g) => ({ ...g, usedBy: [] }));
    }
    scheduleLocalSave();

    if (supabaseAdmin) {
      try {
        await supabaseAdmin.from('l7_bets').delete().neq('id', '__none__');
        await supabaseAdmin.from('l7_transactions').delete().neq('id', '__none__');
        await supabaseAdmin.from('l7_users').delete().neq('id', '__none__');
        await Promise.all([
          syncPlatformKeyToSupabase('user_turnover', {}),
          syncPlatformKeyToSupabase('bank_cards', {}),
          syncPlatformKeyToSupabase('vip_claims', {}),
          syncPlatformKeyToSupabase('first_deposit_bonuses', {}),
          syncPlatformKeyToSupabase('agency_commission_state', store.agencyCommission),
          syncPlatformKeyToSupabase('ip_registry', {}),
          syncPlatformKeyToSupabase('active_stakes', {}),
          syncPlatformKeyToSupabase('gift_codes', { codes: store.giftCodes || [] }),
          syncPlatformKeyToSupabase('admin_tick', { at: Date.now() }),
        ]);
      } catch (err) {
        console.warn('Supabase reset-all error:', err);
        res.status(500).json({ ok: false, error: 'Failed to clear Supabase database tables.' });
        return;
      }
    }

    broadcastAdminRefresh();
    res.json({ ok: true, deletedCount });
  });

  // =====================================================================
  // Vite Dev Middleware or Static Production Build
  // =====================================================================
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `L7 Server running on http://0.0.0.0:${PORT} · Sync mode: ${
        HAS_SUPABASE ? 'Supabase Realtime' : 'Local Live Server (SSE)'
      }`
    );
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
