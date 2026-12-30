# Dokumentasi Teknis, Arsitektur, dan Panduan Lengkap Proyek: Lembah Peninggalan (Colony Simulation Open World)

Dokumen ini menjelaskan secara lengkap dan rinci seluruh aspek proyek **Lembah Peninggalan (Colony Simulation — Open World Chunk 16×16)** hingga **Fase 22**, mencakup identitas dunia (*World Bible*), arsitektur perangkat lunak, daftar seluruh berkas sumber, tumpukan teknologi, sistem dunia terbuka berbasis *chunk*, 3 Cincin Zona, seluruh daftar bioma, tanah dasar, struktur, sumber daya alam, perabotan, bangunan puncak, mekanika simulasi, kecerdasan buatan koloni cerdas (*Smart Colony AI*), 3 suku tetangga otonom berdistrik asimetris, karavan regional dan kurir antar-suku, 4 pedagang tamu dengan rumor pasar dinamis, sistem pos terdepan (*outpost*) dan serikat kerja (*guild*), progresi tingkat desa hingga Tingkat 5 (*Persekutuan Lembah*), sistem empat musim dan cuaca ekstrem langka, sistem grafis *pixel art*, sistem audio spasial, penyimpanan IndexedDB berkompresi, antarmuka pengguna empat sudut, *deployment* ke GitHub Pages, serta panduan lengkap cara bermain.

---

## 1. Identitas Dunia dan Filosofi Desain ("Lembah Peninggalan")

**Lembah Peninggalan** adalah permainan **Cozy Survival-Logistics & Geopolitical Colony Simulation** dua dimensi (*2D Top-Down Pixel Art*) yang berjalan langsung di peramban (*browser*). Permainan ini memadukan kehangatan kehidupan desa dengan kerasnya eksplorasi dunia terbuka, ekonomi *scavenge-craft* tanpa jalan pintas beli instan, serta dunia luar yang berjalan otonom.

### Empat Pilar Desain Utama
1. **Kehidupan Desa yang Hangat dan Manusiawi:** Warga memiliki kasur masing-masing (`bedOwnerId`), sifat individu (*trait*), keahlian bertingkat, serta rutinitas sosial seperti berkumpul mengobrol di dekat obor atau tungku saat senja, melihat-lihat lapak pedagang, dan merayakan Festival Akhir Tahun.
2. **Ekonomi Scavenge & Craft (Anti-Beli Instan):** Koin dipakai untuk bahan habis pakai dan diplomasi, sedangkan teknologi puncak wajib dibuka menggunakan **Cetak Biru Kuno (`ancientBlueprint`)** yang diperoleh dari penjarahan **Reruntuhan Kuno (`ancient_ruin`)** lalu dirakit sendiri di ruangan **Bengkel (`WORKSHOP`)**. Peralatan besi memiliki durabilitas (`toolDurability` maksimal `150`) dan harus dirawat di paron (`anvil`), sementara tungku mengonsumsi bahan bakar selama Musim Dingin.
3. **Skala Dunia, Ekologi, dan Geopolitik 3 Cincin Zona:** Peta `512×512` petak dibagi secara konsentris dari pusat desa `(30, 30)` menjadi tiga cincin risiko:
   * **Zona 1 — Lembah Dalam (`<= 45` petak):** Area desa awal yang aman dan subur.
   * **Zona 2 — Perbatasan (`46–110` petak):** Wilayah tempat bermukimnya **3 Suku Tetangga** asimetris serta reruntuhan kuno berpeluang `40%` menjatuhkan Cetak Biru Kuno.
   * **Zona 3 — Wilayah Terlupakan (`> 110` petak):** Wilayah terluar yang lebih dingin (penurunan kehangatan warga `+25%` lebih cepat), tempat deposit mineral langka **Bara Purba (`cinder_deposit`)** berada, dan reruntuhan kuno di zona ini dipastikan memberikan Cetak Biru Kuno serta Bara Purba.
