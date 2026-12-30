# Dokumentasi Teknis, Arsitektur, Alur, Karakter, dan Panduan Lengkap Proyek: Lembah Peninggalan (Colony Simulation Open World — Rust WebAssembly + TypeScript)

Dokumen ini adalah dokumentasi teknis dan naratif lengkap tanpa ringkasan untuk proyek **Lembah Peninggalan (Colony Simulation — Open World Chunk 16×16)** pada kondisi mutakhirnya (hingga implementasi **Rust WebAssembly Core**, **100% Pure Observer Mode**, **Pernikahan & Demografi Realistis**, **Jalan Lurus Antarkota**, **Ekonomi Arbitrase Multi-Kota**, dan **Simulasi Offline Catch-Up**).

---

## 1. Identitas Dunia, Cerita, dan Filosofi Desain ("Lembah Peninggalan")

**Lembah Peninggalan** adalah simulasi koloni dunia terbuka dua dimensi (*2D Top-Down Pixel Art Colony Simulation / Digital Terrarium*) yang berjalan 100% secara algoritmik dan otonom di sisi klien (*browser*) pada `60` *frame* per detik tanpa mengandalkan model kecerdasan buatan eksternal, tanpa API *key*, dan tanpa server pusat.

### A. Konsep Utama: 100% Pure Observer Mode (*Digital Terrarium*)
Pemain berperan murni sebagai **Pengamat** (layaknya mengamati koloni semut atau terarium hidup):
1. **Tanpa Kabut (*No Fog of War*):** Seluruh peta dunia terbuka `512×512` petak (`32×32` *chunk* berukuran `16×16`) terbuka penuh sejak detik pertama.
2. **Tanpa Kendali Manual NPC:** Seluruh antarmuka perintah manual (`BuildPanel`, `JobsPanel`, klik tebang manual di kanvas, maupun tombol *toggle* pengamat) telah dihilangkan. Warga desa utama dan warga tiga kota tetangga mengambil keputusan hidup, bekerja, membangun rumah, membuka jalan antarkota, menikah, melahirkan, berdagang, hingga menghadapi kematian sepenuhnya secara mandiri.
3. **Dunia Tidak Pernah Reset & Berjalan Saat Tab Ditutup:**
   * Setiap `10` detik, setiap pergantian hari permainan, dan saat tab ditutup (`beforeunload`), kondisi dunia disimpan otomatis ke slot `autosave` di IndexedDB lengkap dengan cap waktu nyata (`lastSavedRealTimeMs`).
   * Ketika halaman dibuka kembali—termasuk setelah pembaruan kode di GitHub Pages—mesin otomatis memuat `autosave`, menjaga seluruh bangunan, pernikahan, keturunan, tambang yang sudah habis, serta ekonomi yang ada, lalu menjalankan **`simulateOfflineCatchUp(elapsedMs)`** untuk memajukan simulasi sesuai lama waktu tab ditinggalkan.

### B. Empat Pilar Referensi & Tiga Cincin Zona
1. **Kehangatan Desa (*Studio Ghibli / Vinland Saga / Clanfolk*):** Warga memiliki kasur masing-masing (`bedOwnerId`), sifat (*trait*), pernikahan (`spouseId`), keluarga, obrolan sosial senja di dekat obor, serta perayaan Festival Akhir Tahun.
2. **Ekonomi Scavenge & Craft (*S.T.A.L.K.E.R. G.A.M.M.A. / Dr. Stone / Kenshi*):** Kemajuan bangunan puncak wajib menggunakan **Cetak Biru Kuno (`ancientBlueprint`)** dari penjarahan **Reruntuhan Kuno (`ancient_ruin`)** dan dirakit di bengkel (`WORKSHOP`), sementara alat besi memiliki durabilitas (`toolDurability` maksimal `150`) dan harus diperbaiki di paron (`anvil`).
3. **Tiga Cincin Zona Ekologi & Geopolitik (*Dune / RimWorld / Necesse*):**
   * **Zona 1 — Lembah Dalam (`<= 45` petak dari `(30, 30)`):** Pusat desa utama awal yang aman dan subur.
   * **Zona 2 — Perbatasan (`46–110` petak):** Tempat berdirinya **3 Kota Suku Tetangga** (*Benteng Bara*, *Bandar Sungai*, *Dusun Rimba*) serta reruntuhan kuno berpeluang `40%` menjatuhkan `ancientBlueprint`.
   * **Zona 3 — Wilayah Terlupakan (`> 110` petak):** Wilayah paling keras (penurunan kehangatan warga `+25%` lebih cepat), tempat kemunculan mineral langka **Bara Purba (`cinder_deposit`)**, dan reruntuhan kuno di zona ini dipastikan memberikan `ancientBlueprint` serta `ancientEmber`.
