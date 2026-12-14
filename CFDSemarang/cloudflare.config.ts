import { bindings, defineConfig } from "cf/config";

/**
 * CFDSemarang — site + API Worker.
 * Static assets (public/) dilayani otomatis; hanya /api/* masuk ke Worker.
 * Rahasia (DOKU_CLIENT_ID, DOKU_SECRET_KEY, ADMIN_PIN) disimpan sebagai
 * Worker secret, bukan di file ini. Midtrans dipertahankan untuk webhook legacy.
 */
export default defineConfig({
  worker: {
    name: "cfdsemarang",
    compatibilityDate: "2026-11-01",
    entrypoint: "./src/index.js",
    assets: {
      // Hanya panggilan API yang diarahkan ke kode Worker.
      runWorkerFirst: ["/api/*"],
    },
    env: {
      DB: bindings.d1({
        name: "cfdsemarang-db",
        id: "bb25fcac-c911-4f73-aaff-101b7ad68222",
      }),
      MEDIA: bindings.r2({
        name: "cfdsemarang-media",
      }),
      MIDTRANS_SERVER_KEY: bindings.secret(),
      ADMIN_PIN: bindings.secret(),
      MIDTRANS_PRODUCTION: bindings.text("false"),
      // Kalau pembayaran QRIS gagal, booking tetap dicatat sebagai pending agar bisa
      // dikonfirmasi manual oleh admin. Set "false" untuk menolak booking.
      ALLOW_MANUAL_FALLBACK: bindings.text("true"),

      // DOKU Payment Gateway (Checkout). Kredensial hanya sebagai Worker secret.
      DOKU_CLIENT_ID: bindings.secret(),
      DOKU_SECRET_KEY: bindings.secret(), // kunci HMAC signature
      DOKU_BASE_URL: bindings.text("https://api-sandbox.doku.com"),
      DOKU_MODE: bindings.text("sandbox"), // sandbox | live (label admin)

      // Instagram Graph API / content publishing (akun Professional).
      IG_APP_ID: bindings.secret(),
      IG_APP_SECRET: bindings.secret(),
      IG_CONFIG_ID: bindings.secret(), // config_id Facebook Login for Business
      IG_TOKEN_ENC_KEY: bindings.secret(), // kunci enkripsi token di D1
      IG_REDIRECT_URI: bindings.text(""),  // opsional; default: <origin>/api/admin/instagram/callback
      IG_SCOPES: bindings.text("instagram_basic,instagram_content_publish"),
    },
  },
});
