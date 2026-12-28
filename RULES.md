# RULES.md — Arsitektur Colony Simulation 60×60

Kamu adalah Senior Web Game Architect. Kita sedang membangun game web 2D Top-Down Pixel Art Colony Simulation (gaya RimWorld mini) menggunakan TypeScript, Vite, PixiJS v8 (WebGPU/WebGL2), Miniplex (ECS), dan React + Zustand untuk UI Overlay.

## ATURAN KETAT ARSITEKTUR (WAJIB DIPATUHI)
1. **PEMISAHAN MUTLAK (Decoupling)**:
   - Folder `/src/sim/` berisi 100% logika game (ECS, AI, Pathfinding, Grid, Ekonomi, Tick Loop). **DILARANG** mengimpor `pixi.js` atau `react` di dalam `/src/sim/`.
   - Folder `/src/render/` hanya membaca state dari `/src/sim/` untuk menggambar sprite, kamera, dan partikel menggunakan PixiJS v8.
   - Folder `/src/ui/` hanya menampilkan HUD dan panel menggunakan React + Zustand, lalu mengirim perintah (Command Pattern) ke `/src/sim/`.
2. **PIXEL-PERFECT RENDERING**:
   - Semua tekstur wajib menggunakan `scaleMode: 'nearest'` dan posisi render dibulatkan (`Math.round`) agar pixel art tidak buram.
3. **DETERMINISTIC TIME**:
   - Semua logika pergerakan, pertumbuhan tanaman, dan timer berjalan menggunakan `deltaTick` dari Simulation Loop (mendukung Pause `0x`, Normal `1x`, Cepat `2x`), BUKAN `setTimeout` atau `requestAnimationFrame` mentah di dalam logika sim.
4. **ANTI SCOPE-CREEP**:
   - Jangan menambahkan fitur di luar spesifikasi fase saat ini.
   - Pastikan seluruh tipe TypeScript ketat (tanpa `any`).

## ART BIBLE & VISUAL GUARDRAILS (WAJIB DIPATUHI SEMUA ASET)
1. **MASTER PALETTE ONLY**: Semua warna wajib diambil dari `src/render/palette.ts` (warm earthy palette, cahaya konsisten dari kiri atas, 3-tier shading ramp). Dilarang menggunakan `#000000` atau `#FFFFFF` murni; gunakan *colored outline*.
2. **PIXEL DENSITY & ANTI-MIXELS**: Semua aset menggunakan resolusi logis konsisten `16×16` px per tile (atau kelipatannya `24×32`, `32×48`) dengan `scaleMode: 'nearest'`. Dilarang mencampur ukuran piksel berbeda, blur, atau gradient halus.
3. **PERSPEKTIF 3/4 TOP-DOWN & CONTACT SHADOW**: Benda padat wajib memperlihatkan top face + front face lebih gelap, dan objek yang berdiri di tanah/lantai wajib memiliki contact shadow (`#2a1e17`, opacity 0.25–0.35).
4. **REUSE ART PRIMITIVES**: Semua objek baru wajib menggunakan helper di `src/render/artPrimitives.ts` (`drawContactShadow`, `drawBevelBlock`, `drawWoodPlanks`, `drawJaggedRock`, `drawFoliageCluster`, dll.).
5. **UI OVERLAY LAYER**: Label nama & indikator status wajib dirender pada `uiOverlayLayer` di atas tanaman dan bangunan.