4. **Skala Populasi & Dunia Mandiri (*Songs of Syx*):** Kapasitas warga desa utama dapat tumbuh secara organik hingga `150` warga dan total warga tiga suku hingga `150` warga (`300` total agen aktif di satu peta).

---

## 2. Tumpukan Teknologi dan Keterhubungan Antar-Bahasa (Rust + WebAssembly + TypeScript)

Proyek ini memadukan **Rust (WebAssembly)** untuk komputasi algoritma jalur terberat dengan **TypeScript Strict**, **PixiJS 8**, **Miniplex ECS**, **React 19**, dan **Zustand 5**.

### Alur Keterhubungan Kode Lintas Bahasa (`Rust → WASM → Worker → Simulasi → Render → UI`)
1. **Lapisan Komputasi Native Rust (`rust-sim/src/lib.rs` → `public/wasm/lembah_sim.wasm`):**
   * Dikompilasi menggunakan `cargo build --target wasm32-unknown-unknown --release` (`opt-level = 3`, `lto = true`, `codegen-units = 1`, `panic = "abort"`, `strip = true`) menjadi biner mandiri `lembah_sim.wasm` berukuran `149.886` byte tanpa ketergantungan *crate* eksternal.
   * Menggunakan memori linear statis yang dialokasikan satu kali (`WALKABLE`, `CLOSED`, `BEST_G`, `PARENT`, `HEAP_IDX`, `HEAP_F`, `HEAP_G`, `PATH_OUT`) sehingga eksekusi `find_path_wasm` memakai *binary min-heap* dengan **nol alokasi memori (*zero heap allocation*)**.
   * Juga menyediakan fungsi `combine_considerations_wasm` untuk kombinasi pertimbangan IAUS.
2. **Lapisan Web Worker (`src/sim/pathfinding.worker.ts` & `src/sim/PathfindingClient.ts`):**
   * Saat *worker* dimulai, `initWasmInWorker()` memuat `../wasm/lembah_sim.wasm` (kompatibel baik di `localhost` maupun di subpath GitHub Pages `./wasm/lembah_sim.wasm`) melalui `fetch` dan `WebAssembly.instantiate`.
   * Untuk jalur pendek/menengah (`<= 64×64`), `PathfindingClient` mengirim *TypedArray* (`Uint8Array`) menggunakan **Transferable Object** ke *worker*, lalu *worker* menyalinnya ke `get_walkable_ptr()` di memori WASM dan memanggil `find_path_wasm` (dengan *fallback* otomatis ke TypeScript apabila WASM belum selesai termuat pada milidetik pertama).
   * Untuk perjalanan jarak jauh lintas-*chunk* (`> 64×64`), digunakan jendela **`128×128`** dengan **2-Level Chunk-Portal HPA\***: Level 1 mencari urutan gerbang (*portal*) antar-klaster `16×16` mengelilingi sungai/tembok, lalu Level 2 memanggil `runLocalAStar` (Rust WASM) ke portal target.
