# Dokumentasi Teknis dan Panduan Lengkap Proyek: Colony Simulation 60×60

Dokumen ini menjelaskan secara menyeluruh seluruh aspek arsitektur perangkat lunak, struktur berkas, daftar objek, mekanika simulasi, sistem rendering grafis, sistem audio, antarmuka pengguna, serta panduan cara bermain untuk proyek **Colony Simulation 60×60**.

---

## 1. Gambaran Umum Proyek dan Teknologi yang Digunakan

**Colony Simulation 60×60** adalah permainan simulasi koloni desa dua dimensi (*2D Top-Down Pixel Art Colony & Village Simulation*) berbasis web yang berjalan di peramban (*browser*). Pemain mengelola sebuah desa berukuran `60×60` petak (*tile*), menugaskan warga desa yang bergerak secara otonom, membangun ruangan beserta perabotannya, mengelola pertanian, melakukan barter perdagangan berkala, serta bertahan melewati siklus siang-malam, empat musim, dan cuaca ekstrem.

### Tumpukan Teknologi (*Technology Stack*)
1. **Bahasa Pemrograman:** TypeScript (mode ketat / *strict mode* tanpa tipe `any`, dikonfigurasi pada `tsconfig.json`).
2. **Alat Pengembang dan Bundler:** Vite versi `6.1.0` dengan plugin `@vitejs/plugin-react`.
3. **Mesin Grafis (*Rendering Engine*):** PixiJS versi `8.9.0` (mendukung WebGPU secara utama dengan cadangan otomatis ke WebGL2, menggunakan `scaleMode: 'nearest'` untuk menjaga ketajaman piksel).
4. **Arsitektur Entitas (*Entity Component System*):** Miniplex (`World<VillagerEntity>`) untuk mengelola entitas warga beserta komponennya secara terstruktur.
5. **Antarmuka Pengguna (*User Interface Overlay*):** React versi `19.0.0` dan React DOM versi `19.0.0`, dikombinasikan dengan Zustand versi `5.0.0` sebagai pengelola *state* antarmuka.
6. **Sistem Suara:** Web Audio API bawaan peramban yang menghasilkan efek suara retro secara prosedural tanpa memerlukan berkas audio eksternal.

---

## 2. Arsitektur Proyek dan Aturan Pemisahan Mutlak

Proyek ini mematuhi aturan arsitektur ketat di dalam berkas `RULES.md` dan standar seni di dalam berkas `ART_BIBLE.md`:

1. **Lapisan Simulasi (`/src/sim/`):** Berisi seratus persen logika permainan murni (grid peta, pencarian jalur A\*, antrean tugas, kecerdasan buatan warga, kebutuhan warga, siklus waktu, musim, cuaca, ekonomi, dan serialisasi penyimpanan). Lapisan ini **dilarang keras** mengimpor PixiJS maupun React.
2. **Lapisan Grafis (`/src/render/`):** Bertugas membaca data dari lapisan simulasi untuk menggambar sprite, kamera, pencahayaan malam, partikel cuaca, serta pratinjau bangunan menggunakan PixiJS versi 8.
3. **Lapisan Audio (`/src/audio/`):** Mendengarkan kejadian suara dari mesin simulasi dan memutar efek suara melalui Web Audio API.
4. **Lapisan Pengelola State (`/src/store/`):** Menggunakan Zustand untuk menjembatani data dari `SimulationEngine` ke komponen React menggunakan pola perintah (*Command Pattern*).
5. **Lapisan Antarmuka Pengguna (`/src/ui/`):** Menampilkan tampilan informasi (*Heads-Up Display*) dan panel interaktif (Bangun dan Aksi, Pekerjaan, Berdagang, Pengaturan, serta Panel Pengembang) di atas kanvas permainan.

---

## 3. Struktur Berkas Proyek dan Penjelasan Teknis Lengkap

