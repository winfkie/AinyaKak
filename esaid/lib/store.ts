import { randomBytes } from "node:crypto";
import * as local from "./store-local";
import { adminClient, supabaseStoreConfigured } from "./supabase/admin";
import type { EssayAnalysis, InterviewReport, InterviewTurn, Scholarship, SessionKind } from "./types";
import { SPRINT_DAYS, SPRINT_ESSAY_CREDITS, SPRINT_INTERVIEW_CREDITS } from "./types";
import type { EssayRecord, InterviewSession, Order, Quota } from "./store-local";

export type { EssayRecord, InterviewSession, Order, Quota } from "./store-local";

/* ----------------------------- mode penyimpanan ---------------------------- */

/** Kuota tamu disimpan per perangkat (cookie), bukan baris auth.users. */
function isGuestKey(key: string): boolean {
  return key.startsWith("guest:");
}

function supabaseOn(): boolean {
  return supabaseStoreConfigured();
}

/** "supabase" bila service role key tersedia, "local" untuk mode cadangan. */
export function storeMode(): "supabase" | "local" {
  return supabaseOn() ? "supabase" : "local";
}

export function quotaActive(quota: Quota): boolean {
  return local.quotaActive(quota);
}

/* --------------------------------- order -------------------------------- */
/* Order pembayaran tetap di penyimpanan lokal: skema Supabase hanya memuat
   kuota + riwayat. */

export {
  createOrder,
  getOrder,
  listOrders,
  listOrdersForUser,
  orderByToken,
  updateOrder,
} from "./store-local";

export async function markOrderPaid(id: string, source: string): Promise<Order | undefined> {
  if (!supabaseOn()) return local.markOrderPaid(id, source);

  const current = local.getOrder(id);
  if (!current) return undefined;

  const alreadyPaid = current.status === "PAID";
  const next = local.updateOrder(id, {
    status: "PAID",
    paidAt: current.paidAt ?? new Date().toISOString(),
    unlockToken: current.unlockToken ?? randomBytes(18).toString("hex"),
    lastProviderStatus: source,
  });
  if (!next) return undefined;

  if (!alreadyPaid) await applyEntitlements(next);
  return next;
}

/** Buka sesi terkait + tambah kredit sprint setelah order PAID. */
async function applyEntitlements(order: Order): Promise<void> {
  const kind: SessionKind | undefined =
    order.kind ??
    (order.product === "session"
      ? order.sessionId?.startsWith("IV-")
        ? "interview"
        : "essay"
      : undefined);

  if (order.product === "sprint" && order.userId) {
    const quota = await getQuota(order.userId, order.userEmail ?? "");
    const base =
      quota.expiresAt && Date.parse(quota.expiresAt) > Date.now()
        ? quota.expiresAt
        : new Date().toISOString();
    const expires = new Date(
      Math.max(Date.parse(base), Date.now()) + SPRINT_DAYS * 86_400_000,
    ).toISOString();
    await saveQuota({
      ...quota,
      plan: "sprint",
      expiresAt: expires,
      essayCredits: quota.essayCredits + SPRINT_ESSAY_CREDITS,
      interviewCredits: quota.interviewCredits + SPRINT_INTERVIEW_CREDITS,
    });
  }

  if ((order.product === "session" || order.product === "sprint") && order.sessionId) {
    const interview = kind === "interview" || order.sessionId.startsWith("IV-");
    const table = interview ? "interview_histories" : "essay_histories";
    const sb = adminClient();
    await sb.from(table).update({ unlocked: true }).eq("id", order.sessionId);
    if (order.userId) {
      await sb
        .from(table)
        .update({ user_id: order.userId, email: order.userEmail ?? null, guest_id: null })
        .eq("id", order.sessionId)
        .is("user_id", null);
    }
  }

  // Unlock Sesi Ini dibeli tanpa sesi aktif: simpan sebagai 1 kredit sesi.
  if (order.product === "session" && !order.sessionId && order.userId) {
    const quota = await getQuota(order.userId, order.userEmail ?? "");
    await saveQuota({
      ...quota,
      essayCredits: quota.essayCredits + (kind === "interview" ? 0 : 1),
      interviewCredits: quota.interviewCredits + (kind === "interview" ? 1 : 0),
    });
  }
}

/* --------------------------------- kuota -------------------------------- */

interface QuotaRow {
  user_id: string;
  email: string | null;
  plan: string;
  essay_credits: number;
  interview_credits: number;
  free_essay_used: number;
  expires_at: string | null;
  updated_at: string | null;
}

