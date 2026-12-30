# Dokumentasi Teknis dan Panduan Lengkap Proyek: Colony Simulation (Open World Chunk 16×16)

Dokumen ini menjelaskan secara menyeluruh seluruh aspek arsitektur perangkat lunak, struktur berkas, sistem dunia terbuka berbasis *chunk*, daftar lengkap bioma, objek, struktur, entitas, mekanika simulasi, sistem kecerdasan buatan, sistem ruangan, progresi tingkat desa, perdagangan empat pedagang tamu, *Fog of War*, *Minimap* interaktif, sistem penyimpanan modern, sistem grafis, sistem audio spasial, antarmuka pengguna adaptif empat musim, konfigurasi *deployment*, serta panduan lengkap cara bermain untuk proyek **Colony Simulation**.

---

## 1. Gambaran Umum Proyek dan Tumpukan Teknologi

**Colony Simulation** adalah permainan simulasi koloni desa dua dimensi (*2D Top-Down Pixel Art Colony & Village Simulation*) berbasis web yang berjalan langsung di peramban (*browser*). Proyek ini berevolusi dari peta awal berukuran tetap `60×60` menjadi **Dunia Terbuka (*Open World*) berbasis *Chunk* (`16×16` petak per *chunk*, total rentang `-16` hingga `15` *chunk* atau `512×512` petak yang mendukung koordinat negatif dan positif)**.

Pemain mengelola desa awal, menugaskan warga desa yang bergerak secara otonom, membangun ruangan tertutup beserta perabotan dan bengkel produksi besi, membangun jalan batu untuk mempercepat mobilitas, menancapkan bendera ekspedisi untuk menjelajahi kabut, membangun menara pengintai dan jembatan kayu untuk menembus *Fog of War* dan menyeberangi sungai, memanen semak beri liar, menjarah reruntuhan kuno (*ancient ruin*), melakukan barter dengan empat pedagang tamu yang datang menggunakan kendaraan masing-masing, serta bertahan melewati siklus siang-malam, empat musim, dan cuaca ekstrem langka.

### Tumpukan Teknologi (*Technology Stack*)
1. **Bahasa Pemrograman:** TypeScript versi `5.7.2` dengan mode pemeriksaan ketat (*strict mode* tanpa tipe `any`, `noUnusedLocals: true`, `noUnusedParameters: true`, dan `noFallthroughCasesInSwitch: true` pada `tsconfig.json`).
2. **Alat Pengembang dan *Bundler*:** Vite versi `6.1.0` dengan plugin `@vitejs/plugin-react` versi `4.3.4`, dikonfigurasi menggunakan `base: './'` dan format Web Worker ES Module (`worker: { format: 'es' }`) agar seluruh aset dan Web Worker berjalan lancar di GitHub Pages.
3. **Mesin Grafis (*Rendering Engine*):** PixiJS versi `8.9.0` (mendukung WebGPU secara utama dengan cadangan otomatis ke WebGL2, menggunakan `TextureStyle.defaultOptions.scaleMode = 'nearest'` dan pembulatan koordinat piksel agar seluruh *pixel art* tetap tajam) dengan **Viewport Chunk Culling** untuk mempertahankan `60` frame per detik di dunia terbuka.
4. **Arsitektur Entitas (*Entity Component System*):** Miniplex versi `2.0.0` (`World<VillagerEntity>`) untuk mengelola entitas warga beserta seluruh komponen status, kebutuhan, sifat (*trait*), dan keahliannya.
5. **Pencarian Jalur (*Pathfinding*) Lintas Chunk:** Algoritma *A-Star* di dalam *Dedicated Web Worker* (`pathfinding.worker.ts`) menggunakan **Sliding Window Grid** berukuran `64×64` petak (`4.096` byte `Uint8Array`) yang mendukung **Multi-Segment Intermediate Waypoint** untuk perjalanan jarak jauh lintas *chunk* serta **Stuck / Unreachable Guard** agar warga tidak membeku di tepi sungai, dilengkapi *fallback* sinkron otomatis.
6. **Penyimpanan Lokal Berkompresi (*Dirty-Chunk Saving*):** IndexedDB *native* (`colony_sim_60x60_db`) dengan kompresi `CompressionStream('gzip')` dan `DecompressionStream('gzip')` (cadangan string JSON biasa apabila peramban tidak mendukung). Format simpanan versi `2` hanya menyimpan `worldSeed`, `dirtyChunks` (hanya *chunk* yang pernah diubah), dan `fogChunks` (status *Fog of War* terkompresi heksadesimal), mendukung empat slot simpanan (`autosave`, `slot_1`, `slot_2`, `slot_3`), ekspor/impor berkas JSON, kompatibilitas mundur dengan simpanan lama versi `1`, serta penyimpanan hingga `60` bingkai *timelapse* harian berformat `image/webp`.
7. **Antarmuka Pengguna (*User Interface Overlay*):** React versi `19.0.0` dan React DOM versi `19.0.0`, dikombinasikan dengan Zustand versi `5.0.0` sebagai pengelola *state* antarmuka.
8. **Sistem Suara Prosedural & Spasial:** Web Audio API bawaan peramban yang menghasilkan efek suara retro dengan atenuasi jarak dan *zoom* kamera, ditambah generator suara lingkungan (*ambient*) prosedural tanpa berkas audio eksternal.