4. **Skala Populasi dan Dunia Mandiri:** Seiring berkembangnya populasi dari `3` warga awal hingga kapasitas maksimal `40` warga pada Tingkat `5`, manajemen bergeser ke **Serikat Kerja (`GuildSystem`)**, **Pos Terdepan (`OutpostSystem`)**, serta **Auto-Maintain**, sementara di luar layar tiga suku tetangga dan karavan regional tetap berproduksi, menebang, bertani, menambang, dan berdagang secara nyata.

---

## 2. Tumpukan Teknologi (*Technology Stack*)

1. **Bahasa Pemrograman:** TypeScript versi `5.7.2` dengan mode pemeriksaan ketat (*strict mode*, tanpa tipe `any`, `noUnusedLocals: true`, `noUnusedParameters: true`, dan `noFallthroughCasesInSwitch: true`).
2. **Bundler dan Pengembangan:** Vite versi `6.1.0` dengan `@vitejs/plugin-react` versi `4.3.4`, `base: './'`, dan format Web Worker ES Module (`worker: { format: 'es' }`).
3. **Mesin Grafis:** PixiJS versi `8.9.0` (WebGPU utama dengan cadangan WebGL2, `scaleMode = 'nearest'`) menggunakan **Viewport Chunk Culling** dan pembulatan koordinat piksel demi mempertahankan `60` *frame* per detik.
4. **Entity Component System:** Miniplex versi `2.0.0` (`World<VillagerEntity>`) untuk mengelola entitas warga beserta komponen posisi, kebutuhan, sifat, keahlian, durabilitas alat, pos terdepan, dan serikatnya.
5. **Pencarian Jalur Lintas Chunk:** Algoritma *A-Star* di dalam *Dedicated Web Worker* (`pathfinding.worker.ts`) dengan **Sliding Window Grid** berukuran `64×64` petak (`4.096` byte `Uint8Array`), dukungan **Multi-Segment Intermediate Waypoint** untuk perjalanan jarak jauh lintas *chunk*, **Stuck / Unreachable Guard**, serta cadangan sinkron otomatis.
6. **Penyimpanan Lokal Berkompresi:** IndexedDB *native* (`colony_sim_60x60_db`) dengan kompresi `CompressionStream('gzip')` dan `DecompressionStream('gzip')`, format simpanan versi `2` (*Dirty-Chunk Saving*), empat slot (`autosave`, `slot_1`, `slot_2`, `slot_3`), ekspor/impor berkas JSON, migrasi otomatis dari `localStorage` lama, serta penyimpanan hingga `60` bingkai *timelapse* harian berformat `image/webp`.
7. **Antarmuka Pengguna dan State:** React versi `19.0.0`, React DOM versi `19.0.0`, dan Zustand versi `5.0.0`.
8. **Sistem Suara Prosedural dan Spasial:** Web Audio API tanpa berkas audio eksternal, lengkap dengan atenuasi jarak terhadap titik fokus kamera dan pembangkit suara lingkungan (*ambient*) adaptif siang/malam serta cuaca.

---

## 3. Arsitektur Proyek dan Daftar Lengkap Berkas

Proyek mematuhi aturan pemisahan ketat di `RULES.md` (lapisan `/src/sim/` dilarang mengimpor PixiJS atau React) dan standar visual di `ART_BIBLE.md` (palet hangat bumi `PALETTE`, *colored outline*, perspektif tiga perempat atas-bawah, *contact shadow*, `isOccluder`, dan `seasonalOverlay`).

### Berkas Konfigurasi, CI/CD, dan Dokumen Utama
* `package.json`, `tsconfig.json`, `vite.config.ts`, `.gitignore`, `index.html`
* `.github/workflows/deploy.yml`: Alur kerja GitHub Actions otomatis ke GitHub Pages pada setiap *push* ke cabang `main`.
* `RULES.md` dan `ART_BIBLE.md`: Pedoman arsitektur dan standar visual permanen.
* `src/vite-env.d.ts`, `src/main.tsx`, `src/index.css`: Titik masuk aplikasi dan gaya antarmuka *pixel art* adaptif empat musim.