### Berkas Konfigurasi dan Dokumentasi Utama
* `package.json`: Mendefinisikan nama proyek `colony-sim-60x60`, skrip `dev`, `build` (`tsc -b && vite build`), dan `preview`, serta seluruh dependensi produksi dan pengembangan.
* `tsconfig.json`: Mengaktifkan pemeriksaan ketat TypeScript (`strict: true`, `noUnusedLocals: true`, `noUnusedParameters: true`, `noFallthroughCasesInSwitch: true`).
* `vite.config.ts`: Konfigurasi Vite menggunakan plugin React.
* `index.html`: Dokumen HTML utama berjudul `Colony Sim 60×60 — Fase 1` yang memuat elemen `<div id="root"></div>` dan skrip `/src/main.tsx`.
* `RULES.md`: Dokumen aturan arsitektur dan standar visual yang wajib dipatuhi pada seluruh pengembangan.
* `ART_BIBLE.md`: Dokumen standar seni permanen yang mengatur palet warna, kepadatan piksel, perspektif tiga perempat atas-bawah, bayangan kontak, pencahayaan *Darkness Lightmap*, aturan `isOccluder`, dan kewajiban `seasonalOverlay`.
* `src/vite-env.d.ts`: Deklarasi tipe Vite untuk mendukung `import.meta.env.DEV`.
* `src/main.tsx`: Titik masuk aplikasi React yang merender komponen `<App />` di dalam `<StrictMode>`.
* `src/index.css`: Lembar gaya (*stylesheet*) bergaya kayu dan perkamen retro untuk seluruh panel, tombol, tabel pekerjaan, kartu perdagangan, panel pengaturan, banner peringatan cuaca, dan panel pengembang.

### Berkas Simulasi (`/src/sim/`)
* `src/sim/types.ts`: Mendefinisikan seluruh konstanta dan tipe data inti:
  * Konstanta ukuran dunia: `GRID_WIDTH = 60`, `GRID_HEIGHT = 60`, `TILE_SIZE = 16`.
  * Tipe lapisan peta: `TerrainType` (`'grass' | 'stone'`), `StructureType` (`'none' | 'floor_wood' | 'wall_wood' | 'farmland'`), `ResourceType` (`'none' | 'tree_large' | 'tree_small' | 'ore_deposit' | 'wheat'`), dan `PropType` (`'none' | 'bed' | 'crate' | 'fence' | 'torch' | 'flower_pot' | 'oven'`).
  * Tipe pekerjaan dan tugas: `JobCategory` (`'build' | 'farm' | 'gather' | 'cook'`), `TaskType`, `ToolMode`, `TaskItem`, `VillagerTaskState` (`'IDLE' | 'MOVING' | 'WORKING' | 'SLEEPING'`), `VillagerVariant` (`'hana' | 'budi' | 'eight'`), dan `VillagerEntity`.
  * Tipe ekonomi dan perdagangan: `Stockpile` (`wood`, `ore`, `wheat`, `bread`, `coins`), `StockpileKey`, dan `TradeOffer`.
  * Tipe musim, cuaca, dan suara: `SeasonType` (`'SPRING' | 'SUMMER' | 'AUTUMN' | 'WINTER'`), `ExtremeWeatherType` (`'HEAVY_STORM' | 'HEATWAVE' | 'GALE' | 'BLIZZARD'`), `WeatherType`, `SimSpeed` (`0 | 1 | 2`), `SimSoundEvent`, `SimSnapshot`, dan `SerializedSimState`.
