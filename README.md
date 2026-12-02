[![Make.fun bounty](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![Rank](https://make.fun/badge/best-racing-game-20261202-2000/Herman-234/mend-racing-game-3-des-2026/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![Reward](https://make.fun/badge/best-racing-game-20261202-2000/Herman-234/mend-racing-game-3-des-2026/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

# Pasar Terapung Night Race — 24 Tracks, 9 Racers, 18 Turbo Parts

Balap malam di atas jalan kayu **pasar terapung Banjarmasin**: salip perahu dagang,
rebut durian turbo, dan finis 3 lap sebelum 8 pembalap pasar lainnya.

## Cara main

Buka `game/index.html` di desktop Chrome (atau `node serve.ts`, lalu
http://localhost:8080). Keyboard: **↑** gas, **↓** rem, **← →** setir,
**SPASI** boost, **ENTER** balapan, **G** garasi turbo, **R** trek berikut.

## Isi game

- **24 trek** — sungai & pasar Indonesia (Martapura, Lok Baintan, Barito, Kapuas,
  Mahakam, Musi, Bengawan Solo, …), tiap trek digambar prosedural dari seed-nya
  sendiri: panjang, tikungan, dan lebar jalan berbeda.
- **9 pembalap** — Mak Ijah (jamu), Bang Udin (becak), Nyai Siti (ratu durian),
  Pak Dul (nelayan), Rina (kurir), Joko (montir), Mbah Sarinem (soto), Agus
  (anak punk pasar), Lilis (kue apam) — masing-masing punya cerita dan statistik
  top speed / akselerasi / grip / boost.
- **18 turbo part** — Mesin Ketupat 3000, Ban Getah Kalimantan, Turbo Durian
  Montong, Nitro Air Tebu, … dibeli dengan koin rambutan; maks 3 terpasang.
- **3 lap** per balapan, lap counter, speedometer km/h, posisi 1–9, timer,
  garis finis kotak-kotak, minimap trek, pickup durian / rambutan / kelapa,
  dan perahu dagang sebagai rintangan bergerak.

## Teknis

- Game statis di `game/` (HTML + JS polos, tanpa library, tanpa network).
- `main.ts` (Node 22, stdlib saja) menyalin `game/` + `screenshots/` ke
  `MAKEFUN_OUTPUT_DIR` (uji tulis dulu, fallback `/output` lalu `./output`)
  dan menulis `dossier.json` lewat `vendor/makefun-game.ts`.
- Deterministik: semua acak dari seed tetap (`mulberry32`); tanpa jam dinding.

## Lisensi

MIT — lihat `LICENSE` (SPDX-License-Identifier: MIT).