function quotaFromRow(row: QuotaRow): Quota {
  return {
    userId: row.user_id,
    email: row.email ?? "",
    plan: row.plan === "sprint" ? "sprint" : "free",
    essayCredits: row.essay_credits ?? 0,
    interviewCredits: row.interview_credits ?? 0,
    expiresAt: row.expires_at ?? undefined,
    freeEssayUsed: (row.free_essay_used ?? 0) > 0,
    updatedAt: row.updated_at ?? new Date().toISOString(),
  };
}

export async function getQuota(userId: string, email = ""): Promise<Quota> {
  if (!supabaseOn() || isGuestKey(userId)) return local.getQuota(userId, email);

  const sb = adminClient();
  const { data, error } = await sb
    .from("user_quotas")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error(`user_quotas: ${error.message}`);

  if (data) {
    const quota = quotaFromRow(data as unknown as QuotaRow);
    if (email && !quota.email) {
      await sb.from("user_quotas").update({ email }).eq("user_id", userId);
      quota.email = email;
    }
    return quota;
  }

  const { data: created, error: insertError } = await sb
    .from("user_quotas")
    .upsert(
      {
        user_id: userId,
        email,
        plan: "free",
        essay_credits: 0,
        interview_credits: 0,
        free_essay_used: 0,
      },
      { onConflict: "user_id" },
    )
    .select("*")
    .maybeSingle();
  if (insertError || !created) {
    throw new Error(`user_quotas: ${insertError?.message ?? "gagal membuat baris kuota"}`);
  }
  return quotaFromRow(created as unknown as QuotaRow);
}

export async function saveQuota(quota: Quota): Promise<Quota> {
  if (!supabaseOn() || isGuestKey(quota.userId)) return local.saveQuota(quota);

  const { error } = await adminClient()
    .from("user_quotas")
    .upsert(
      {
        user_id: quota.userId,
        email: quota.email,
        plan: quota.plan,
        essay_credits: quota.essayCredits,
        interview_credits: quota.interviewCredits,
        free_essay_used: quota.freeEssayUsed ? 1 : 0,
        expires_at: quota.expiresAt ?? null,
      },
      { onConflict: "user_id" },
    );
  if (error) throw new Error(`user_quotas: ${error.message}`);
  return { ...quota, updatedAt: new Date().toISOString() };
}

/** Potong satu kredit dengan pembanding nilai lama agar tidak minus. */
async function consumeCredit(
  userId: string,
  column: "essay_credits" | "interview_credits",
): Promise<boolean> {
  if (!supabaseOn() || isGuestKey(userId)) {
    return column === "essay_credits"
      ? local.consumeEssayCredit(userId)
      : local.consumeInterviewCredit(userId);
  }

  const sb = adminClient();
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const quota = await getQuota(userId);
    const current = column === "essay_credits" ? quota.essayCredits : quota.interviewCredits;
    if (current <= 0) return false;

    const { data, error } = await sb
      .from("user_quotas")
      .update({ [column]: current - 1 })
      .eq("user_id", userId)
      .eq(column, current)
      .select("user_id")
      .maybeSingle();
    if (error) throw new Error(`user_quotas: ${error.message}`);
    if (data) return true;
  }
  return false;
}

export function consumeEssayCredit(userId: string): Promise<boolean> {
  return consumeCredit(userId, "essay_credits");
}

export function consumeInterviewCredit(userId: string): Promise<boolean> {
  return consumeCredit(userId, "interview_credits");
}

export async function markFreeEssayUsed(userId: string): Promise<void> {
  if (!supabaseOn() || isGuestKey(userId)) {
    local.markFreeEssayUsed(userId);
    return;
  }
  const { error } = await adminClient()
    .from("user_quotas")
    .update({ free_essay_used: 1 })
    .eq("user_id", userId);
  if (error) throw new Error(`user_quotas: ${error.message}`);
}

/* --------------------------------- esai --------------------------------- */

interface EssayRow {
  id: string;
  user_id: string | null;
  guest_id: string | null;
  email: string | null;
  scholarship: string;
  essay_type: string;
  word_count: number;
  score: number;
  analysis: EssayAnalysis;
  unlocked: boolean;
  created_at: string;
}

function essayFromRow(row: EssayRow): EssayRecord {
  return {
    id: row.id,
    userId: row.user_id ?? undefined,
    userEmail: row.email ?? undefined,
    guestId: row.guest_id ?? undefined,
    scholarship: row.scholarship as Scholarship,
    essayType: row.essay_type,
    wordCount: row.word_count ?? 0,
    createdAt: row.created_at,
    unlocked: Boolean(row.unlocked),
    analysis: row.analysis,
  };
}