* `src/sim/GridSystem.ts`: Mengelola peta `60×60` (`3.600` petak `TileCell`). Menyediakan fungsi `inBounds`, `getTile`, `getAllTiles`, `setTerrain`, `setStructure`, `setResource`, `setProp`, `getWallMask` (perhitungan *bitmask* empat arah mata angin untuk dinding kayu terhubung), `getFenceMask` (perhitungan *bitmask* empat arah mata angin untuk pagar kayu terhubung), `isWalkable`, dan generator peta awal deterministik (`generateInitialMap`) dengan *seed* bawaan `2026`.
* `src/sim/Pathfinding.ts`: Mengimplementasikan algoritma pencarian jalur **A-Star (`findPath`)** empat arah mata angin dengan batas iterasi `2400`. Apabila target petak tidak dapat dilewati secara langsung (seperti deposit bijih atau tungku), algoritma secara otomatis memilih petak di sebelahnya yang paling dekat dan dapat dilewati.
* `src/sim/TaskManager.ts`: Mengelola antrean tugas global (`enqueueTask`, `cancelAtTile`, `claimNearestTask`, `getTask`, `releaseTask`, `removeTask`, `getAllTasks`, `getCount`) lengkap dengan mekanisme reservasi tugas (`assignedTo`) sehingga satu tugas tidak pernah diambil oleh dua warga secara bersamaan.
* `src/sim/SeasonSystem.ts`: Mengelola siklus empat musim dengan durasi `DAYS_PER_SEASON = 12` hari per musim (`48` hari untuk `1` tahun penuh). Menghitung masa transisi halus (`getTransitionBlend`) pada dua hari terakhir setiap musim, rentang panjang siang-malam per musim (`getDaylightRange`), percepatan kerja pertanian musim semi (`1.15`), bonus panen musim gugur (`1.2`), serta masa dorman tanaman pada musim dingin (`isCropDormant`).
* `src/sim/WeatherSystem.ts`: Mengelola perubahan cuaca harian dan cuaca ekstrem langka dengan aturan ketat: masa tenang awal enam hari pertama (*grace period*), peluang harian delapan persen (`0.08`), jeda wajib sepuluh hari setelah cuaca ekstrem berakhir (*cooldown*), durasi setengah hingga satu hari permainan, serta pengiriman peringatan empat jam permainan (`100` tick) sebelum cuaca ekstrem dimulai.
* `src/sim/SimulationEngine.ts`: Mesin simulasi utama berbasis *fixed-timestep* (`FIXED_TICK_MS = 100` milidetik, setara sepuluh *tick* per detik pada kecepatan `1x`). Menggabungkan `GridSystem`, `World<VillagerEntity>` dari Miniplex, `TaskManager`, `SeasonSystem`, dan `WeatherSystem`. Menangani pergerakan warga, pengurangan rasa lapar dan energi, konsumsi roti/gandum, tidur di kasur, rekrutmen warga baru (hingga `MAX_VILLAGERS = 7`), pembuatan roti, perdagangan barter, perhitungan kebahagiaan koloni, serta ekspor-impor data penyimpanan (`exportState` dan `importState`).

### Berkas Grafis (`/src/render/`)
* `src/render/palette.ts`: Menyimpan `PALETTE` utama bernuansa hangat bumi (*warm earthy*) dengan tingkatan warna `highlight`, `midtone`, `shadow`, dan `outline` (tanpa `#000000` maupun `#FFFFFF` murni), serta `SEASON_PALETTES` dan fungsi interpolasi warna `lerpRgbColor`.
* `src/render/artPrimitives.ts`: Menyediakan fungsi pembantu penggambaran piksel yang dapat digunakan ulang: `createBuffer`, `setPx`, `fillRect`, `fillEllipse`, `fillPolygon`, `applyColoredOutline`, `bufferToTexture`, `drawContactShadow`, `drawBevelBlock`, `drawWoodPlanks`, `drawJaggedRock`, `drawFoliageCluster`, `drawSnowCap`, dan `drawAutumnLeavesOverlay`.
* `src/render/PixelArtFactory.ts`: Menghasilkan seluruh tekstur sprite piksel satu kali pada saat permainan dimulai (`createColonyTextures`), termasuk empat frame animasi berjalan untuk masing-masing varian warga, enam belas varian dinding kayu (`wall_0` hingga `wall_15`), enam belas varian pagar kayu (`fence_0` hingga `fence_15`), dan seluruh tekstur *overlay* musiman (`seasonal`).
* `src/render/CameraController.ts`: Mengatur kamera kanvas dengan fitur menggeser kamera (*drag-to-pan*), memperbesar dan memperkecil tampilan (*scroll-to-zoom* antara `0.5x` hingga `4x`), serta pemusatan kamera pada koordinat petak tertentu (`centerOnTile`).
* `src/render/ColonyRenderer.ts`: Mengatur seluruh lapisan rendering PixiJS versi 8 (lapisan tanah, tebing, salju musiman, pencairan salju obor, lantai, tepian ladang, lapisan terurut berdasarkan sumbu vertikal Y, daun gugur musiman, salju objek eksterior, partikel kerja dan cuaca dengan *particle pooling* berukuran `120`, *Darkness Lightmap* dengan mode `multiply` dan `destination-out`, *Warm Amber Glow* dengan mode `add`, garis grid opsional, serta lapisan antarmuka dunia untuk nama warga, gelembung status `?` atau `Z`, pratinjau *blueprint*, dan penanda tugas).