3. **Lapisan Simulasi Headless TypeScript (`/src/sim/`):**
   * Dilarang keras mengimpor PixiJS maupun React (`RULES.md`).
   * `SimulationEngine.ts` menjalankan *fixed-timestep loop* (`TICKS_PER_DAY = 2400`, kecepatan `0x`, `1x`, `2x`, `3x`, `5x`), memanggil `ensureGridCache()` berbasis `gridRevision` agar kueri panas (`isNearHeatSource`, `findWarmingTarget`, `findFreeBed`, `countWorldTrees`, `hasCovenantHall`) berjalan dalam **$O(1)$** tanpa memindai seluruh peta tiap *tick*, serta menerapkan **AI Time-Slicing** (`i % 10 === tickCount % 10` saat populasi `> 12`).
4. **Lapisan Rendering PixiJS 8 (`src/render/ColonyRenderer.ts`):**
   * Menggunakan WebGPU utama dengan *fallback* otomatis ke WebGL2 (`scaleMode = 'nearest'`).
   * Berlangganan `latestSnap` (`cachedSnap`) agar tidak memanggil `getSnapshot()` 60 kali per detik, melakukan **Viewport Chunk Culling**, **Viewport Entity Culling** (`bounds ± 32px`), *Y-sorting*, *Darkness Lightmap* dinamis, serta membatasi pembaruan `syncTaskOverlays()`.
5. **Lapisan Penyimpanan (`src/storage/SaveManager.ts`) & Audio (`src/audio/SoundEngine.ts`):**
   * IndexedDB *native* (`colony_sim_60x60_db`) dengan kompresi `CompressionStream('gzip')` (`autosave`, `slot_1`..`slot_3`, plus `60` bingkai *timelapse* `image/webp`) serta pembangkit suara retro & *ambient* Web Audio API spasial tanpa berkas audio eksternal.
6. **Lapisan Pengelola State & UI (`src/store/useGameStore.ts` & `/src/ui/`):**
   * Store Zustand menjembatani `SimulationEngine`, `ColonyRenderer`, `SaveManager`, dan `SoundEngine` ke komponen React (`HudOverlay`, `ObserverPanel`, `Minimap`, `TradePanel`, `DiplomacyPanel`, `TierPanel`, `SettingsPanel`, `TimelapseModal`, `VictoryModal`, `DevPanel`).

---

## 3. Daftar Lengkap Berkas Proyek dan Fungsinya

### A. Rust Core & Konfigurasi Proyek
* `rust-sim/Cargo.toml` & `rust-sim/src/lib.rs`: Proyek Rust penghasil biner WebAssembly `public/wasm/lembah_sim.wasm`.
* `public/wasm/lembah_sim.wasm`: Biner WebAssembly terkompilasi untuk *pathfinding* dan perhitungan utilitas.
* `package.json`, `tsconfig.json`, `vite.config.ts`, `.gitignore`, `index.html`, `src/main.tsx`, `src/vite-env.d.ts`, `src/index.css`.
* `.github/workflows/deploy.yml`: Alur kerja GitHub Actions otomatis ke GitHub Pages pada setiap *push* ke cabang `main`.
* `RULES.md` & `ART_BIBLE.md`: Pedoman permanen arsitektur dan standar visual *pixel art*.

