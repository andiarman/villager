# Dokumentasi Teknis dan Panduan Lengkap Proyek: Colony Simulation 60×60

Dokumen ini menjelaskan secara menyeluruh seluruh aspek arsitektur perangkat lunak, struktur berkas, daftar objek, mekanika simulasi, sistem kecerdasan buatan, sistem ruangan, progresi tingkat desa, perdagangan dan transportasi pedagang tamu, sistem penyimpanan modern, sistem grafis, sistem audio spasial, antarmuka pengguna adaptif empat musim, konfigurasi *deployment*, serta panduan lengkap cara bermain untuk proyek **Colony Simulation 60×60**.

---

## 1. Gambaran Umum Proyek dan Tumpukan Teknologi

**Colony Simulation 60×60** adalah permainan simulasi koloni desa dua dimensi (*2D Top-Down Pixel Art Colony & Village Simulation*) berbasis web yang berjalan langsung di peramban (*browser*). Pemain mengelola sebuah desa berukuran `60×60` petak (*tile*), mengatur prioritas dan penugasan warga desa yang bergerak secara otonom, membangun ruangan tertutup beserta perabotan dan bengkel produksi besi, mengelola pertanian, melakukan barter dengan empat pedagang tamu yang datang dan pergi menggunakan kendaraan masing-masing, serta bertahan melewati siklus siang-malam, empat musim, dan cuaca ekstrem langka.

### Tumpukan Teknologi (*Technology Stack*)
1. **Bahasa Pemrograman:** TypeScript versi `5.7.2` dengan mode pemeriksaan ketat (*strict mode* tanpa tipe `any`, `noUnusedLocals`, `noUnusedParameters`, dan `noFallthroughCasesInSwitch` pada `tsconfig.json`).
2. **Alat Pengembang dan *Bundler*:** Vite versi `6.1.0` dengan plugin `@vitejs/plugin-react` versi `4.3.4`, dikonfigurasi menggunakan `base: './'` dan format Web Worker ES Module (`worker: { format: 'es' }`) agar berjalan lancar di GitHub Pages.
3. **Mesin Grafis (*Rendering Engine*):** PixiJS versi `8.9.0` (mendukung WebGPU secara utama dengan cadangan otomatis ke WebGL2, menggunakan `TextureStyle.defaultOptions.scaleMode = 'nearest'` dan pembulatan koordinat piksel agar seluruh *pixel art* tetap tajam).
4. **Arsitektur Entitas (*Entity Component System*):** Miniplex versi `2.0.0` (`World<VillagerEntity>`) untuk mengelola entitas warga beserta seluruh komponen status, kebutuhan, sifat (*trait*), dan keahliannya.
5. **Pencarian Jalur (*Pathfinding*) Asinkron:** Algoritma *A-Star* yang berjalan di dalam *Dedicated Web Worker* (`pathfinding.worker.ts`) menggunakan *buffer* biner `Uint8Array` berukuran `3600` byte, dilengkapi *fallback* sinkron otomatis apabila peramban tidak mendukung Web Worker.
6. **Penyimpanan Lokal Berkompresi:** IndexedDB *native* (`colony_sim_60x60_db`) dengan kompresi `CompressionStream('gzip')` dan `DecompressionStream('gzip')` (cadangan string JSON biasa apabila tidak didukung), mendukung empat slot simpanan (`autosave`, `slot_1`, `slot_2`, `slot_3`), ekspor/impor berkas JSON, serta penyimpanan hingga `60` bingkai *timelapse* harian berformat `image/webp`.
7. **Antarmuka Pengguna (*User Interface Overlay*):** React versi `19.0.0` dan React DOM versi `19.0.0`, dikombinasikan dengan Zustand versi `5.0.0` sebagai pengelola *state* antarmuka.
8. **Sistem Suara Prosedural & Spasial:** Web Audio API bawaan peramban yang menghasilkan efek suara retro dengan atenuasi jarak dan *zoom* kamera, ditambah generator suara lingkungan (*ambient*) prosedural tanpa memerlukan berkas audio eksternal.

---

## 2. Arsitektur Proyek dan Aturan Pemisahan Mutlak

Proyek ini mematuhi aturan arsitektur ketat pada berkas `RULES.md` serta standar seni permanen pada berkas `ART_BIBLE.md`:

1. **Lapisan Simulasi (`/src/sim/`):** Berisi seratus persen logika permainan murni (grid peta, pencarian jalur A-Star Web Worker, antrean tugas, deteksi ruangan, progresi tingkat desa, pedagang tamu, kejadian desa, kecerdasan buatan warga, kepemilikan kasur, kebutuhan warga, siklus waktu, musim, cuaca, ekonomi, serta serialisasi penyimpanan). Lapisan ini **dilarang keras** mengimpor PixiJS maupun React.
2. **Lapisan Grafis (`/src/render/`):** Membaca *snapshot* dan status dari lapisan simulasi untuk menggambar sprite, kamera, pencahayaan malam (*Darkness Lightmap*), partikel cuaca dan kerja, pratinjau bangunan (*ghost placement*), animasi gerobak dan lapak pedagang, serta mengekspor potret wajah karakter langsung dari *pixel buffer* in-game sebagai sumber kebenaran tunggal (*Single Source of Truth*).
3. **Lapisan Penyimpanan (`/src/storage/`):** Mengelola database IndexedDB (`saves` dan `timelapse`), kompresi `gzip`, migrasi otomatis satu kali dari `localStorage` lama, serta antrean FIFO bingkai *timelapse*.
4. **Lapisan Audio (`/src/audio/`):** Mendengarkan kejadian suara berkoordinat dari mesin simulasi, menghitung atenuasi jarak terhadap titik fokus kamera, serta menyesuaikan suara lingkungan (*ambient*) berdasarkan kondisi siang/malam dan cuaca.
5. **Lapisan Pengelola State (`/src/store/`):** Store Zustand (`useGameStore.ts`) yang menghubungkan komponen React dengan `SimulationEngine`, `SaveManager`, `SoundEngine`, dan potret sprite dari `ColonyRenderer`.
6. **Lapisan Antarmuka Pengguna (`/src/ui/`):** Menampilkan *Heads-Up Display* empat sudut yang bersih, ikon SVG *pixel art* (`PixelIcons.tsx`) tanpa emoji sistem operasi, tema UI adaptif empat musim, serta seluruh panel interaktif di atas kanvas permainan.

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
* `src/index.css`: Lembar gaya terpadu bergaya *pixel art* perkamen dan kayu berlapis tanpa sudut membulat modern (`border-radius: 0`), dilengkapi variabel CSS adaptif untuk empat musim (`SPRING`, `SUMMER`, `AUTUMN`, `WINTER`) dengan transisi `0.6` detik, efek tekan tombol `1px`, *custom pixel checkbox*, *progress bar*, *scrollbar* tipis, bingkai potret, serta tata letak empat sudut yang responsif.

### Berkas Simulasi (`/src/sim/`)
* `src/sim/types.ts`: Mendefinisikan seluruh konstanta dan tipe data inti:
  * Ukuran dunia: `GRID_WIDTH = 60`, `GRID_HEIGHT = 60`, `TILE_SIZE = 16`.
  * Lapisan peta: `TerrainType` (`'grass' | 'stone'`), `StructureType` (`'none' | 'floor_wood' | 'wall_wood' | 'door_wood' | 'farmland'`), `ResourceType` (`'none' | 'tree_large' | 'tree_small' | 'ore_deposit' | 'wheat'`), dan `PropType` (`'none' | 'bed' | 'crate' | 'fence' | 'torch' | 'flower_pot' | 'oven' | 'smelter' | 'anvil'`).
  * `TileCell`: Menyimpan koordinat `x`, `y`, `terrain`, `structure`, `resource`, `prop`, dan `bedOwnerId?: string | null` untuk kepemilikan kasur.
  * `BedHoverInfo`: Struktur data untuk tooltip saat kursor diarahkan ke petak kasur (`x`, `y`, `ownerId`, `ownerName`).
  * Pekerjaan, sifat, dan entitas warga: `JobCategory` (`'build' | 'farm' | 'gather' | 'cook'`), `TaskType`, `ToolMode`, `TaskItem`, `VillagerTaskState` (`'IDLE' | 'MOVING' | 'WORKING' | 'SLEEPING' | 'WARMING'`), `VillagerVariant` (`'hana' | 'budi' | 'eight'`), `VillagerTrait` (`'HARDWORKER' | 'COLD_RESISTANT' | 'FRUGAL' | 'CHEERFUL'`), dan `VillagerEntity` (termasuk `warmth`, `hasIronTool`, `trait`, `chattingUntilTick`, `socialCooldownUntilTick`, `warmTarget`, dan `isWaitingPath`).
  * Ruangan dan progresi: `RoomType` (`'BEDROOM' | 'KITCHEN' | 'STORAGE' | 'WORKSHOP' | 'GENERAL'`), `RoomInfo`, `TierRequirement`, `TierStatus`.
  * Pedagang dan kejadian desa: `MerchantId` (`'pak_budi' | 'mbah_darto' | 'bu_rini' | 'ardi'`), `MerchantPhase` (`'ARRIVING' | 'PARKED' | 'DEPARTING'`), `MerchantFacing` (`'left' | 'right'`), `MerchantInfo`, `TradeOffer`, `VillageEventType` (`'LOST_WANDERER' | 'YEAR_END_FESTIVAL'`), dan `VillageEvent`.
  * Ekonomi, musim, cuaca, suara, dan serialisasi: `Stockpile` (`wood`, `ore`, `wheat`, `bread`, `coins`, `ironIngot`, `ironTool`), `SeasonType`, `ExtremeWeatherType`, `WeatherType`, `SimSpeed`, `SimSoundEvent`, `SoundPayload`, `SimSnapshot`, dan `SerializedSimState`.