### Berkas Audio, State, dan Antarmuka (`/src/audio/`, `/src/store/`, `/src/ui/`)
* `src/audio/SoundEngine.ts`: Penghasil efek suara prosedural menggunakan `AudioContext` untuk enam kejadian: `chop`, `mine`, `build`, `cook`, `coin`, dan `recruit`, disertai pengatur bisu (*mute*).
* `src/store/useGameStore.ts`: Store Zustand yang menghubungkan perintah antarmuka ke `SimulationEngine`, penyimpanan lokal (`colony_sim_60x60_save_v1` pada `localStorage`), pengambilan tangkapan layar desa, dan pengatur audio.
* `src/ui/i18n.ts`: Kamus terjemahan dua bahasa (`id` untuk Bahasa Indonesia dan `en` untuk Bahasa Inggris) mencakup seluruh label HUD, nama musim, nama cuaca, pesan peringatan cuaca ekstrem, dan status penyimpanan.
* `src/ui/App.tsx`: Komponen akar yang menginisialisasi `SimulationEngine`, `SoundEngine`, dan `ColonyRenderer`, serta menyambungkan perubahan status grid, mode sembunyi dekat, dan alat aktif.
* `src/ui/HudOverlay.tsx`: Menampilkan kontrol kecepatan (`Pause`, `1x`, `2x`), informasi `Tahun • Musim • Hari • Siang/Malam • Cuaca`, ringkasan tugas dan persediaan (`Kayu`, `Bijih`, `Gandum`, `Roti`, `Koin`), tombol `Berdagang`, indikator populasi dan bar kebahagiaan, tombol `Grid`, tombol `Hide Dekat`, tombol rel kiri (`Bangun` dan `Pekerjaan`), tombol `Pengaturan`, banner peringatan cuaca ekstrem, serta mode `Sembunyikan UI`.
* `src/ui/BuildPanel.tsx`: Panel kiri **Bangun dan Aksi** berisi seluruh tombol pembangunan, pengumpulan, pertanian, memasak roti, dekonstruksi, hapus lantai, dan batal.
* `src/ui/JobsPanel.tsx`: Panel kanan **Pekerjaan** berupa tabel matriks prioritas empat kategori kerja (`Membangun`, `Pertanian`, `Mengumpulkan`, `Memasak`) beserta kotak centang dan tingkat keahlian (`Tkt. X`) setiap warga.
* `src/ui/TradePanel.tsx`: Panel kanan **Berdagang** yang menampilkan waktu hitung mundur rotasi barang dagangan pedagang tamu **Pak Budi — Penulis** serta daftar tombol barter `Tukar`.
* `src/ui/SettingsPanel.tsx`: Panel kanan **Pengaturan** berisi tombol pengaturan Audio, Bahasa (`Indonesia` / `Inggris`), `Simpan Lokal`, `Muat Simpanan`, `Foto Desa` (unduh gambar PNG bersih tanpa UI), dan `Sembunyikan UI`.
* `src/ui/DevPanel.tsx`: Panel pengembang **DEV Visual Inspector** (aktif hanya pada mode pengembangan `import.meta.env.DEV`, dibuka dengan tombol `F9` atau tombol `DEV (F9)`) untuk menguji musim, persentase transisi musim, cuaca, dan jam secara instan.