### B. Modul Simulasi (`/src/sim/` & `/src/sim/ai/`)
* `src/sim/types.ts`: Definisi konstanta dunia (`CHUNK_SIZE = 16`, `MIN_CHUNK_COORD = -16`, `MAX_CHUNK_COORD = 15`, `TILE_SIZE = 16`, `TICKS_PER_DAY = 2400`) dan seluruh tipe data entitas, demografi (`LifeStage`, `DeathCause`, `DemographicStats`), ekonomi, suku, dan serialisasi (`SerializedSimState`).
* `src/sim/ai/UtilityMath.ts`: Fungsi kurva respons IAUS (`clamp01`, `curveLinear`, `curvePolynomial`, `curveLogistic`) dan `combineConsiderations` (*Dave Mark Compensation Factor* `1 - 1/n`).
* `src/sim/ai/InfluenceMapSystem.ts`: Peta lalu lintas langkah kaki (*Desire Paths* dengan peluruhan harian `0.85`), fungsi skor zona hunian (`scoreResidentialSite` — menjauhi `smelter`/`blast_furnace`, mendekati `oven`/`torch`/`water`), dan skor kesuburan ladang (`scoreFarmlandSite`).
* `src/sim/ChunkSystem.ts`: Generator dunia prosedural `512×512` menggunakan *2D Value Noise* (`worldSeed`) untuk bioma `MEADOW`, `DEEP_FOREST`, `HIGHLANDS`, `RIVERLANDS`, `berry_bush`, `ancient_ruin`, dan `cinder_deposit` (Zona 3) lengkap dengan cadangan terbatas `resourceAmount` dan *flag* `isDirty`.
* `src/sim/GridSystem.ts`: API akses dan mutasi petak (`getTile`, `setTerrain`, `setStructure`, `setResource`, `depleteResource`, `setProp`, `setBedOwner`, `getWallMask`, `getFenceMask`, `getRoadMask`, `isWalkable`).
* `src/sim/FogOfWarSystem.ts`: Dikonfigurasi dengan `allRevealed = true` permanen sehingga seluruh dunia terbuka bagi pengamat dan AI.
* `src/sim/Pathfinding.ts`, `src/sim/pathfinding.worker.ts`, & `src/sim/PathfindingClient.ts`: *Fallback* A* sinkron serta klien & *worker* WebAssembly Rust + 2-Level HPA*.
* `src/sim/TaskManager.ts`: Antrean tugas global menggunakan kurva respons IAUS + *hysteresis* (`1.25x` momentum untuk `lastTaskCategory`).
* `src/sim/AutonomousMayorSystem.ts`: Otak otonom desa utama yang merencanakan rumah `6×5` berjarak *buffer* `2` petak, mengisi perabotan (`furnishExistingHouses`: 2 kasur, 1 peti, 1 pot bunga per rumah baru tanpa menyentuh rumah awal), membangun fasilitas produksi tunggal (menghindari duplikasi menara/tungku), memanen sumber daya lintas peta (`planMapWideGathering`), membangun jalan batu & jembatan ortogonal berbentuk L antarkota (`planInterCityHighways`), mendirikan *outpost* di Zona 2–3, menanam ulang pohon (*adaptive reforestation*), serta berdagang & mengirim upeti otomatis.
* `src/sim/RoomSystem.ts`: Deteksi ruangan *Flood-Fill* berbatas aman `MAX_ROOM_TILES = 256` (`BEDROOM`, `KITCHEN`, `STORAGE`, `WORKSHOP`, `GENERAL`).
* `src/sim/ProgressionSystem.ts`: Evaluasi naik tingkat desa `1`–`5` (`Rumah` → `Dusun` → `Desa` → `Kota` → `Kota Persekutuan`) dengan *soft cap* populasi (`12`, `28`, `55`, `100`, `150`).
* `src/sim/EconomySystem.ts`: Pelacakan `globalMoneySupply`, `globalGoodsIndex`, `inflationRate` (`0.65`–`3.25`), `totalWorldTrees`, riwayat 30 hari (`economyHistory`), dan `worldLog`.
* `src/sim/SeasonSystem.ts` & `src/sim/WeatherSystem.ts`: Siklus `4` musim (`12` hari per musim, rasio siang:malam adaptif) dan cuaca normal/ekstrem langka.
* `src/sim/MerchantSystem.ts`: Rotasi `4` pedagang tamu (`ARRIVING`, `PARKED`, `DEPARTING`), rumor pasar dinamis, saturasi pasar, dan penyesuaian harga berbasis inflasi.
* `src/sim/TribeSettlementBuilder.ts`: Generator tata kota berdistrik berbasis petak asli untuk `3` suku asimetris (*Benteng Bara*, *Bandar Sungai*, *Dusun Rimba*) yang membersihkan sumber daya di bawah lantai/dinding rumah.
* `src/sim/TribeSystem.ts`: Kecerdasan buatan 3 suku tetangga otonom (menebang pohon, menambang `ore_deposit` hingga habis, bertani, memasak, melebur besi, membangun rumah baru `planAutonomousTribeHouse`, menikah, melahirkan anak, mengalami kelaparan/wabah/penuaan, naik tingkat kota), **4 Karavan Regional** dengan **Arbitrase Harga Dinamis**, serta **Kurir Antar-Suku**.
* `src/sim/OutpostSystem.ts`, `src/sim/GuildSystem.ts`, `src/sim/EventSystem.ts`, & `src/sim/SimulationEngine.ts`.

