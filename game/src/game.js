// Pasar Terapung Night Race — mesin balap 2D top-down, ditulis tangan untuk entry ini.
// Canvas 1280x480. Tanpa network, tanpa random di luar seed, tanpa jam dinding:
// semua acak berasal dari mulberry32(seed trek). Keyboard: panah / WASD, Enter, G, R.

const W = 1280, H = 480;
const canvas = document.getElementById("game");
canvas.width = W; canvas.height = H;
const ctx = canvas.getContext("2d");

// ---------- RNG ber-seed (deterministik) ----------
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- Geometri trek: loop tertutup Catmull-Rom dari titik kontrol ----------
function buildTrack(def) {
  const rnd = mulberry32(def.seed);
  const cx = 1500, cy = 900, rx = 1150, ry = 620;
  const n = 10 + (def.turns % 5); // 10-14 titik kontrol
  const ctrl = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const jr = 0.72 + rnd() * 0.5; // jitter radial: bentuk unik tiap trek
    ctrl.push([cx + Math.cos(a) * rx * jr, cy + Math.sin(a) * ry * jr]);
  }
  // Sampel Catmull-Rom tertutup.
  const pts = [];
  const SEG = 46;
  for (let i = 0; i < n; i++) {
    const p0 = ctrl[(i - 1 + n) % n], p1 = ctrl[i], p2 = ctrl[(i + 1) % n], p3 = ctrl[(i + 2) % n];
    for (let j = 0; j < SEG; j++) {
      const t = j / SEG, t2 = t * t, t3 = t2 * t;
      pts.push([
        0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
      ]);
    }
  }
  // Panjang kumulatif + normal tiap titik.
  const cum = [0];
  for (let i = 1; i <= pts.length; i++) {
    const a = pts[i - 1], b = pts[i % pts.length];
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = cum[pts.length];
  return { def, pts, cum, total, width: def.width };
}

function pointAt(track, s) {
  const total = track.total;
  s = ((s % total) + total) % total;
  let lo = 0, hi = track.cum.length - 1;
  while (lo < hi - 1) { const m = (lo + hi) >> 1; if (track.cum[m] <= s) lo = m; else hi = m; }
  const i = lo % track.pts.length, j = (i + 1) % track.pts.length;
  const segLen = track.cum[i + 1] - track.cum[i] || 1;
  const f = (s - track.cum[i]) / segLen;
  const x = track.pts[i][0] + (track.pts[j][0] - track.pts[i][0]) * f;
  const y = track.pts[i][1] + (track.pts[j][1] - track.pts[i][1]) * f;
  const dx = track.pts[j][0] - track.pts[i][0], dy = track.pts[j][1] - track.pts[i][1];
  const len = Math.hypot(dx, dy) || 1;
  return { x, y, ang: Math.atan2(dy, dx), nx: -dy / len, ny: dx / len };
}

// ---------- State permainan ----------
const params = new URLSearchParams(location.search);
const SHOT = params.get("shot") || "";
const state = {
  screen: "title", // title | garage | race | results
  trackIdx: 0, racerIdx: 4, // default: Rina si kurir
  equipped: [0, 1, 2], // indeks PARTS yang terpasang (maks 3)
  coins: 1250,
  track: null, cars: [], pickups: [], boats: [],
  lap: 1, time: 0, finished: false, results: [],
  cam: { x: 0, y: 0 },
  keys: {}, boost: 100, boostActive: 0, gripTimer: 0,
  message: "",
};
const LAPS = 3;

function racerStats(idx) {
  const r = RACERS[idx];
  const s = { top: r.top, acc: r.acc, grip: r.grip, boost: r.boost };
  for (const pi of state.equipped) {
    const p = PARTS[pi];
    s[p.stat] = Math.min(100, s[p.stat] + p.val * 0.6);
  }
  return s;
}

