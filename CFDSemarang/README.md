# CFDSemarang — Sewa Lapak Car Free Day Semarang

Situs pemesanan lapak (spot 3×3 m) untuk **Car Free Day Kota Semarang** yang berlangsung
setiap Minggu pagi ± 06.00–10.00 WIB di koridor Simpang Lima — Jl. Pemuda — Tugu Muda
(dan Jl. Pahlawan / Kota Lama).

Pengunjung memilih minggu dari kalender Minggu, klik lapak kosong di peta interaktif
zona A–D, isi data singkat (tanpa login), lalu membayar QRIS lewat **Sumo Pod Managed
Payment (Sandbox)**. E-tiket dengan QR terbit otomatis setelah pembayaran terverifikasi.

## Status

- **M1** — situs statis, booking demo di localStorage.
- **M2** — API Cloudflare Workers + D1 + Midtrans Snap; sebagian booking legacy masih aktif.
- **M2.1 (sekarang)** — QRIS diubah ke Sumo Pod Managed Payment **Sandbox**;
  webhook Svix/token, audit event, fallback transfer manual, dan panel admin diperbarui.
- **M3** — login admin nyata, harga per zona, dan cutover Live **hanya setelah KYC
  serta persetujuan eksplisit**.

## Fitur

- **Peta interaktif** koridor CFD (skema, tidak berskala): zona A Simpang Lima,
  B DP Mall, C Tugu Muda/Lawang Sewu, D Jl. Pahlawan — total 68 lapak (A16·B20·C16·D16).
- **Ketersediaan real-time** dari database (semua perangkat melihat status yang sama).
- **Kalender Minggu** — hanya hari Minggu, navigasi bulan, otomatis maju saat Minggu lewat.
- **Jendela pemesanan:** buka Senin 00.00, tutup **Sabtu 18.00 WIB** (dicek di server).
- **Pembayaran QRIS** lewat Sumo Pod Managed Payment; fee `0,7% + Rp300` ditanggung
  pelanggan. QRIS gagal otomatis fallback ke transfer manual + WhatsApp admin.
- **Webhook terverifikasi** (Svix HMAC atau `X-Webhook-Token`) dengan audit
  `payment_events` dan dedupe `event_id`; status "lunas" hanya dari webhook atau admin.
- **E-tiket QR** — `ticket.html?code=…`, status menunggu/lunas/batal, tombol bayar ulang.
- **Panel admin** — statistik, filter, pencarian, CSV, dan aksi *tandai lunas / batalkan*.
- **Tombol WhatsApp melayang** ke admin (pesan terisi otomatis per konteks lapak).

## Struktur

```
src/
  index.js             API Worker: booking, Sumo Pod, Midtrans legacy, admin, Instagram
  payment/
    sumopod.js         helper create payment, verifikasi webhook, normalisasi event
  social/
    crypto.js          enkripsi token Instagram (AES-GCM) untuk D1
    instagram.js       helper OAuth/container/status/publish Graph API
public/                situs (static assets)
  index.html           hero, kalender Minggu, peta, FAQ
  ticket.html          e-tiket (data dari API)
  admin.html           panel admin
  css/style.css        tema warna Lambang Kota Semarang (domain publik)
  js/config.js         nomor WA admin, harga tampilan, jam tutup
  js/data.js           zona & lapak (geometri peta)
  js/app.js            peta + booking (fetch API)
  js/admin.js          panel admin (fetch API + PIN server)
  assets/              lambang kota (SVG)
db/schema.sql          skema D1 (bookings, payment_events, zone_prices, ig_accounts, ig_media_jobs)
db/migrations/         migrasi inkremental (003_sumopod_payment.sql)
media/
  remotion/            scaffold Remotion
  scripts/             ElevenLabs + FFmpeg + publish helper
docs/
  payment-sumopod.md     setup Sandbox, webhook, fee, fallback, checklist Live
  instagram-content-pipeline.md  setup akun IG, endpoint, alur Flow/Veo→publish
cloudflare.config.ts   konfigurasi Worker: binding D1, secrets, routing /api/*
wrangler.config.ts     build settings bundler Wrangler (direktori aset)
wrangler.jsonc         dipakai hanya untuk perintah D1 lokal (`wrangler d1 execute`)
```

## API

| Method | Path | Keterangan |
|---|---|---|
| GET | `/api/status?date=YYYY-MM-DD` | Peta ketersediaan lapak (`taken`) + harga |
| POST | `/api/book` | Buat booking `{date, spot, name, type, wa}` → link QRIS Sumo Pod / fallback |
| GET | `/api/booking?code=…` | Detail tiket (dipakai halaman tiket) |
| GET | `/api/payment/config` | Mode gateway, fee, dan status fee customer (publik, tanpa secret) |
| POST | `/api/sumopod/webhook` | Notifikasi Sumo Pod (Svix/token diverifikasi) |
| GET | `/api/admin/payment/status` | Status gateway (header `x-admin-pin`) |
| GET | `/api/admin/payment/events` | Audit webhook terakhir (header `x-admin-pin`) |
| POST | `/api/midtrans/webhook` | Webhook Midtrans legacy (signature diverifikasi) |
| GET | `/api/admin/bookings` | Daftar semua booking (header `x-admin-pin`) |
| POST | `/api/admin/update` | Ubah status `{code, status}` (header `x-admin-pin`) |
| GET | `/api/admin/instagram/auth/start` | URL OAuth Instagram (header `x-admin-pin`) |
| GET | `/api/admin/instagram/callback` | Callback OAuth; simpan token terenkripsi di D1 |
| GET | `/api/admin/instagram/status` | Status akun IG + jobs terbaru (header `x-admin-pin`) |
| POST | `/api/admin/instagram/disconnect` | Putuskan akun IG (header `x-admin-pin`) |
| POST | `/api/admin/instagram/publish` | Buat container Reels + publish (header `x-admin-pin`) |
| GET | `/api/admin/instagram/jobs?code=...` | Cek/refresh job IG (header `x-admin-pin`) |
| POST | `/api/admin/instagram/jobs/publish` | Publish container FINISHED (header `x-admin-pin`) |