---

## 4. Daftar Lengkap Seluruh Objek yang Dibuat

### A. Lapisan Medan (*Terrain*)
1. **Rumput (`grass`):** Tiga variasi dasar rumput zaitun hangat (`grassBase`), bercak elips organik halus di atas tanah, serta tiga variasi detail rumput dan bunga liar (`grassDetail`: rumpun rumput berbentuk V, rumpun rumput berbentuk W, dan bunga putih berbentuk `+` dengan titik kuning di tengah).
2. **Batu dan Tebing (`stone`):** Permukaan batu abu-abu hangat (`stoneTop`), tepian bevel berbatu di sisi utara, barat, dan timur, dinding tebing vertikal tiga perempat (`stoneCliffFront`) dengan retakan batu dan bayangan jatuh di sisi selatan, serta lapisan salju di tepi utara saat musim dingin (`snowCapCliff`).

### B. Lapisan Struktur (*Structure*)
1. **Lantai Papan Kayu (`floor_wood`):** Pola papan kayu horizontal berselang-seling dengan sambungan vertikal (`16×16` piksel). Bagian dalam ruangan tetap kering dan hangat sepanjang tahun.
2. **Dinding Kayu Terhubung 4-Bit (`wall_wood`):** Enam belas varian sprite (`wall_0` hingga `wall_15`, ukuran `16×24` piksel) dengan sisi atas berwarna cokelat madu, sisi depan lebih gelap, dan bayangan jatuh di bagian bawah. Mendukung *overlay* daun gugur (`autumnLeavesWall`) di musim gugur dan salju (`snowCapWall`) di musim dingin.
3. **Tanah Garapan Ladang (`farmland`):** Hamparan tanah garapan cokelat hangat menyatu tanpa garis batas kotak internal, dilengkapi alur cangkul horizontal serta tepian tanah organik bergerigi di sekeliling perimeter luar ladang.

### C. Lapisan Sumber Daya Alam (*Resource*)
1. **Pohon Kecil (`tree_small`):** Dipisah menjadi dua sprite (`treeSmallTrunk` berukuran `24×32` piksel dengan akar melebar dan bayangan tanah, serta `treeSmallCanopy` berukuran `24×32` piksel dengan gugusan daun asimetris tiga tingkat pencahayaan yang bersifat `isOccluder = true`).
2. **Pohon Besar (`tree_large`):** Dipisah menjadi dua sprite (`treeLargeTrunk` berukuran `32×48` piksel dengan batang tebal dan akar kokoh, serta `treeLargeCanopy` berukuran `32×48` piksel dengan enam gugusan daun bertumpuk yang bersifat `isOccluder = true`).
3. **Deposit Bijih Oranye (`ore_deposit`):** Sprite `32×32` piksel berbentuk tumpukan kristal dan bongkahan batu bersudut tajam berwarna oranye, merah bata, dan marun gelap yang tertanam di dalam cekungan batu gelap disertai kerikil kecil di sekitarnya. Mendapat salju di puncaknya (`snowCapOre`) saat musim dingin.
4. **Tanaman Gandum (`wheat`):** Empat variasi rumpun gandum (`wheatVariants` berukuran `18×18` piksel) terdiri dari lima batang tipis melengkung dengan bulir di ujung dan daun kecil di pangkal (dua variasi fase tumbuh hijau kekuningan dan dua variasi siap panen kuning keemasan). Mendapat taburan salju tipis (`snowCapWheat`) saat musim dingin.