---

## 2. Arsitektur Proyek dan Aturan Pemisahan Mutlak

Proyek ini mematuhi aturan arsitektur ketat pada berkas `RULES.md` serta standar seni permanen pada berkas `ART_BIBLE.md`:

1. **Lapisan Simulasi (`/src/sim/`):** Berisi seratus persen logika permainan murni (*chunk*, generator bioma berbasis *2D Value Noise*, *Fog of War*, pencarian jalur A-Star *Sliding Window*, antrean tugas, deteksi ruangan berbatas maksimal `256` petak, progresi tingkat desa, pedagang tamu, kejadian desa, kecerdasan buatan warga, kepemilikan kasur, kebutuhan warga, siklus waktu, musim, cuaca, ekonomi, serta serialisasi *Dirty-Chunk Saving*). Lapisan ini **dilarang keras** mengimpor PixiJS maupun React.
2. **Lapisan Grafis (`/src/render/`):** Membaca *snapshot* dan status dari lapisan simulasi untuk menggambar sprite, kamera bebas batas, *Viewport Chunk Culling*, *Fog of War* terkunci pada koordinat dunia (`worldContainer`), air sungai beriak dan pembekuan es musim dingin, pencahayaan malam (*Darkness Lightmap*), partikel cuaca dan kerja, pratinjau bangunan (*ghost placement*), animasi gerobak dan lapak pedagang, serta mengekspor potret wajah karakter langsung dari *pixel buffer* in-game sebagai sumber kebenaran tunggal (*Single Source of Truth*).
3. **Lapisan Penyimpanan (`/src/storage/`):** Mengelola database IndexedDB (`saves` dan `timelapse`), kompresi `gzip`, migrasi otomatis satu kali dari `localStorage` lama, serta antrean FIFO bingkai *timelapse*.
4. **Lapisan Audio (`/src/audio/`):** Mendengarkan kejadian suara berkoordinat dari mesin simulasi, menghitung atenuasi jarak terhadap titik fokus kamera, serta menyesuaikan suara lingkungan (*ambient*) berdasarkan kondisi siang/malam dan cuaca.
5. **Lapisan Pengelola State (`/src/store/`):** Store Zustand (`useGameStore.ts`) yang menghubungkan komponen React dengan `SimulationEngine`, `SaveManager`, `SoundEngine`, serta fungsi kontrol kamera dan potret sprite dari `ColonyRenderer`.
6. **Lapisan Antarmuka Pengguna (`/src/ui/`):** Menampilkan *Heads-Up Display* empat sudut yang bersih, ikon SVG *pixel art* (`PixelIcons.tsx`) tanpa emoji sistem operasi, tema UI adaptif empat musim, *Minimap* interaktif berpusat kamera, modal *Peta Dunia Besar (`512×512`)*, serta seluruh panel interaktif di atas kanvas permainan.

---

## 3. Struktur Berkas Proyek dan Penjelasan Teknis Lengkap