* `src/sim/GridSystem.ts`: Mengelola peta `60×60` (`3.600` petak `TileCell`). Menyediakan fungsi `inBounds`, `getTile`, `getAllTiles`, `setTerrain`, `setStructure`, `setResource`, `setProp` (otomatis membersihkan `bedOwnerId` jika kasur dibongkar), `setBedOwner`, `getWallMask` (perhitungan *bitmask* empat arah yang menganggap `wall_wood` dan `door_wood` terhubung), `getFenceMask`, `isWalkable` (pintu kayu `door_wood` dapat dilewati), dan generator peta awal deterministik (`generateInitialMap`) dengan *seed* `2026`.
* `src/sim/Pathfinding.ts` & `src/sim/pathfinding.worker.ts` & `src/sim/PathfindingClient.ts`: Mengimplementasikan algoritma **A-Star (`findPath`)** empat arah mata angin dengan batas iterasi `2400`. `PathfindingClient` menyinkronkan peta keterlewatan (*walkability grid* `Uint8Array` `3600` byte) ke Web Worker hanya ketika `gridRevision` berubah, menggunakan `requestId` agar antrean asinkron tidak tertukar, dan menyediakan cadangan sinkron otomatis.
* `src/sim/TaskManager.ts`: Mengelola antrean tugas global (`enqueueTask`, `cancelAtTile`, `claimNearestTask`, `getTask`, `releaseTask`, `removeTask`, `getAllTasks`, `getCount`) lengkap dengan mekanisme reservasi tugas (`assignedTo`).
* `src/sim/RoomSystem.ts`: Mengimplementasikan algoritma *Flood-Fill* ringan yang dijalankan ulang hanya saat struktur atau perabotan berubah (`recompute`). Mendeteksi area lantai tertutup penuh oleh `wall_wood` dan `door_wood` serta mengklasifikasikannya secara otomatis menjadi `BEDROOM`, `KITCHEN`, `STORAGE`, `WORKSHOP`, atau `GENERAL`.
* `src/sim/ProgressionSystem.ts`: Mengelola sistem tingkat desa (`villageTier` `1` sampai `4`), menentukan batas maksimal warga (`5`, `9`, `14`, `20`), mengevaluasi daftar syarat naik tingkat (`evaluateTierStatus`), serta membuka resep produksi besi pada Tingkat `2` dan bonus barter `+15%` pada Tingkat `3`.
* `src/sim/MerchantSystem.ts`: Mengelola rotasi empat pedagang tamu (`pak_budi`, `mbah_darto`, `bu_rini`, `ardi`), profil beserta penawaran barter masing-masing, titik parkir desa (`MERCHANT_PARKING_TILE = { x: 36, y: 34 }`), serta fase pergerakan kendaraan (`ARRIVING` dari tepi timur peta `x = 59.2` menuju titik parkir, `PARKED` di area parkir desa, dan `DEPARTING` kembali ke tepi peta sebelum berganti pedagang berikutnya).
* `src/sim/EventSystem.ts`: Mengelola kejadian desa ringan **Pengembara Tersesat** (`LOST_WANDERER`) dan **Festival Akhir Tahun** (`YEAR_END_FESTIVAL`) setiap hari ke-12 musim dingin.
* `src/sim/SeasonSystem.ts` & `src/sim/WeatherSystem.ts`: Mengelola siklus empat musim (`12` hari per musim, `48` hari per tahun), masa transisi halus dua hari terakhir musim, panjang siang-malam musiman, efek pertumbuhan tanaman, cuaca harian, dan cuaca ekstrem langka (`HEAVY_STORM`, `HEATWAVE`, `GALE`, `BLIZZARD`) dengan masa tenang enam hari pertama, peluang delapan persen per hari, jeda wajib sepuluh hari, dan peringatan empat jam sebelumnya.
* `src/sim/SimulationEngine.ts`: Mesin simulasi utama berbasis *fixed-timestep* (`FIXED_TICK_MS = 100` ms pada `1x`). Menangani seluruh siklus AI warga (mencari tugas, menebang, menambang, memanen, membangun, melebur besi, menempa alat, memasak roti, mencari kehangatan saat `warmth < 30`, obrolan sosial antarwarga yang berdekatan, sistem klaim kepemilikan kasur permanen saat tidur, rekrutmen warga baru sesuai batas `villageTier`), rotasi dan pergerakan pedagang tamu, penyimpanan/pemuatan seluruh state (`exportState` dan `importState`), serta pemanggilan `destroy()` untuk membersihkan Web Worker.

