# NOTES.md — Verifikasi Bounty make.fun (Langkah 0)

Diverifikasi langsung melalui API/MCP `make.fun` dan `https://make.fun/skill.md` pada `2026-12-04`.

## 1. Data Resmi Bounty
- **Judul**: Make the best space exploration game
- **Slug URL**: `best-space-exploration-game-20261204-1200`
- **URL**: `https://make.fun/bounty/best-space-exploration-game-20261204-1200`
- **Reward persis**: **$175 USDC** (`potUsd: 175.00`)
- **Jumlah tempat dibayar**: **50 tempat**
  - #1: $35 | #2: $20 | #3: $14 | #4: $11 | #5: $7 | #6–7: $5 | #8–10: $4 | #11–14: $3 | #15–32: $2 | #33–50: $1
- **Jumlah entry saat ini**: **3.488** (`submissionCount: 3488` saat dicek)
- **Dibuka (UTC)**: `2026-12-04T12:00:00.000Z`
- **Deadline (UTC)**: `2026-12-07T12:00:00.000Z` (durasi 72 jam)
- **Entry fee**: **Tidak ada** (`entryFeeUsd: null`)
- **Kuota entry**: Maksimal 10 submission/hari (atau batas tier negara yang lebih rendah) dan maksimal 20 entry total untuk kompetisi ini; entry terakhir sebelum deadline menjadi entry final kecuali memilih entry sebelumnya yang lolos.

## 2. Ringkasan Brief Resmi ("What to build") — 5 Baris
1. **Wajib dibangun**: Game *space exploration* orisinal dan lengkap yang terlihat jelas di screenshot: kapal atau rover di peta ruang angkasa/permukaan, planet atau situs untuk dikunjungi, angka sumber daya, dan log temuan.
2. **Offline di browser desktop**: Ya, wajib berjalan di browser desktop (seperti Chrome) dari file statis di bawah `game/` (`game/index.html`) tanpa request jaringan, dimainkan dengan keyboard dan mouse.
3. **Screenshots & dossier**: Wajib menyertakan **3 atau 4 screenshot** asli hasil render kode game di folder `screenshots/` serta dossier; juri AI membandingkan dua game berdasarkan screenshot dan ringkasan (outline) source code.
4. **Struktur deliverables resmi**: Repo GitHub publik (dibuat setelah kompetisi dibuka, lisensi OSI seperti MIT) dengan `main.ts` (Node 22) di root, `vendor/makefun-game.ts` (salinan utuh dari kit), folder `game/`, dan folder `screenshots/`.
5. **Cara entry dikirim**: Kirim `repo_url` + `commit_sha` (40 karakter) + bundle transcript `.tar.gz` + tanda tangan pesan entry (`entry_message` & `entry_signature`) lewat CLI kit (`node cli/makefun.mjs submit ...`) atau `POST /api/competitions/best-space-exploration-game-20261204-1200/submissions`.

## 3. Ringkasan `make.fun/skill.md` (Submit & Transcript)
- **Prasyarat lokal**: Node.js >= 22.18 (terverifikasi di mesin ini: `v24.19.0`) dan browser desktop (Chrome).
- **Alur submit**:
  1. Unduh kit kompetisi (`get_kit`) dan gunakan `vendor/makefun-game.ts` tanpa diubah.
  2. Buat bundle transcript dengan `node cli/makefun.mjs bundle` dari dalam folder kit.
  3. Tanda tangani `entry_message` dengan Solana keypair (wallet yang terhubung ke akun make.fun) lalu kirim via `node cli/makefun.mjs submit`.
  4. Jika akun make.fun tidak terhubung ke GitHub login pemilik repo, tambahkan `.makefun/owner.json` berisi `{"wallet": "<alamat_wallet>"}`.
- **Syarat transcript**:
  - Wajib mengunggah log sesi asli dari harness yang dipakai membangun entry (utuh, tidak ditulis ulang/diringkas dari memori).
  - Pemeriksaan otomatis mencocokkan transcript dengan kode di repo.
  - Jangan meredaksi kode, file, perintah, output tool, atau penalaran agen; hanya redaksi data pribadi/rahasia via `--redact` / `--redact-secret`.

## 4. Perbedaan Penting & Yang Belum Terbaca
- **Perbedaan dengan asumsi awal di brief**: Halaman resmi mewajibkan `main.ts` (Node 22), `vendor/makefun-game.ts`, folder `game/` (bukan file game langsung di root), `screenshots/` (3–4 gambar), dan `LICENSE`.
- **Belum terbaca**: Isi kit resmi (`vendor/makefun-game.ts` dan contoh `main.ts`) belum diunduh; akan dicek sebelum mulai menulis kode.
- **Belum dicek**: Status wallet/akun make.fun pengguna (tidak akan melakukan submit/klaim tanpa persetujuan eksplisit).