### Berkas Konfigurasi, CI/CD, dan Dokumentasi Utama
* `package.json`: Mendefinisikan nama proyek `colony-sim-60x60`, skrip `dev`, `build` (`tsc -b && vite build`), dan `preview`, serta seluruh dependensi produksi (`miniplex`, `pixi.js`, `react`, `react-dom`, `zustand`) dan pengembangan (`@types/react`, `@types/react-dom`, `@vitejs/plugin-react`, `typescript`, `vite`).
* `tsconfig.json`: Mengaktifkan pemeriksaan ketat TypeScript (`strict: true`, `noUnusedLocals: true`, `noUnusedParameters: true`, `noFallthroughCasesInSwitch: true`).
* `vite.config.ts`: Konfigurasi Vite dengan `base: './'`, plugin React, dan `worker: { format: 'es' }` untuk *bundling* Web Worker di GitHub Pages.
* `.gitignore`: Mengabaikan `node_modules/`, `dist/`, `.env`, `.env.local`, `.env.*.local`, `.DS_Store`, `Thumbs.db`, dan berkas log (`*.log`, `npm-debug.log*`, dll.).
* `.github/workflows/deploy.yml`: Alur kerja *GitHub Actions* otomatis (`Deploy Colony Sim 60x60 to GitHub Pages`) yang berjalan setiap kali ada *push* ke cabang `main` atau secara manual melalui `workflow_dispatch`, membangun aplikasi dengan Node.js `20` dan menerbitkannya ke GitHub Pages menggunakan `actions/configure-pages@v5`, `actions/upload-pages-artifact@v3`, dan `actions/deploy-pages@v4`.
* `index.html`: Dokumen HTML utama berjudul `Colony Sim 60×60 — Fase 1` yang memuat `<div id="root"></div>` dan `/src/main.tsx`.
* `RULES.md` dan `ART_BIBLE.md`: Pedoman permanen arsitektur dan standar visual *pixel art* hangat bumi (*warm earthy*), *colored outline*, perspektif tiga perempat atas-bawah, *contact shadow*, *Darkness Lightmap*, aturan `isOccluder`, dan kewajiban `seasonalOverlay`.
* `src/vite-env.d.ts`: Deklarasi tipe Vite untuk mendukung `import.meta.env.DEV`.
* `src/main.tsx`: Titik masuk aplikasi React yang merender `<App />` di dalam `<StrictMode>`.
* `src/index.css`: Lembar gaya terpadu bergaya *pixel art* perkamen dan kayu berlapis tanpa sudut membulat modern (`border-radius: 0`), dilengkapi variabel CSS adaptif untuk empat musim (`SPRING`, `SUMMER`, `AUTUMN`, `WINTER`) dengan transisi `0.6` detik, efek tekan tombol `1px`, *custom pixel checkbox*, *progress bar*, *scrollbar* tipis, bingkai potret, *Minimap* `176×176px`, modal *Peta Dunia Besar*, serta tata letak empat sudut yang responsif.

### Berkas Simulasi (`/src/sim/`)
* `src/sim/types.ts`: Mendefinisikan seluruh konstanta dan tipe data inti:
  * Ukuran dunia dan *chunk*: `CHUNK_SIZE = 16`, `MIN_CHUNK_COORD = -16`, `MAX_CHUNK_COORD = 15`, `GRID_WIDTH = 60`, `GRID_HEIGHT = 60`, `TILE_SIZE = 16`.
  * Tipe bioma dan serialisasi *chunk*: `BiomeType` (`'MEADOW' | 'DEEP_FOREST' | 'HIGHLANDS' | 'RIVERLANDS'`), `SerializedChunk`.
  * Lapisan peta: `TerrainType` (`'grass' | 'stone' | 'water'`), `StructureType` (`'none' | 'floor_wood' | 'wall_wood' | 'door_wood' | 'farmland' | 'road_stone' | 'bridge_wood'`), `ResourceType` (`'none' | 'tree_large' | 'tree_small' | 'ore_deposit' | 'wheat' | 'berry_bush' | 'berry_bush_empty' | 'ancient_ruin'`), dan `PropType` (`'none' | 'bed' | 'crate' | 'fence' | 'torch' | 'flower_pot' | 'oven' | 'smelter' | 'anvil' | 'watchtower'`).
  * `TileCell` dan `BedHoverInfo`: Menyimpan koordinat `x`, `y`, lapisan petak, `bedOwnerId?: string | null` untuk kepemilikan kasur, serta struktur tooltip kasur.
  * Pekerjaan, sifat, dan entitas warga: `JobCategory` (`'build' | 'farm' | 'gather' | 'cook'`), `TaskType`, `ToolMode`, `TaskItem`, `VillagerTaskState` (`'IDLE' | 'MOVING' | 'WORKING' | 'SLEEPING' | 'WARMING'`), `VillagerVariant` (`'hana' | 'budi' | 'eight'`), `VillagerTrait` (`'HARDWORKER' | 'COLD_RESISTANT' | 'FRUGAL' | 'CHEERFUL'`), dan `VillagerEntity`.
  * Ruangan, progresi, pedagang tamu, dan kejadian desa: `RoomType`, `RoomInfo`, `TierRequirement`, `TierStatus`, `MerchantId`, `MerchantPhase`, `MerchantFacing`, `MerchantInfo`, `TradeOffer`, `VillageEventType`, `VillageEvent`.
  * Ekonomi, musim, cuaca, suara, snapshot, dan serialisasi: `Stockpile`, `SeasonType`, `ExtremeWeatherType`, `WeatherType`, `SimSpeed`, `SimSoundEvent`, `SoundPayload`, `SimSnapshot` (termasuk `fogRevision` dan `ruinNotification`), dan `SerializedSimState` (`version: 1 | 2`, `worldSeed`, `dirtyChunks`, `fogChunks`, `fogAllRevealed`).