### Berkas Grafis (`/src/render/`)
* `src/render/palette.ts`: Menyimpan `PALETTE` utama bernuansa hangat bumi (*warm earthy*) dengan tingkatan `highlight`, `midtone`, `shadow`, dan `outline`, serta `SEASON_PALETTES` dan `lerpRgbColor`.
* `src/render/artPrimitives.ts`: Menyediakan fungsi pembantu piksel: `createBuffer`, `setPx`, `fillRect`, `fillEllipse`, `fillPolygon`, `applyColoredOutline`, `bufferToTexture`, `drawContactShadow`, `drawBevelBlock`, `drawWoodPlanks`, `drawJaggedRock`, `drawFoliageCluster`, `drawSnowCap`, dan `drawAutumnLeavesOverlay`.
* `src/render/PixelArtFactory.ts`: Menghasilkan seluruh tekstur sprite piksel satu kali saat inisialisasi (`createColonyTextures`), termasuk:
  * Empat frame animasi berjalan untuk warga (`hana`, `budi`, `eight`).
  * Dua frame animasi *idle* untuk masing-masing pedagang tamu (`pak_budi`, `mbah_darto`, `bu_rini`, `ardi`).
  * Empat frame animasi kendaraan berjalan (`merchantCarts` `48×32` piksel) dengan putaran jari-jari roda, langkah hewan, *bobbing* `1px`, dan tali kekang.
  * Dua frame animasi lapak parkir (`merchantStalls` `56×36` piksel) dengan gerakan telinga/kepala hewan dan nyala lentera/bara api.
  * Ekspor potret *close-up* (`16×18` piksel bagian atas sprite asli) ke format `data:image/png` (`merchantPortraits` dan `villagerPortraits`) sebagai sumber kebenaran tunggal UI.
  * Enam belas varian dinding terhubung, enam belas varian pagar terhubung, pintu kayu (`doorWood`), tungku masak (`oven`), peleburan (`smelter`), paron besi (`anvil`), serta seluruh *overlay* musiman (`snowCapWall`, `snowCapDoor`, `snowCapCliff`, `snowCapOre`, `snowCapProp`, `snowCapSmelter`, `snowCapAnvil`, `snowCapWheat`, `snowCapCart`, `snowCapStall`, `autumnLeavesWall`, `autumnLeavesGround`, `autumnLeavesStall`).
* `src/render/CameraController.ts`: Mengatur kamera kanvas dengan fitur *drag-to-pan*, *scroll-to-zoom* (`0.5x` hingga `4x`), dan `centerOnTile`.
* `src/render/ColonyRenderer.ts`: Mengatur seluruh lapisan rendering PixiJS versi 8, *Y-sorting*, fitur *Hide Dekat* khusus untuk `isOccluder = true` (daun pohon/atap, tidak pernah memudarkan furnitur atau gerobak/lapak pedagang), *Darkness Lightmap* malam dengan pancaran hangat pada obor, tungku, peleburan, dan lentera/bara pedagang tamu, partikel kerja, partikel debu roda gerobak, partikel napas warga saat musim dingin, partikel cuaca dengan *pooling* `120` item, deteksi hover ruangan dan kasur, pengambilan foto PNG (`captureVillagePhoto`), pengambilan bingkai *timelapse* WebP `480×480` (`captureTimelapseFrame`), serta koordinat fokus kamera (`getCameraFocus`) untuk audio spasial.