### Lapisan Simulasi (`/src/sim/` — Logika Murni)
* `src/sim/types.ts`: Konstanta dunia (`CHUNK_SIZE = 16`, `MIN_CHUNK_COORD = -16`, `MAX_CHUNK_COORD = 15`, `TILE_SIZE = 16`) dan seluruh antarmuka tipe data.
* `src/sim/ChunkSystem.ts`: Generator dunia prosedural `512×512` menggunakan *2D Value Noise* (`worldSeed`) untuk bioma `MEADOW`, `DEEP_FOREST`, `HIGHLANDS`, `RIVERLANDS`, `berry_bush`, `ancient_ruin`, dan `cinder_deposit` (Zona 3), serta pengelolaan *flag* `isDirty` per *chunk*.
* `src/sim/GridSystem.ts`: Pembungkus `ChunkSystem` dengan API terpadu (`getTile`, `setTerrain`, `setStructure`, `setResource`, `setProp`, `setBedOwner`, `getWallMask`, `getFenceMask`, `getRoadMask`, `isWalkable`).
* `src/sim/FogOfWarSystem.ts`: Penyimpanan status kabut eksplorasi (`Uint8Array(256)` per *chunk*: `0 = UNEXPLORED`, `1 = EXPLORED`), kompresi heksadesimal untuk penyimpanan, dan batas aman penjelajahan `80` petak.
* `src/sim/Pathfinding.ts`, `src/sim/pathfinding.worker.ts`, dan `src/sim/PathfindingClient.ts`: Pencarian jalur *A-Star* di Web Worker berbasis *Sliding Window* `64×64` dan *intermediate waypoint* lintas *chunk*.
* `src/sim/TaskManager.ts`: Antrean tugas global dengan **Utility Scoring** (`score = urgencyWeight + skillLevel * 4 - distance * 0.8`) agar tugas kritis diprioritaskan di atas tugas dekoratif.
* `src/sim/RoomSystem.ts`: Algoritma *Flood-Fill* dengan batas aman `MAX_ROOM_TILES = 256` untuk mendeteksi `BEDROOM`, `KITCHEN`, `STORAGE`, `WORKSHOP`, dan `GENERAL`.
* `src/sim/ProgressionSystem.ts`: Evaluasi syarat naik tingkat desa dari Tingkat `1` hingga Tingkat `5` (`maxVillagers`: `5`, `9`, `16`, `28`, `40`).
* `src/sim/SeasonSystem.ts` dan `src/sim/WeatherSystem.ts`: Siklus `4` musim (`12` hari per musim, rasio siang:malam adaptif per musim) dan cuaca normal maupun ekstrem langka (`HEAVY_STORM`, `HEATWAVE`, `GALE`, `BLIZZARD`) dengan peringatan `4` jam permainan sebelum terjadi.
* `src/sim/MerchantSystem.ts`: Pengelolaan rotasi `4` pedagang tamu beserta status perjalanan (`ARRIVING`, `PARKED`, `DEPARTING`), rumus harga barter, rumor pasar dinamis (*Lightweight A-Life*), dan saturasi pasar.
* `src/sim/TribeSettlementBuilder.ts`: Generator tata kota berbasis petak asli untuk `3` suku tetangga asimetris (*Benteng Bara* Tingkat 4, *Bandar Sungai* Tingkat 3, *Dusun Rimba* Tingkat 1) beserta perlindungan `tribeOwnerId`.
* `src/sim/TribeSystem.ts`: Pengelolaan reputasi suku (`-100..100`), kondisi internal suku (*A-Life*), gudang nyata suku (`TribeStockpile`), AI warga NPC suku yang memutasi petak dunia nyata, ekspansi otonom berbasis ekonomi nyata, **Karavan Regional**, **Kurir Antar-Suku**, dan **Active LOD** (`<= 48` petak dari fokus kamera).
* `src/sim/OutpostSystem.ts`: Pengelolaan **Pos Terdepan (`outpost_banner`)** dengan radius aman `14` petak dan penamaan otomatis berbasis arah mata angin.
* `src/sim/GuildSystem.ts`: Pengelolaan `4` serikat kerja (`general`, `builders`, `harvesters`, `explorers`) beserta prioritas kerja kolektif.
* `src/sim/EventSystem.ts`: Kejadian desa non-intrusif (*Pengembara Tersesat* dan *Festival Akhir Tahun*).
* `src/sim/SimulationEngine.ts`: Mesin simulasi *fixed-timestep* (`TICKS_PER_DAY = 2400`, kecepatan `0x`, `1x`, `2x`, `3x`), AI warga (`Auto-Maintain`, *Pre-Trip Check*, *Anti-Suicidal Weather AI*, kepemilikan kasur, kehangatan, durabilitas alat, regenerasi hutan harian), dan serialisasi *Dirty-Chunk Saving*.