function startRace(trackIdx, racerIdx) {
  state.trackIdx = trackIdx; state.racerIdx = racerIdx;
  state.track = buildTrack(TRACKS[trackIdx]);
  const rnd = mulberry32(TRACKS[trackIdx].seed * 7 + 5);
  state.cars = RACERS.map((r, i) => {
    const isPlayer = i === racerIdx;
    const st = isPlayer ? racerStats(racerIdx) : { top: r.top, acc: r.acc, grip: r.grip, boost: r.boost };
    return {
      name: r.name, color: r.color, isPlayer,
      s: -i * 55, lat: (i % 3 - 1) * 26, speed: 0,
      topSpeed: 150 + st.top * 1.6, accel: 60 + st.acc * 1.1,
      grip: st.grip, boost: st.boost, lap: 1, finished: false, finishTime: 0,
      wob: rnd() * Math.PI * 2, skill: 0.86 + rnd() * 0.14,
    };
  });
  // Pickup: durian & rambutan & kelapa di posisi tetap sepanjang trek.
  state.pickups = [];
  const kinds = ["durian", "rambutan", "kelapa", "rambutan", "durian", "kelapa", "rambutan", "durian"];
  for (let i = 0; i < 8; i++) {
    state.pickups.push({
      kind: kinds[i], s: state.track.total * (0.12 + i * 0.11),
      lat: (i % 2 === 0 ? -1 : 1) * 24, taken: false,
    });
  }
  // Perahu dagang: rintangan bergerak lambat melintasi jalan.
  state.boats = [];
  for (let i = 0; i < 5; i++) {
    state.boats.push({ s: state.track.total * (0.2 + i * 0.15), lat: -30 + rnd() * 60, dir: rnd() > 0.5 ? 1 : -1, phase: rnd() * 6 });
  }
  state.lap = 1; state.time = 0; state.finished = false; state.results = [];
  state.boost = 100; state.boostActive = 0; state.gripTimer = 0;
  state.screen = "race";
  state.message = "LAP 1/3 — GAS!";
}

// ---------- Update ----------
function update(dt) {
  if (state.screen !== "race") return;
  state.time += dt;
  const T = state.track, player = state.cars[state.racerIdx];
  // Pickup respawn tiap lap baru.
  for (const p of state.pickups) if (p.taken && player.lap > p.lapTaken) p.taken = false;
  for (const c of state.cars) {
    if (c.finished) continue;
    if (c.isPlayer) {
      const k = state.keys;
      const gripFactor = state.gripTimer > 0 ? 1.25 : 1;
      if (k["ArrowUp"] || k["KeyW"]) c.speed += c.accel * dt * (state.boostActive > 0 ? 1.9 : 1);
      else c.speed -= 34 * dt; // lepas gas: melambat
      if (k["ArrowDown"] || k["KeyS"]) c.speed -= 150 * dt;
      if (k["ArrowLeft"] || k["KeyA"]) c.lat -= 165 * dt * gripFactor;
      if (k["ArrowRight"] || k["KeyD"]) c.lat += 165 * dt * gripFactor;
      // Tarik kembali ke jalan kalau terlalu jauh.
      const half = T.width / 2;
      if (Math.abs(c.lat) > half) { c.speed -= 90 * dt; c.lat += (c.lat > 0 ? -1 : 1) * 40 * dt; }
      if ((k["Space"] || k["ShiftLeft"]) && state.boost > 0 && state.boostActive <= 0) {
        state.boostActive = 2.2; state.boost -= 34;
      }
      c.speed = Math.max(0, Math.min(c.topSpeed * (state.boostActive > 0 ? 1.45 : 1), c.speed));
    } else {
      // AI: ikuti garis balap dengan kecepatan khas + goyangan.
      const target = c.topSpeed * c.skill * (0.92 + 0.08 * Math.sin(state.time * 0.7 + c.wob));
      c.speed += Math.sign(target - c.speed) * c.accel * 0.7 * dt;
      const wantLat = Math.sin(state.time * 0.5 + c.wob) * 22;
      c.lat += (wantLat - c.lat) * 0.8 * dt;
      c.speed = Math.max(40, c.speed);
    }
    c.s += c.speed * dt * 2.2; // skala dunia -> px/detik
    // Perahu: tabrakan memperlambat.
    for (const b of state.boats) {
      if (Math.abs(((c.s - b.s + T.total / 2) % T.total) - T.total / 2) < 26 && Math.abs(c.lat - b.lat) < 30) {
        c.speed *= 0.55;
        if (c.isPlayer) state.message = "BRAK! Perahu dagang!";
      }
    }
    // Pickup.
    for (const p of state.pickups) {
      if (!p.taken && Math.abs(c.s - p.s) < 26 && Math.abs(c.lat - p.lat) < 30) {
        p.taken = true; p.lapTaken = c.lap;
        if (c.isPlayer) {
          if (p.kind === "durian") { state.boostActive = 3; state.message = "DURIAN TURBO! +boost 3 detik"; }
          if (p.kind === "rambutan") { state.coins += 50; state.message = "+50 koin rambutan"; }
          if (p.kind === "kelapa") { state.gripTimer = 5; state.message = "KELAPA ES! Grip +5 detik"; }
        }
      }
    }
    // Lap & finis.
    if (c.s >= T.total) {
      c.s -= T.total; c.lap += 1;
      if (c.isPlayer) state.message = c.lap <= LAPS ? "LAP " + c.lap + "/" + LAPS + "!" : "";
      if (c.lap > LAPS && !c.finished) {
        c.finished = true; c.finishTime = state.time;
        state.results.push({ name: c.name, color: c.color, time: state.time });
        if (c.isPlayer) { state.finished = true; state.screen = "results"; }
      }
    }
  }
  if (state.boostActive > 0) state.boostActive -= dt;
  if (state.gripTimer > 0) state.gripTimer -= dt;
  state.boost = Math.min(100, state.boost + 4 * dt);
  state.lap = player.lap;
  // Kamera mengikuti pemain.
  const pp = pointAt(T, player.s);
  state.cam.x = pp.x + player.lat * pp.nx - W / 2;
  state.cam.y = pp.y + player.lat * pp.ny - H / 2;
}