* `src/sim/ChunkSystem.ts`: Mengelola penyimpanan *chunk* `Map<string, WorldChunk>` (`"cx,cy"`). Menggunakan fungsi *2D Value Noise* murni TypeScript (`valueNoise2D`) berbasis `worldSeed` untuk menghasilkan bioma `MEADOW`, `DEEP_FOREST`, `HIGHLANDS`, dan `RIVERLANDS` (*ridged noise* membentuk sungai dan danau alami), menyebar `berry_bush` di hutan lebat, dan menempatkan `ancient_ruin` langka (`~13%` per *chunk* di luar radius `24` petak dari pusat desa). *Chunk* pusat `(0,0)` hingga `(3,3)` tetap menjaga area desa awal tetap aman dan familiar. Menyediakan `isDirty` per *chunk* serta `getDirtyChunks()` dan `applyDirtyChunks()`.
* `src/sim/FogOfWarSystem.ts`: Menyimpan keterbukaan peta per *chunk* menggunakan `Uint8Array(256)` (`0 = UNEXPLORED`, `1 = EXPLORED`). Menyediakan `revealRadius(centerX, centerY, radius)`, `isExplored(x, y)`, `isWithinExploreRange(x, y, maxDist)` (batas aman ekspedisi hingga `80` petak dari pusat desa atau area terbuka terdekat), `revealAll()`, `exportFog()` (kompresi heksadesimal `64` karakter per *chunk*), dan `importFog()`.
* `src/sim/GridSystem.ts`: Membungkus `ChunkSystem` sambil mempertahankan seluruh API publik (`inBounds`, `getTile`, `getAllTiles`, `setTerrain`, `setStructure`, `setResource`, `setProp`, `setBedOwner`, `getWallMask`, `getFenceMask`, `getRoadMask`, `isWalkable`). Setiap mutasi gameplay otomatis menandai `chunk.isDirty = true`. Tile `'water'` hanya bisa dilewati jika memiliki `structure === 'bridge_wood'`.
* `src/sim/Pathfinding.ts`, `src/sim/pathfinding.worker.ts`, & `src/sim/PathfindingClient.ts`: Mengimplementasikan **A-Star (`findPath`)** empat arah mata angin dengan *Sliding Window Grid* berukuran `64×64` petak (`originX`, `originY`) yang dikirim ke Web Worker. Dilengkapi perhitungan **Intermediate Waypoint** (`findIntermediateWaypoint`) di tepi jendela `64×64` apabila target berada di luar jangkauan satu segmen, sehingga warga dapat berjalan jarak jauh lintas *chunk* secara berantai.
* `src/sim/TaskManager.ts`: Mengelola antrean tugas global (`enqueueTask`, `cancelAtTile`, `claimNearestTask`, `getTask`, `releaseTask`, `removeTask`, `getAllTasks`, `getCount`) termasuk tugas `build_road`, `build_bridge`, `build_watchtower`, `gather_berry`, `explore_ruin`, dan **`EXPLORE`** (kategori `'gather'`).
* `src/sim/RoomSystem.ts`: Algoritma *Flood-Fill* berbasis `Set<string>` (`"x,y"`) dengan batas keamanan **`MAX_ROOM_TILES = 256`** agar tidak pernah melakukan *flood-fill* tak terbatas di dunia terbuka. Mengklasifikasikan ruangan menjadi `BEDROOM`, `KITCHEN`, `STORAGE`, `WORKSHOP`, atau `GENERAL`.
* `src/sim/ProgressionSystem.ts`, `src/sim/MerchantSystem.ts`, `src/sim/EventSystem.ts`, `src/sim/SeasonSystem.ts`, & `src/sim/WeatherSystem.ts`: Mengelola tingkat desa (`1`–`4`), rotasi & perjalanan kendaraan empat pedagang tamu, kejadian desa (*Pengembara Tersesat* dan *Festival Akhir Tahun*), siklus empat musim (`12` hari per musim), serta cuaca normal dan ekstrem langka.
* `src/sim/SimulationEngine.ts`: Mesin simulasi utama berbasis *fixed-timestep* (`100` ms pada `1x`). Menangani AI warga, *Fog of War* awal (`16` petak) dan penjelajahan dinamis (`6` petak tiap `5` *tick*), tugas ekspedisi **`EXPLORE`** (pembukaan ekstra radius `10` petak saat tiba, deteksi penemuan `ancient_ruin`, serta penarikan diri otomatis ke desa jika `warmth < 25` atau `energy < 15`), eksekusi jalur *multi-segment* beserta *Stuck / Unreachable Guard* (`taskPathFailCounts >= 2`), bonus kecepatan jalan batu (`+30%`), pembukaan kabut menara pengintai (`18` petak), bonus pertumbuhan gandum dekat sungai (`+25%` jika berjarak `<= 2` petak dari air), pemanenan & regenerasi semak beri (`3` hari non-musim dingin), penjarahan reruntuhan kuno, kepemilikan kasur permanen, serta *Dirty-Chunk Saving* (`exportState` / `importState`).

