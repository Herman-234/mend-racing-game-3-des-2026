// Data konten Pasar Terapung Night Race — ditulis tangan untuk entry ini.
// 24 trek (sungai & pasar Indonesia), 9 pembalap dengan cerita, 18 turbo part.
// Semua angka deterministik; geometri trek dibuat prosedural dari seed trek.

// ---- 24 TREK: nama, seed, panjang (km), tikungan, lebar jalan, kesulitan ----
const TRACKS = [
  { name: "Martapura", seed: 101, km: 3.2, turns: 9, width: 96, diff: 1 },
  { name: "Lok Baintan", seed: 102, km: 4.1, turns: 12, width: 88, diff: 2 },
  { name: "Siring Tendean", seed: 103, km: 2.8, turns: 7, width: 104, diff: 1 },
  { name: "Barito", seed: 104, km: 5.0, turns: 14, width: 84, diff: 3 },
  { name: "Kapuas", seed: 105, km: 4.6, turns: 11, width: 92, diff: 2 },
  { name: "Mahakam", seed: 106, km: 5.4, turns: 15, width: 80, diff: 3 },
  { name: "Musi", seed: 107, km: 3.9, turns: 10, width: 96, diff: 2 },
  { name: "Batanghari", seed: 108, km: 4.4, turns: 13, width: 88, diff: 3 },
  { name: "Siak", seed: 109, km: 3.1, turns: 8, width: 100, diff: 1 },
  { name: "Kampar", seed: 110, km: 4.8, turns: 12, width: 86, diff: 2 },
  { name: "Ciliwung", seed: 111, km: 2.6, turns: 6, width: 108, diff: 1 },
  { name: "Citarum", seed: 112, km: 3.6, turns: 10, width: 94, diff: 2 },
  { name: "Bengawan Solo", seed: 113, km: 5.2, turns: 16, width: 82, diff: 3 },
  { name: "Brantas", seed: 114, km: 4.0, turns: 11, width: 90, diff: 2 },
  { name: "Serayu", seed: 115, km: 3.4, turns: 9, width: 98, diff: 2 },
  { name: "Progo", seed: 116, km: 2.9, turns: 7, width: 102, diff: 1 },
  { name: "Opak", seed: 117, km: 3.8, turns: 10, width: 92, diff: 2 },
  { name: "Kahayan", seed: 118, km: 4.9, turns: 13, width: 85, diff: 3 },
  { name: "Katingan", seed: 119, km: 4.2, turns: 12, width: 89, diff: 2 },
  { name: "Mendawai", seed: 120, km: 5.6, turns: 17, width: 78, diff: 3 },
  { name: "Sampit", seed: 121, km: 3.3, turns: 8, width: 100, diff: 1 },
  { name: "Kuala", seed: 122, km: 4.5, turns: 12, width: 87, diff: 2 },
  { name: "Rungan", seed: 123, km: 3.7, turns: 9, width: 95, diff: 2 },
  { name: "Sebangau", seed: 124, km: 5.1, turns: 15, width: 81, diff: 3 },
];

// ---- 9 PEMBALAP: nama, cerita, warna mobil, statistik (0-100) ----
// Fungsi tiap pembalap: top speed, akselerasi, grip, dan boost khasnya.
const RACERS = [
  { name: "Mak Ijah", role: "Penjual jamu gendong", story: "Jamu kuatnya bikin mesin tak pernah loyo di lap akhir.", color: "#e63946", top: 78, acc: 88, grip: 74, boost: 82 },
  { name: "Bang Udin", role: "Tukang becak pasar", story: "20 tahun menyalip perahu di sungai sempit — tak ada tikungan yang menakutkannya.", color: "#f4a261", top: 74, acc: 80, grip: 96, boost: 70 },
  { name: "Nyai Siti", role: "Ratu durian Lok Baintan", story: "Durian runtuhnya jadi turbo; sekali ngebut, harumnya tertinggal jauh.", color: "#e9c46a", top: 86, acc: 76, grip: 72, boost: 95 },
  { name: "Pak Dul", role: "Nelayan malam", story: "Matanya terbiasa gelap — ia melihat garis balap yang orang lain tak lihat.", color: "#2a9d8f", top: 80, acc: 82, grip: 84, boost: 76 },
  { name: "Rina", role: "Kurir pasar terapung", story: "Antar pesanan tercepat se-Banjarmasin; rem adalah kata yang tak dikenalnya.", color: "#8e44ad", top: 92, acc: 84, grip: 68, boost: 88 },
  { name: "Joko", role: "Montir bengkel pinggir sungai", story: "Ia merakit mobilnya dari onderdil bekas — dan onderdil itu selalu menang.", color: "#457b9d", top: 84, acc: 90, grip: 78, boost: 74 },
  { name: "Mbah Sarinem", role: "Penjual soto legendaris", story: "Tenang di luar, buas di dalam; kuah sotonya panas, gasnya lebih panas.", color: "#d62828", top: 76, acc: 72, grip: 90, boost: 80 },
  { name: "Agus", role: "Anak punk pasar", story: "Mobilnya berisik, gayanya nekat, dan entah kenapa selalu finis di depan.", color: "#06d6a0", top: 90, acc: 92, grip: 64, boost: 86 },
  { name: "Lilis", role: "Penjual kue apam", story: "Manis di panggung, licin di tikungan — tak ada yang bisa menyalipnya di dalam.", color: "#ff70a6", top: 82, acc: 78, grip: 92, boost: 72 },
];