function essayRow(record: EssayRecord) {
  return {
    id: record.id,
    user_id: record.userId ?? null,
    guest_id: record.guestId ?? null,
    email: record.userEmail ?? null,
    scholarship: record.scholarship,
    essay_type: record.essayType,
    word_count: record.wordCount,
    score: record.analysis.score,
    analysis: record.analysis,
    unlocked: record.unlocked,
    created_at: record.createdAt,
  };
}

export async function createEssay(input: {
  userId?: string;
  userEmail?: string;
  guestId?: string;
  scholarship: Scholarship;
  essayType: string;
  wordCount: number;
  unlocked: boolean;
  analysis: EssayAnalysis;
}): Promise<EssayRecord> {
  if (!supabaseOn()) return local.createEssay(input);

  const record: EssayRecord = {
    id: `ES-${randomBytes(8).toString("hex")}`,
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

  const { error } = await adminClient().from("essay_histories").insert(essayRow(record));
  if (error) throw new Error(`essay_histories: ${error.message}`);
  return record;
}

export async function getEssay(id: string): Promise<EssayRecord | undefined> {
  if (!supabaseOn()) return local.getEssay(id);

  const { data, error } = await adminClient()
    .from("essay_histories")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`essay_histories: ${error.message}`);
  if (data) return essayFromRow(data as unknown as EssayRow);

  // Data lama (sebelum adapter aktif) tetap bisa dibuka.
  return local.getEssay(id);
}

export async function unlockEssay(id: string): Promise<EssayRecord | undefined> {
  if (!supabaseOn()) return local.unlockEssay(id);

  const { error } = await adminClient()
    .from("essay_histories")
    .update({ unlocked: true })
    .eq("id", id);
  if (error) throw new Error(`essay_histories: ${error.message}`);
  return getEssay(id);
}