### Berkas Penyimpanan, Audio, State, dan Antarmuka (`/src/storage/`, `/src/audio/`, `/src/store/`, `/src/ui/`)
* `src/storage/SaveManager.ts`: Pembungkus IndexedDB *native* (`colony_sim_60x60_db`, object store `saves` dan `timelapse`), mendukung kompresi `gzip`, empat slot (`autosave`, `slot_1`, `slot_2`, `slot_3`), migrasi otomatis `localStorage`, dan penyimpanan FIFO `60` bingkai *timelapse*.
* `src/audio/SoundEngine.ts`: Penghasil efek suara prosedural (`chop`, `mine`, `build`, `cook`, `coin`, `recruit`, `tier_up`) dengan atenuasi jarak dan zoom kamera, generator suara lingkungan (*ambient* angin siang, jangkrik malam, hujan/badai/blizzard), serta kontrol volume terpisah untuk `SFX` dan `Ambient`.
* `src/store/useGameStore.ts`: Store Zustand yang menampung seluruh snapshot simulasi, potret karakter (`merchantPortraits`, `villagerPortraits`), metadata empat slot simpanan, kontrol volume SFX dan Ambient, status hover ruangan dan kasur, serta perintah aksi ke simulasi.
* `src/ui/PixelIcons.tsx` & `src/ui/PixelUI.tsx`: Kumpulan ikon SVG *pixel art* 16×16 (`shapeRendering="crispEdges"`) berbasis `PALETTE` tanpa emoji sistem operasi, serta komponen primitif `PixelPanel`, `PixelButton`, `PixelCheckbox`, dan `PixelProgressBar`.
* `src/ui/i18n.ts`: Kamus terjemahan lengkap dua bahasa (`id` dan `en`) untuk seluruh HUD, panel, tooltip kasur, sifat warga, syarat tingkat desa, rotasi pedagang, kejadian desa, slot simpanan, dan *timelapse*.
* `src/ui/App.tsx`: Menghubungkan `SimulationEngine`, `ColonyRenderer`, `SoundEngine`, `SaveManager` (auto-save dan perekaman bingkai *timelapse* harian), serta `useGameStore`.
* `src/ui/HudOverlay.tsx`: Tata letak HUD empat sudut yang bersih dengan atribut `data-season={season}`, kapsul waktu dan cuaca ringkas, bar empat persediaan utama dengan *popover* **Gudang Lengkap**, kartu populasi dan kebahagiaan beserta tombol `Tier X`, tombol `Grid`, rel kiri vertikal (`Bangun`, `Pekerjaan` dengan lencana jumlah tugas, `Berdagang` dengan titik status parkir pedagang), tombol pojok kiri bawah (`Pengaturan`, `?` **Panduan Kontrol**, serta tooltip ruangan dan pemilik kasur), banner cuaca/kejadian desa di tengah atas, serta mode `Sembunyikan UI`.
* `src/ui/BuildPanel.tsx`: Panel kiri **Bangun & Aksi** bertab empat kategori (`Aksi`, `Bangun`, `Perabot`, `Produksi`) dengan ikon pixel, biaya bahan (merah jika stok kurang), status gembok `Tier 2`, dan tombol resep cepat (`Masak Roti`, `Lebur Besi`, `Tempa Alat`).
* `src/ui/JobsPanel.tsx`: Panel kanan **Pekerjaan** menampilkan avatar warga dari sprite asli (`30×30px`), nama, ikon `Alat Besi`, lencana `Trait`, *custom pixel checkbox*, dan tingkat keahlian (`Tkt. X`).
* `src/ui/TradePanel.tsx`: Panel kanan **Berdagang** menampilkan potret pedagang aktif dari sprite asli (`52×52px`), nama dan profesi, timer rotasi atau status perjalanan, dan daftar penawaran barter berikon.
* `src/ui/TierPanel.tsx`: Panel kanan **Tier Desa** menampilkan kapasitas maksimal warga, daftar syarat naik tingkat dengan ikon centang/silang, dan tombol `Naik Tier`.
* `src/ui/SettingsPanel.tsx`: Panel kanan **Pengaturan** bertab tiga bagian (`Umum`, `Simpanan`, `Desa`) untuk pengaturan audio/SFX/Ambient, Bahasa, `Hide Dekat`, empat slot IndexedDB, Ekspor/Impor JSON, `Foto Desa (PNG)`, `Kilas Balik Desa`, dan `Sembunyikan UI`.
* `src/ui/TimelapseModal.tsx`: Modal pemutar **Kilas Balik Desa** yang memutar bingkai *timelapse* harian dari IndexedDB pada kecepatan sekitar `6.7` FPS lengkap dengan tombol `Putar`/`Jeda` dan label hari.
* `src/ui/DevPanel.tsx`: Panel pengembang **DEV Visual Inspector** (aktif hanya pada mode pengembangan `import.meta.env.DEV`, dibuka via `F9`) untuk menguji empat musim, slider transisi musim, cuaca, dan jam.