### C. Lapisan Grafis, Penyimpanan, Audio, State, dan UI
* `src/render/palette.ts`, `src/render/artPrimitives.ts`, `src/render/PixelArtFactory.ts`, `src/render/CameraController.ts`, `src/render/ColonyRenderer.ts`.
* `src/storage/SaveManager.ts`, `src/audio/SoundEngine.ts`, `src/store/useGameStore.ts`.
* `src/ui/App.tsx`, `src/ui/HudOverlay.tsx`, `src/ui/ObserverPanel.tsx`, `src/ui/Minimap.tsx`, `src/ui/TradePanel.tsx`, `src/ui/DiplomacyPanel.tsx`, `src/ui/TierPanel.tsx`, `src/ui/SettingsPanel.tsx`, `src/ui/TimelapseModal.tsx`, `src/ui/VictoryModal.tsx`, `src/ui/DevPanel.tsx`, `src/ui/PixelIcons.tsx`, `src/ui/PixelUI.tsx`, `src/ui/i18n.ts`.

---

## 4. Alat dan Pipeline Pembuatan Aset (*Procedural Pixel Art Generator*)

Seluruh visual bangunan, karakter, kendaraan pedagang, tanaman, dan lingkungan tidak menggunakan berkas gambar PNG eksternal, melainkan **digambar secara prosedural langsung dari kode TypeScript** saat inisialisasi oleh `PixelArtFactory.ts` melalui primitif piksel di `artPrimitives.ts` dan palet di `palette.ts`:

1. **Master Palette & Musim (`src/render/palette.ts`):**
   * `PALETTE` mendefinisikan ramp warna hangat bumi (*warm earthy*): `grass`, `soil`, `wood`, `warmStone`, `ore`, `foliage`, `fabric`, `iron`, `water`, `frozenWater`, dan `shadow` (masing-masing memiliki `highlight`, `midtone`, `shadow`, dan `outline` gelap berwarna—dilarang memakai `#000000` atau `#FFFFFF` murni).
   * `SEASON_PALETTES` & `lerpRgbColor` menginterpolasi warna tanah, air, dan kanopi secara halus selama 2 hari terakhir setiap pergantian musim.
2. **Alat Primitif Pixel Art (`src/render/artPrimitives.ts`):**
   * `createBuffer(w, h)` & `bufferToTexture(buf)`: Membuat *pixel buffer* `RGBA` resolusi logis `16×16` per petak (atau `32×32`, `48×32`, `56×36`) lalu mengonversinya menjadi tekstur PixiJS `nearest-neighbor`.
   * `fillRect`, `fillEllipse`, `fillPolygon`, `setPx`: Menggambar bentuk dasar tanpa *anti-aliasing* atau *blur* (anti-*mixels*).
   * `applyColoredOutline(buf, outlineHex)`: Memberikan garis tepi berwarna gelap secara otomatis di sekeliling siluet sprite.
   * `drawContactShadow`: Menggambar bayangan elips semi-transparan di dasar objek agar tidak melayang.
   * `drawBevelBlock` & `drawWoodPlanks`: Menggambar perspektif tiga perempat atas-bawah (*top face* terang + *front face* vertikal 1 tingkat lebih gelap + serat papan kayu).
   * `drawJaggedRock` & `drawFoliageCluster`: Menggambar bongkahan bijih bersudut tajam dan kanopi daun bertumpuk 3 tingkat *shading*.
   * `drawSnowCap` & `drawAutumnLeavesOverlay`: Menghasilkan lapisan salju musiman dan daun gugur untuk semua objek eksterior.
