import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type {
  EssayAnalysis,
  InterviewReport,
  InterviewTurn,
  OrderProduct,
  OrderStatus,
  Scholarship,
  SessionKind,
} from "./types";
import { SPRINT_DAYS, SPRINT_ESSAY_CREDITS, SPRINT_INTERVIEW_CREDITS } from "./types";

export interface Order {
  id: string;
  product: OrderProduct;
  kind?: SessionKind;
  amount: number;
  status: OrderStatus;
  createdAt: string;
  updatedAt: string;
  paidAt?: string;
  sessionId?: string;
  qrString?: string;
  qrUrl?: string;
  providerRef?: string;
  provider: "doku" | "sumopod" | "unconfigured";
  userId?: string;
  userEmail?: string;
  unlockToken?: string;
  lastProviderStatus?: string;
  note?: string;
}

export interface InterviewSession {
  id: string;
  scholarship: Scholarship;
  major: string;
  background: string;
  createdAt: string;
  questionsAsked: number;
  turns: InterviewTurn[];
  unlocked: boolean;
  finished: boolean;
  report?: InterviewReport;
  userId?: string;
  userEmail?: string;
  /** Penanda pemilik sementara untuk sesi tamu (sebelum login). */
  guestId?: string;
}

export interface Quota {
  userId: string;
  email: string;
  plan: "free" | "sprint";
  essayCredits: number;
  interviewCredits: number;
  expiresAt?: string;
  freeEssayUsed: boolean;
  updatedAt: string;
}

export interface EssayRecord {
  id: string;
  userId?: string;
  userEmail?: string;
  /** Penanda pemilik sementara untuk esai tamu (sebelum login). */
  guestId?: string;
  scholarship: Scholarship;
  essayType: string;
  wordCount: number;
  createdAt: string;
  unlocked: boolean;
  analysis: EssayAnalysis;
}

interface Db {
  version: 1;
  orders: Record<string, Order>;
  sessions: Record<string, InterviewSession>;
  essays: Record<string, EssayRecord>;
  quotas: Record<string, Quota>;
}

const DATA_DIR = process.env.ESAID_DATA_DIR || path.join(process.cwd(), ".data");
const DB_FILE = path.join(DATA_DIR, "esaid.json");

const globalRef = globalThis as unknown as { __esaidDb?: Db };

function emptyDb(): Db {
  return { version: 1, orders: {}, sessions: {}, essays: {}, quotas: {} };
}

function loadDb(): Db {
  if (globalRef.__esaidDb) return globalRef.__esaidDb;

  let db = emptyDb();
  try {
    if (fs.existsSync(DB_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(DB_FILE, "utf8")) as Partial<Db>;
      db = {
        version: 1,
        orders: parsed.orders ?? {},
        sessions: parsed.sessions ?? {},
        essays: parsed.essays ?? {},
        quotas: parsed.quotas ?? {},
      };
    }
  } catch (error) {
    console.warn("[esaid] gagal membaca penyimpanan lokal:", (error as Error).message);
  }

  globalRef.__esaidDb = db;
  return db;
}

