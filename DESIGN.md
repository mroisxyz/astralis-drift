# DESIGN.md — Astralis Drift

## 1. Tujuan Pemain
Anda adalah pilot kapal survei antariksa **SV-09 Astralis** yang ditugaskan memetakan sektor belum terpetakan **Vela Rift**. Tujuan utama pemain adalah:
1. Menjelajahi sektor ruang angkasa dan menemukan **6 objek/planet anomali** yang berbeda.
2. Memindai (*scan*) tiap planet untuk mengumpulkan **Exo-Sample** dan mencatat temuan ke **Discovery Log**.
3. Mengelola **Bahan Bakar (Fuel)** dan **Oksigen (O2)** agar tidak terdampar, lalu kembali ke **Helios Outpost** untuk menyetor sampel, mengisi ulang persediaan, dan memasang upgrade kapal.
4. Menyelesaikan ekspedisi dengan menyetor seluruh **6/6 Exo-Sample** di Helios Outpost.

## 2. Tiga Keputusan yang Menarik
1. **Lanjut Lebih Jauh vs. Pulang ke Outpost**: Planet di lingkar luar memberi kredit sampel lebih besar, tetapi bahan bakar dan oksigen terus berkurang. Memaksakan satu pemindaian lagi bisa membuat kapal kehabisan oksigen atau bahan bakar sebelum sempat pulang.
2. **Prioritas Upgrade di Helios Outpost**: Kredit hasil sampel yang disetor dapat dibelanjakan untuk tiga sistem berbeda — **Ion Thrusters** (kecepatan jelajah lebih tinggi, hemat waktu O2), **Cryo Tanks** (kapasitas Fuel & O2 lebih besar untuk jangkauan jauh), atau **Deep Scanner** (radius dan kecepatan scan lebih tinggi).
3. **Efisiensi Orbit & Pemindaian**: Menyalakan pendorong terus-menerus mempercepat perjalanan namun menguras Fuel; meluncur (*drift*) menghemat Fuel namun tetap mengonsumsi O2. Pemain harus mengatur momentum untuk masuk ke cincin orbit planet dan menahan pemindaian secara efisien sambil menghindari sabuk meteoroid.

## 3. Kondisi Akhir & Loop Lengkap
- **Layar Pembuka**: Menampilkan judul **ASTRALIS DRIFT**, kapal di atas sektor berbintang, kontrol singkat (`WASD / Arrows` gerak, `SPACE` pindai/dok, `1-3` upgrade, `R` restart), dan tombol **LAUNCH EXPEDITION**.
- **Kondisi Menang**: Seluruh 6 planet anomali berhasil dipindai dan disetor di Helios Outpost -> Layar **EXPEDITION COMPLETE** dengan ringkasan waktu, kredit, dan daftar temuan, plus tombol/tombol `R` untuk bermain ulang.
- **Kondisi Kalah**: Oksigen mencapai `0%`, atau Bahan Bakar habis (`0%`) saat kapal berada di luar jangkauan dok Helios Outpost dan berhenti meluncur -> Layar **SIGNAL LOST** dengan penyebab kegagalan dan tombol/`R` untuk restart instan.
- **Anti-Macet**: Batas sektor memantulkan kapal secara halus, kompas penunjuk arah selalu menunjukkan arah ke Helios Outpost dan target terdekat yang belum dipindai, serta `R` selalu mereset permainan dari awal secara bersih.

## 4. Lima Hal yang Membuat Satu Screenshot Terlihat Khas (*Space Exploration*)
1. **Kapal Survei Vektor + Semburan Thruster & Berkas Scan**: Siluet kapal geometris dengan kokpit cyan bercahaya, partikel debu/api thruster berwarna amber, dan kerucut/cincin scan aktif yang mengunci ke planet.
2. **Planet Vektor Berkarakter**: Tiap planet punya cincin atmosfer, warna khas (cincin gas, bulan es kristal, dunia vulkanik, samudra hijau, relai kuno, singularitas), dan cincin orbit dengan indikator progres pemindaian.
3. **Latar Ruang Angkasa Berkedalaman**: Bintang paralaks multi-lapisan, kabut nebula halus, dan grid koordinat sektor yang memberi rasa skala ruang angkasa.
4. **HUD Telemetri Jelas Tanpa Teks Debug**: Bar **FUEL**, bar **O2**, penghitung **CARGO / SAMPLES (x/6)**, **CREDITS**, serta **Mini-Radar** yang langsung terbaca dalam 2 detik.
5. **Discovery Log Aktif di Layar**: Panel log temuan ringkas yang mencatat nama planet dan anomali yang baru ditemukan (mis. *"Aurelia-V: Ringed gas giant — helium-3 pockets logged"*), langsung memenuhi elemen log temuan yang disyaratkan juri.

## 5. Palet Warna (6 Warna Konsisten)
- `#070B14` — Deep Void Navy (latar ruang angkasa)
- `#151E36` — Nebula Indigo (kabut halus & panel HUD)
- `#38E8FF` — Ion Cyan (kokpit, berkas scan, bar O2, radar)
- `#FFB84D` — Solar Amber (thruster, bar Fuel, Helios Outpost, kredit)
- `#FF5C7A` — Exo Coral (peringatan kritis, planet vulkanik, bahaya)
- `#F0F6FF` — Starlight White (bintang, teks utama, log temuan)

## 6. Struktur File (Sesuai Ketentuan Resmi make.fun)
- `main.ts` — Entrypoint Node 22 yang menyalin `game/` dan `screenshots/` ke `/output` serta menulis `/output/dossier.json` menggunakan `vendor/makefun-game.ts`.
- `vendor/makefun-game.ts` — Salinan utuh tanpa perubahan dari kit resmi.
- `game/index.html`, `game/style.css`, `game/game.js` — Game offline murni (Canvas 2D + WebAudio prosedural, tanpa dependency eksternal, tanpa request jaringan, `game.js` < 800 baris).
- `screenshots/` — 4 screenshot asli hasil render game (`1-explore.png`, `2-scan.png`, `3-title.png`, `4-complete.png` — dengan nomor 1 paling menjual sebagai cover).
- `LICENSE` (MIT), `README.md`, `DESIGN.md`, `NOTES.md`.
