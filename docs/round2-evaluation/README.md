# Evaluasi Round 2 & Brief Perbaikan V3 — Kepler Nocturne

> **Bounty**: `best-space-exploration-game-20261204-1200` (*Make the best space exploration game*, \$175 USDC, Top 50 dibayar, Top 200 lolos ke Final Heat)
> **Tanggal Evaluasi**: 6 Desember 2026 (pasca-penilaian Round 2, cutoff `2026-12-06T00:00:00Z`)
> **Target Berikutnya**: Round 3 cutoff **`2026-12-06T18:00:00Z`** (sisa ~14 jam)

---

## 1. Perbandingan Hasil Round 1 vs. Round 2

| Metrik | Round 1 (V1 — *Astralis Drift*) | Round 2 (V2 — *Kepler Nocturne*) | Perubahan |
| :--- | :--- | :--- | :--- |
| **Submission ID** | `01a24158-370f-7757-8924-56cde8c05fcd` | `01a244e8-d102-747a-b7e5-9ad9ffbac591` | Entry terbaru aktif |
| **Peringkat** | `#6.607` dari `8.971` | **`#1.700` dari `11.434`** | **Naik +4.907 peringkat** |
| **Persentil** | 73,6% (26,4% terbawah) | **Top 14,9%** | **Melompat +58,7 poin persentil** |
| **Skor (Judge Win Rate)** | `428.276` (42,8%) | **`535.185` (53,5%)** | **+10,7% win rate** |
| **Status Validasi Server** | Semua PASS | Semua PASS (99,6% authored) | Stabil & aman |
| **Jarak ke Final Heat** | Butuh masuk Top 200 | Masih perlu naik **+1.500 peringkat** (target win rate **~65%+**) | Fokus utama V3 |

### Pembacaan Tetangga Peringkat (`#1.695` – `#1.705`)
Di sekitar peringkat `#1.700`, kompetitor kita adalah:
- `#1695` *STARFALL: The Kestrel Survey — Newtonian space exploration, mining, trading and charting across the Veridian Reach* (`535.473`)
- `#1696` *ASTRA DRIFT — Surveyor of the Vireo Belt* (`535.408`)
- `#1697` *The Halcyon Salvage* (`535.390`)
- `#1704` *KEPLER DRIFT: 6 Worlds Before the Flare* (`535.091`)

**Kesimpulan kompetitif**: Overhaul V2 berhasil membawa kita keluar dari "lautan game lingkaran datar" (`#6.607`) ke klaster **game 2D top-down space exploration yang solid (`#1.700`)**. Namun, untuk menembus **Top 200 (1,7% teratas)** dari 11.434 peserta, kualitas "game 2D top-down yang bagus" **belum cukup** — kita harus menciptakan pembeda visual dan mekanik yang langsung menang telak (margin 3–5) saat juri membandingkan contact sheet dua game secara berpasangan.

---

## 2. Evaluasi & Koreksi: 6 Kekurangan Utama V2

Berdasarkan 5 kriteria resmi juri di `competition.yaml` (berurutan: *1. Complete game in screenshots → 2. Fun & depth → 3. Feel & polish → 4. Look & originality → 5. Structure*):

### Kekurangan #1 — Hanya Skala Orbital 2D, Belum Ada Eksplorasi Permukaan (*Dual-Scale*)
- **Fakta di V2**: Pemain hanya terbang mengelilingi planet dan menahan `[SPACE]` di orbit. Tidak ada pendaratan (*landing*) maupun eksplorasi permukaan (*surface terrain / rover*).
- **Dampak di Juri**: Kriteria 1 & 4 secara eksplisit menyebut *"a ship or a rover on a map of space or a surface"* dan *"planets, stars and surfaces that read as places in one frame"*. Game yang hanya punya 1 mode kamera (ruang angkasa saja) kalah dari game yang menampilkan **dua skala nyata**: penerbangan orbital **sekaligus** pendaratan/penjelajahan permukaan planet (kawah, geyser, reruntuhan alien, sampel inti) dengan rover/lander.