### Berkas Grafis (`/src/render/`)
* `src/render/palette.ts`: Menyimpan `PALETTE` utama bernuansa hangat bumi (*warm earthy*), ramp `water` dan `frozenWater`, serta `SEASON_PALETTES` dan `lerpRgbColor`.
* `src/render/artPrimitives.ts`: Menyediakan fungsi pembantu piksel (`createBuffer`, `setPx`, `fillRect`, `fillEllipse`, `fillPolygon`, `applyColoredOutline`, `bufferToTexture`, `drawContactShadow`, `drawBevelBlock`, `drawWoodPlanks`, `drawJaggedRock`, `drawFoliageCluster`, `drawSnowCap`, `drawAutumnLeavesOverlay`).
* `src/render/PixelArtFactory.ts`: Menghasilkan seluruh tekstur sprite piksel satu kali saat inisialisasi (`createColonyTextures`), termasuk:
  * Empat frame animasi warga, dua frame *idle* pedagang tamu, empat frame gerobak berjalan (`48×32px`), dua frame lapak parkir (`56×36px`), dan ekspor potret *close-up* (`16×18px`) sebagai `merchantPortraits` dan `villagerPortraits`.
  * Enam belas varian dinding (`walls`), pagar (`fences`), dan jalan batu (`roads[0..15]`).
  * Tiga frame animasi riak air (`waterFrames`), permukaan es retak (`frozenWater`), jembatan kayu (`bridgeWood`), semak beri (`berryBush` & `berryBushEmpty`), reruntuhan kuno (`ancientRuin` `32×32px`), menara pengintai (`watchtower` `24×40px`), dan **Bendera Eksplorasi (`exploreFlag` `16×24px`, 2 frame animasi berkibar)** yang dirender di atas lapisan kabut.
  * Seluruh *overlay* musiman salju dan daun gugur untuk dinding, pintu, tebing, bijih, gandum, jalan batu, jembatan, semak beri, reruntuhan kuno, menara pengintai, peleburan, paron, gerobak, dan lapak.
