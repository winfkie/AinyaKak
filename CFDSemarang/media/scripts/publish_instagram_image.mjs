#!/usr/bin/env node
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const [imageUrl, caption = ""] = process.argv.slice(2);
const base = process.env.WORKER_BASE || "https://cfdsemarang.aidanrn06.workers.dev";

function loadPin() {
  if (process.env.ADMIN_PIN) return process.env.ADMIN_PIN;
  const here = path.dirname(fileURLToPath(import.meta.url));
  const varsPath = path.resolve(here, "../../.dev.vars");
  try {
    for (const line of readFileSync(varsPath, "utf8").split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/i);
      if (match && match[1] === "ADMIN_PIN") {
        return match[2].replace(/^["']|["']$/g, "");
      }
    }
  } catch {}
  return "";
}

const pin = loadPin();
if (!pin) {
  console.error("ADMIN_PIN tidak ditemukan");
  process.exit(2);
}
if (!imageUrl) {
  console.error("Usage: node publish_instagram_image.mjs <image_url> [caption]");
  process.exit(2);
}

const res = await fetch(new URL("/api/admin/instagram/publish", base), {
  method: "POST",
  headers: { "content-type": "application/json", "x-admin-pin": pin },
  body: JSON.stringify({
    image_url: imageUrl,
    caption,
    media_type: "IMAGE",
  }),
});
const data = await res.json().catch(() => ({}));
console.log(JSON.stringify({ status: res.status, data }, null, 2));
if (!res.ok) process.exit(1);