### Kekurangan #2 — Komposisi `1-cover.jpg` Masih Terlalu Sepi (Banyak Ruang Hitam Kosong)
- **Fakta di V2**: Sekitar 65–70% area `1-cover.jpg` masih berupa ruang gelap kosong dengan satu planet di tengah dan nebula sangat redup (`alpha 0.06–0.09`).
- **Dampak di Juri**: Pada contact sheet `768×480`, latar yang terlalu sepi membuat game terlihat lebih "tipis" dibanding pesaing yang memenuhi bingkai dengan **lingkungan kosmik yang kaya & hidup**: nebula volumetrik berlapis yang jelas, sabuk asteroid bertekstur 3D yang tersinari bintang, bangkai kapal kuno (*derelict beacon*) di dekat planet, komet berekor, dan garis orbit elips dengan penanda jarak/rute.

### Kekurangan #3 — Keputusan Rute & Bahan Bakar Kurang Terbaca Sekilas di Contact Sheet
- **Fakta di V2**: Garis *Fuel Return-Range* memakai `rgba(255, 182, 72, 0.24)` sehingga hampir hilang saat gambar diperkecil ke contact sheet.
- **Dampak di Juri**: Kriteria 2 menuntut *"fuel and time that make a route a decision, discoveries that change the next move, and a map that rewards going further"*. Kita belum menampilkan **proyeksi rute terencana (*plotted trajectory*) dengan angka biaya Fuel & Waktu** (mis. `ROUTE: -24 FUEL · 18s`) maupun tampilan **Tactical Star-Chart** yang memperlihatkan risiko-imbalan seluruh sistem secara dramatis.

### Kekurangan #4 — Tidak Ada Tekanan Waktu (*Time Pressure*) yang Terlihat di HUD
- **Fakta di V2**: HUD hanya menampilkan Fuel, Oxygen, dan Corona Heat. Tidak ada jam misi atau hitungan mundur peristiwa kosmik.
- **Dampak di Juri**: Kriteria 2 menyebut secara eksplisit *"fuel **and time** that make a route a decision"*. Menambahkan **Solar CME / Flare Countdown** (mis. `SOLAR FLARE IN 03:45` + gelombang peringatan radiasi) membuat dimensi *waktu* langsung terbaca di setiap screenshot dan menambah ketegangan rute.

### Kekurangan #5 — Detail Siluet Kapal & Efek *Thrust/Drift* Masih Kurang Menonjol
- **Fakta di V2**: Kapal *KSV-04 Nocturne* masih berukuran kecil (~36px) tanpa semburan *RCS maneuvering thrusters*, tanpa *starlight lens flare*, dan partikel debu ruang angkasa belum cukup terasa saat meluncur (*drift*).
- **Dampak di Juri**: Kriteria 3 (*"thrust and drift you can see, a scan that answers, and a discovery that lands"*) dan Kriteria 4 (*"a ship silhouette you know"*) akan jauh lebih kuat jika kapal memiliki siluet lebih detail, semburan *RCS lateral puffs* saat berbelok, vektor kecepatan/drift terlihat, dan efek scan + shockwave yang lebih kontras.

### Kekurangan #6 — Kit Perlu Update & Outline Source Code Bisa Lebih Bersih
- **Fakta di V2**:
  - Kit lokal masih `level 124`, sementara server `make.fun` sudah `level 130`.
  - Di `game/src/*.js`, fungsi ditulis sebagai `KN.foo = function foo(...)` alih-alih deklarasi top-level bersih (`function foo(...)` / `class ...`).
- **Dampak di Juri**: Kriteria 5 menilai outline deklarasi file. Deklarasi fungsi/kelas top-level yang eksplisit + nama modul yang mencerminkan arsitektur *Dual-Scale* (`surface.js`, `route.js`, `starfield.js`, dll.) membuat outline source code terlihat jauh lebih profesional.

---

## 3. Brief & Rencana Perbaikan V3 (Target: Top 200 di Round 3)

### Konsep Inti V3: **Dual-Scale Space + Surface Exploration + Solar Flare Clock**
Mempertahankan fondasi kuat *Kepler Nocturne* (3D-shaded planets, relics, solar scoop, relay buoys), lalu menaikkannya ke kelas **Top-50 indie quality** melalui 5 terobosan:

1. **Mode Pendaratan & Penjelajahan Permukaan (*Surface Rover / Lander Mode*)**
   - Saat kapal masuk orbit planet dan menekan `[L]` (atau tombol **LAND ON SURFACE**), kamera berpindah ke **tampilan permukaan planet side-view / top-down bertekstur** (sesuai bioma planet: kawah vulkanik berlahar, geyser es, terumbu bioluminesen, atau reruntuhan Monolith).
   - Pemain menggerakkan **Surface Rover / Lander** (`WASD`/`Arrows`) melintasi medan berbukit, memindai & mengebor **Relic Core** dan **Exo-Sample**, lalu meluncur kembali ke orbit (`[L]` / Launch Pad).
   - **Manfaat di Juri**: Langsung memukul Kriteria 1, 2, 3, dan 4 sekaligus — juri melihat **kapal di ruang angkasa DAN rover di permukaan planet alien** dalam satu game yang sama!

2. **Tactical Star-Chart & Plotted Route Overlay (`TAB`)**
   - Garis proyeksi rute langsung di ruang angkasa (dan mode *Star-Chart*) dengan label jelas: **estimasi biaya Fuel (`-26 FUEL`)**, **estimasi waktu (`22s`)**, lingkaran **Point of No Return** yang kontras, dan status 3 zona risiko.
   - Menambahkan **Solar CME Countdown** di HUD (`FLARE CYCLE 04:15`) yang memberi tekanan waktu nyata untuk menyelesaikan ekspedisi atau berlindung di balik planet/stasiun.

3. **Komposisi Visual Padat & Atmosferik (Anti-Ruang Kosong)**
   - Tingkatkan kehadiran **nebula volumetrik berlapis** (teal, indigo, violet, amber hangat dengan struktur filamen), **sabuk asteroid 3D tersinari bintang**, **bangkai kapal (*derelict wrecks*) dengan suar berkedip**, dan **siluet kapal *KSV-04 Nocturne* yang lebih besar & detail** lengkap dengan **RCS lateral thruster puffs** dan **ribbon drift trail** panjang.

4. **4 Screenshot Contact-Sheet V3 yang Maksimal & Berbeda Total**
   - **`1-cover.jpg` *(Hero Cover — Space Exploration)***: Kapal *KSV-04 Nocturne* meluncur dengan drift trail + RCS puffs memindai planet 3D bercincin **Vespera-VI** di tengah sabuk asteroid berdebu, nebula berlapis kaya, proyeksi rute `-24 FUEL`, timer `FLARE 03:42`, HUD telemetri, Sector Radar, dan Discovery Log.
   - **`2-surface-rover.jpg` *(Surface Exploration — Game Changer!)***: **Rover/Lander** menjelajahi permukaan berbukit **Halcyon-III** (langit atmosfer alien + bulan + cincin planet di cakrawala!), menembakkan laser pemindai ke kristal bioluminesen dengan kartu **RELIC UNLOCKED: CRYO-CONDENSER** + Discovery Log aktif.
   - **`3-starchart-outpost.jpg` *(Route Decision & Solar Scoop)***: Sistem bintang **Kepler Prime** + **Solace Station** (panel upgrade aktif) + **Cinder-I** + **RELAY-1** + garis **Point of No Return** & rute terencana yang kontras menuju *Outer Abyss*.
   - **`4-abyss-flare.jpg` *(High-Stakes Outer Zone)***: **Erebus Rift** (singularitas bercincin akresi + gelombang radiasi *Solar Flare* mendekat!) dengan Fuel kritis (`21/100`), progres `5/6`, dan peringatan rute pulang ke `RELAY-1`.

5. **Arsitektur Bersih & Validasi Kit Terbaru**
   - Update kit ke **`level 130`** (`vendor/makefun-game.ts` & `cli/makefun.mjs`).
   - Tambah modul `game/src/surface.js` (medan & fisika rover permukaan) dan `game/src/route.js` (kalkulasi rute, biaya fuel/waktu, dan Solar CME countdown) dengan deklarasi fungsi top-level yang bersih.
   - Uji determinisme 2-run `main.ts`, pastikan seluruh 4 screenshot < 256 KiB (tajam & terbaca saat diperkecil), jalankan `node cli/makefun.mjs check` (100% PASS), lalu push & submit sebelum cutoff **Round 3 (`2026-12-06T18:00:00Z`)**.