// ---------- Gambar ----------
function drawCar(x, y, ang, color, name, isPlayer) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(ang);
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.fillRect(-19, -11, 40, 26);
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.roundRect(-18, -11, 38, 22, 6); ctx.fill();
  ctx.fillStyle = "#111827";
  ctx.fillRect(-6, -9, 12, 18); // kaca
  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(10, -8, 5, 16); // lampu depan
  ctx.fillStyle = "#fbbf24";
  ctx.fillRect(14, -8, 3, 4); ctx.fillRect(14, 4, 3, 4);
  ctx.restore();
  ctx.fillStyle = isPlayer ? "#fff" : "rgba(255,255,255,0.85)";
  ctx.font = "bold 11px sans-serif"; ctx.textAlign = "center";
  ctx.fillText(name, x, y - 18);
}

function drawTrack() {
  const T = state.track;
  // Air sungai malam.
  ctx.fillStyle = "#0b1e33";
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "rgba(56,189,248,0.12)";
  ctx.lineWidth = 2;
  const rnd = mulberry32(7);
  for (let i = 0; i < 40; i++) {
    const x = (rnd() * W + state.cam.x * 0.3) % W, y = (rnd() * H + state.cam.y * 0.2) % H;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 26, y); ctx.stroke();
  }
  ctx.save();
  ctx.translate(-state.cam.x, -state.cam.y);
  // Jalan kayu pasar terapung: pita aspal + tepian kayu.
  const drawPath = (width, color) => {
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineJoin = "round"; ctx.lineCap = "round";
    ctx.beginPath();
    T.pts.forEach((p, i) => i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1]));
    ctx.closePath(); ctx.stroke();
  };
  drawPath(T.width + 22, "#7c4a21"); // kayu
  drawPath(T.width, "#2b2f36"); // aspal
  drawPath(T.width - 14, "#343a44");
  // Garis tengah putus-putus kuning.
  ctx.strokeStyle = "#facc15"; ctx.lineWidth = 3; ctx.setLineDash([22, 26]);
  ctx.beginPath();
  T.pts.forEach((p, i) => i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1]));
  ctx.closePath(); ctx.stroke(); ctx.setLineDash([]);
  // Garis finis kotak-kotak di s=0.
  const f = pointAt(T, 0);
  ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.ang);
  for (let r = 0; r < 2; r++) for (let c = 0; c < 8; c++) {
    ctx.fillStyle = (r + c) % 2 === 0 ? "#fff" : "#111";
    ctx.fillRect(-6 + r * 6, -T.width / 2 + c * (T.width / 8), 6, T.width / 8);
  }
  ctx.restore();
  // Kios pasar di luar jalan (deterministik dari seed).
  const krnd = mulberry32(T.def.seed * 3 + 1);
  const stallColors = ["#ef4444", "#f59e0b", "#10b981", "#3b82f6", "#ec4899", "#a855f7"];
  for (let i = 0; i < 26; i++) {
    const s = krnd() * T.total, side = krnd() > 0.5 ? 1 : -1;
    const p = pointAt(T, s);
    const d = T.width / 2 + 34 + krnd() * 90;
    const x = p.x + p.nx * side * d, y = p.y + p.ny * side * d;
    const col = stallColors[i % stallColors.length];
    ctx.fillStyle = col;
    ctx.fillRect(x - 16, y - 12, 32, 24);
    ctx.fillStyle = "#fef3c7";
    ctx.fillRect(x - 18, y - 16, 36, 6); // atap
    ctx.fillStyle = "#fde68a";
    ctx.beginPath(); ctx.arc(x, y - 20, 4, 0, 7); ctx.fill(); // lampion
  }
  // Pickup.
  for (const pk of state.pickups) {
    if (pk.taken) continue;
    const p = pointAt(T, pk.s);
    const x = p.x + p.nx * pk.lat, y = p.y + p.ny * pk.lat;
    ctx.beginPath(); ctx.arc(x, y, 13, 0, 7);
    ctx.fillStyle = pk.kind === "durian" ? "#84cc16" : pk.kind === "rambutan" ? "#ef4444" : "#f8fafc";
    ctx.fill(); ctx.strokeStyle = "#111"; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = "#111"; ctx.font = "bold 11px sans-serif"; ctx.textAlign = "center";
    ctx.fillText(pk.kind === "durian" ? "D" : pk.kind === "rambutan" ? "R" : "K", x, y + 4);
  }
  // Perahu dagang.
  for (const b of state.boats) {
    const p = pointAt(T, b.s);
    const lat = b.lat + Math.sin(state.time * 0.6 + b.phase) * 18 * b.dir;
    const x = p.x + p.nx * lat, y = p.y + p.ny * lat;
    ctx.save(); ctx.translate(x, y); ctx.rotate(p.ang);
    ctx.fillStyle = "#92400e"; ctx.beginPath(); ctx.roundRect(-26, -9, 52, 18, 8); ctx.fill();
    ctx.fillStyle = "#f59e0b"; ctx.fillRect(-14, -13, 28, 8);
    ctx.restore();
  }
  // Mobil.
  const sorted = [...state.cars].sort((a, b) => a.s - b.s);
  for (const c of sorted) {
    const p = pointAt(T, c.s);
    drawCar(p.x + p.nx * c.lat, p.y + p.ny * c.lat, p.ang, c.color, c.name, c.isPlayer);
  }
  ctx.restore();
}