* `src/render/CameraController.ts`: Kamera bebas batas *Open World* (`drag-to-pan`, `scroll-to-zoom` `0.5x`–`4x`, `centerOnTile`, dan `getViewportWorldBounds`).
* `src/render/ColonyRenderer.ts`: Mengelola *Viewport Chunk Culling* (hanya membangun & merender *chunk* terlihat ditambah buffer `1` *chunk*, dan memangkas *cache* di atas `64` *chunk*), *Y-sorting*, fitur *Hide Dekat* (`isOccluder`), *Darkness Lightmap* dinamis mengikuti kamera, animasi riak air dan pembekuan es, tepian pantai (*shoreline*), lapisan **Fog of War** berbasis *chunk* yang terkunci sempurna pada koordinat dunia (`worldContainer`), deteksi hover ruangan dan kasur, foto desa PNG, dan bingkai *timelapse* WebP `480×480`.

### Berkas Penyimpanan, Audio, State, dan Antarmuka (`/src/storage/`, `/src/audio/`, `/src/store/`, `/src/ui/`)
* `src/storage/SaveManager.ts`: Pembungkus IndexedDB (`saves` dan `timelapse`) dengan kompresi `gzip`, empat slot simpanan, migrasi `localStorage`, dan FIFO `60` bingkai *timelapse*.
* `src/audio/SoundEngine.ts`: Efek suara prosedural spasial dan generator suara lingkungan (*ambient*) sesuai siang/malam dan cuaca.
* `src/store/useGameStore.ts`: Store Zustand yang menghubungkan simulasi, simpanan, audio, kontrol kamera *Minimap*, notifikasi reruntuhan, dan potret karakter ke React.
* `src/ui/PixelIcons.tsx` & `src/ui/PixelUI.tsx`: Ikon SVG *pixel art* `16×16` (`shapeRendering="crispEdges"`) tanpa emoji OS (termasuk ikon `road`, `bridge`, `watchtower`, dan `explore`), serta komponen primitif UI retro.
* `src/ui/i18n.ts`: Kamus terjemahan lengkap dua bahasa (`id` dan `en`).
* `src/ui/App.tsx`: Menghubungkan `SimulationEngine`, `ColonyRenderer`, `SoundEngine`, `SaveManager`, dan `useGameStore`.
* `src/ui/HudOverlay.tsx`: Tata letak HUD empat sudut adaptif empat musim (`data-season={season}`), kapsul waktu/cuaca, bar empat persediaan utama + *popover* **Gudang Lengkap**, populasi & kebahagiaan + tombol `Tier X`, tombol `Grid`, *Minimap*, rel kiri vertikal, tombol pojok kiri bawah (`Pengaturan`, `?` **Panduan Kontrol**, serta tooltip ruangan dan pemilik kasur), banner peringatan cuaca, notifikasi penemuan reruntuhan kuno maupun peringatan lokasi tidak terjangkau (`hudNotice`), dan mode `Sembunyikan UI`.
* `src/ui/Minimap.tsx`: Komponen *Minimap* `176×176px` (*Camera-Centered Local View* default `96×96` petak) yang menampilkan bioma (*termasuk sungai biru/es*, *titik emas reruntuhan kuno*, dan *titik oranye bendera eksplorasi*), *Fog of War*, bangunan/jalan, warga, pedagang, dan kotak putih kamera; dilengkapi tombol zoom `+`/`-` (`64`, `96`, `128`, `256`, `Full`), tombol ikon **Rumah** (*Center Desa*), tombol **`M`** untuk membuka modal **Peta Dunia Besar (`520×520px`)**, serta tombol `-` untuk melipat minimap.
* `src/ui/BuildPanel.tsx`: Panel kiri **Bangun & Aksi** bertab empat kategori (`Aksi` — termasuk **Eksplorasi** — `Bangun` — termasuk **Jalan Batu**, **Jembatan**, **Menara** — `Perabot`, `Produksi`).
* `src/ui/JobsPanel.tsx`, `src/ui/TradePanel.tsx`, `src/ui/TierPanel.tsx`, `src/ui/SettingsPanel.tsx`, `src/ui/TimelapseModal.tsx`, & `src/ui/DevPanel.tsx` (dengan tombol `Buka Semua Kabut` saat mode pengembangan `F9`).

---

## 4. Daftar Lengkap Bioma, Objek, Entitas, dan Sumber Daya