## Menjalankan lokal

```bash
npm install
npm run schema:local      # terapkan skema ke D1 lokal (.cloudflare/state)
npm run dev               # cf dev → http://127.0.0.1:8788
```

Rahasia lokal lama (Midtrans/admin) ada di **`.dev.vars`** (tidak di-commit).
**Secret Sumo Pod tidak boleh ditaruh di `.dev.vars`, file publik, `media/.env`,
atau git** — gunakan Worker secret seperti di bawah ini.

## Men-deploy

```bash
cf deploy                 # build + upload Worker, aset, binding
```

Rahasia di produksi disimpan sebagai Worker secret (bukan di file). Untuk secret
Sumo Pod, pakai `npx wrangler secret put <NAME> --name cfdsemarang` dan masukkan
nilainya langsung di prompt; jangan menuliskan nilainya di chat, file, atau argumen
perintah:

```text
SUMOPOD_API_KEY
SUMOPOD_WEBHOOK_SECRET
SUMOPOD_WEBHOOK_TOKEN
```

Detail lengkap ada di [docs/payment-sumopod.md](docs/payment-sumopod.md).

Webhook Sumo Pod Sandbox sudah di-set ke:

```
https://cfdsemarang.aidanrn06.workers.dev/api/sumopod/webhook
```

Endpoint Midtrans legacy tetap dipertahankan sampai cutover disetujui.

## Database (Cloudflare D1)

| | |
|---|---|
| Nama | `cfdsemarang-db` |
| ID   | `bb25fcac-c911-4f73-aaff-101b7ad68222` |
| Wilayah | APAC (Singapore) |
| Binding | `DB` |

Akses: dashboard Cloudflare → *Storage & Databases* → *D1 SQL*, atau

```bash
cf d1 query bb25fcac-c911-4f73-aaff-101b7ad68222 --sql "SELECT * FROM bookings"
```

Tabel: `bookings` (unik per `spot_code + event_date`), `payment_events`,
`zone_prices`, dan tabel Instagram.

### Upgrade skema pada database lama

`CREATE TABLE IF NOT EXISTS` tidak menambah kolom ke tabel yang sudah ada.
Migrasi Sumo Pod sudah diapply ke database remote lewat:

```bash
npx wrangler d1 execute cfdsemarang-db --remote --file=db/migrations/003_sumopod_payment.sql
```

## Panel Admin

Buka `/admin.html` (tautan kecil juga ada di footer situs). Masukkan **PIN admin** —
PIN diverifikasi di server lewat secret `ADMIN_PIN`, bukan di file publik.

- **Statistik:** total pemesanan, lunas, menunggu bayar, dana masuk (net), jumlah
  QRIS Sumo Pod, transfer manual, dan webhook tercatat.
- **Filter:** Minggu, jenis usaha, status bayar, gateway, pencarian bebas.
- **Tabel:** kode, lapak, nama, jenis usaha, WhatsApp, biaya, gateway, payment ID,
  link bayar, webhook terakhir, status, waktu pesan.
- **Aktivitas webhook:** daftar event terakhir dan status verifikasi.
- **Aksi:** *Tandai lunas* / *Batalkan* (tercatat di server).
- **CSV** hasil filter (pemisah `;`, UTF-8 BOM).

## Roadmap

- **M2/M2.1 (sekarang)** — API + D1 + Sumo Pod Sandbox, fallback manual, panel admin server.
- **M3 (menunggu persetujuan)** — KYC Live Sumo Pod, secret Live, webhook Live,
  login admin (hash + sesi), harga per zona yang bisa diedit, domain produksi.

## Instagram & Pipeline Konten (fondasi)

Lihat [docs/instagram-content-pipeline.md](docs/instagram-content-pipeline.md) untuk:
- checklist akun Instagram Professional + Meta app dengan Unified Login,
- setup `config_id`, redirect/callback, dan Instagram Tester,
- endpoint admin Instagram (`/api/admin/instagram/*`),
- alur konten: **Google Labs Flow/Veo → Remotion → ElevenLabs → FFmpeg → publish IG**.

## TODO sebelum publik

- [x] Sumo Pod Sandbox project, webhook, redirect URLs, dan fee customer aktif.
- [x] Secret Sandbox di-upload sebagai Worker secret (tanpa nilai di file/git).
- [ ] Debug end-to-end Sandbox: create payment, webhook paid, replay, fallback transfer.
- [ ] Ganti `ADMIN_PIN` sebelum situs dipakai publik.
- [ ] Konfirmasi jadwal/jam CFD terbaru dari PPID Kota Semarang.
- [ ] **Minta persetujuan** sebelum KYC Live, secret Live, dan `SUMOPOD_MODE=live`.
- [ ] Putuskan cutover endpoint Midtrans legacy setelah booking lama selesai.

## Kredit & legal

- Video suasana CFD: YouTube "4K~ Simpang Lima Semarang Car Free Day" (embed, youtube-nocookie).
- Lambang Kota Semarang: [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Seal_of_the_City_of_Semarang.svg)
  — domain publik (UU 28/2014 Pasal 43).
- Bukan situs resmi Pemerintah Kota Semarang — layanan pemesanan independen.
