# Pembayaran — Sumo Pod Managed Payment

Status: **Sandbox**. Jangan mengubah ke Live, mendaftar KYC Live, memakai secret Live,
atau menghapus endpoint Midtrans tanpa persetujuan eksplisit user.

## Alur

1. Pengunjung memilih QRIS atau transfer di `/index.html`.
2. `/api/book` membuat kode booking `CFS-<lapak>-XXXX`, lalu memanggil
   `POST https://api-pay-sandbox.sumopod.com/api/v1/payments` dengan `order_id = kode booking`.
3. QRIS sukses: respons disimpan di `bookings` (`payment_provider='sumopod'`,
   `payment_url`, `payment_id`, fee, net amount, customer total), lalu pengunjung
   diarahkan ke halaman pembayaran Sumo Pod.
4. QRIS gagal dan `ALLOW_MANUAL_FALLBACK=true`: booking tetap dibuat sebagai
   `payment_method='transfer'`, `payment_provider='manual'`,
   `payment_ref='MANUAL-<kode>'`. Admin menerima konfirmasi lewat WhatsApp.
5. `POST /api/sumopod/webhook` memverifikasi tanda tangan Svix (diutamakan) atau
   `X-Webhook-Token`, mencatat event ke `payment_events`, lalu mengubah status
   booking hanya untuk event `paid`/`failed`/`expired`.

## Konfigurasi Sandbox yang sudah dipakai

- Project Sumo Pod: **CFD Semarang** (Default), mode Sandbox.
- Webhook URL: `https://cfdsemarang.aidanrn06.workers.dev/api/sumopod/webhook`
- Success URL: `https://cfdsemarang.aidanrn06.workers.dev/ticket.html`
- Cancel URL: `https://cfdsemarang.aidanrn06.workers.dev/index.html`
- Fee QRIS: `0,7% + Rp300`, **Charge fee to customer = aktif**.
- Redirect URL juga dikirim per payment lewat `success_return_url` dan `cancel_return_url`.

## Binding Worker

Di `cloudflare.config.ts` (tanpa nilai):

```text
SUMOPOD_API_KEY          secret
SUMOPOD_WEBHOOK_SECRET   secret (Svix HMAC, diutamakan)
SUMOPOD_WEBHOOK_TOKEN    secret (alternatif)
SUMOPOD_BASE_URL         text   https://api-pay-sandbox.sumopod.com/api/v1
SUMOPOD_MODE             text   sandbox
```

Secret di-upload sebagai Worker secret, tidak ditulis ke `public/`, `.dev.vars`,
atau git. `cf deploy` memakai `cloudflare.config.ts`; untuk satu secret,
`npx wrangler secret put <NAME> --name cfdsemarang` adalah pengecualian yang
didukung.

## Migrasi D1

`db/migrations/003_sumopod_payment.sql` sudah diapply ke `cfdsemarang-db` remote.
Skema baru untuk database bersih ada di `db/schema.sql`.

Kolom baru: `payment_provider`, `payment_url`, `payment_id`, `payment_fee_idr`,
`payment_net_idr`, `customer_total_idr`, `payment_status`,
`last_webhook_event_id`, `last_webhook_at`. Tabel `payment_events` menyimpan
audit webhook dengan `event_id UNIQUE` untuk idempotensi.

## Verifikasi webhook

Urutan prioritas:

1. Jika `SUMOPOD_WEBHOOK_SECRET` ada, verifikasi Svix:
   `HMAC-SHA256(secretTanpaPrefixWhsec + base64-decode, "<svix-id>.<svix-timestamp>.<rawBody>")`
   lalu bandingkan dengan signature `v1,` pada header `svix-signature`.
2. Jika tidak ada secret, bandingkan `X-Webhook-Token` dengan
   `SUMOPOD_WEBHOOK_TOKEN` memakai perbandingan waktu konstan.

Nominal yang diterima: `amount_idr` (sewa) atau `customer_total_idr` (total setelah
fee). Webhook `paid` tidak boleh menimpa `customer_total_idr` yang lebih besar.

## Debug Sandbox

1. Buat booking QRIS untuk Minggu yang masih buka; kode muncul di UI/admin.
2. Buka link bayar; cek label QRIS, total, dan tanggal kedaluwarsa.
3. Cek `/api/booking?code=…` — harus ada `payment_provider`, `payment_id`, fee, total.
4. Kirim webhook test dari dashboard Sumo Pod atau selesaikan pembayaran test;
   cek `/api/admin/payment/events` dan status booking.
5. Kirim webhook yang sama dua kali — harus `duplicate: true`, status tetap lunas.
6. Uji fallback dengan menonaktifkan sementara `SUMOPOD_API_KEY` hanya di lokal,
   atau kirim booking `payment_method='transfer'`; pastikan `MANUAL-<kode>` tetap ada.

## Sebelum publish / Live (butuh persetujuan)

- [ ] KYC Live Sumo Pod selesai dan project Live dibuat.
- [ ] Secret Live di-upload sebagai Worker secret baru (tanpa mencatat nilainya).
- [ ] `SUMOPOD_BASE_URL` dan `SUMOPOD_MODE` diubah ke Live **setelah** persetujuan.
- [ ] Webhook URL Live dan redirect URLs Live diset di dashboard.
- [ ] Satu transaksi Live bernilai kecil diuji dan webhook paid terverifikasi.
- [ ] Spot Midtrans lama diputus hanya setelah booking legacy selesai.
- [ ] Banner “Mode uji” otomatis hilang karena `paymentConfig().mode !== 'sandbox'`.