### Lapisan Grafis (`/src/render/`), Penyimpanan (`/src/storage/`), Audio (`/src/audio/`), State (`/src/store/`), dan Antarmuka (`/src/ui/`)
* `src/render/palette.ts`, `src/render/artPrimitives.ts`, `src/render/PixelArtFactory.ts`, `src/render/CameraController.ts`, `src/render/ColonyRenderer.ts`
* `src/storage/SaveManager.ts`
* `src/audio/SoundEngine.ts`
* `src/store/useGameStore.ts`
* `src/ui/App.tsx`, `src/ui/PixelIcons.tsx`, `src/ui/PixelUI.tsx`, `src/ui/i18n.ts`, `src/ui/HudOverlay.tsx`, `src/ui/Minimap.tsx`, `src/ui/BuildPanel.tsx`, `src/ui/JobsPanel.tsx`, `src/ui/TradePanel.tsx`, `src/ui/DiplomacyPanel.tsx`, `src/ui/TierPanel.tsx`, `src/ui/SettingsPanel.tsx`, `src/ui/TimelapseModal.tsx`, `src/ui/VictoryModal.tsx`, `src/ui/DevPanel.tsx`

---

## 4. Daftar Lengkap Bioma, Lapisan Peta, Objek, dan Entitas

### A. Bioma Dunia Terbuka (*BiomeType*)
1. **`MEADOW` (Padang Rumput):** Area terbuka hijau zaitun dengan pepohonan jarang dan singkapan batu kecil.
2. **`DEEP_FOREST` (Hutan Lebat):** Hutan kaya pohon besar dan kecil serta **Semak Beri Liar (`berry_bush`)**.
3. **`HIGHLANDS` (Dataran Tinggi Berbatu):** Dataran berbatu kaya **Deposit Bijih (`ore_deposit`)** dan menjadi lokasi kemunculan langka **Deposit Bara Purba (`cinder_deposit`)** di Zona 3.
4. **`RIVERLANDS` (Lembah Sungai):** Aliran sungai dan danau alami (`terrain = 'water'`) yang mempercepat pertumbuhan gandum (`+25%` dalam radius `2` petak) dan membeku pada Musim Dingin.

### B. Lapisan Tanah Dasar (*TerrainType*)
1. **`grass`:** Padang rumput yang berinterpolasi warna mengikuti empat musim.
2. **`stone`:** Dataran batu tambang dengan dinding tebing tiga perempat dan lapisan salju saat Musim Dingin.
3. **`water`:** Air sungai/danau dengan animasi `3` *frame* riak air dan tepian pantai dangkal; tidak dapat dilalui kecuali diberi `bridge_wood`, dan membeku menjadi `frozenWater` saat Musim Dingin.

### C. Lapisan Struktur (*StructureType*)
1. **`floor_wood`:** Lantai papan kayu interior (selalu hangat dan bebas salju).
2. **`wall_wood`:** Dinding kayu (`2` Kayu) dengan penyambungan otomatis `16` arah.
3. **`door_wood`:** Pintu kayu (`2` Kayu) yang dapat dilalui warga (`isWalkable = true`) sekaligus menutup ruangan.
4. **`farmland`:** Lahan garapan tempat gandum tumbuh (`+25%` lebih cepat dekat air, `+50%` dalam radius `12` petak `watermill`).
5. **`road_stone`:** Jalan batu pipih hangat (`1` Bijih) dengan penyambungan `16` arah; mempercepat langkah warga **`+30%`** serta kurir/karavan **`+35%`**.
6. **`bridge_wood`:** Jembatan kayu (`2` Kayu) yang hanya dipasang di atas `water` agar dapat diseberangi.