function hud() {
  const player = state.cars[state.racerIdx];
  ctx.fillStyle = "rgba(2,6,23,0.78)";
  ctx.fillRect(0, 0, W, 46);
  ctx.fillStyle = "#facc15"; ctx.font = "bold 22px sans-serif"; ctx.textAlign = "left";
  const pos = positionOf(player);
  ctx.fillText("LAP " + Math.min(state.lap, LAPS) + "/" + LAPS, 16, 31);
  ctx.fillStyle = "#fff"; ctx.font = "bold 20px sans-serif";
  ctx.fillText("POS " + pos + "/9", 150, 30);
  ctx.fillText(Math.round(player.speed * 1.4) + " km/h", 270, 30);
  ctx.fillStyle = "#7dd3fc"; ctx.font = "16px sans-serif";
  ctx.fillText("Waktu " + fmtTime(state.time), 430, 29);
  ctx.fillText("Koin " + state.coins, 580, 29);
  // Boost bar.
  ctx.fillStyle = "#1e293b"; ctx.fillRect(700, 14, 160, 18);
  ctx.fillStyle = state.boostActive > 0 ? "#f97316" : "#22c55e";
  ctx.fillRect(700, 14, 160 * state.boost / 100, 18);
  ctx.fillStyle = "#fff"; ctx.font = "bold 12px sans-serif";
  ctx.fillText("BOOST [SPASI]", 700, 44);
  // Minimap trek.
  const T = state.track, sc = 0.055, ox = 1060, oy = 8;
  ctx.strokeStyle = "rgba(255,255,255,0.9)"; ctx.lineWidth = 3;
  ctx.beginPath();
  T.pts.forEach((p, i) => { const x = ox + (p[0] - 400) * sc, y = oy + (p[1] - 280) * sc; i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); });
  ctx.closePath(); ctx.stroke();
  const pp = pointAt(T, player.s);
  ctx.fillStyle = "#facc15"; ctx.beginPath();
  ctx.arc(ox + (pp.x - 400) * sc, oy + (pp.y - 280) * sc, 5, 0, 7); ctx.fill();
  if (state.message) {
    ctx.fillStyle = "#fde047"; ctx.font = "bold 18px sans-serif"; ctx.textAlign = "center";
    ctx.fillText(state.message, W / 2, 76);
  }
  ctx.textAlign = "left";
}