// ---- 18 TURBO PART: nama, efek, harga (koin rambutan), deskripsi ----
// Garage: pemain boleh pasang MAKS 3 part; efeknya menumpuk pada statistik mobil.
const PARTS = [
  { name: "Mesin Ketupat 3000", stat: "top", val: 12, cost: 500, desc: "Tenaga anyaman ketupat: top speed +12." },
  { name: "Ban Getah Kalimantan", stat: "grip", val: 14, cost: 450, desc: "Getah asli hutan: grip +14 di tikungan basah." },
  { name: "Turbo Durian Montong", stat: "boost", val: 18, cost: 600, desc: "Sekali meledak, bau dan lajunya sama-sama jauh." },
  { name: "Knalpot Bambu Runcing", stat: "acc", val: 10, cost: 350, desc: "Suara merdu, tarikan awal +10." },
  { name: "Spoiler Daun Pisang", stat: "grip", val: 9, cost: 300, desc: "Aerodinamika tradisional: grip +9." },
  { name: "Aki Ikan Patin", stat: "acc", val: 12, cost: 400, desc: "Setrum patin: akselerasi +12." },
  { name: "Oli Minyak Kelapa", stat: "top", val: 8, cost: 250, desc: "Mesin licin wangi: top speed +8." },
  { name: "Rem Kulit Kayu", stat: "grip", val: 11, cost: 320, desc: "Cengkeraman kulit kayu ulin: grip +11." },
  { name: "Nitro Air Tebu", stat: "boost", val: 15, cost: 550, desc: "Manisnya tebu, pedasnya nitro: boost +15." },
  { name: "Piston Batok Kelapa", stat: "top", val: 10, cost: 380, desc: "Ringan dan keras: top speed +10." },
  { name: "Suspensi Rotan", stat: "grip", val: 12, cost: 360, desc: "Lentur seperti rotan: grip +12." },
  { name: "Karburator Jamu", stat: "acc", val: 14, cost: 420, desc: "Racikan Mak Ijah: akselerasi +14." },
  { name: "Busi Kunyit", stat: "boost", val: 10, cost: 280, desc: "Percikan kuning keemasan: boost +10." },
  { name: "Radiator Es Kelapa", stat: "top", val: 9, cost: 330, desc: "Mesin tetap dingin: top speed +9." },
  { name: "Gir Rantai Jangkar", stat: "acc", val: 9, cost: 290, desc: "Tarikan jangkar kapal: akselerasi +9." },
  { name: "Lampu Senter Lampion", stat: "grip", val: 7, cost: 200, desc: "Terang di malam pasar: grip +7." },
  { name: "Tangki Solar Sawit", stat: "boost", val: 12, cost: 480, desc: "Bahan bakar kebun: boost +12." },
  { name: "Setir Kayu Ulin", stat: "grip", val: 10, cost: 310, desc: "Kayu besi Kalimantan: grip +10." },
];

// ---- Item koleksi di trek ----
const PICKUPS = [
  { kind: "durian", label: "Durian Turbo", effect: "+boost 3 detik" },
  { kind: "rambutan", label: "Rambutan Koin", effect: "+50 koin" },
  { kind: "kelapa", label: "Kelapa Es", effect: "Perbaiki grip 5 detik" },
];
