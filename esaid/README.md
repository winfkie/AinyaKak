
# esaid

Platform persiapan esai dan simulasi wawancara beasiswa dengan penilaian terukur. Next.js App Router + TypeScript + Tailwind CSS, Supabase Auth, deployment Cloudflare Workers via OpenNext, dan pembayaran QRIS.
**Live Demo:** https://esaid.beasiswa-id.workers.dev

## Fitur

**1. Cek Skor Esai**
- Form: jenis beasiswa (LPDP, IISMA, Chevening, Fulbright, Australia Awards, Erasmus Mundus, dan lainnya), jenis esai, teks esai (min. 100 kata / maks. 1.500 kata).
- Gratis: skor total 0-100, band, 5 dimensi penilaian, dan ringkasan singkat.
- Terkunci: catatan kelemahan per paragraf, daftar kekuatan/risiko, dan draf rewrite siap edit.
- Hasil gratis tetap tersimpan di riwayat akun.

**2. Simulasi Wawancara**
- Form awal: beasiswa tujuan, jurusan tujuan, dan latar belakang.
- 7 pertanyaan adaptif, jawaban maks. 1.000 karakter.
- Gratis 2 pertanyaan pertama; laporan penilaian penuh setelah sesi dibuka.

**3. Paket & Pembayaran**
- Unlock Sesi Ini: Rp15.000 (sekali bayar per sesi).
- Paket Sprint 1 Bulan: Rp49.000 - 30 hari, 10 kredit esai, 6 kredit wawancara.
- QRIS lewat DOKU Checkout; akses menempel ke akun dan bisa dibuka ulang.

## Menjalankan

```bash
npm install
cp .env.example .env.local   # isi kredensial
npm run dev                  # http://localhost:3000

```

Produksi lokal:

```bash
npm run build
npm run start -- -p 3100

```

## Environment

| Variabel | Keterangan |
| --- | --- |
| `GEMINI_API_KEY` | Kunci Google AI Studio untuk penilaian |
| `GEMINI_MODEL` | Model default, mis. `gemini-3.5-flash-lite` |
| `NEXT_PUBLIC_SUPABASE_URL` | URL project Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Anon key Supabase |
| `DOKU_ENV`, `DOKU_CLIENT_ID`, `DOKU_SECRET_KEY` | Kredensial DOKU Checkout (QRIS) |
| `SUPABASE_SERVICE_ROLE_KEY` | Kunci service role (server-only) yang mengaktifkan penyimpanan Supabase |
| `ESAID_DATA_DIR` | Lokasi penyimpanan JSON cadangan (default `./.data`) |

## Struktur

* `app/` - rute App Router (`/`, `/esai`, `/wawancara`, `/akun`, `/login`, halaman legal).
* `app/api/` - analisis esai, sesi wawancara, pembayaran, webhook, akun.
* `components/` - Navbar, Footer, EssayScorer, InterviewSim, UpgradeModal.
* `lib/store.ts` - repository data: Supabase bila `SUPABASE_SERVICE_ROLE_KEY` terisi, selain itu JSON lokal.
* `lib/store-local.ts` - implementasi JSON (`user_quotas`/riwayat di `.data/esaid.json`) untuk mode cadangan.
* `lib/supabase/admin.ts` - klien service-role khusus server.
* `supabase/migrations/0001_init.sql` - skema `user_quotas`, `essay_histories`, `interview_histories`.
* `scripts/migrate-json-to-supabase.mjs` - salin data lokal lama ke tabel Supabase.

## Penyimpanan data

1. Jalankan `supabase/migrations/0001_init.sql` di Supabase SQL Editor.
2. Isi `SUPABASE_SERVICE_ROLE_KEY` di `.env.local` (Project Settings -> API -> service_role).
3. Restart server. `GET /api/health` menampilkan `"store": "supabase"`.
4. Opsional, salin data lama: `node scripts/migrate-json-to-supabase.mjs`.

Tanpa service role key, aplikasi memakai `.data/esaid.json` (kuota, esai, sesi, order) agar alur tamu tetap jalan.

## Catatan

* Order pembayaran selalu tersimpan di `.data/esaid.json`; tabel Supabase hanya memuat kuota & riwayat.
* Tanpa kredensial AI, penilaian memakai heuristik lokal agar alur tetap bisa diuji.