### D. Lapisan Sumber Daya Alam dan Point of Interest (*ResourceType*)
1. **`tree_large` & `tree_small`:** Menghasilkan `6` dan `3` Kayu (kanopi bersifat `isOccluder = true`). Mengalami regenerasi alami pada Musim Semi dan Musim Panas.
2. **`ore_deposit`:** Deposit bijih oranye; menghasilkan `3` Bijih.
3. **`cinder_deposit`:** Deposit Bara Purba di Zona 3 (`HIGHLANDS`) atau muncul pasca-badai (`45%` peluang setelah `BLIZZARD` atau `HEAVY_STORM` berakhir); menghasilkan `2` **Bara Purba (`ancientEmber`)**.
4. **`wheat`:** Rumpun gandum; menghasilkan `2` Gandum (`+20%` saat Musim Gugur).
5. **`berry_bush` & `berry_bush_empty`:** Menghasilkan `+2` Roti saat dipanen dan tumbuh kembali setelah `3` hari (lebih cepat `2x` jika bersekutu dengan Suku Rimba).
6. **`ancient_ruin`:** Reruntuhan kuno (`32×32px`); memberi hadiah koin, batang besi, atau alat besi, serta berpeluang `40%` (Zona 2) atau `100%` (Zona 3) memberikan **Cetak Biru Kuno (`ancientBlueprint`)**.

### E. Lapisan Perabotan, Infrastruktur, dan Bangunan Puncak (*PropType*)
1. **`bed` (`3` Kayu):** Kasur kayu dengan sistem kepemilikan permanen (`bedOwnerId`).
2. **`crate` (`2` Kayu):** Peti kayu berbilah; di ruangan `STORAGE` menambah kapasitas gudang `+20` per peti.
3. **`fence` (`1` Kayu):** Pagar pembatas `16` arah.
4. **`torch` (`1` Kayu):** Obor malam (terdaftar pada *Darkness Lightmap*) sekaligus pencair salju di sekitarnya.
5. **`flower_pot` (`1` Kayu):** Pot bunga dekorasi.
6. **`oven` (`2` Kayu, `1` Bijih):** Tungku masak roti dan sumber kehangatan ruangan.
7. **`smelter` (`3` Kayu, `3` Bijih — Tingkat 2):** Tungku peleburan `2` Bijih + `1` Kayu menjadi `1` Batang Besi (`ironIngot`).
8. **`anvil` (`2` Kayu, `2` Batang Besi — Tingkat 2):** Paron untuk menempa Alat Besi (`ironTool`) dan memperbaiki durabilitas alat yang aus.
9. **`watchtower` (`4` Kayu, `2` Bijih):** Menara pengintai (`24×40px`) yang langsung membuka *Fog of War* permanen radius `18` petak dan menerangi malam.
10. **`outpost_banner` (`6` Kayu, `4` Bijih, `1` Batang Besi):** Panji Pos Terdepan yang membuka kabut radius `14` petak, menjadi zona aman berjarak minimal `28` petak dari desa utama dan `24` petak dari pos lain, memancarkan kehangatan radius `4` petak, dan menjadi basis kerja warga yang ditugaskan ke pos tersebut.
11. **`blast_furnace` (`6` Kayu, `6` Bijih, `3` Batang Besi, `1` `ancientBlueprint` — Bangunan Puncak):** Tungku Tinggi yang melebur besi `50%` lebih cepat dengan hasil **`2x` lipat (`2` Batang Besi)**, mendukung bahan bakar Bara Purba, dan memancarkan kehangatan radius `8` petak saat Musim Dingin.
12. **`watermill` (`6` Kayu, `4` Bijih, `2` Batang Besi, `1` `ancientBlueprint` — Bangunan Puncak):** Kincir Air animasi `4` frame di tepi sungai (`<= 1` petak dari `water`) yang mempercepat pertumbuhan gandum **`+50%`** dalam radius `12` petak (berhenti saat sungai membeku).
13. **`covenant_hall` (`12` Kayu, `8` Bijih, `4` Batang Besi, `2` `ancientEmber`, `2` `ancientBlueprint` — Bangunan Puncak):** Balai Persekutuan yang memberi bonus kebahagiaan global **`+15`** dan menggandakan perolehan reputasi dari pengiriman upeti diplomasi.
14. **`tribe_banner`:** Panji identitas permukiman suku tetangga (dilindungi oleh `tribeOwnerId`).