### A. Bioma Dunia Terbuka (*BiomeType*)
1. **`MEADOW` (Padang Rumput):** Area terbuka hijau zaitun dengan pepohonan jarang dan sesekali singkapan batu kecil.
2. **`DEEP_FOREST` (Hutan Lebat):** Hutan kaya pohon besar dan kecil serta **Semak Beri Liar (`berry_bush`)** sebagai sumber pangan alami.
3. **`HIGHLANDS` (Dataran Tinggi Berbatu):** Dataran tinggi penuh lapisan batu dan deposit bijih oranye untuk penambangan.
4. **`RIVERLANDS` (Lembah Sungai):** Aliran sungai dan danau alami (`terrain = 'water'`) dengan tepian pantai dangkal; menyuburkan pertanian di dekatnya (`+25%` kecepatan kerja ladang dalam radius `2` petak) dan membeku menjadi es pada musim dingin.

### B. Lapisan Tanah Dasar (*TerrainType*)
1. **`grass`:** Permukaan padang rumput yang berubah warna mengikuti empat musim.
2. **`stone`:** Dataran batu tambang dengan dinding tebing tiga perempat dan lapisan salju pada musim dingin.
3. **`water`:** Air sungai/danau dengan animasi tiga frame riak air yang tidak dapat dilalui (`isWalkable = false`) kecuali jika dibangun **Jembatan Kayu (`bridge_wood`)**, serta membeku menjadi permukaan es retak (`frozenWater`) pada musim dingin.

### C. Lapisan Struktur (*StructureType*)
1. **`floor_wood`:** Lantai papan kayu interior (bebas salju dan daun gugur).
2. **`wall_wood`:** Dinding kayu (`2` Kayu) dengan penyambungan otomatis enam belas arah.
3. **`door_wood`:** Pintu kayu (`2` Kayu) yang dapat dilalui warga sekaligus menutup ruangan.
4. **`farmland`:** Tanah garapan ladang tempat gandum ditanam (`+25%` lebih cepat jika berjarak `<= 2` petak dari air).
5. **`road_stone`:** Jalan batu pipih hangat (`1` Bijih) dengan penyambungan otomatis enam belas arah, mempercepat gerak warga **+30%**, dan mendapat taburan salju pada musim dingin.
6. **`bridge_wood`:** Jembatan kayu (`2` Kayu) yang hanya dapat dibangun di atas `water`, membuat sungai dapat diseberangi warga (`isWalkable = true`).

### D. Lapisan Sumber Daya Alam & POI (*ResourceType*)
1. **`tree_large` & `tree_small`:** Menghasilkan `6` dan `3` Kayu; kanopinya bersifat `isOccluder = true`.
2. **`ore_deposit`:** Bongkahan bijih oranye; menghasilkan `3` Bijih tiap kali ditambang.
3. **`wheat`:** Rumpun gandum; menghasilkan `2` Gandum (`+20%` pada Musim Gugur).
4. **`berry_bush` & `berry_bush_empty`:** Semak beri liar di bioma `DEEP_FOREST`. Menghasilkan `+2` Roti instan saat dipanen lalu menjadi kosong dan tumbuh kembali setelah `3` hari permainan (berhenti tumbuh saat `WINTER`).
5. **`ancient_ruin`:** Reruntuhan kuno langka (`32×32px`) berlumut dengan peti harta karun; saat dieksplorasi warga langsung dibongkar dan memberi hadiah acak (`20–35` Koin, `2–3` Batang Besi, atau `1` Alat Besi) disertai notifikasi HUD.

### E. Lapisan Perabotan dan Objek (*PropType* — Semua `isOccluder = false`)
1. **`bed` (Kasur Kayu, `3` Kayu):** Mendukung **Kepemilikan Kasur (`bedOwnerId`)**.
2. **`crate` (`2` Kayu) & `barrel`:** Peti penyimpanan berbilah dan tong bercincin besi.
3. **`fence` (`1` Kayu):** Pagar pembatas enam belas arah.
4. **`torch` (`1` Kayu):** Sumber cahaya hangat malam dan pencair salju di sekitarnya.
5. **`flower_pot` (`1` Kayu):** Pot bunga dekorasi.
6. **`oven` (`2` Kayu, `1` Bijih):** Tungku masak roti dan penghangat ruangan.
7. **`smelter` (`3` Kayu, `3` Bijih — Tingkat 2):** Tungku peleburan bijih menjadi Batang Besi beserta pancaran cahaya bara api.
8. **`anvil` (`2` Kayu, `2` Batang Besi — Tingkat 2):** Paron untuk menempa Alat Besi (`+35%` kecepatan kerja warga).
9. **`watchtower` (`4` Kayu, `2` Bijih):** Menara pengintai kayu (`24×40px`) yang langsung membuka **Fog of War** permanen dalam radius `18` petak di sekitarnya dan menerangi malam melalui lentera puncaknya.