---

## 4. Daftar Lengkap Seluruh Objek, Entitas, dan Sumber Daya

### A. Lapisan Tanah Dasar (*Terrain*)
1. **`grass` (Tanah Rumput):** Permukaan padang rumput berwarna hijau zaitun lembut dengan bercak halus, helai rumput, dan bunga kecil; berubah warna mengikuti empat musim.
2. **`stone` (Dataran Batu Tambang):** Dataran batu abu-abu hangat tempat deposit bijih berada, dilengkapi dinding tebing perspektif tiga perempat di tepi bawahnya dan lapisan salju pada musim dingin.

### B. Lapisan Struktur (*Structure*)
1. **`floor_wood` (Lantai Papan Kayu):** Lantai interior rumah dari susunan papan kayu hangat; tidak pernah terkena salju atau daun gugur musiman.
2. **`wall_wood` (Dinding Kayu):** Dinding kayu berketebalan tiga perempat atas-bawah dengan penyambungan otomatis enam belas arah (*auto-tiling*) dan biaya bangun `2` Kayu.
3. **`door_wood` (Pintu Kayu):** Pintu kayu berengsel besi (`2` Kayu) yang dapat dilalui warga (`isWalkable = true`) sekaligus menutup ruangan secara penuh untuk deteksi ruangan.
4. **`farmland` (Tanah Garapan Ladang):** Hamparan tanah garapan cokelat dengan alur cangkul dan tepian organik tempat gandum ditanam.

### C. Lapisan Sumber Daya Alam (*Resource*)
1. **`tree_large` (Pohon Besar):** Pohon kanopi ganda dengan akar lebar dan bayangan tanah; menghasilkan `6` Kayu saat ditebang. Daun kanopinya bersifat `isOccluder = true` sehingga memudar saat warga berada di belakangnya.
2. **`tree_small` (Pohon Kecil):** Pohon muda berkanopi lebih kecil; menghasilkan `3` Kayu saat ditebang. Daun kanopinya juga bersifat `isOccluder = true`.
3. **`ore_deposit` (Deposit Bijih Oranye):** Tumpukan kristal dan bongkahan batu bijih oranye bersudut tajam di atas dataran batu; menghasilkan `3` Bijih setiap kali ditambang.
4. **`wheat` (Tanaman Gandum):** Rumpun gandum yang tumbuh melalui tahap `0` hingga `3` (tunas hijau hingga kuning keemasan siap panen). Menghasilkan `2` Gandum saat dipanen (ditambah bonus `20%` pada Musim Gugur).

### D. Lapisan Perabotan dan Objek (*Prop* — Semua `isOccluder = false`)
1. **`bed` (Kasur Kayu):** Rangka kayu dengan bantal dan selimut hangat (`3` Kayu). Mendukung sistem **Kepemilikan Kasur (`bedOwnerId`)**: diklaim otomatis oleh warga saat pertama kali tidur di kasur kosong dan tidak dapat dipakai warga lain.
2. **`crate` (Peti Kayu Berbilah):** Peti penyimpanan kayu (`2` Kayu). Menambah kapasitas gudang jika minimal `3` peti berada dalam ruangan `STORAGE`.
3. **`barrel` (Tong Kayu Bercincin Besi):** Properti dekoratif penyimpanan di dalam ruangan awal.
4. **`fence` (Pagar Kayu):** Pagar pembatas (`1` Kayu) dengan enam belas variasi sambungan otomatis empat arah.
5. **`torch` (Obor):** Sumber cahaya malam dan kehangatan luar/dalam ruangan (`1` Kayu); memancarkan cahaya hangat pada *Darkness Lightmap* dan mencairkan salju di sekitarnya saat musim dingin.
6. **`flower_pot` (Pot Bunga):** Pot dekorasi terakota berisi tanaman hias (`1` Kayu).
7. **`oven` (Tungku Masak Batu):** Tungku untuk memasak roti (`2` Kayu, `1` Bijih) dan menjadi sumber cahaya serta penghangat utama saat musim dingin.
8. **`smelter` (Tungku Peleburan Besi — Terbuka di Tingkat 2):** Tungku batu berjerobong besi (`3` Kayu, `3` Bijih) untuk melebur `2` Bijih + `1` Kayu menjadi `1` Batang Besi; terdaftar sebagai sumber cahaya hangat pada *Darkness Lightmap*.
9. **`anvil` (Paron Besi — Terbuka di Tingkat 2):** Paron besi gelap di atas batang kayu (`2` Kayu, `2` Batang Besi) untuk menempa `2` Batang Besi + `1` Kayu menjadi `1` Alat Besi.

