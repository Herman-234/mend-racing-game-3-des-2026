// Pasar Terapung Night Race — program penyerahan (Node 22, stdlib saja).
// Menyalin game/ dan screenshots/ dari repo ke direktori keluaran lalu menulis
// dossier.json lewat buildDossier dari vendor/makefun-game.ts (salinan kit).
// Deterministik: tidak ada jam, acak, atau network; dua kali jalan = byte sama.
//
// Jalankan lokal:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildDossier,
  DossierError,
  type DossierCaps,
} from "./vendor/makefun-game.ts";

const here = fileURLToPath(new URL(".", import.meta.url));

// Direktori keluaran: utamakan MAKEFUN_OUTPUT_DIR, tapi uji dulu bisa ditulis;
// kalau tidak, coba /output, lalu ./output sebagai cadangan terakhir.
function pickOutputDir(): string {
  const candidates = [
    process.env.MAKEFUN_OUTPUT_DIR,
    "/output",
    join(here, "output"),
  ].filter((c): c is string => typeof c === "string" && c.length > 0);
  for (const dir of candidates) {
    try {
      mkdirSync(dir, { recursive: true });
      const probe = join(dir, ".writable-probe");
      writeFileSync(probe, "ok");
      // Hapus probe agar keluaran tetap bersih dan deterministik.
      unlinkSync(probe);
      return dir;
    } catch {
      // Tidak bisa tulis di sini — coba kandidat berikutnya.
    }
  }
  throw new Error("main.ts: tidak ada direktori keluaran yang bisa ditulis");
}

const out = pickOutputDir();
cpSync(join(here, "game"), join(out, "game"), { recursive: true });
mkdirSync(join(out, "screenshots"), { recursive: true });
if (existsSync(join(here, "screenshots"))) {
  cpSync(join(here, "screenshots"), join(out, "screenshots"), {
    recursive: true,
  });
}

// Batas yang dipakai scorer untuk game ini (lihat kit competition.yaml).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, "dossier.json"), buildDossier(out, caps));
  console.log(`main.ts: dossier.json ditulis ke ${out}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(refusalReport(out, caps, err));
  process.exitCode = 1;
}

// ---- Laporan penolakan dossier: periksa sendiri tiap batas, lalu laporkan ----

import { lstatSync, readdirSync } from "node:fs";

/** Semua pelanggaran batas yang ditemukan di `dir`, satu baris tiap pelanggaran. */
function dossierRefusals(dir: string, caps: DossierCaps): string[] {
  const found: string[] = [];
  const n = (v: number): string => v.toLocaleString("en-US");
  // game/: jumlah entri, total byte, dan index.html.
  const gameDir = join(dir, "game");
  let entries = 0;
  let totalBytes = 0;
  const stack: string[] = [""];
  while (stack.length > 0) {
    const rel = stack.pop()!;
    let listing;
    try {
      listing = readdirSync(rel === "" ? gameDir : join(gameDir, rel), {
        withFileTypes: true,
      });
    } catch {
      found.push(`dossier: game/${rel} tidak bisa dibaca`);
      continue;
    }
    for (const e of listing) {
      const path = rel === "" ? e.name : `${rel}/${e.name}`;
      entries += 1;
      if (Buffer.byteLength(path) > (caps.game_path_max_bytes ?? 1000)) {
        found.push(`dossier cap: game/${path} jalurnya lebih dari 1000 byte`);
      }
      const st = lstatSync(join(gameDir, path));
      if (st.isDirectory()) stack.push(path);
      else if (st.isFile()) totalBytes += st.size;
      else found.push(`dossier: game/${path} bukan file biasa`);
    }
  }
  if (entries > (caps.game_max_files ?? 993)) {
    found.push(`dossier cap: game/ punya ${n(entries)} entri (maks ${n(caps.game_max_files ?? 993)})`);
  }
  if (totalBytes > (caps.game_max_bytes ?? 50331648)) {
    found.push(`dossier cap: game/ total ${n(totalBytes)} byte (maks ${n(caps.game_max_bytes ?? 50331648)})`);
  }
  // screenshots/: jumlah dan ukuran tiap gambar.
  const shotsDir = join(dir, "screenshots");
  let shots: string[] = [];
  try {
    shots = readdirSync(shotsDir)
      .filter((name) => !name.startsWith("."))
      .sort();
  } catch {
    found.push("dossier: screenshots/ tidak ada");
  }
  const maxShots = caps.screenshots?.max ?? 4;
  const maxShotBytes = caps.screenshots?.max_bytes ?? 262144;
  if (shots.length === 0) found.push("dossier: screenshots/ kosong");
  if (shots.length > maxShots) {
    found.push(`dossier cap: screenshots/ punya ${n(shots.length)} file (maks ${n(maxShots)})`);
  }
  for (const name of shots) {
    const bytes = lstatSync(join(shotsDir, name)).size;
    if (bytes > maxShotBytes) {
      found.push(`dossier cap: screenshots/${name} ${n(bytes)} byte (maks ${n(maxShotBytes)})`);
    }
  }
  return found;
}

function refusalReport(out: string, caps: DossierCaps, err: Error): string {
  let found: string[] = [];
  try {
    found = dossierRefusals(out, caps);
  } catch {
    // Pohon file berubah saat diperiksa — kata-kata buildDossier di bawah tetap ada.
  }
  if (found.length === 0) return `main.ts: dossier.json tidak ditulis: ${err.message}`;
  return [
    `main.ts: dossier.json tidak ditulis — buildDossier menolak (${found.length} alasan):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier berhenti di yang pertama: ${err.message})`,
  ].join("\n");
}