3. **Generator Aset Utama (`src/render/PixelArtFactory.ts`):**
   * **Bangunan & Struktur:** `16` varian dinding (`walls[0..15]`), `16` varian pagar (`fences[0..15]`), `16` varian jalan batu (`roads[0..15]`), `floorWood`, `doorWood`, `farmland`, `bridgeWood`, dan `3` *frame* riak air (`waterFrames`) + es retak (`frozenWater`).
   * **Perabotan & Bangunan Puncak:** `bed`, `crate`, `barrel`, `desk`, `torch`, `flowerPot`, `oven`, `smelter`, `anvil`, `watchtower` (`24×40px`), `outpostBanner`, `blastFurnace`, `watermillFrames` (animasi `4` *frame*), `covenantHall`, `tribeBanners`, dan `gravestone` (`12×16px`).
   * **Karakter, Pedagang, & Single Source of Truth Portraits:** Menghasilkan `4` *frame* animasi jalan untuk `villagerFrames` (`hana`, `budi`, `eight`), `4` *frame* untuk `tribeVillagerFrames`, `4` *frame* gerobak + hewan penarik (`merchantCarts`), `2` *frame* lapak parkir (`merchantStalls`), `2` *frame* *idle* pedagang (`merchants`), serta mengekspor potret wajah *close-up* (`16×18px`) langsung ke `dataURL` sebagai `villagerPortraits` dan `merchantPortraits`.

---

## 5. Daftar Lengkap Bioma, Lingkungan, Objek, dan Karakter

### A. Bioma, Tanah Dasar, Struktur, & Sumber Daya Alam
* **Bioma (`BiomeType`):** `MEADOW` (padang rumput), `DEEP_FOREST` (hutan lebat + semak beri), `HIGHLANDS` (dataran berbatu + bijih + Bara Purba Zona 3), dan `RIVERLANDS` (aliran sungai + tepi pantai subur).
* **Tanah (`TerrainType`):** `grass`, `stone` (dengan tebing tiga perempat), `water` (membeku menjadi es pada `WINTER`, hanya dapat diseberangi melalui `bridge_wood`).
* **Struktur (`StructureType`):** `floor_wood`, `wall_wood` (`2` Kayu), `door_wood` (`2` Kayu), `farmland`, `road_stone` (`1` Bijih — mempercepat gerak warga `+30%` serta kurir/karavan `+35%`), `bridge_wood` (`2` Kayu).
* **Sumber Daya (`ResourceType`):** `tree_large` (`6` Kayu), `tree_small` (`3` Kayu), `ore_deposit` (cadangan terbatas `15–30` bijih; habis permanen saat `0`), `cinder_deposit` (cadangan terbatas `8–16` Bara Purba di Zona 3 atau pasca-badai), `wheat` (`2` Gandum), `berry_bush` / `berry_bush_empty` (`+2` Roti instan, tumbuh ulang tiap `3` hari non-musim dingin), dan `ancient_ruin` (Koin, Besi, Alat Besi, serta `ancientBlueprint`).
* **Perabotan & Bangunan (`PropType`):** `bed`, `crate`, `fence`, `torch`, `flower_pot`, `oven`, `smelter`, `anvil`, `watchtower`, `outpost_banner`, `blast_furnace`, `watermill`, `covenant_hall`, `tribe_banner`, dan `gravestone`.