---

## 5. Sistem Suku Tetangga, Pedagang, Serikat, dan Progresi Desa

### A. Tiga Suku Tetangga Otonom (Zona 2)
Setiap suku memiliki permukiman berdistrik berbasis petak asli, gudang persediaan sendiri (`TribeStockpile`), dan warga NPC yang benar-benar menebang pohon, bertani, memasak, menambang, melebur besi, serta mengeksekusi proyek ekspansi ketika bahan di gudangnya mencukupi:
1. **Klan Penempa (`penempa` — "Benteng Bara", `HIGHLANDS`, mulai Tingkat `4`, `15` NPC):** Kota berpagar dengan dua `watchtower` gerbang, alun-alun pusat, jalan arteri `2` petak, distrik industri (`blast_furnace`, `smelter`, `anvil`), dan distrik hunian. Bonus sekutu (`reputation >= 60`): perbaikan alat di paron gratis dan harga beli besi/bara lebih murah `25%`.
2. **Suku Hilir (`hilir` — "Bandar Sungai", `RIVERLANDS`, mulai Tingkat `3`, `11` NPC):** Permukiman tepi air lengkap dengan jembatan kayu, kincir air (`watermill`), ladang gandum luas, dan gudang besar. Bonus sekutu: pertumbuhan gandum seluruh desa `+15%`.
3. **Suku Rimba (`rimba` — "Dusun Rimba", `DEEP_FOREST`, mulai Tingkat `1`, `6` NPC):** Permukiman rimba asri dengan `berry_bush` terawat dan mekanisme reboisasi otomatis (`tree_small`). Bonus sekutu: regenerasi semak beri `2x` lebih cepat dan radius pembukaan kabut ekspedisi `+2` petak.

### B. Empat Pedagang Tamu, Karavan Regional, dan Kurir
* **Pedagang Tamu Desa:** **Pak Budi** (Penulis — menjual *Buku Pelatihan*), **Mbah Darto** (Pandai Besi), **Bu Rini** (Pedagang Pangan), dan **Ardi** (Pengelana) bergiliran datang dengan gerobak beranimasi (`ARRIVING` → `PARKED` → `DEPARTING`), membawa **Rumor Pasar Dinamis** yang mencerminkan kondisi aktual suku tetangga (`CROP_FAILURE`, `ORE_BOOM`, `WOOD_SHORTAGE`, `FESTIVAL`) serta **Saturasi Pasar** (harga menyesuaikan jika barang dijual/dibeli berulang kali, ditandai panah `▲`/`▼`).
* **Karavan Regional & Kurir:** Karavan pedagang bergerak antar-permukiman suku di peta (terlihat sebagai titik biru langit `#38bdf8` di *Minimap*) dan kurir suku membawa barang lintas wilayah, bergerak `35%` lebih cepat di atas `road_stone`.