### F. Ruangan, Warga, Sifat (*Trait*), dan Empat Pedagang Tamu
* **Ruangan:** `BEDROOM` (`+30%` energi tidur), `KITCHEN` (`+25%` memasak), `STORAGE` (`+20` kapasitas per peti), `WORKSHOP` (`+25%` peleburan/tempa), dan `GENERAL`.
* **Warga & Sifat:** Warga awal (`Hana`, `Budi`, `8`) dan rekrutan hingga `20` warga pada Tingkat `4`, memiliki sifat `HARDWORKER`, `COLD_RESISTANT`, `FRUGAL`, dan `CHEERFUL`, serta potret *Single Source of Truth* di tabel Pekerjaan.
* **Empat Pedagang Tamu:** `Pak Budi` (Penulis — gerobak buku & keledai), `Mbah Darto` (Pandai Besi — gerobak tungku/paron & lembu), `Bu Rini` (Pedagang Pangan — gerobak tenda pangan & kuda), dan `Ardi` (Pengelana — gerobak kemah & keledai berpelana), lengkap dengan animasi *traveling* 4-frame dan *parked* 2-frame.

---

## 5. Cara Bermain dan Fitur Eksplorasi Dunia Terbuka

1. **Eksplorasi & *Fog of War*:** Area di luar radius awal desa tertutup kabut eksplorasi (`UNEXPLORED`) dan tidak bisa diberi tugas bangun/tebang sebelum dibuka. Pilih alat **Eksplorasi** di tab `Aksi` (gratis, tanpa biaya bahan) lalu klik area berkabut (maksimal `80` petak dari desa atau area terbuka terdekat) untuk menancapkan **Bendera Eksplorasi**; warga akan berjalan ke sana dengan *pathfinding* multi-segmen dan membuka kabut **radius `10` petak**, atau bangun **Menara Pengintai (`watchtower`)** (`4` Kayu, `2` Bijih) untuk membuka radius `18` petak secara instan. Jika wilayah berada di seberang sungai tanpa jembatan, sistem akan membatalkan tugas secara otomatis dan memberi peringatan di HUD.
2. **Navigasi *Minimap* (`176×176px`) & Peta Dunia (`M`):** Klik atau seret pada *Minimap* untuk menggeser kamera ke lokasi mana pun. Gunakan tombol `+` / `-` untuk mengatur zoom (`64` hingga `Full`), tombol ikon **Rumah** untuk kembali ke pusat desa, atau tekan **`M`** untuk membuka **Peta Dunia Besar (`520×520px`)** dan mencari aliran sungai biru (`RIVERLANDS`) serta titik emas reruntuhan kuno (`ancient_ruin`).
3. **Infrastruktur Jalan & Jembatan:** Bangun **Jalan Batu (`1` Bijih)** untuk mempercepat langkah warga **+30%**, dan bangun **Jembatan Kayu (`2` Kayu)** di atas petak air sungai (`water`) agar warga bisa menyeberang ke bioma baru.
4. **Manajemen Desa, Perdagangan & Penyimpanan:** Atur prioritas di panel **Pekerjaan**, naikkan **Tier Desa** (`1`–`4`) untuk membuka peleburan besi dan menaikkan batas populasi, tukar barang saat pedagang tamu berstatus `PARKED` (titik hijau), dan simpan progres ke empat slot IndexedDB (*Dirty-Chunk Saving*) atau tonton perjalanan perkembangan desa melalui **Kilas Balik Desa (Timelapse)**.

---

## 6. Deployment Otomatis ke GitHub Pages

Proyek ini terhubung ke repositori `https://github.com/andiarman/villager` dan situs aktif **`https://andiarman.github.io/villager/`**:
1. Setiap *push* ke cabang `main` memicu alur kerja `.github/workflows/deploy.yml` (`npm ci` → `npm run build` → terbitkan `dist/` ke GitHub Pages).
2. Di mode produksi, `DevPanel` (`F9`) otomatis tersembunyi dan seluruh aset serta Web Worker (`pathfinding.worker`) dimuat melalui jalur relatif `./assets/`.
