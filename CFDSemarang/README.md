# CFDSemarang — Sewa Lapak Car Free Day Semarang

Situs pemesanan lapak (spot 3×3 m) untuk **Car Free Day Kota Semarang** yang berlangsung
setiap Minggu pagi ± 06.00–10.00 WIB di koridor Simpang Lima — Jl. Pemuda — Tugu Muda
(dan Jl. Pahlawan / Kota Lama).

Pengunjung memilih minggu dari kalender Minggu, klik lapak kosong di peta interaktif
zona A–D, isi data singkat (tanpa login), lalu membayar via **e-wallet/QRIS** lewat
**DOKU Checkout (Sandbox)**. E-tiket dengan QR terbit otomatis setelah pembayaran terverifikasi.

## Status

- **M1** — situs statis, booking demo di localStorage.
- **M2** — API Cloudflare Workers + D1 + Midtrans Snap; sebagian booking legacy masih aktif.
- **M2.1 (sekarang)** — pembayaran lewat **DOKU Checkout Sandbox** (e-wallet aktif;
  QRIS menunggu kredensial QRIS dari DOKU), webhook HMAC terverifikasi, audit event,
  fallback transfer manual, dan panel admin diperbarui.
- **M3** — login admin nyata, harga per zona, dan cutover Live **hanya setelah KYC
  serta persetujuan eksplisit**.

## Fitur

- **Peta interaktif** koridor CFD (skema, tidak berskala): zona A Simpang Lima,
  B DP Mall, C Tugu Muda/Lawang Sewu, D Jl. Pahlawan — total 68 lapak (A16·B20·C16·D16).
- **Ketersediaan real-time** dari database (semua perangkat melihat status yang sama).
- **Kalender Minggu** — hanya hari Minggu, navigasi bulan, otomatis maju saat Minggu lewat.
- **Jendela pemesanan:** buka Senin 00.00, tutup **Sabtu 18.00 WIB** (dicek di server).
- **Pembayaran online** lewat DOKU Checkout (e-wallet DANA/OVO/ShopeePay/LinkAja,
  QRIS bila kanalnya aktif); fee `0,7% + Rp300` ditanggung pelanggan. Gagal online
  otomatis fallback ke transfer manual (rekening tujuan ditampilkan) + WhatsApp admin.
- **Webhook DOKU terverifikasi** (signature HMAC-SHA256) dengan audit
  `payment_events` dan dedupe `Request-Id`; status "lunas" hanya dari webhook atau admin.
- **Header keamanan** (CSP, HSTS, X-Frame-Options, nosniff) dan rate limit API.
- **E-tiket QR** — `ticket.html?code=…`, status menunggu/lunas/batal, tombol bayar ulang.
- **Panel admin** — statistik, filter, pencarian, CSV, dan aksi *tandai lunas / batalkan*.
- **Tombol WhatsApp melayang** ke admin (pesan terisi otomatis per konteks lapak).

## Struktur

```
src/
  index.js             API Worker: booking, DOKU, Midtrans legacy, admin, Instagram
  payment/
    doku.js            Checkout DOKU: signature, create payment, verifikasi webhook
    sumopod.js         helper payment Sumo Pod (legacy)
    ipaymu.js          helper payment iPaymu (legacy)
  social/
    crypto.js          enkripsi token Instagram (AES-GCM) untuk D1
    instagram.js       helper OAuth/container/status/publish Graph API
public/                situs (static assets)
  index.html           hero, kalender Minggu, peta, FAQ
  ticket.html          e-tiket (data dari API)
  admin.html           panel admin
  _headers             header keamanan untuk aset statis
  css/style.css        tema Oracle (design system)
  js/config.js         nomor WA admin, harga tampilan, jam tutup
  js/data.js           zona & lapak (geometri peta)
  js/app.js            peta + booking (fetch API)
  js/admin.js          panel admin (fetch API + PIN server)
  assets/              lambang kota (SVG) + aset Instagram
db/schema.sql          skema D1 (bookings, payment_events, zone_prices, ig_accounts, ig_media_jobs)
db/migrations/         migrasi inkremental (002, 003, 004)
media/
  remotion/            scaffold Remotion
  scripts/             ElevenLabs + FFmpeg + publish helper
docs/
  payment-sumopod.md     setup Sumo Pod (legacy), webhook, fee, fallback
  instagram-content-pipeline.md  setup akun IG, endpoint, alur Flow/Veo→publish
  media-automation-playbook.md   alur pipeline media
  video-1-*              brief, script, caption video promosi
cloudflare.config.ts   konfigurasi Worker: binding, secrets, routing /api/*
wrangler.config.ts     build settings bundler Wrangler (direktori aset)
wrangler.jsonc         dipakai hanya untuk perintah D1 lokal (`wrangler d1 execute`)
.dev.vars.example      contoh rahasia lokal (salin ke .dev.vars)
package.json           script dev/deploy/schema:local
```

## API