### C. Serikat Kerja (*Guild*) dan Progresi Tingkat `1`–`5`
* **Serikat Kerja (`JobsPanel` tab `[Serikat]`):** `Serbaguna (general)`, `Pembangun (builders)`, `Tani & Dapur (harvesters)`, dan `Penjelajah (explorers)`. Anggota serikat spesialis memperoleh bonus efisiensi kerja **`+10%`**.
* **Batas Warga & Syarat Tingkat Desa:**
  * **Tingkat 1 (`5` warga maks)** → **Tingkat 2 (`9` warga, `40` Koin):** Punya `BEDROOM` dan `KITCHEN` (membuka `smelter` dan `anvil`).
  * **Tingkat 2** → **Tingkat 3 (`16` warga, `120` Koin):** Punya `WORKSHOP` dan `>= 2` warga memakai Alat Besi.
  * **Tingkat 3** → **Tingkat 4 (`28` warga, `250` Koin):** Minimal `8` warga dan kebahagiaan `>= 80`.
  * **Tingkat 4** → **Tingkat 5 (`40` warga, `400` Koin):** Minimal `16` warga, memiliki `>= 2` `ancientBlueprint`, dan telah membangun minimal `1` `blast_furnace` atau `watermill`.
* **Endgame "Persekutuan Lembah":** Tercapai apabila desa mencapai **Tingkat `5`**, membangun **`covenant_hall`**, dan menjalin status **Sekutu (`reputation >= 60`)** dengan minimal `2` dari `3` suku tetangga (memunculkan `VictoryModal` perayaan, dan pemain tetap dapat melanjutkan permainan bebas).

---

## 6. Cara Bermain dan Fitur Antarmuka Utama

1. **Kontrol Kamera & Waktu:** Seret kanvas dengan tetikus untuk menggeser kamera bebas di dunia `512×512`, gunakan gulir tetikus (*scroll*) untuk *zoom* (`0.5x`–`4x`), dan atur kecepatan `Pause`, `1x`, `2x`, atau `3x` di pojok kiri atas.
2. **Eksplorasi & Membuka Kabut:** Pilih **Eksplorasi** di menu **Bangun & Aksi (`Aksi`)** lalu klik area tertutup kabut (maksimal `80` petak dari desa/area terbuka) untuk menancapkan bendera ekspedisi. Warga akan menempuh rute multi-segmen (termasuk membekali diri dengan roti jika jarak `> 30` petak) dan membuka radius `10` petak. Bangun **Menara Pengintai** untuk membuka radius `18` petak atau **Pos Terdepan (`outpost_banner`)** di Zona 2–3.
3. **Navigasi Minimap & Peta Dunia (`M`):** Gunakan *Minimap* `176×176px` di kanan atas untuk melompat ke lokasi mana pun, atur zoom `+`/`-`, tekan ikon **Rumah** untuk kembali ke pusat desa, atau tekan **`M`** untuk membuka **Peta Dunia Besar (`520×520px`)** guna memantau aliran sungai, permukiman tiga suku, karavan regional, reruntuhan kuno, dan bendera ekspedisi.
4. **Otomatisasi & Pekerjaan (`JobsPanel`):** Biarkan **Auto-Maintain** aktif (`ON`) agar warga otomatis menanam/memanen gandum, memasak roti cadangan, menebang kayu persiapan musim dingin di luar wilayah Suku Rimba, mengambil alat besi, serta memperbaiki alat yang hampir rusak di paron.
5. **Diplomasi & Perdagangan:** Buka panel **Diplomasi** untuk melihat status suku yang telah ditemukan dan mengirim upeti untuk meraih bonus sekutu. Buka panel **Berdagang** saat pedagang tamu berstatus `PARKED` (titik hijau) untuk barter dan membaca rumor pasar.
6. **Penyimpanan & Kilas Balik:** Simpan progres ke `4` slot IndexedDB terkompresi `gzip`, ekspor/impor berkas JSON cadangan, ambil foto desa PNG bersih, atau tonton perkembangan desa melalui **Kilas Balik Desa (Timelapse)**.

---

## 7. Deployment Otomatis ke GitHub Pages

Proyek ini terhubung ke repositori `https://github.com/andiarman/villager` dan situs aktif **`https://andiarman.github.io/villager/`**:
1. Setiap *push* ke cabang `main` memicu alur kerja `.github/workflows/deploy.yml` (`npm ci` → `npm run build` → terbitkan `dist/` ke GitHub Pages).
2. Di mode produksi, `DevPanel` (`F9`) otomatis tersembunyi, dan seluruh aset serta Web Worker (`pathfinding.worker`) dimuat melalui jalur relatif `./assets/`.