function positionOf(car) {
  const prog = (c) => (c.finished ? 1e9 + (1000 - c.finishTime) : (c.lap - 1) * state.track.total + c.s);
  const order = [...state.cars].sort((a, b) => prog(b) - prog(a));
  return order.indexOf(car) + 1;
}

function fmtTime(t) {
  const m = Math.floor(t / 60), s = Math.floor(t % 60), d = Math.floor((t % 1) * 10);
  return m + ":" + String(s).padStart(2, "0") + "." + d;
}

// ---------- Layar: judul / garasi / hasil ----------
function drawTitle() {
  ctx.fillStyle = "#0b1e33"; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#facc15"; ctx.font = "bold 54px sans-serif"; ctx.textAlign = "center";
  ctx.fillText("PASAR TERAPUNG", W / 2, 110);
  ctx.fillStyle = "#fff"; ctx.font = "bold 54px sans-serif";
  ctx.fillText("NIGHT RACE", W / 2, 172);
  ctx.fillStyle = "#7dd3fc"; ctx.font = "bold 24px sans-serif";
  ctx.fillText("24 Tracks  •  9 Racers  •  18 Turbo Parts", W / 2, 218);
  ctx.fillStyle = "#fde68a"; ctx.font = "18px sans-serif";
  ctx.fillText("Balap malam di atas jalan kayu pasar terapung Banjarmasin — salip perahu dagang, rebut durian turbo!", W / 2, 252);
  ctx.fillStyle = "#fff"; ctx.font = "bold 20px sans-serif";
  ctx.fillText("Pembalap: " + RACERS[state.racerIdx].name + " — " + RACERS[state.racerIdx].role, W / 2, 300);
  ctx.fillStyle = "#a5b4fc"; ctx.font = "17px sans-serif";
  ctx.fillText("Trek: " + TRACKS[state.trackIdx].name + "  •  " + TRACKS[state.trackIdx].km + " km  •  " + TRACKS[state.trackIdx].turns + " tikungan", W / 2, 330);
  ctx.fillStyle = "#22c55e"; ctx.font = "bold 22px sans-serif";
  ctx.fillText("ENTER: Balapan   •   G: Garasi Turbo   •   ← →: Ganti trek   •   ↑ ↓: Ganti pembalap", W / 2, 392);
  ctx.fillStyle = "#94a3b8"; ctx.font = "15px sans-serif";
  ctx.fillText("Kontrol: ↑ gas  ↓ rem  ← → setir  SPASI boost  •  3 lap  •  koin rambutan untuk beli part", W / 2, 428);
  ctx.textAlign = "left";
}

