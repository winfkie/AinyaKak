/**
 * Salin data lokal .data/esaid.json ke tabel Supabase
 * (user_quotas, essay_histories, interview_histories).
 *
 * Pakai: node scripts/migrate-json-to-supabase.mjs
 * Butuh SUPABASE_SERVICE_ROLE_KEY di .env.local.
 */
import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

function readEnv(file) {
  if (!fs.existsSync(file)) return {};
  const out = {};
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!match) continue;
    out[match[1]] = match[2].replace(/^["']|["']$/g, "");
  }
  return out;
}

const env = { ...readEnv(path.join(process.cwd(), ".env.local")), ...process.env };
const url = (env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/+$/, "");
const key = env.SUPABASE_SERVICE_ROLE_KEY || "";

if (!url || !key) {
  console.error("NEXT_PUBLIC_SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY wajib diisi di .env.local");
  process.exit(1);
}

const dbFile = path.join(process.cwd(), env.ESAID_DATA_DIR || ".data", "esaid.json");
if (!fs.existsSync(dbFile)) {
  console.log(`Tidak ada ${dbFile}; tidak ada data lokal untuk disalin.`);
  process.exit(0);
}

const db = JSON.parse(fs.readFileSync(dbFile, "utf8"));
const sb = createClient(url, key, { auth: { persistSession: false } });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const quotas = Object.values(db.quotas ?? {})
  .filter((quota) => UUID.test(quota.userId))
  .map((quota) => ({
    user_id: quota.userId,
    email: quota.email || null,
    plan: quota.plan === "sprint" ? "sprint" : "free",
    essay_credits: quota.essayCredits ?? 0,
    interview_credits: quota.interviewCredits ?? 0,
    free_essay_used: quota.freeEssayUsed ? 1 : 0,
    expires_at: quota.expiresAt ?? null,
  }));

const essays = Object.values(db.essays ?? {}).map((essay) => ({
  id: essay.id,
  user_id: essay.userId && UUID.test(essay.userId) ? essay.userId : null,
  guest_id: essay.userId ? null : essay.guestId ?? null,
  email: essay.userEmail || null,
  scholarship: essay.scholarship,
  essay_type: essay.essayType,
  word_count: essay.wordCount ?? 0,
  score: essay.analysis?.score ?? 0,
  analysis: essay.analysis ?? {},
  unlocked: Boolean(essay.unlocked),
  created_at: essay.createdAt,
}));

const sessions = Object.values(db.sessions ?? {}).map((session) => ({
  id: session.id,
  user_id: session.userId && UUID.test(session.userId) ? session.userId : null,
  guest_id: session.userId ? null : session.guestId ?? null,
  email: session.userEmail || null,
  target: session.scholarship,
  background: session.background ?? "",
  turns: session.turns ?? [],
  question_count: session.questionsAsked ?? 0,
  report: session.report
    ? { ...session.report, setup: { major: session.major } }
    : { setup: { major: session.major } },
  score: session.report?.overallScore ?? null,
  unlocked: Boolean(session.unlocked),
  completed: Boolean(session.finished),
  created_at: session.createdAt,
}));

async function push(table, rows) {
  if (rows.length === 0) return;
  const { error } = await sb.from(table).upsert(rows, { onConflict: "id" });
  if (error) throw new Error(`${table}: ${error.message}`);
  console.log(`${table}: ${rows.length} baris`);
}

if (quotas.length) {
  const { error } = await sb.from("user_quotas").upsert(quotas, { onConflict: "user_id" });
  if (error) throw new Error(`user_quotas: ${error.message}`);
  console.log(`user_quotas: ${quotas.length} baris`);
}
await push("essay_histories", essays);
await push("interview_histories", sessions);
console.log("Selesai.");