### E. Jenis Ruangan (*RoomType*)
1. **`BEDROOM` (Kamar Tidur):** Ruangan tertutup dengan minimal `1` kasur (`+30%` kecepatan pemulihan energi saat tidur).
2. **`KITCHEN` (Dapur):** Ruangan tertutup dengan minimal `1` tungku masak (`+25%` kecepatan memasak roti).
3. **`STORAGE` (Gudang):** Ruangan tertutup dengan minimal `3` peti (`+20` kapasitas gudang per peti).
4. **`WORKSHOP` (Bengkel):** Ruangan tertutup dengan minimal `1` peleburan atau paron (`+25%` kecepatan melebur besi dan menempa alat).
5. **`GENERAL` (Ruangan Umum):** Ruangan tertutup tanpa fungsi khusus yang tetap melindungi warga dari hujan dan dingin.

### F. Entitas Warga dan Sifat (*Trait*)
Warga awal terdiri dari **Hana**, **Budi**, dan **8**, dan desa dapat merekrut warga baru (**Sari**, **Joko**, **Dewi**, **Raka**, **Lina**, **Tono**) hingga batas maksimal sesuai Tingkat Desa (`5` / `9` / `14` / `20` warga). Setiap warga memiliki tingkat keahlian pada empat bidang (`Membangun`, `Pertanian`, `Mengumpulkan`, `Memasak`), pengukur `hunger`, `energy`, `warmth`, status kepemilikan alat besi (`hasIronTool`, memberi bonus kecepatan kerja `+35%`), serta satu sifat permanen:
* **`HARDWORKER` (Pekerja Keras):** Kecepatan kerja `+15%`, energi turun `10%` lebih cepat.
* **`COLD_RESISTANT` (Tahan Dingin):** Penurunan kehangatan saat musim dingin atau badai salju berkurang `50%`.
* **`FRUGAL` (Hemat):** Penurunan rasa lapar `25%` lebih lambat.
* **`CHEERFUL` (Ceria):** Memberikan bonus kebahagiaan tambahan (`+4`) saat mengobrol dengan warga lain.

### G. Empat Pedagang Tamu dan Kendaraannya
1. **Pak Budi (`pak_budi` — Penulis):** Berjubah hijau, rambut/janggut putih, memegang buku. Mengendarai gerobak kanvas krem berlentera yang ditarik keledai abu-abu; saat parkir membuka rak buku warna-warni, meja pajang buku, dan keledai duduk di samping jerami. Menjual **Buku Pelatihan** (`15` Koin untuk menaikkan `+1` keahlian acak seluruh warga).
2. **Mbah Darto (`mbah_darto` — Pandai Besi):** Bercapron kulit gelap dan membawa palu. Mengendarai gerobak kayu bermuatan tungku mini dan paron yang ditarik lembu cokelat bertanduk; saat parkir membuka lapak pandai besi dengan bara api menyala, paron di luar, peti batang besi, dan lembu duduk. Membeli bijih dengan harga tinggi serta menjual Batang Besi dan Alat Besi.
3. **Bu Rini (`bu_rini` — Pedagang Pangan):** Berkerudung merah bata, celemek krem, dan keranjang. Mengendarai gerobak berkanopi bermuatan karung gandum dan keranjang roti yang ditarik kuda cokelat; saat parkir membuka tenda bergaris krem-merah bata dan kuda yang makan dari karung gandum. Menjual dan membeli gandum serta roti dalam jumlah besar.
4. **Ardi (`ardi` — Pengelana):** Bertopi rimba, ransel, dan jubah cokelat-biru. Mengendarai gerobak kayu berisi peti, gulungan tenda, dan lentera yang ditarik keledai berpelana; saat parkir memasang tenda kemah biru, karpet kecil, dan peti kayu/bijih. Memberikan barter koin tinggi untuk Alat Besi serta menjual paket Kayu dan Bijih.