### D. Lapisan Perabotan dan Properti (*Prop*)
1. **Kasur (`bed`):** Sprite berukuran `18×32` piksel (selalu solid `alpha = 1.0`) yang terdiri dari bagian dasar kasur (rangka kayu, bantal putih tebal, dan *drop shadow*) serta lapisan selimut terakota terpisah (`bedBlanketOverlay`) yang dirender di atas badan warga saat warga sedang tidur.
2. **Peti Kayu Berbilah (`crate`):** Sprite berukuran `16×20` piksel dengan bilah kayu horizontal dan celah gelap. Mendapat `snowCapProp` dan `autumnLeavesGround` jika diletakkan di luar ruangan.
3. **Tong Kayu (`barrel`):** Sprite berukuran `16×20` piksel (muncul pada koordinat genap properti peti) dengan papan kayu melengkung dan dua cincin besi abu-abu.
4. **Meja Kerja (`workbench`):** Properti dekoratif interior berukuran `32×24` piksel berkaki empat, dilengkapi buku terbuka dan pot tanaman herbal kecil di atas meja.
5. **Pagar Kayu Terhubung 4-Bit (`fence`):** Enam belas varian sprite (`fence_0` hingga `fence_15`, ukuran `16×20` piksel) yang saling menyambung secara otomatis.
6. **Obor (`torch`):** Tiang kayu dan dudukan besi dengan nyala api hangat (`16×20` piksel). Menjadi sumber cahaya pada sistem *Darkness Lightmap* dan memiliki area lingkaran pencairan salju di pangkalnya saat diletakkan di luar ruangan pada musim dingin.
7. **Pot Bunga (`flower_pot`):** Pot terakota berukuran `16×20` piksel berisi daun hijau dan bunga kuning-putih.
8. **Tungku Masak (`oven`):** Tungku batu hangat berukuran `16×24` piksel dengan cerobong asap dan bukaan api menyala. Menjadi sumber cahaya pada *Darkness Lightmap* dan tempat warga memanggang roti.

### E. Entitas Karakter dan Pedagang (*Villager* dan *Merchant*)
1. **Hana (`hana`):** Karakter chibi tiga perempat atas-bawah (`16×24` piksel, 4 frame animasi jalan) dengan rambut cokelat berponi, tunik krem, rok biru, sepatu cokelat, dan bayangan kaki. Prioritas awal: Membangun, Pertanian, Mengumpulkan, Memasak.
2. **Budi (`budi`):** Karakter chibi dengan topi/rambut hijau, tunik hijau zaitun, dan celana cokelat. Prioritas awal: Mengumpulkan.
3. **8 (`eight`):** Karakter chibi dengan rambut gelap, tunik cokelat madu, dan celana biru tua. Prioritas awal: Membangun, Pertanian, Mengumpulkan, Memasak.
4. **Warga Rekrutan Baru:** Dapat bergabung secara otomatis saat pergantian hari apabila jumlah kasur mencukupi, kebahagiaan minimal `70`, dan stok roti minimal `2` (menggunakan nama **Sari**, **Raka**, **Dewi**, dan **Tono**).
5. **Pak Budi (`merchantPakBudi`):** Karakter pedagang tamu (*Pak Budi — Penulis*) berjubah hijau dengan rambut dan janggut putih sambil memegang buku, berdiri di dekat rumah desa.

---

## 5. Panduan Lengkap Cara Bermain

### Kontrol Kamera dan Dasar
* **Menggeser Kamera:** Tekan dan tahan klik kiri (saat tidak ada alat bangun yang aktif), klik kanan, atau klik tengah pada kanvas, lalu seret ke arah yang diinginkan.
* **Memperbesar / Memperkecil (*Zoom*):** Putar roda gulir (*scroll wheel*) pada mouse ke atas untuk memperbesar atau ke bawah untuk memperkecil.
* **Mengatur Kecepatan Waktu:** Gunakan tiga tombol di pojok kiri atas: `❚❚` (*Pause* / berhenti), `▶` (kecepatan normal `1x`), dan `▶▶` (kecepatan cepat `2x`).

