import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type {
  InterviewReport,
  InterviewTurn,
  OrderProduct,
  OrderStatus,
  Scholarship,
} from "./types";

export interface Order {
  id: string;
  product: OrderProduct;
  amount: number;
  status: OrderStatus;
  createdAt: string;
  updatedAt: string;
  paidAt?: string;
  sessionId?: string;
  qrString?: string;
  qrUrl?: string;
  providerRef?: string;
  provider: "sumopod" | "unconfigured";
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
}

interface Db {
  version: 1;
  orders: Record<string, Order>;
  sessions: Record<string, InterviewSession>;
}

const DATA_DIR = process.env.SCHOLARPREP_DATA_DIR || path.join(process.cwd(), ".data");
const DB_FILE = path.join(DATA_DIR, "scholarprep.json");

const globalRef = globalThis as unknown as { __scholarprepDb?: Db };

function emptyDb(): Db {
  return { version: 1, orders: {}, sessions: {} };
}

function loadDb(): Db {
  if (globalRef.__scholarprepDb) return globalRef.__scholarprepDb;

  let db = emptyDb();
  try {
    if (fs.existsSync(DB_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(DB_FILE, "utf8")) as Partial<Db>;
      db = {
        version: 1,
        orders: parsed.orders ?? {},
        sessions: parsed.sessions ?? {},
      };
    }
  } catch (error) {
    console.warn("[scholarprep] gagal membaca penyimpanan lokal:", (error as Error).message);
  }

  globalRef.__scholarprepDb = db;
  return db;
}

function persist(db: Db): void {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmp = `${DB_FILE}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(db), "utf8");
    fs.renameSync(tmp, DB_FILE);
  } catch (error) {
    console.warn("[scholarprep] gagal menyimpan state:", (error as Error).message);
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

/* --------------------------------- order -------------------------------- */

export function createOrder(input: {
  product: OrderProduct;
  amount: number;
  sessionId?: string;
  provider: "sumopod" | "unconfigured";
  note?: string;
  userId?: string;
  userEmail?: string;
}): Order {
  const db = loadDb();
  const now = new Date().toISOString();
  const order: Order = {
    id: orderId(),
    product: input.product,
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

export function markOrderPaid(id: string, source: string): Order | undefined {
  const db = loadDb();
  const current = db.orders[id];
  if (!current) return undefined;

  const now = new Date().toISOString();
  const next: Order = {
    ...current,
    status: "PAID",
    paidAt: current.paidAt ?? now,
    updatedAt: now,
    unlockToken: current.unlockToken ?? token(),
    lastProviderStatus: source,
  };

  db.orders[id] = next;

  if (next.product === "interview" && next.sessionId) {
    const session = db.sessions[next.sessionId];
    if (session) {
      session.unlocked = true;
      db.sessions[next.sessionId] = session;
    }
  }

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

/* -------------------------------- session ------------------------------- */

export function createSession(input: {
  scholarship: Scholarship;
  major: string;
  background: string;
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
    unlocked: false,
    finished: false,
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
