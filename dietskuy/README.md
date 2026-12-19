# dietskuy

Web rekomendasi 3 resep berbasis AI dari bahan yang ada di kulkas (ketik atau foto).

- Web: https://dietskuy.my.id
- Kelompok: [isi nama kelompok] · Pengembang dietskuy: [isi nama]

## Fitur
- Ketik bahan: gratis tanpa login. Foto kulkas: wajib login, 2 foto/hari (gratis), 30 foto/hari (Premium Rp29.000/60 hari).
- Pembayaran QRIS lewat SumoPod Managed Payment, Premium aktif otomatis lewat webhook.

## Teknologi
Next.js 16, Supabase (login + database), API NVIDIA (AI), SumoPod (pembayaran), Netlify (hosting).

## Cara menjalankan
1. `npm install`
2. Salin `.env.example` menjadi `.env.local`, isi semua variabel dengan milikmu sendiri.
3. Di Supabase SQL Editor, jalankan berurutan: `supabase/schema.sql`, `supabase/batas-foto.sql`, `supabase/pembayaran.sql`.
4. `npm run dev`, lalu buka http://localhost:3000

## Variabel lingkungan
AI_BASE_URL, AI_MODEL, AI_VISION_MODEL, AI_API_KEY, NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, SUMOPOD_PAY_BASE_URL, SUMOPOD_PAY_API_KEY, SUMOPOD_PAY_WEBHOOK_SECRET, NEXT_PUBLIC_SITE_URL

Dokumen: laporan di folder `laporan`, video promosi di folder `promo`.
