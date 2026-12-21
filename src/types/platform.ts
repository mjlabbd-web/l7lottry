export enum WinGoMode {
  SEC_30 = '30s',
  MIN_1 = '1m',
  MIN_3 = '3m',
  MIN_5 = '5m',
}

export enum DepositMethod {
  NAGAD = 'Nagad',
  BKASH = 'bKash',
  USDT = 'USDT',
}

export enum WithdrawMethod {
  EWALLET = 'E-Wallet',
  USDT = 'USDT',
  BKASH = 'bKash',
}

export enum TransactionType {
  DEPOSIT = 'Deposit',
  WITHDRAW = 'Withdraw',
  BET = 'Game Play',
  WIN = 'Game Win',
  BONUS = 'Bonus',
}

export enum TransactionStatus {
  COMPLETED = 'Completed',
  PENDING = 'Pending',
  REJECTED = 'Rejected',
}

export interface BankCardEntry {
  provider: 'BKASH' | 'NAGAD';
  holderName: string;
  walletNumber: string;
  maskedNumber: string;
  createdAt: string;
}

export type VipClaimsMap = Record<string, number>;

export interface FirstDepositBonusRecord {
  tier: number;
  bonus: number;
  depositAmount: number;
  claimedAt: string;
}

export interface DemoUser {
  id: string;
  username: string;
  phone: string;
  vipLevel: number;
  exp: number;
  inviteCode: string;
  createdAt: string;
  isGuest?: boolean;
  referredBy?: string | null;
  balance?: number;
  totalDeposit?: number;
  totalWithdraw?: number;
  hasDeposited?: boolean;
  isBanned?: boolean;
  banReason?: string | null;
  lastLoginAt?: string | null;
  requiredTurnover?: number;
  completedTurnover?: number;
  remainingTurnover?: number;
  bankCards?: BankCardEntry[];
  vipClaims?: VipClaimsMap;
  firstDepositBonus?: FirstDepositBonusRecord | null;
}

export interface WinGoResult {
  period: string;
  number: number;
  size: 'Big' | 'Small';
  colors: ('green' | 'red' | 'violet')[];
  timestamp: string;
}

export interface DemoBet {
  id: string;
  mode: WinGoMode | '10m';
  period: string;
  selection: string;
  multiplier: number;
  amount: number;
  status: 'Pending' | 'Won' | 'Lost';
  payout: number;
  timestamp?: string;
}

export interface TransactionRecord {
  id: string;
  type: TransactionType;
  method: string;
  channel?: string;
  amount: number;
  receivedAmount?: number;
  status: TransactionStatus;
  timestamp: string;
  note: string;
  remark?: string;
}

export interface GameWalletItem {
  id: string;
  name: string;
  balance: number;
  accent: string;
}

export interface VipTierInfo {
  level: number;
  name: string;
  requiredExp: number;
  levelUpReward: number;
  monthlyReward: number;
  safeReward: number;
  rebateRate: string;
  badgeColor: string;
}