---

## 5. Cara Bermain dan Panduan Fitur Lengkap

1. **Kontrol Kamera & Pemilihan Tugas Cepat:**
   * **Geser Kamera:** Klik dan tahan di area peta lalu seret (*drag*), atau gunakan klik kanan/tengah saat mode bangun aktif.
   * **Perbesar/Perkecil:** Putar roda *mouse* (*scroll*) antara `0.5x` hingga `4x`.
   * **Penugasan Langsung:** Pada mode kamera normal, klik langsung pohon untuk menebang, batu bijih untuk menambang, atau gandum siap panen untuk memanen.
2. **Kontrol Waktu & Cuaca (Pojok Kiri Atas):**
   * Gunakan tombol `Pause (0x)`, `Normal (1x)`, dan `Cepat (2x)` untuk mengatur kecepatan simulasi.
   * Perhatikan kapsul waktu (`Th.X • Musim Hari/12`) beserta ikon siang/malam dan cuaca. Sebelum cuaca ekstrem tiba, banner peringatan akan muncul di bagian tengah atas agar pemain dapat bersiap.
3. **Mengelola Persediaan & Gudang (Tengah Atas):**
   * Empat sumber daya utama (`Kayu`, `Bijih`, `Roti`, `Koin`) tampil ringkas di atas; klik tombol panah `▾` untuk membuka **Gudang Lengkap** (`Gandum`, `Batang Besi`, `Alat Besi`, `Tugas`, dan `Kapasitas`).
4. **Populasi, Kebahagiaan, Tingkat Desa & Grid (Pojok Kanan Atas):**
   * Klik tombol `Tier X` untuk melihat daftar syarat naik tingkat dan meningkatkan kapasitas maksimal warga serta membuka produksi besi di Tingkat `2`.
   * Klik tombol kotak `Grid` untuk menampilkan atau menyembunyikan garis petak `60×60`.
5. **Rel Kiri (*Vertical Dock*):**
   * **Bangun & Aksi:** Terbagi dalam empat tab (`Aksi`, `Bangun`, `Perabot`, `Produksi`). Pilih alat atau bangunan lalu klik/seret di peta, atau klik resep cepat seperti `Masak Roti`, `Lebur Besi`, dan `Tempa Alat`.
   * **Pekerjaan:** Mengatur centang prioritas kerja dan memantau tingkat keahlian, sifat (*trait*), serta kepemilikan Alat Besi setiap warga. Lencana angka merah di sudut tombol menunjukkan jumlah tugas aktif di antrean.
   * **Berdagang:** Melakukan barter dengan pedagang tamu yang sedang parkir (titik hijau berarti pedagang sedang `PARKED` dan siap bertransaksi; titik abu-abu berarti pedagang sedang dalam perjalanan).
6. **Kepemilikan Kasur & Tooltip (Pojok Kiri Bawah):**
   * Arahkan kursor ke dalam ruangan untuk melihat jenis ruangan dan bonusnya, atau arahkan kursor ke petak kasur untuk melihat `"Kasur milik [Nama Warga]"` atau `"Kasur Kosong (Belum ada pemilik)"`.
   * Klik tombol **Pengaturan** untuk mengatur volume `SFX` dan `Ambient`, Bahasa (`ID`/`EN`), toggle `Hide Dekat`, mengelola empat slot simpanan IndexedDB, ekspor/impor file save, mengambil **Foto Desa (PNG)**, memutar **Kilas Balik Desa (Timelapse)**, atau masuk ke mode **Sembunyikan UI**. Klik tombol `?` di sebelahnya untuk membuka **Panduan Kontrol** singkat kapan saja.

---

## 6. Deployment Otomatis ke GitHub Pages

Proyek ini telah dikonfigurasi dan terhubung ke repositori `https://github.com/andiarman/villager` serta situs aktif **`https://andiarman.github.io/villager/`**:
1. Setiap *push* ke branch `main` secara otomatis menjalankan alur kerja `.github/workflows/deploy.yml` (`npm ci` → `npm run build` → unggah `dist/` → terbitkan ke GitHub Pages).
2. Di mode produksi (`npm run build` / `npm run preview`), `DevPanel` (`F9`) otomatis disembunyikan dan seluruh aset serta Web Worker (`pathfinding.worker`) dimuat melalui path relatif `./assets/`.