export async function listEssaysForUser(userId: string): Promise<EssayRecord[]> {
  if (!userId) return [];
  if (!supabaseOn()) return local.listEssaysForUser(userId);

  const { data, error } = await adminClient()
    .from("essay_histories")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw new Error(`essay_histories: ${error.message}`);

  const remote = (data ?? []).map((row) => essayFromRow(row as unknown as EssayRow));
  const legacy = local.listEssaysForUser(userId).filter(
    (essay) => !remote.some((item) => item.id === essay.id),
  );
  return [...remote, ...legacy].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** Pindahkan esai tamu (cookie perangkat) ke akun setelah login/daftar. */
export async function claimGuestEssays(
  userId: string,
  email: string,
  guestId: string,
  ids?: string[],
): Promise<EssayRecord[]> {
  if (!guestId) return [];
  if (!supabaseOn()) return local.claimGuestEssays(userId, email, guestId, ids);

  const sb = adminClient();
  const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  let query = sb
    .from("essay_histories")
    .select("*")
    .eq("guest_id", guestId)
    .is("user_id", null)
    .gte("created_at", since);
  if (ids && ids.length > 0) query = query.in("id", ids);

  const { data, error } = await query;
  if (error) throw new Error(`essay_histories: ${error.message}`);

  const claimed: EssayRecord[] = [];
  for (const row of (data ?? []) as unknown as EssayRow[]) {
    const { error: updateError } = await sb
      .from("essay_histories")
      .update({ user_id: userId, email, guest_id: null })
      .eq("id", row.id)
      .is("user_id", null);
    if (!updateError) {
      claimed.push(essayFromRow({ ...row, user_id: userId, email, guest_id: null }));
    }
  }

  // Esai tamu dari penyimpanan lokal ikut dipindahkan lalu disalin ke Supabase.
  for (const essay of local.claimGuestEssays(userId, email, guestId, ids)) {
    await sb.from("essay_histories").upsert(essayRow(essay), { onConflict: "id" });
    if (!claimed.some((item) => item.id === essay.id)) claimed.push(essay);
  }

  return claimed;
}

/* -------------------------------- sesi ---------------------------------- */

interface SessionRow {
  id: string;
  user_id: string | null;
  guest_id: string | null;
  email: string | null;
  target: string;
  background: string;
  turns: InterviewTurn[];
  question_count: number;
  report: (InterviewReport & { setup?: { major?: string } }) | null;
  score: number | null;
  unlocked: boolean;
  completed: boolean;
  created_at: string;
  updated_at: string;
}

function stripSetup(report: InterviewReport & { setup?: { major?: string } }): InterviewReport {
  const { setup: _setup, ...rest } = report;
  return rest as InterviewReport;
}

function sessionFromRow(row: SessionRow): InterviewSession {
  const major = row.report?.setup?.major ?? "";
  return {
    id: row.id,
    scholarship: row.target as Scholarship,
    major,
    background: row.background ?? "",
    createdAt: row.created_at,
    questionsAsked: row.question_count ?? 0,
    turns: row.turns ?? [],
    unlocked: Boolean(row.unlocked),
    finished: Boolean(row.completed),
    report: row.completed && row.report ? stripSetup(row.report) : undefined,
    userId: row.user_id ?? undefined,
    userEmail: row.email ?? undefined,
    guestId: row.guest_id ?? undefined,
  };
}

function sessionRow(session: InterviewSession) {
  return {
    id: session.id,
    user_id: session.userId ?? null,
    guest_id: session.guestId ?? null,
    email: session.userEmail ?? null,
    target: session.scholarship,
    background: session.background,
    turns: session.turns,
    question_count: session.questionsAsked,
    report: session.report
      ? { ...session.report, setup: { major: session.major } }
      : { setup: { major: session.major } },
    score: session.report?.overallScore ?? null,
    unlocked: session.unlocked,
    completed: session.finished,
    created_at: session.createdAt,
  };
}

export async function createSession(input: {
  scholarship: Scholarship;
  major: string;
  background: string;
  userId?: string;
  userEmail?: string;
  guestId?: string;
  unlocked?: boolean;
}): Promise<InterviewSession> {
  if (!supabaseOn()) {
    return local.createSession({
      scholarship: input.scholarship,
      major: input.major,
      background: input.background,
      userId: input.userId,
      userEmail: input.userEmail,
      guestId: input.guestId,
      unlocked: input.unlocked,
    });
  }

  const session: InterviewSession = {
    id: `IV-${randomBytes(8).toString("hex")}`,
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

  const { error } = await adminClient().from("interview_histories").insert(sessionRow(session));
  if (error) throw new Error(`interview_histories: ${error.message}`);
  return session;
}

export async function getSession(id: string): Promise<InterviewSession | undefined> {
  if (!supabaseOn()) return local.getSession(id);

  const { data, error } = await adminClient()
    .from("interview_histories")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`interview_histories: ${error.message}`);
  if (data) return sessionFromRow(data as unknown as SessionRow);

  return local.getSession(id);
}

export async function saveSession(session: InterviewSession): Promise<InterviewSession> {
  if (!supabaseOn()) return local.saveSession(session);

  const sb = adminClient();
  const row = sessionRow(session);
  const { data, error } = await sb
    .from("interview_histories")
    .update({
      turns: row.turns,
      question_count: row.question_count,
      report: row.report,
      score: row.score,
      unlocked: row.unlocked,
      completed: row.completed,
      ...(session.userId ? { user_id: session.userId, guest_id: null } : {}),
      ...(session.userEmail ? { email: session.userEmail } : {}),
    })
    .eq("id", session.id)
    .select("id")
    .maybeSingle();
  if (error) throw new Error(`interview_histories: ${error.message}`);

  if (!data) {
    // Sesi lama (dibuat sebelum adapter aktif) disalin ke Supabase.
    const { error: insertError } = await sb
      .from("interview_histories")
      .upsert(row, { onConflict: "id" });
    if (insertError) throw new Error(`interview_histories: ${insertError.message}`);
  }
  return session;
}

export async function listSessionsForUser(userId: string): Promise<InterviewSession[]> {
  if (!userId) return [];
  if (!supabaseOn()) return local.listSessionsForUser(userId);

  const { data, error } = await adminClient()
    .from("interview_histories")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw new Error(`interview_histories: ${error.message}`);

  const remote = (data ?? []).map((row) => sessionFromRow(row as unknown as SessionRow));
  const legacy = local
    .listSessionsForUser(userId)
    .filter((session) => !remote.some((item) => item.id === session.id));
  return [...remote, ...legacy].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** Pindahkan sesi wawancara tamu (cookie perangkat) ke akun setelah login. */
export async function claimGuestSessions(
  userId: string,
  email: string,
  guestId: string,
): Promise<string[]> {
  if (!guestId) return [];
  if (!supabaseOn()) return [];

  const sb = adminClient();
  const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const { data, error } = await sb
    .from("interview_histories")
    .select("id")
    .eq("guest_id", guestId)
    .is("user_id", null)
    .gte("created_at", since);
  if (error) throw new Error(`interview_histories: ${error.message}`);

  const ids = (data ?? []).map((row) => (row as { id: string }).id);
  for (const id of ids) {
    await sb
      .from("interview_histories")
      .update({ user_id: userId, email, guest_id: null })
      .eq("id", id)
      .is("user_id", null);
  }
  return ids;
}