function persist(db: Db): void {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmp = `${DB_FILE}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(db), "utf8");
    fs.renameSync(tmp, DB_FILE);
  } catch (error) {
    console.warn("[esaid] gagal menyimpan state:", (error as Error).message);
  }
}

function token(): string {
  return randomBytes(18).toString("hex");
}

function orderId(): string {
  return `SP-${Date.now().toString(36).toUpperCase()}-${randomBytes(3).toString("hex").toUpperCase()}`;
}

function sessionId(): string {
  return `IV-${randomBytes(8).toString("hex")}`;
}

function essayId(): string {
  return `ES-${randomBytes(8).toString("hex")}`;
}

/* --------------------------------- order -------------------------------- */

export function createOrder(input: {
  product: OrderProduct;
  kind?: SessionKind;
  amount: number;
  sessionId?: string;
  provider: "doku" | "sumopod" | "unconfigured";
  note?: string;
  userId?: string;
  userEmail?: string;
}): Order {
  const db = loadDb();
  const now = new Date().toISOString();
  const order: Order = {
    id: orderId(),
    product: input.product,
    kind: input.kind,
    amount: input.amount,
    status: "PENDING",
    createdAt: now,
    updatedAt: now,
    provider: input.provider,
    sessionId: input.sessionId,
    note: input.note,
    userId: input.userId,
    userEmail: input.userEmail,
  };

  db.orders[order.id] = order;
  persist(db);
  return order;
}

export function getOrder(id: string): Order | undefined {
  return loadDb().orders[id];
}

export function updateOrder(id: string, patch: Partial<Order>): Order | undefined {
  const db = loadDb();
  const current = db.orders[id];
  if (!current) return undefined;

  const next: Order = { ...current, ...patch, updatedAt: new Date().toISOString() };
  db.orders[id] = next;
  persist(db);
  return next;
}

/** Beri hak akses setelah order PAID: buka sesi terkait dan/atau tambah kredit sprint. */
function applyEntitlements(db: Db, order: Order): void {
  const kind: SessionKind | undefined =
    order.kind ?? (order.product === "session" ? (order.sessionId?.startsWith("IV-") ? "interview" : "essay") : undefined);

  if (order.product === "sprint" && order.userId) {
    const quota = ensureQuota(db, order.userId, order.userEmail ?? "");
    const base = quota.expiresAt && Date.parse(quota.expiresAt) > Date.now() ? quota.expiresAt : new Date().toISOString();
    const expires = new Date(Math.max(Date.parse(base), Date.now()) + SPRINT_DAYS * 86_400_000).toISOString();
    quota.plan = "sprint";
    quota.expiresAt = expires;
    quota.essayCredits += SPRINT_ESSAY_CREDITS;
    quota.interviewCredits += SPRINT_INTERVIEW_CREDITS;
    quota.updatedAt = new Date().toISOString();
    db.quotas[quota.userId] = quota;
  }

  if (order.product === "session" || order.product === "sprint") {
    if (order.sessionId && (kind === "interview" || order.sessionId.startsWith("IV-"))) {
      const session = db.sessions[order.sessionId];
      if (session) {
        session.unlocked = true;
        if (!session.userId && order.userId) {
          session.userId = order.userId;
          session.userEmail = order.userEmail;
        }
        db.sessions[session.id] = session;
      }
    }
    if (order.sessionId && (kind === "essay" || order.sessionId.startsWith("ES-"))) {
      const essay = db.essays[order.sessionId];
      if (essay) {
        essay.unlocked = true;
        if (!essay.userId && order.userId) {
          essay.userId = order.userId;
          essay.userEmail = order.userEmail;
        }
        db.essays[essay.id] = essay;
      }
    }
  }

  // Unlock Sesi Ini dibeli tanpa sesi aktif: simpan sebagai 1 kredit sesi.
  if (order.product === "session" && !order.sessionId && order.userId) {
    const quota = ensureQuota(db, order.userId, order.userEmail ?? "");
    if (kind === "interview") quota.interviewCredits += 1;
    else quota.essayCredits += 1;
    quota.updatedAt = new Date().toISOString();
    db.quotas[quota.userId] = quota;
  }
}

export function markOrderPaid(id: string, source: string): Order | undefined {
  const db = loadDb();
  const current = db.orders[id];
  if (!current) return undefined;

  const now = new Date().toISOString();
  const alreadyPaid = current.status === "PAID";
  const next: Order = {
    ...current,
    status: "PAID",
    paidAt: current.paidAt ?? now,
    updatedAt: now,
    unlockToken: current.unlockToken ?? token(),
    lastProviderStatus: source,
  };

  db.orders[id] = next;
  if (!alreadyPaid) applyEntitlements(db, next);

  persist(db);
  return next;
}

export function orderByToken(value: string): Order | undefined {
  if (!value) return undefined;
  const db = loadDb();
  return Object.values(db.orders).find((order) => order.unlockToken === value);
}

export function listOrders(): Order[] {
  return Object.values(loadDb().orders).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function listOrdersForUser(userId: string): Order[] {
  if (!userId) return [];
  return listOrders().filter((order) => order.userId === userId);
}

/* --------------------------------- kuota -------------------------------- */

function ensureQuota(db: Db, userId: string, email: string): Quota {
  const existing = db.quotas[userId];
  if (existing) {
    if (email && !existing.email) existing.email = email;
    return existing;
  }
  const quota: Quota = {
    userId,
    email,
    plan: "free",
    essayCredits: 0,
    interviewCredits: 0,
    freeEssayUsed: false,
    updatedAt: new Date().toISOString(),
  };
  db.quotas[userId] = quota;
  return quota;
}

export function getQuota(userId: string, email = ""): Quota {
  const db = loadDb();
  const quota = ensureQuota(db, userId, email);
  persist(db);
  return { ...quota };
}

export function saveQuota(quota: Quota): Quota {
  const db = loadDb();
  db.quotas[quota.userId] = { ...quota, updatedAt: new Date().toISOString() };
  persist(db);
  return db.quotas[quota.userId];
}

export function quotaActive(quota: Quota): boolean {
  return quota.plan === "sprint" && Boolean(quota.expiresAt) && Date.parse(quota.expiresAt as string) > Date.now();
}

export function consumeEssayCredit(userId: string): boolean {
  const db = loadDb();
  const quota = ensureQuota(db, userId, "");
  if (quota.essayCredits <= 0) {
    persist(db);
    return false;
  }
  quota.essayCredits -= 1;
  quota.updatedAt = new Date().toISOString();
  db.quotas[userId] = quota;
  persist(db);
  return true;
}

export function consumeInterviewCredit(userId: string): boolean {
  const db = loadDb();
  const quota = ensureQuota(db, userId, "");
  if (quota.interviewCredits <= 0) {
    persist(db);
    return false;
  }
  quota.interviewCredits -= 1;
  quota.updatedAt = new Date().toISOString();
  db.quotas[userId] = quota;
  persist(db);
  return true;
}

export function markFreeEssayUsed(userId: string): void {
  const db = loadDb();
  const quota = ensureQuota(db, userId, "");
  quota.freeEssayUsed = true;
  quota.updatedAt = new Date().toISOString();
  db.quotas[userId] = quota;
  persist(db);
}

/* --------------------------------- esai --------------------------------- */

export function createEssay(input: {
  userId?: string;
  userEmail?: string;
  guestId?: string;
  scholarship: Scholarship;
  essayType: string;
  wordCount: number;
  unlocked: boolean;
  analysis: EssayAnalysis;
}): EssayRecord {
  const db = loadDb();
  const record: EssayRecord = {
    id: essayId(),
    userId: input.userId,
    userEmail: input.userEmail,
    guestId: input.guestId,
    scholarship: input.scholarship,
    essayType: input.essayType,
    wordCount: input.wordCount,
    createdAt: new Date().toISOString(),
    unlocked: input.unlocked,
    analysis: input.analysis,
  };
  db.essays[record.id] = record;
  persist(db);
  return record;
}

/** Pindahkan esai tamu ke akun setelah login/daftar (maks 7 hari terakhir). */
export function claimGuestEssays(
  userId: string,
  email: string,
  guestId: string,
  ids?: string[],
): EssayRecord[] {
  const db = loadDb();
  const now = Date.now();
  const claimed: EssayRecord[] = [];

  for (const essay of Object.values(db.essays)) {
    if (essay.userId) continue;
    if (essay.guestId !== guestId) continue;
    if (ids && ids.length > 0 && !ids.includes(essay.id)) continue;
    const age = now - new Date(essay.createdAt).getTime();
    if (Number.isFinite(age) && age > 7 * 24 * 60 * 60 * 1000) continue;
    essay.userId = userId;
    essay.userEmail = email;
    delete essay.guestId;
    db.essays[essay.id] = essay;
    claimed.push(essay);
  }

  if (claimed.length > 0) persist(db);
  return claimed;
}

export function getEssay(id: string): EssayRecord | undefined {
  return loadDb().essays[id];
}

export function unlockEssay(id: string): EssayRecord | undefined {
  const db = loadDb();
  const essay = db.essays[id];
  if (!essay) return undefined;
  essay.unlocked = true;
  db.essays[id] = essay;
  persist(db);
  return essay;
}

export function listEssaysForUser(userId: string): EssayRecord[] {
  if (!userId) return [];
  return Object.values(loadDb().essays)
    .filter((essay) => essay.userId === userId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/* -------------------------------- session ------------------------------- */

export function createSession(input: {
  scholarship: Scholarship;
  major: string;
  background: string;
  userId?: string;
  userEmail?: string;
  guestId?: string;
  unlocked?: boolean;
}): InterviewSession {
  const db = loadDb();
  const session: InterviewSession = {
    id: sessionId(),
    scholarship: input.scholarship,
    major: input.major,
    background: input.background,
    createdAt: new Date().toISOString(),
    questionsAsked: 0,
    turns: [],
    unlocked: Boolean(input.unlocked),
    finished: false,
    userId: input.userId,
    userEmail: input.userEmail,
    guestId: input.guestId,
  };

  db.sessions[session.id] = session;
  persist(db);
  return session;
}

export function getSession(id: string): InterviewSession | undefined {
  return loadDb().sessions[id];
}

export function saveSession(session: InterviewSession): InterviewSession {
  const db = loadDb();
  db.sessions[session.id] = session;
  persist(db);
  return session;
}

export function listSessionsForUser(userId: string): InterviewSession[] {
  if (!userId) return [];
  return Object.values(loadDb().sessions)
    .filter((session) => session.userId === userId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
