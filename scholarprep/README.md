# ScholarPrep

Alat latihan seleksi beasiswa: **nilai esai** seperti panelis dan **simulasi wawancara** dengan panelis yang mengejar detail jawaban. Next.js App Router + TypeScript + Tailwind CSS, guest mode tanpa login.

## Fitur

**1. Cek Skor Esai**
- Form: jenis beasiswa (LPDP/IISMA/Chevening/Fulbright/Australia Awards/Erasmus Mundus), jenis esai, teks esai (min. 120 karakter).
- Gratis: skor total 0-100, band, 5 dimensi penilaian, dan 2 ringkasan (kekuatan + risiko).
- Terkunci (blur + overlay): catatan kelemahan per paragraf, daftar kekuatan/risiko, dan draf rewrite siap edit.
- Unlock: **Rp25.000** sekali bayar per esai.

**2. Simulasi Wawancara**
- Form awal: beasiswa tujuan, jurusan tujuan, ringkasan esai/CV.
- Chat interaktif dengan panelis (satu reaksi singkat + satu pertanyaan lanjutan per balasan).
- Gratis: **2 pertanyaan** pertama.
- Unlock: **Rp25.000** untuk 7 pertanyaan + rapor evaluasi (skor total, 5 kriteria, kekuatan, celah, langkah berikutnya, contoh jawaban).

**3. Otak sistem + fallback**
- LLM lewat Gemini API langsung (`GEMINI_API_KEY`, `GEMINI_MODEL`, default `gemini-2.5-flash`), endpoint `generativelanguage.googleapis.com`.
- Bila `GEMINI_API_KEY` kosong atau request gagal/timeout, aplikasi otomatis memakai mesin heuristik lokal (`lib/fallback.ts`) dan menandai hasil dengan badge **Penilaian standar**. Tidak pernah crash, tidak ada halaman error.

**4. Pembayaran Sumopod (QRIS)**
- `POST /api/payment/create` → buat order + charge QRIS (atau tampilkan panduan konfigurasi + payload bila key belum ada).
- `GET /api/payment/status?orderId=...` → cek status, polling ke Sumopod bila terkonfigurasi.
- `POST /api/webhook/sumopod` → verifikasi HMAC-SHA256 (`x-sumopod-signature`) atas raw body, lalu buka kunci order.
- `POST /api/payment/simulate` → tandai PAID untuk demo (hanya bila Sumopod belum dikonfigurasi atau `ALLOW_PAYMENT_SIMULATION=true`).
- Setelah PAID: `unlockToken` diterbitkan, analisis esai terbuka dan sesi wawancara lanjut sampai pertanyaan ke-7.

## Menjalankan

```bash
cd C:\AinyaKak\scholarprep
npm install
cp .env.example .env.local    # Windows: copy .env.example .env.local
npm run dev
```

Buka http://localhost:3000

Tanpa mengisi `.env.local` pun aplikasi tetap jalan: esai & wawancara memakai mesin cadangan, dan modal pembayaran menampilkan instruksi konfigurasi Sumopod + payload transaksi + tombol simulasi PAID.

Perintah lain:

```bash
npm run typecheck   # tsc --noEmit
npm run build       # production build
npm start           # jalankan hasil build (default port 3000)
```

## Environment

| Variabel | Default | Fungsi |
| --- | --- | --- |
| `GEMINI_API_KEY` | _(kosong)_ | Kosong = mesin penilaian lokal |
| `GEMINI_MODEL` | `gemini-2.5-flash` | Model Gemini yang dipakai |
| `NEXT_PUBLIC_SUPABASE_URL` | _(kosong)_ | URL project Supabase; kosong = login nonaktif |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | _(kosong)_ | Anon key Supabase (aman di browser) |
| `SUMOPOD_API_KEY` | _(kosong)_ | API key Sumopod |
| `SUMOPOD_MERCHANT_ID` | _(kosong)_ | Merchant ID Sumopod |
| `SUMOPOD_WEBHOOK_SECRET` | _(kosong)_ | Secret HMAC webhook |
| `SUMOPOD_BASE_URL` | `https://api.sumopod.com/v1` | Base URL API Sumopod |
| `NEXT_PUBLIC_APP_URL` | `http://localhost:3000` | URL publik untuk callback |
| `ALLOW_PAYMENT_SIMULATION` | `true` | Izinkan simulasi PAID saat Sumopod aktif |
| `SCHOLARPREP_DATA_DIR` | `./.data` | Lokasi penyimpanan order & sesi (JSON) |

## Login (Supabase Auth)

1. Buat project di https://supabase.com, lalu ambil **Project URL** dan **anon public key** dari *Project Settings → API*.
2. Isi `.env.local`:
   ```bash
   NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOi...
   ```