| Method | Path | Keterangan |
|---|---|---|
| GET | `/api/status?date=YYYY-MM-DD` | Peta ketersediaan lapak (`taken`) + harga |
| POST | `/api/book` | Buat booking `{date, spot, name, type, wa, payment_method}` → link DOKU / fallback |
| GET | `/api/booking?code=…` | Detail tiket (dipakai halaman tiket) |
| GET | `/api/payment/config` | Mode gateway, fee, dan status fee customer (publik, tanpa secret) |
| POST | `/api/doku/webhook` | Notifikasi DOKU (signature HMAC diverifikasi, idempotent) |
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
npm run dev               # cf dev → http://127.0.0.1:8787
```

Rahasia lokal ada di **`.dev.vars`** (tidak di-commit; lihat `.dev.vars.example`).
**Secret produksi tidak boleh ditaruh di file publik, `media/.env`, atau git** —
gunakan Worker secret seperti di bawah ini.

## Men-deploy

```bash
cf deploy                 # build + upload Worker, aset, binding
```

Rahasia di produksi disimpan sebagai Worker secret (bukan di file). Pakai
`cf workers secrets update <NAME> --worker cfdsemarang --type secret_text --text <nilai>`
atau prompt interaktif; jangan menuliskan nilainya di chat, file, atau argumen perintah:

```text
DOKU_CLIENT_ID
DOKU_SECRET_KEY
DOKU_API_KEY
ADMIN_PIN
MIDTRANS_SERVER_KEY
IG_APP_ID / IG_APP_SECRET / IG_CONFIG_ID / IG_TOKEN_ENC_KEY
```

Webhook DOKU yang dipakai aplikasi (set Notification URL di dashboard DOKU):

```
https://cfdsemarang.aidanrn06.workers.dev/api/doku/webhook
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

Tabel: `bookings` (unik per `spot_code + event_date` hanya untuk booking aktif),
`payment_events`, `zone_prices`, dan tabel Instagram.

### Upgrade skema pada database lama

`CREATE TABLE IF NOT EXISTS` tidak menambah kolom ke tabel yang sudah ada.
Migrasi yang sudah diapply ke database remote: `003_sumopod_payment.sql` dan
`004_booking_unique_active.sql` (partial unique index agar lapak yang pernah
dibatalkan bisa dipesan lagi). Cek index yang aktif:

```bash
cf d1 query bb25fcac-c911-4f73-aaff-101b7ad68222 --sql "SELECT name FROM sqlite_master WHERE type='index' AND tbl_name='bookings'"
```

## Panel Admin

Buka `/admin.html` (tautan kecil juga ada di footer situs). Masukkan **PIN admin** —
PIN diverifikasi di server lewat secret `ADMIN_PIN`, bukan di file publik.

- **Statistik:** total pemesanan, lunas, menunggu bayar, dana masuk (net), jumlah
  pembayaran online (QRIS/e-wallet), transfer manual, dan webhook tercatat.
- **Filter:** Minggu, jenis usaha, status bayar, gateway, pencarian bebas.
- **Tabel:** kode, lapak, nama, jenis usaha, WhatsApp, biaya, gateway, payment ID,
  link bayar, webhook terakhir, status, waktu pesan.
- **Aktivitas webhook:** daftar event terakhir dan status verifikasi.
- **Aksi:** *Tandai lunas* / *Batalkan* (tercatat di server).
- **CSV** hasil filter (pemisah `;`, UTF-8 BOM).

## Roadmap

- **M2/M2.1 (sekarang)** — API + D1 + DOKU Checkout Sandbox (e-wallet aktif; QRIS menunggu kredensial), fallback manual, panel admin server.
- **M3 (menunggu persetujuan)** — cutover DOKU production (secret live, `DOKU_MODE=live`,
  webhook live), login admin (hash + sesi), harga per zona yang bisa diedit, domain produksi.

## Instagram & Pipeline Konten (fondasi)

Lihat [docs/instagram-content-pipeline.md](docs/instagram-content-pipeline.md) untuk:
- checklist akun Instagram Professional + Meta app dengan Unified Login,
- setup `config_id`, redirect/callback, dan Instagram Tester,
- endpoint admin Instagram (`/api/admin/instagram/*`),
- alur konten: **Google Labs Flow/Veo → Remotion → ElevenLabs → FFmpeg → publish IG**.

## TODO sebelum publik

- [x] DOKU Checkout Sandbox terintegrasi (e-wallet DANA/OVO/ShopeePay/LinkAja aktif, signature HMAC).
- [x] Secret Sandbox di-upload sebagai Worker secret (tanpa nilai di file/git).
- [x] Debug end-to-end: create payment, buka checkout, webhook paid, replay idempotent, fallback transfer.
- [x] Migrasi `004_booking_unique_active.sql` (lapak bekas cancelled bisa dipesan lagi).
- [ ] Aktifkan QRIS Checkout (butuh kredensial QRIS dari DOKU) dan set Notification URL.
- [ ] Ganti `ADMIN_PIN` sebelum situs dipakai publik.
- [ ] Konfirmasi jadwal/jam CFD terbaru dari PPID Kota Semarang.
- [ ] **Minta persetujuan** sebelum cutover production DOKU (`DOKU_MODE=live`, secret live).
- [ ] Putuskan cutover endpoint Midtrans legacy setelah booking lama selesai.

## Kredit & legal

- Video suasana CFD: YouTube "4K~ Simpang Lima Semarang Car Free Day" (embed, youtube-nocookie).
- Lambang Kota Semarang: [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Seal_of_the_City_of_Semarang.svg)
  — domain publik (UU 28/2014 Pasal 43).
- Bukan situs resmi Pemerintah Kota Semarang — layanan pemesanan independen.