function drawGarage() {
  ctx.fillStyle = "#0f172a"; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#facc15"; ctx.font = "bold 30px sans-serif"; ctx.textAlign = "center";
  ctx.fillText("GARASI TURBO — 18 PART", W / 2, 44);
  ctx.fillStyle = "#fff"; ctx.font = "16px sans-serif";
  ctx.fillText("Koin: " + state.coins + "   •   Terpasang (maks 3): " + state.equipped.map((i) => PARTS[i].name).join(", "), W / 2, 72);
  ctx.textAlign = "left";
  PARTS.forEach((p, i) => {
    const col = i % 3, row = Math.floor(i / 3);
    const x = 24 + col * 420, y = 96 + row * 58;
    const on = state.equipped.includes(i);
    ctx.fillStyle = on ? "#14532d" : "#1e293b";
    ctx.fillRect(x, y, 400, 50);
    ctx.strokeStyle = on ? "#22c55e" : "#334155"; ctx.lineWidth = 2; ctx.strokeRect(x, y, 400, 50);
    ctx.fillStyle = on ? "#86efac" : "#fff"; ctx.font = "bold 15px sans-serif";
    ctx.fillText((on ? "✓ " : "") + p.name, x + 12, y + 20);
    ctx.fillStyle = "#cbd5e1"; ctx.font = "13px sans-serif";
    ctx.fillText(p.desc + "  •  " + p.cost + " koin", x + 12, y + 40);
  });
  ctx.fillStyle = "#94a3b8"; ctx.font = "15px sans-serif"; ctx.textAlign = "center";
  ctx.fillText("Klik nomor 1-9 / A-R untuk pasang-lepas part  •  ENTER: balapan  •  ESC: kembali", W / 2, 462);
  ctx.textAlign = "left";
}

function drawResults() {
  ctx.fillStyle = "#0b1e33"; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#facc15"; ctx.font = "bold 34px sans-serif"; ctx.textAlign = "center";
  ctx.fillText("HASIL BALAPAN — " + TRACKS[state.trackIdx].name.toUpperCase(), W / 2, 52);
  const order = [...state.results].sort((a, b) => a.time - b.time);
  // Pembalap yang belum finis diurutkan di belakang.
  const rest = state.cars.filter((c) => !c.finished)
    .sort((a, b) => ((b.lap - 1) * state.track.total + b.s) - ((a.lap - 1) * state.track.total + a.s));
  const all = order.concat(rest.map((c) => ({ name: c.name, color: c.color, time: null })));
  ctx.font = "bold 19px sans-serif"; ctx.textAlign = "left";
  all.forEach((r, i) => {
    const y = 96 + i * 38;
    ctx.fillStyle = i === 0 ? "#facc15" : "#fff";
    ctx.fillText((i + 1) + ".", 430, y);
    ctx.fillStyle = r.color; ctx.fillRect(470, y - 15, 18, 18);
    ctx.fillStyle = "#fff";
    ctx.fillText(r.name, 500, y);
    ctx.fillText(r.time === null ? "DNF" : fmtTime(r.time), 760, y);
    if (i === 0) ctx.fillText("🏆 +500 koin", 900, y);
  });
  ctx.fillStyle = "#7dd3fc"; ctx.font = "17px sans-serif"; ctx.textAlign = "center";
  ctx.fillText("R: Balapan lagi di trek lain  •  G: Garasi  •  ESC: Judul", W / 2, 452);
  ctx.textAlign = "left";
}

// ---------- Loop ----------
let last = 0;
function frame(ts) {
  const dt = Math.min(0.05, (ts - last) / 1000 || 0.016);
  last = ts;
  if (state.screen === "race") update(dt);
  ctx.clearRect(0, 0, W, H);
  if (state.screen === "title") drawTitle();
  else if (state.screen === "garage") drawGarage();
  else if (state.screen === "results") drawResults();
  else { drawTrack(); hud(); }
  if (!SHOT) requestAnimationFrame(frame);
}