### B. Karakter, Siklus Hidup, Pernikahan, dan Tiga Kota Suku
* **Warga Desa Awal & Rekrutan:** `Hana`, `Budi`, `8`, serta rekrutan/keturunan (`Sari`, `Raka`, `Dewi`, `Tono`, `Laras`, `Bagas`, `Nadia`, `Wira`) dengan sifat (`HARDWORKER`, `COLD_RESISTANT`, `FRUGAL`, `CHEERFUL`) dan serikat (`general`, `builders`, `harvesters`, `explorers`).
* **Siklus Hidup & Demografi:**
  * Usia dihitung dalam `ageDays` (`48` hari = `1` tahun): `'CHILD'` (`< 12` tahun, makan `40%` lebih sedikit, skala visual `0.78`), `'ADULT'` (`12–54` tahun), dan `'ELDER'` (`>= 55` tahun, bergerak `20%` lebih lambat, rambut uban).
  * **Pernikahan & Kelahiran:** Warga dewasa yang belum menikah dapat menikah (`spouseId`) saat bersosialisasi, meningkatkan kebahagiaan dan memicu kelahiran `'CHILD'` saat ada kasur kosong & stok roti cukup.
  * **Kematian Permanen & Wabah:** Kelaparan (`hunger <= 0`), hipotermia (`warmth <= 0`), wabah kepadatan (`pop > 25` & roti kurang, menular dalam `<= 3` petak), serta usia tua (`> 60` tahun) dapat menyebabkan kematian permanen, meninggalkan `gravestone` di lokasi kematian. Jika desa utama punah, tersedia tombol **Bangkitkan Perintis Baru**.
* **Tiga Kota Suku Tetangga Otonom (Zona 2):**
  1. **Klan Penempa — *Benteng Bara*** (`HIGHLANDS`, mulai Lv. `4`, `15` NPC).
  2. **Suku Hilir — *Bandar Sungai*** (`RIVERLANDS`, mulai Lv. `3`, `11` NPC).
  3. **Suku Rimba — *Dusun Rimba*** (`DEEP_FOREST`, mulai Lv. `1`, `6` NPC).
  Ketiganya memiliki gudang nyata, menebang pohon, menambang `ore_deposit` hingga habis, bertani, memasak, melebur besi, membangun rumah baru, menikah, melahirkan keturunan, dan naik tingkat kota secara mandiri.
* **Empat Pedagang Tamu & Empat Karavan Regional:** `Pak Budi` (Penulis), `Mbah Darto` (Pandai Besi), `Bu Rini` (Pedagang Pangan), dan `Ardi` (Pengelana) bergiliran datang dengan gerobak animasi, berjalan di samping gerobak saat tiba/berangkat, berdagang otomatis dengan desa maupun kota suku lain, dan membawa **Rumor Pasar Dinamis**; sementara `4` karavan regional (`caravan_1..4`) melakukan **arbitrase harga otomatis** antar-kota.

---

## 6. Alur Permainan untuk Pengamat & Deployment ke GitHub Pages

1. **Mengamati Dunia:** Seret kanvas untuk menggeser kamera, gunakan gulir tetikus untuk *zoom* (`0.5x`–`4x`), dan klik warga desa, warga suku, atau karavan untuk mengaktifkan **Follow-Cam** (klik kanan atau geser kamera untuk melepas).
2. **Kontrol Waktu & Panel Pengamat:** Gunakan kecepatan `Pause`, `1x`, `2x`, `3x`, atau `5x` di pojok kiri atas. Buka **Statistik & Grafik Dunia** di rel kiri untuk memantau suplai koin, indeks barang, kelahiran, pernikahan, kematian, 3 grafik SVG 30-hari, serta *Log Peristiwa Dunia*. Gunakan **Minimap** (`176×176px`) atau tekan **`M`** untuk **Peta Dunia Besar (`520×520px`)**.
3. **Deployment Otomatis (`https://andiarman.github.io/villager/`):**
   * Repositori: `https://github.com/andiarman/villager`
   * Setiap *push* ke cabang `main` memicu `.github/workflows/deploy.yml` (`npm ci` → `npm run build` → menerbitkan `dist/` termasuk `dist/wasm/lembah_sim.wasm` dan *worker* ke GitHub Pages).