### Memberi Tugas dan Membangun Desa
1. **Mengumpulkan Sumber Daya Secara Cepat:** Saat tidak ada alat bangun yang dipilih, klik langsung pada **Pohon**, **Tanaman Gandum**, atau **Deposit Bijih Oranye** di peta untuk menandai tugas penebangan, panen, atau penambangan. Warga yang tersedia akan otomatis berjalan menuju lokasi menggunakan pencarian jalur A\* dan menyelesaikannya.
2. **Menu Bangun dan Aksi (`🏠`):** Klik ikon rumah di sisi kiri layar untuk membuka panel Bangun dan Aksi:
   * **Mengumpulkan:** Klik atau seret di atas beberapa sumber daya untuk menandai tugas pengumpulan.
   * **Pertanian:** Tempatkan petak ladang gandum baru di atas rumput (tidak tersedia saat tanaman dorman di Musim Dingin).
   * **Dinding (`2 Kayu`), Lantai (`1 Kayu`), Kasur (`3 Kayu`), Peti (`2 Kayu`), Pagar (`1 Kayu`), Obor (`1 Kayu`), Pot Bunga (`1 Kayu`), Tungku (`2 Kayu, 1 Bijih`):** Arahkan kursor ke peta untuk melihat pratinjau transparan (hijau jika lokasi sah dan bahan mencukupi, merah jika terhalang atau bahan kurang), lalu klik untuk meletakkan *blueprint*.
   * **Masak Roti (`2 Gandum → 2 Roti`):** Klik tombol ini untuk menugaskan warga memanggang roti di tungku atau meja kerja.
   * **Dekonstruksi / Hapus Lantai / Batal:** Gunakan untuk membongkar dinding atau perabotan, menghapus lantai/ladang, atau membatalkan tugas yang masih antre di peta.

### Mengelola Prioritas Warga (`📋`)
* Klik ikon papan klip di sisi kiri untuk membuka tabel **Pekerjaan**.
* Centang atau hapus centang kotak pada kolom **Membangun**, **Pertanian**, **Mengumpulkan**, atau **Memasak** untuk menentukan pekerjaan apa saja yang boleh diambil oleh masing-masing warga. Setiap kali warga menyelesaikan tugas, tingkat keahliannya (`Tkt. X`) akan meningkat.

### Berdagang dengan Pedagang Tamu (`🛒`)
* Klik tombol **Berdagang** di baris atas untuk membuka panel perdagangan **Pak Budi — Penulis**.
* Anda dapat menukarkan hasil desa (`Kayu`, `Bijih`, `Gandum`, atau `Roti`) menjadi `Koin`, atau membeli bahan menggunakan `Koin`. Penawaran barang dagangan berotasi secara otomatis setiap kali timer hitung mundur selesai.

### Pengaturan, Penyimpanan, dan Foto Desa (`⚙`)
* Klik ikon roda gigi di pojok kiri bawah untuk membuka panel **Pengaturan**:
  * **Audio:** Mengaktifkan atau membisukan efek suara retro.
  * **Bahasa:** Mengganti seluruh teks antarmuka antara **Indonesia (`ID`)** dan **Inggris (`EN`)**.
  * **Simpan Lokal / Muat Simpanan:** Menyimpan seluruh kondisi desa (peta, bangunan, persediaan, waktu, musim, cuaca, dan warga) ke memori peramban (`localStorage`) dan memuatnya kembali kapan saja.
  * **Foto Desa:** Mengunduh tangkapan layar desa yang bersih dalam format PNG (`foto-desa-60x60.png`) tanpa label nama maupun tombol antarmuka.
  * **Sembunyikan UI:** Menyembunyikan seluruh tombol HUD agar Anda dapat menikmati pemandangan desa secara penuh (klik tombol `👁 Tampilkan UI` di pojok kanan bawah untuk mengembalikannya).

### Mode Pengembang (`DEV` / Tombol `F9`)
* Saat menjalankan server pengembangan (`npm run dev`), tekan tombol **`F9`** pada papan ketik atau klik **`DEV (F9)`** di pojok kanan bawah untuk menguji perubahan instan **Musim** (`Semi`, `Panas`, `Gugur`, `Dingin`), **Transisi Musim (`0%–100%`)**, **Cuaca**, dan **Jam (`00:00–23:59`)**, lalu klik **Reset Normal** untuk kembali ke siklus otomatis.