// ---------- Mode tangkapan layar (?shot=...) — deterministik, tanpa input ----------
function applyShot() {
  if (!SHOT) return;
  if (SHOT === "start") { state.screen = "title"; state.trackIdx = 0; state.racerIdx = 4; }
  if (SHOT === "garage") { state.screen = "garage"; }
  if (SHOT === "play") {
    startRace(0, 4);
    const T = state.track, player = state.cars[4];
    player.s = T.total * 0.45; player.speed = 132; player.lap = 2;
    state.lap = 2; state.time = 87.4; state.boost = 62; state.boostActive = 1.2;
    state.cars.forEach((c, i) => { if (!c.isPlayer) { c.s = T.total * 0.45 + (i - 4) * 90; c.speed = 110 + i * 4; c.lap = 2; } });
    state.message = "LAP 2/3 — DURIAN TURBO!";
    const pp = pointAt(T, player.s);
    state.cam.x = pp.x - W / 2; state.cam.y = pp.y - H / 2;
  }
  if (SHOT === "end") {
    startRace(0, 4);
    state.screen = "results";
    state.results = [
      { name: "Rina", color: "#8e44ad", time: 187.3 },
      { name: "Agus", color: "#06d6a0", time: 189.1 },
      { name: "Nyai Siti", color: "#e9c46a", time: 192.8 },
      { name: "Joko", color: "#457b9d", time: 196.4 },
      { name: "Mak Ijah", color: "#e63946", time: 199.2 },
      { name: "Pak Dul", color: "#2a9d8f", time: 203.7 },
    ];
    state.cars.forEach((c) => {
      const r = state.results.find((x) => x.name === c.name);
      if (r) { c.finished = true; c.finishTime = r.time; }
      else { c.finished = false; c.lap = 3; c.s = state.track.total * 0.7; }
    });
    state.coins = 1750;
  }
  frame(0); frame(16); frame(32); // gambar 3 frame agar state menetap
}

// ---------- Input ----------
addEventListener("keydown", (e) => {
  state.keys[e.code] = true;
  if (e.code === "Enter" && state.screen === "title") startRace(state.trackIdx, state.racerIdx);
  if (e.code === "Enter" && state.screen === "garage") startRace(state.trackIdx, state.racerIdx);
  if (e.code === "KeyG" && (state.screen === "title" || state.screen === "results")) state.screen = "garage";
  if (e.code === "Escape") state.screen = "title";
  if (e.code === "KeyR" && state.screen === "results") startRace((state.trackIdx + 1) % TRACKS.length, state.racerIdx);
  if (state.screen === "title") {
    if (e.code === "ArrowRight") state.trackIdx = (state.trackIdx + 1) % TRACKS.length;
    if (e.code === "ArrowLeft") state.trackIdx = (state.trackIdx - 1 + TRACKS.length) % TRACKS.length;
    if (e.code === "ArrowDown") state.racerIdx = (state.racerIdx + 1) % RACERS.length;
    if (e.code === "ArrowUp") state.racerIdx = (state.racerIdx - 1 + RACERS.length) % RACERS.length;
  }
  if (state.screen === "garage") {
    const n = "123456789".indexOf(e.key);
    if (n >= 0 && n < 9) togglePart(n);
    const m = "ABCDEFGHI".indexOf(e.key.toUpperCase());
    if (m >= 9 && m < 18) togglePart(m);
  }
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) e.preventDefault();
});
addEventListener("keyup", (e) => { state.keys[e.code] = false; });

function togglePart(i) {
  const at = state.equipped.indexOf(i);
  if (at >= 0) state.equipped.splice(at, 1);
  else if (state.equipped.length < 3) state.equipped.push(i);
}

// ---------- Suara mesin (WebAudio, hanya setelah interaksi pengguna) ----------
let audioCtx = null;
function engineHum() {
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = "sawtooth"; o.frequency.value = 60;
    g.gain.value = 0.03; o.connect(g); g.connect(audioCtx.destination);
    o.start(); o.stop(audioCtx.currentTime + 0.4);
  } catch { /* suara opsional */ }
}
addEventListener("keydown", engineHum, { once: true });

applyShot();
if (!SHOT) requestAnimationFrame(frame);
