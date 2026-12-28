# ART_BIBLE.md — Standar Visual Permanen Colony Sim 60×60

Setiap penambahan bangunan, perabotan, tanaman, karakter, atau item BARU wajib mematuhi standar visual berikut tanpa pengecualian:

1. **MASTER PALETTE ONLY (DILARANG HARDCODE HEX BARU)**
   - Semua warna WAJIB diambil dari `src/render/palette.ts` (warm earthy palette).
   - Tone pencahayaan: Hangat (*Warm Daylight*), sumber cahaya konsisten dari **KIRI ATAS (Top-Left)**.
   - Shading Ramp: Setiap material wajib punya minimal 3 tingkat warna (`Highlight` = kiri/atas, `Midtone` = badan, `Shadow` = kanan/bawah) + `Outline` berwarna gelap hangat.
   - DILARANG menggunakan hitam murni (`#000000`) atau putih murni (`#FFFFFF`).

2. **PIXEL DENSITY & ANTI-MIXELS**
   - Semua aset menggunakan resolusi logis konsisten `16×16 px` per tile (atau kelipatannya seperti `24×32`, `32×48`).
   - DILARANG mencampur ukuran piksel berbeda (*mixels*), blur, anti-aliasing, atau gradient halus CSS/Canvas pada sprite dunia.

3. **PERSPEKTIF 3/4 TOP-DOWN & DEPTH**
   - Semua benda padat (dinding, meja, peti, tebing, tungku, pagar) WAJIB memperlihatkan sisi atas (*top face*) dan sisi depan vertikal (*front face* lebih gelap).
   - Semua objek yang berdiri di tanah/lantai WAJIB memiliki *contact shadow* (`#2a1e17`, opacity `0.25–0.35`) di bagian dasarnya.

4. **REUSE ART PRIMITIVES**
   - Semua objek baru wajib dibangun menggunakan fungsi bantuan di `src/render/artPrimitives.ts` (`drawWoodPlanks`, `drawBevelBlock`, `drawContactShadow`, `drawJaggedRock`, `drawFoliageCluster`).

5. **UI & LABEL OVERLAY**
   - Label nama dan indikator status karakter wajib dirender di `uiOverlayLayer` paling atas agar tidak pernah terpotong oleh tanaman atau bangunan.

6. **DARKNESS LIGHTMAP & SOFT GLOW**:
   - Dilarang menggambar cahaya menggunakan lingkaran solid bertumpuk; semua sumber cahaya baru wajib terdaftar ke sistem Darkness Lightmap (`multiply` lightmap dengan `destination-out` radial punch + `add` soft warm amber glow).

7. **HIDE DEKAT (`isOccluder`) & INTERAKSI**:
   - Hanya objek bertipe `isOccluder = true` yang tinggi (kanopi pohon/dinding atas) yang boleh memakai efek Hide Dekat; semua furnitur dan objek interaksi (kasur, meja, tungku, peti, tong, lantai, tanaman) wajib selalu `alpha = 1.0`.

8. **SEASONAL OVERLAY WAJIB (EKSTERIOR)**:
   - Setiap objek eksterior BARU yang ditambahkan di masa depan WAJIB mendaftarkan dukungan `seasonalOverlay` (`snowCap` untuk Winter dan `autumnLeaves` untuk Autumn) menggunakan helper di `src/render/artPrimitives.ts` agar tidak pernah terlihat asing saat musim berganti.