3. Di dashboard: *Authentication → URL Configuration*
   - **Site URL**: `http://localhost:3000` (atau `http://localhost:3100` bila memakai `npm start -- -p 3100`)
   - **Redirect URLs**: `http://localhost:3000/auth/callback`, `http://localhost:3100/auth/callback`
4. Opsional Google: *Authentication → Providers → Google*, isi Client ID/Secret dari Google Cloud Console, callback `https://xxxx.supabase.co/auth/v1/callback`.
5. Restart server. Header menampilkan **Masuk**; setelah login tampil nama + **Keluar**, dan halaman `/akun` memuat riwayat transaksi user.

Alur akses:

- Halaman utama dan 2 pertanyaan pertama wawancara tetap bisa dicoba tanpa akun.
- Tombol hijau Rp25.000 → `/api/payment/create` menolak (401 `AUTH_REQUIRED`) bila belum login → diarahkan ke `/login?redirect=/`, draf esai/chat dipulihkan dari `localStorage`.
- Setelah login, `user.id` + `user.email` ikut tersimpan di order; status `PAID` dari webhook Sumopod otomatis menempel ke akun tersebut.
- Bila env Supabase kosong, login nonaktif dan alur pembayaran lama tetap berjalan seperti sebelumnya.

## API

| Method | Path | Keterangan |
| --- | --- | --- |
| `POST` | `/api/essay/analyze` | `{ scholarship, essayType, text }` → skor, ringkasan, detail paragraf, rewrite |
| `POST` | `/api/interview/start` | `{ scholarship, major, background }` → sesi + pertanyaan pertama |
| `POST` | `/api/interview/chat` | `{ sessionId, message, unlockToken? }` → balasan panelis / `locked` / `report` |
| `POST` | `/api/interview/report` | `{ sessionId, unlockToken }` → rapor evaluasi |
| `POST` | `/api/payment/create` | `{ product: "essay"\|"interview", sessionId? }` → order + QRIS |
| `GET` | `/api/payment/status?orderId=` | Status order, `paid`, `unlockToken` |
| `POST` | `/api/payment/simulate` | `{ orderId }` → tandai PAID (mode demo) |
| `POST` | `/api/webhook/sumopod` | Webhook pembayaran (HMAC-SHA256) |
| `GET` | `/api/health` | Status router, pembayaran, harga |

## Struktur

```
app/
  layout.tsx, page.tsx, globals.css
  api/essay/analyze/route.ts
  api/interview/{start,chat,report}/route.ts
  api/payment/{create,status,simulate}/route.ts
  api/webhook/sumopod/route.ts
  api/health/route.ts
components/
  Workspace.tsx          tab switcher
  EssayScorer.tsx        form + hasil + paywall blur
  InterviewSim.tsx       setup + chat + rapor
  PaymentModal.tsx       QRIS, polling status, simulasi
  LoginForm.tsx          email/password + Google OAuth
  LogoutButton.tsx
  ui.tsx, icons.tsx
app/
  login/page.tsx         halaman masuk & daftar
  akun/page.tsx          riwayat transaksi user
  auth/callback/route.ts tukar code OAuth → sesi cookie
middleware.ts            refresh cookie sesi Supabase
lib/
  supabase/{client,server,config}.ts  helper auth (null bila env kosong)
  router.ts     klien Gemini API (generateContent) + parsing JSON
  prompts.ts    system/user prompt esai, panelis, rapor
  fallback.ts   mesin heuristik lokal
  normalize.ts  normalisasi output LLM ke skema stabil
  interview.ts  orkestrasi sesi wawancara
  store.ts      penyimpanan order & sesi (JSON)
  sumopod.ts    charge QRIS, cek status, verifikasi webhook
  payment.ts    view order, aturan mode demo
  validate.ts   validasi request
  types.ts      kontrak data + konstanta (harga, kuota)
```

## Catatan

- Data order & sesi disimpan di `.data/scholarprep.json` (bukan database) — cukup untuk demo lokal.
- Harga dan kuota terpusat di `lib/types.ts`: `PRICE_IDR = 25_000`, `FREE_INTERVIEW_QUESTIONS = 2`, `TOTAL_INTERVIEW_QUESTIONS = 7`.
- Webhook menolak request bila `SUMOPOD_WEBHOOK_SECRET` belum diset (HTTP 503, tanpa membuka kunci) — tidak ada jalur pembayaran tanpa verifikasi.
- Untuk webhook dari internet: ekspos port lokal (`npx localtunnel --port 3000`) dan daftarkan `https://<host>/api/webhook/sumopod`.
