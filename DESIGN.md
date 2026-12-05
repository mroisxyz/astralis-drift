# DESIGN.md — Kepler Nocturne (V2)

## 1. Tujuan Pemain
Anda mempiloti kapal survei antariksa **KSV-04 Nocturne** di sistem bintang **Kepler Prime** untuk:
1. Memetakan **6 dunia prosedural 3D-shaded** lintas 3 zona risiko (*Inner Corona*, *Nebula Belt*, *Outer Abyss*).
2. Memindai tiap dunia untuk mengumpulkan **Exo-Sample** dan membuka **Relic** yang langsung mengubah kemampuan kapal (*Thermal Baffle*, *Cryo-Condenser*, *Helium-3 Injector*, *Relay Fabricator*, *Precursor Optics*, *Slipstream Core*).
3. Mengelola **Fuel**, **Oxygen**, dan **Corona Heat**, serta kembali ke **Solace Station** untuk menyetor seluruh `6/6` sampel dan memasang upgrade kapal.

## 2. Tiga Keputusan Rute yang Menarik
1. **Solar Scoop vs. Kembali ke Solace Station**: Mendekati korona **Kepler Prime** mengisi ulang Fuel gratis, tetapi menaikkan **Corona Heat** — terlalu lama akan menghancurkan lambung kapal.
2. **Penempatan Relay Buoy (`B`)**: Pemain dapat menjatuhkan **Relay Buoy** di ruang dalam sebagai pos pengisian Fuel & O2 permanen untuk menembus *Outer Abyss*.
3. **Urutan Eksplorasi & Relic**: Memindai **Halcyon-III** lebih awal membuka *Cryo-Condenser* (-25% konsumsi O2), sementara **Vespera-VI** membuka *Helium-3 Injector* (-22% konsumsi Fuel) — setiap temuan langsung mengubah strategi rute berikutnya.

## 3. Kondisi Akhir & Loop Lengkap
- **Menang**: Menyetor `6/6` sampel di **Solace Station** -> Layar **KEPLER RIFT CHARTED** dengan statistik dunia, relic, kredit, waktu, dan tombol restart (`R`).
- **Kalah**: Oksigen `0`, Fuel habis di luar jangkauan dok/buoy, atau Corona Heat mencapai `100%` -> Layar **VESSEL LOST** + restart instan (`R`).

## 4. Arsitektur Modular (10 Modul di `game/src/`)
Setiap tanggung jawab dipisah ke satu file bersih (`config.js`, `rng.js`, `textures.js`, `world.js`, `ship.js`, `scanner.js`, `audio.js`, `render.js`, `hud.js`, `main.js`) agar mudah dibaca juri melalui outline dossier dan berjalan 100% offline via `file://`.
