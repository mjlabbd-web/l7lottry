import { WinGoMode, WinGoResult } from './platform';

export interface HomeBannerItem {
  id: string;
  src: string;
  alt: string;
  to: string;
  active: boolean;
}

export interface DepositNumberItem {
  id: string;
  method: 'Nagad' | 'bKash';
  label: string;
  walletNo: string;
  min: number;
  max: number;
  active: boolean;
}

export interface SiteSettings {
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

export interface WinGoOverrideEntry {
  mode: WinGoMode;
  number: number; // 0..9
  period?: string | null; // null = applies to the very next closing draw for that mode
  setAt: string;
}

export type WinGoOverridesMap = Partial<Record<WinGoMode, WinGoOverrideEntry>>;

export interface LotteryOverrideEntry {
  game: 'k3' | '5d' | 'trx';
  mode: '1m' | '3m' | '5m' | '10m';
  dice?: [number, number, number];
  digits?: [number, number, number, number, number];
  number?: number;
  setAt: string;
}

export type LotteryOverridesMap = Record<string, LotteryOverrideEntry>;

export interface CrashAdminControl {
  nextCrashPoint: number | null; // null = standard hard Spribe algorithm
  hardMode: boolean;
  updatedAt: string;
}

export interface AdminUserRecord {
  id: string;
  username: string;
  phone: string;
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
  requiredTurnover?: number;
  completedTurnover?: number;
  remainingTurnover?: number;
  ip?: string | null;
  deviceId?: string | null;
}

export interface GiftCodeRecord {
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

export interface ServerTransaction {
  id: string;
  userId: string;
  username?: string;
  phone?: string;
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

export interface ServerBetRecord {
  id: string;
  userId: string;
  username?: string;
  mode: WinGoMode;
  period: string;
  selection: string;
  multiplier: number;
  amount: number;
  status: 'Pending' | 'Won' | 'Lost';
  payout: number;
  timestamp: string;
}

export interface AdminOverviewStats {
  totalUsers: number;
  totalDepositUsers: number;
  bannedUsers: number;
  totalDepositAmount: number;
  totalWithdrawAmount: number;
  totalUserBalances: number;
  totalBetsCount: number;
  pendingWithdrawCount: number;
  pendingDepositCount: number;
}

export interface PublicSitePayload {
  site: SiteSettings;
  wingoOverridesActive: Record<WinGoMode, boolean>;
  crashControl: { hardMode: boolean };
  supabaseEnabled: boolean;
  recentResults: Record<WinGoMode, WinGoResult[]>;
  serverTimeMs?: number;
}

export interface AdminOverviewPayload {
  stats: AdminOverviewStats;
  users: AdminUserRecord[];
  transactions: ServerTransaction[];
  bets: ServerBetRecord[];
  site: SiteSettings;
  wingoOverrides: WinGoOverridesMap;
  lotteryOverrides?: LotteryOverridesMap;
  crashControl: CrashAdminControl;
  giftCodes: GiftCodeRecord[];
  storageMode: 'supabase' | 'local-realtime';
  supabaseConfigured: boolean;
  supabaseUrlPresent: boolean;
  supabaseAnonPresent: boolean;
  supabaseServicePresent: boolean;
  adminPasscodeFromEnv: boolean;
  serverTimeMs?: number;
}
