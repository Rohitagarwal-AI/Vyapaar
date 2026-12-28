import { initialStore } from '../data/mockData';
import type { BusinessStore, MerchantAccount, NewAccountInput, SessionUser } from '../types';

const ACCOUNTS_KEY = 'vyapaar-accounts-v1';
const SESSION_KEY = 'vyapaar-session-v1';
const LEGACY_WORKSPACE_KEY = 'vyapaar-premium-store-v1';
const WORKSPACE_PREFIX = 'vyapaar-workspace-v1-';

const demoAccount: MerchantAccount = {
  id: 'demo-owner',
  fullName: 'Mohit Agarwal',
  shopName: 'Mohit Plywood & Hardware',
  email: 'demo@ilikedata.example',
  phone: '+91 98765 43210',
  password: 'demo123',
  businessType: 'Plywood & Hardware Retail',
  role: 'Owner',
  createdAt: '2026-05-31T00:00:00.000Z',
};

const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
const workspaceKey = (accountId: string) => `${WORKSPACE_PREFIX}${accountId}`;

const safeParse = <T,>(value: string | null): T | null => {
  if (!value) return null;
  try {
    return JSON.parse(value) as T;
  } catch {
    return null;
  }
};

export const getAccounts = (): MerchantAccount[] => {
  const saved = safeParse<MerchantAccount[]>(localStorage.getItem(ACCOUNTS_KEY));
  if (saved?.length) return saved;
  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify([demoAccount]));
  return [demoAccount];
};

export const getSession = (): SessionUser | null => {
  const session = safeParse<SessionUser>(localStorage.getItem(SESSION_KEY));
  if (!session) return null;
  return getAccounts().some((account) => account.id === session.accountId) ? session : null;
};

export const saveSession = (accountId: string): SessionUser => {
  const session = { accountId, signedInAt: new Date().toISOString() };
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  return session;
};

export const clearSession = () => localStorage.removeItem(SESSION_KEY);

export const getAccountById = (accountId: string) =>
  getAccounts().find((account) => account.id === accountId) ?? null;

export const authenticateAccount = (identifier: string, password: string) => {
  const normalized = identifier.trim().toLowerCase();
  return getAccounts().find((account) =>
    (account.email.toLowerCase() === normalized || account.phone.replace(/\s/g, '') === identifier.replace(/\s/g, ''))
    && account.password === password,
  ) ?? null;
};

export const createAccount = (input: NewAccountInput): MerchantAccount => {
  const accounts = getAccounts();
  const email = input.email.trim().toLowerCase();
  if (accounts.some((account) => account.email.toLowerCase() === email)) {
    throw new Error('An account with this email already exists.');
  }

  const account: MerchantAccount = {
    id: `merchant-${Date.now()}`,
    fullName: input.fullName.trim(),
    shopName: input.shopName.trim(),
    email,
    phone: input.phone.trim(),
    password: input.password,
    businessType: input.businessType,
    role: 'Owner',
    createdAt: new Date().toISOString(),
  };

  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify([...accounts, account]));
  writeWorkspace(account.id, createEmptyWorkspace(account));
  return account;
};

export const createEmptyWorkspace = (account: Pick<MerchantAccount, 'fullName' | 'shopName' | 'phone'>): BusinessStore => ({
  products: [],
  customers: [],
  orders: [],
  payments: [],
  suppliers: [],
  deliveries: [],
  staff: [],
  settings: {
    shopName: account.shopName,
    ownerName: account.fullName,
    phone: account.phone,
    gstin: '',
    address: '',
    lowStockAlerts: true,
    paymentReminders: true,
    dailySummary: true,
  },
});

export const readWorkspace = (account: MerchantAccount): BusinessStore => {
  const saved = safeParse<BusinessStore>(localStorage.getItem(workspaceKey(account.id)));
  if (saved) return saved;

  if (account.id === demoAccount.id) {
    const legacy = safeParse<BusinessStore>(localStorage.getItem(LEGACY_WORKSPACE_KEY));
    const demoWorkspace = legacy ?? clone(initialStore);
    writeWorkspace(account.id, demoWorkspace);
    return demoWorkspace;
  }

  const workspace = createEmptyWorkspace(account);
  writeWorkspace(account.id, workspace);
  return workspace;
};

export const writeWorkspace = (accountId: string, store: BusinessStore) => {
  localStorage.setItem(workspaceKey(accountId), JSON.stringify(store));
};

export const demoCredentials = {
  email: demoAccount.email,
  password: demoAccount.password,
};
