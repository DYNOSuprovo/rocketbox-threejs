<p align="center"><a href="README.md">English</a> · <a href="README.de.md">Deutsch</a> · <a href="README.tr.md">Türkçe</a> · <a href="README.fr.md">Français</a> · <a href="README.zh-Hans.md">中文</a> · <a href="README.ja.md">日本語</a> · <b>Bahasa Indonesia</b> · <a href="README.es.md">Español</a> · <a href="README.pt-BR.md">Português</a> · <a href="README.hi.md">हिन्दी</a></p>

# rocketbox-threejs

Avatar Microsoft Rocketbox, dikonversi ke glTF yang dioptimalkan untuk three.js.

[![CI](https://github.com/ch-bas/rocketbox-threejs/actions/workflows/ci.yml/badge.svg)](https://github.com/ch-bas/rocketbox-threejs/actions/workflows/ci.yml) [![Licence: MIT](https://img.shields.io/badge/licence-MIT-blue.svg)](LICENSE) [![npm](https://img.shields.io/npm/v/rocketbox-threejs.svg)](https://www.npmjs.com/package/rocketbox-threejs)

<p align="center">
  <a href="https://ch-bas.github.io/rocketbox-threejs/"><img src="docs/images/hero.webp" alt="Sebelas avatar Rocketbox di satu lantai, berpose dengan klip bersama: menelepon, berjalan, melambai, berbicara, dan minum" width="100%"></a>
</p>

[Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) adalah pustaka berisi 115 avatar manusia yang sudah di-rig, memiliki blendshape wajah, dan berlisensi MIT, yang dibuat untuk riset dan VR. Berkas sumbernya berupa FBX dan tekstur TGA tanpa kompresi, sekitar 10 GB seluruhnya. Proyek ini mengubahnya menjadi berkas `.glb` berukuran kecil yang dapat dimuat langsung oleh three.js, serta menambahkan loader ringkas untuk bentuk wajah, animasi, dan level detail. [Demo langsung](https://ch-bas.github.io/rocketbox-threejs/).

> **Status:** fase 1, 2, dan 3 telah selesai. Seluruh 115 avatar berhasil
> dikonversi tanpa ada yang gagal, dalam empat level:
>
> | Level  | 115 avatar  | gzip     | Per avatar |
> | ------ | ----------: | -------: | ---------: |
> | `high` |    358.5 MB | 331.2 MB |    3.12 MB |
> | `mid`  |    129.1 MB | 102.4 MB |    1.12 MB |
> | `low`  |     59.0 MB |  37.9 MB |    0.51 MB |
> | `full` |    185.3 MB | 117.6 MB |    1.61 MB |
>
> 25 klip animasi bersama dapat diputar pada setiap avatar: satu berkas per
> kerangka, 1.32 MB untuk klip wanita dan 1.46 MB untuk klip pria. Pustaka
> loader telah ditulis dan diuji. Temuan:
> [docs/phase1.md](docs/phase1.md), [docs/phase2.md](docs/phase2.md),
> [docs/phase3.md](docs/phase3.md).

<table>
  <tr>
    <td width="50%"><a href="https://ch-bas.github.io/rocketbox-threejs/"><img src="docs/demo/gallery-desktop.jpg" alt="Galeri demo: kartu avatar dengan pencarian dan filter usia, jenis kelamin, dan profesi" width="100%"></a></td>
    <td width="50%"><a href="https://ch-bas.github.io/rocketbox-threejs/"><img src="docs/demo/viewer-desktop.jpg" alt="Penampil demo: Business_Female_01 melambai, dengan pemilih level, pemilih animasi, dan statistik berkas" width="100%"></a></td>
  </tr>
  <tr>
    <td align="center"><sub>Galeri: cari dan saring 115 avatar</sub></td>
    <td align="center"><sub>Penampil: level detail, klip, bentuk wajah, dan statistik berkas</sub></td>
  </tr>
</table>

<p align="center">
  <a href="https://ch-bas.github.io/rocketbox-threejs/"><img src="docs/demo/gallery-phone.jpg" alt="Galeri di ponsel" width="180"></a>&nbsp;&nbsp;
  <a href="https://ch-bas.github.io/rocketbox-threejs/"><img src="docs/demo/viewer-phone.jpg" alt="Penampil di ponsel" width="180"></a>&nbsp;&nbsp;
  <a href="https://ch-bas.github.io/rocketbox-threejs/"><img src="docs/demo/viewer-phone-controls.jpg" alt="Pemilih animasi di ponsel" width="180"></a>
  <br><sub>Di ponsel</sub>
</p>

## Unduhan

Berkas hasil konversi dipublikasikan sebagai zip di [halaman rilis](https://github.com/ch-bas/rocketbox-threejs/releases), mulai dari rilis `v0.1.0`. Setiap zip berisi semua avatar pada satu level, ditambah `index.json` (metadata, ukuran berkas, dan sha256 setiap avatar), `LICENSE-ROCKETBOX.md`, dan `CREDITS.md`:

| Berkas                         |   Ukuran |
| ------------------------------ | -------: |
| `rocketbox-threejs-mid.zip`    | 102.4 MB |
| `rocketbox-threejs-low.zip`    |  38.0 MB |
| `rocketbox-threejs-full.zip`   | 117.6 MB |
| `rocketbox-threejs-high.zip`   | 331.3 MB |
| `rocketbox-threejs-thumbs.zip` |   0.5 MB |
| `rocketbox-threejs-animations.zip` | 1.7 MB |

Zip thumbs berisi thumbnail WebP 256 × 144 px untuk setiap avatar, dengan latar transparan. Setelah v0.1.0 thumbnail ini berpose: pose diam yang santai dari klip bersama, tampak tiga perempat dari kepala sampai kaki, dengan cahaya studio seperti gambar di bagian atas, semuanya dalam skala yang sama, sehingga anak-anak tampak lebih kecil. v0.1.0 berisi pratinjau upstream dalam pose A. Zip animasi berisi dua berkas klip beserta `index.json`-nya sendiri (lihat [Animasi](#animasi)); ekstrak ke dalam folder `animations/`. Salinan `index.json` di samping zip juga mencantumkan ukuran dan sha256 masing-masing zip. MB di sini berarti 2^20 byte. Untuk menggunakan satu avatar, ekstrak satu level lalu salin berkas `.glb` avatar tersebut ke aplikasi Anda.

## Daftar isi

- [Unduhan](#unduhan)
- [Fitur](#fitur)
- [Avatar](#avatar)
- [Animasi](#animasi)
- [Mulai cepat](#mulai-cepat)
- [Menggunakan berkas secara langsung](#menggunakan-berkas-secara-langsung)
- [Contoh](examples/)
- [Membangun dari sumber](#membangun-dari-sumber)
- [Struktur proyek](#struktur-proyek)
- [Peta jalan](#peta-jalan)
- [Berkontribusi](#berkontribusi)
- [Kredit dan lisensi](#kredit-dan-lisensi)

## Fitur

- **Berkas kecil.** Tekstur WebP dan geometri yang dikompresi dengan meshopt: rata-rata 1.12 MB per avatar pada level `mid` dan 0.51 MB pada `low`, dari berkas sumber sebesar 37 hingga 230 MB per avatar.
- **glTF standar.** Berkas `.glb` standar yang dapat dimuat dengan `GLTFLoader` dan `MeshoptDecoder` bawaan three.js, atau di penampil glTF mana pun yang mendukung `EXT_meshopt_compression` dan `EXT_texture_webp`.
- **Rig yang rapi.** Satuan meter, kaki di y = 0, menghadap +Z, root dengan transformasi identitas, serta nama tulang dan sumbu asli 3ds Max Biped, sehingga animasi Rocketbox tetap cocok tulang demi tulang.
- **Bentuk wajah.** Blendshape ARKit dan viseme di setiap berkas, untuk face tracking dan lip sync; seluruh 175 bentuk dari upstream tersedia dalam berkas terpisah.
- **Material yang diperbaiki.** Color map tidak lagi berwarna rona, kartu rambut tidak lagi berkilau seperti kaca, tubuh dan kepala tidak pernah transparan, dan roughness diturunkan dari specular map.
- **Animasi bersama.** 25 klip (idle, berjalan, duduk, gestur, aktivitas sehari-hari) untuk kedua kerangka, dalam dua berkas berukuran 1.32 dan 1.46 MB. Klip ini dapat diputar pada seluruh 115 avatar, termasuk anak-anak.
- **Loader ringkas** (`rocketbox-threejs`, TypeScript, tanpa dependensi selain three.js): memuat berdasarkan nama, mengatur bentuk wajah berdasarkan nama, memutar klip dengan crossfade dan berjalan di tempat, menyesuaikan klip dengan setiap tubuh, berganti level detail berdasarkan jarak, serta melepaskan sumber daya GPU bersama dengan aman.
- **[Ekspresi, properti, dan duduk](#ekspresi-properti-dan-duduk).** Berpindah di antara tujuh ekspresi dengan fade, letakkan cangkir di tangan yang bergerak, atau selaraskan animasi duduk dengan kursi di scene Anda.

## Avatar

115 avatar pada commit upstream yang dipatok ([docs/catalog.md](docs/catalog.md)), semuanya telah dikonversi:

| Kategori    | Wanita |   Pria |  Jumlah |
| ----------- | -----: | -----: | ------: |
| Dewasa      |     19 |     21 |      40 |
| Anak-anak   |      2 |      2 |       4 |
| Profesi     |     20 |     51 |      71 |
| **Semua**   | **41** | **74** | **115** |

Profesi: bisnis 11, pemadam kebakaran 10, konstruksi 9, medis 8, militer 8, polisi 8, olahraga 6, pilot 5, keamanan 2, serta masing-masing satu untuk koki, kurir, tukang kebun, dan tukang kayu (nama diambil dari prefiks upstream).

<details>
<summary><b>Seluruh 115 avatar</b></summary>
<br>
<img src="docs/images/avatars.webp" alt="Seluruh 115 avatar dalam pose diam yang sama, masing-masing dengan namanya" width="100%">
</details>

### Level

Setiap avatar ditulis sebagai `<Name>.<level>.glb`, dalam keempat level:

| Level  | Tekstur  | Mesh                                          | Bentuk wajah | Ukuran per avatar |
| ------ | -------- | --------------------------------------------- | -----------: | ----------------: |
| `mid`  | 1024 px  | penuh, 4,344 hingga 15,517 segitiga           |           67 | 0.37 hingga 2.15 MB |
| `low`  | 512 px   | disederhanakan: 50 hingga 75% segitiga dipertahankan |    67 | 0.16 hingga 0.96 MB |
| `full` | 1024 px  | penuh                                         |          175 | 0.47 hingga 2.79 MB |
| `high` | 2048 px  | penuh                                         |           67 | 1.16 hingga 7.24 MB |

`mid` adalah level bawaan; `low` ditujukan untuk kerumunan dan ponsel; dari seluruh 115 avatar, level ini mempertahankan 62% segitiga. Server yang menyajikan berkas `.glb` dengan gzip menghemat 21% lagi pada `mid` dan 36% pada `low` (total dari semua avatar). Ukuran dalam MB sebesar 2^20 byte, diambil dari `out/report.json`.

### Bentuk wajah

Berkas bawaan mempertahankan 67 dari 175 bentuk upstream:

- **ARKit** (52): `AK_01_BrowDownLeft` hingga `AK_52_TongueOut`, set yang digunakan oleh face tracking berbasis web;
- **viseme** (15): `AA_VI_00_Sil` hingga `AA_VI_14_U`, set lip sync Oculus.

Level `full` menambahkan action unit FACS (`AU_…`, 48), SRanipal (`SR_…`, 42), serta bentuk tambahan Headbox untuk rahang, lidah, dan lubang hidung (`HB_…`, 17), untuk riset dan face tracker VR. Pilihan lain dapat dibangun dengan `--morphs` (lihat [Membangun dari sumber](#membangun-dari-sumber)).

## Animasi

<p align="center">
  <img src="docs/images/clips.webp" alt="Lima avatar memutar lima klip berulang: walk, talk, wave, phone_talk, dan drink">
</p>

Animasi Rocketbox dibuat pada dua kerangka, satu wanita dan satu pria. 25 klip dari [daftar pilihan](docs/catalog.md#shortlist-for-a-house-or-walkthrough-app) dikonversi untuk keduanya, satu berkas per kerangka:

| Berkas                       | Klip  |  Ukuran |    gzip |
| ---------------------------- | ----: | ------: | ------: |
| `rocketbox-anims-female.glb` |    25 | 1.32 MB | 0.81 MB |
| `rocketbox-anims-male.glb`   |    25 | 1.46 MB | 0.94 MB |
| `index.json`                 |       |   30 KB |         |

Berkas FBX sumber dari klip-klip ini berukuran 133.8 MB, sehingga berkas glTF-nya 48 kali lebih kecil. Kedua berkas memiliki 25 nama klip yang sama:

| Kategori | Klip |
| -------- | ----- |
| idle     | `idle`, `idle_breathe`, `idle_look_around`, `yawn` |
| walk     | `walk`, `stroll`, `walk_start`, `walk_stop`, `turn_left_90`, `turn_right_90` |
| sit      | `sit_down_chair`, `sit_chair_idle`, `stand_up_chair`, `sit_down_table`, `sit_table_idle`, `stand_up_table` |
| gesture  | `talk`, `listen`, `wave` |
| action   | `phone_talk`, `phone_text`, `drink`, `newspaper`, `knock_door`, `work_table` |

`index.json` mencantumkan setiap klip beserta kategori, penanda loop, root motion, durasi, kecepatan berjalan, dan ukurannya. Berkas-berkas ini hanya berisi data animasi: tanpa mesh dan tanpa skin. Klip juga dapat diputar pada avatar dengan kerangka yang lain, serta pada anak-anak, yang pinggulnya diskalakan oleh loader sesuai ukuran tubuh mereka. Detail, hasil pengukuran, dan masalah yang diketahui: [docs/phase3.md](docs/phase3.md).

## Mulai cepat

Contoh siap jalan yang dapat Anda salin tersedia di [`examples/`](examples/): satu berkas HTML tanpa langkah build, loader dengan Vite (kerumunan dengan dua level detail), React Three Fiber, face tracking dengan MediaPipe, dan tabel avatar yang dibuat dengan FrontFamily di samping penampil three.js ([`examples/react-avatar-table/`](examples/react-avatar-table/)). Anda juga dapat [mencobanya langsung di situs demo](https://ch-bas.github.io/rocketbox-threejs/#examples).

Instal loader dari npm; three.js adalah peer dependency. Paket ini hanya ESM (tidak ada build CommonJS): muat dengan `import`, atau dengan `require()` di Node 22.12+ dan 20.19+; di versi yang lebih lama gunakan `await import('rocketbox-threejs')`:

```bash
npm install rocketbox-threejs three
```

Untuk mengerjakan loader itu sendiri, build dari repositori ini dan jadikan folder `src/` sebagai dependensi:

```bash
npm install
npm run build:lib   # menulis src/dist/; checkout baru belum memiliki dist/ sebelum perintah ini
```

Di aplikasi Anda, jalankan `npm install ../rocketbox-threejs/src` (atau gunakan dependensi `file:` atau workspace). Berbeda dengan paket npm, instalasi tertaut seperti ini dapat me-resolve salinan kedua three.js, yaitu yang ada di `node_modules` milik repositori ini, dan dua salinan akan merusak pemeriksaan `instanceof` serta state bersama. Dengan Vite, lakukan dedupe:

```js
// vite.config.js
export default { resolve: { dedupe: ['three'] } };
```

Loader juga bekerja dengan `WebGPURenderer` milik three: diuji dengan three r187, di WebGPU dan di fallback WebGL 2-nya. Impor dari `three/webgpu`, panggil `await renderer.init()` sebelum frame pertama, dan pastikan `three` dan `three/webgpu` adalah satu salinan three yang sama. Lihat [Renderer](docs/api.md#renderers).

Berkas `.glb` tidak disimpan di git. Ambil dari [zip rilis](#unduhan), atau build sendiri (lihat [Membangun dari sumber](#membangun-dari-sumber)), lalu sajikan dari aplikasi Anda, misalnya dari `/avatars/`.

### Memuat avatar

```ts
import { loadAvatar } from 'rocketbox-threejs';

const avatar = await loadAvatar({ id: 'Female_Adult_01', lod: 'mid', baseUrl: '/avatars' }, { castShadow: true });
scene.add(avatar.scene);
```

`lod` bernilai `'high'`, `'mid'` (bawaan), `'low'`, atau `'full'`. Gunakan `id` yang tidak kosong. Query pada `baseUrl` tetap berada di akhir URL berkas. `loadAvatar` juga menerima URL biasa (`'/avatars/Female_Adult_01.full.glb'`) dan, secara opsional, `GLTFLoader` milik Anda sendiri, yang harus sudah diatur dengan decoder meshopt.

Saat pilihan yang lebih baru mendahului sebuah pemuatan (misalnya di pemilih avatar), batalkan dengan `AbortSignal`: pemuatan ditolak dengan `AbortError`, unduhan berhenti, dan pustaka membebaskan apa yang sudah dimuatnya. `loadClipSet` juga menerima `signal`.

```ts
let latest: AbortController | undefined;
let shown: Avatar | undefined;

async function show(id: string) {
  latest?.abort(); // pemuatan yang tersusul berhenti, dan apa yang sudah dimuatnya dibebaskan
  latest = new AbortController();
  try {
    const avatar = await loadAvatar({ id, baseUrl: '/avatars' }, { signal: latest.signal });
    shown?.dispose(); // sekaligus mengeluarkannya dari scene
    shown = avatar;
    scene.add(avatar.scene);
  } catch (error) {
    if ((error as Error).name !== 'AbortError') throw error;
  }
}
```

### Mengatur bentuk wajah

```ts
avatar.setMorph('AK_44_MouthSmileLeft', 0.8);
avatar.setMorph('AK_45_MouthSmileRight', 0.8);
avatar.setMorph('AA_VI_13_O', 0.5); // viseme "O"

console.log([...avatar.morphs.keys()]); // semua bentuk dalam berkas
avatar.resetMorphs();
```

`setMorph` mengatur bentuk pada setiap mesh yang memilikinya (kepala, bulu mata) dan mengembalikan `false` jika berkas tidak memiliki bentuk dengan nama tersebut.

### Memutar animasi

Sajikan berkas klip dari aplikasi Anda, misalnya dari `/animations/`, lalu muat set yang sesuai dengan avatar. `clipFor` mengembalikan klip yang sudah disesuaikan dengan tubuh avatar tersebut; `AvatarAnimator` memutarnya dengan crossfade.

```ts
import { Timer } from 'three'; // r179 atau lebih baru, lihat di bawah
import { AvatarAnimator, clipInfo, clipSetUrl, clipSkeletonFor, loadClipSet } from 'rocketbox-threejs';

// Set klip yang dibuat pada kerangka avatar ini. Anak-anak tidak cocok
// dengan kedua kerangka: untuk mereka, pilih set sesuai jenis kelaminnya.
const skeleton = clipSkeletonFor(avatar) ?? (isMale ? 'male' : 'female');
const clips = await loadClipSet(clipSetUrl(skeleton, '/animations/'));
console.log(clips.names); // ['idle', 'idle_breathe', …, 'work_table']

const animator = new AvatarAnimator(avatar, { fade: 0.3 });
const idle = clips.clipFor('idle', avatar); // track pinggul diskalakan untuk tubuh ini
if (idle) animator.play(idle);

let speed = 0; // m/s
const timer = new Timer();
timer.connect(document); // waktu tidak melompat setelah tab disembunyikan
renderer.setAnimationLoop((time) => {
  timer.update(time);
  const delta = timer.getDelta();
  avatar.scene.position.addScaledVector(direction, speed * delta);
  animator.update(delta);
  renderer.render(scene, camera);
});

// nanti: crossfade ke animasi berjalan di tempat, lalu gerakkan avatar
// dengan kecepatan klip itu sendiri agar kaki tidak tergelincir
const walk = clips.clipFor('walk', avatar);
if (walk) {
  animator.play(walk, { inPlace: true, fade: 0.5 });
  speed = clipInfo(walk)?.speed ?? 0; // sudah diskalakan untuk tubuh ini
}
```

`direction` adalah `Vector3` satuan di bidang tanah; avatar menghadap +Z. `clipSkeletonFor` mengembalikan `'female'`, `'male'`, atau `null`. Empat avatar wanita dibangun di atas kerangka pria, dan fungsi ini menemukan set yang tepat untuk mereka. Berkas klip memerlukan decoder meshopt: `loadClipSet` membuat `GLTFLoader` dengan decoder tersebut, atau menerima milik Anda sendiri sebagai `{ loader }`. Panggilan dengan URL dan loader yang sama berbagi satu set; perlakukan klipnya sebagai hanya-baca. Gunakan [`clearClipSetCache`](docs/api.md#clearclipsetcacheurl-options) untuk melepas entri yang tersimpan di cache.

`AvatarAnimator` juga dapat memutar `AnimationClip` lain yang track-nya menggunakan nama tulang Biped (`Bip01 Pelvis` atau `Bip01_Pelvis`, …). `Timer` menggantikan `Clock`, yang dinyatakan usang di three.js r183 (dan memunculkan peringatan). `Timer` menjadi bagian dari `three` sejak r179: pada r160 sampai r178, impor dari `three/addons/misc/Timer.js`, dan sebelum r174 hapus juga `timer.connect(document)`, karena versi itu melakukannya sendiri.

Animator juga menjaga bounding sphere setiap mesh tetap di sekitar tubuh selama klip menggerakkannya, sehingga avatar yang berjalan menjauh dari titik awalnya tetap digambar dan dapat dipilih di sana; `bounds: false` menonaktifkannya ([caranya](docs/api.md#bounds-and-culling)).

### Ekspresi, properti, dan duduk

[`FaceExpression`](docs/api.md#face-expressions) mengatur ekspresi berdasarkan nama dan berpindah di antaranya dengan fade:

```ts
import { FaceExpression } from 'rocketbox-threejs';
const face = new FaceExpression(avatar);
face.set('happy', { fade: 0 });
```

Untuk beralih ke senyum dengan fade, hilangkan `{ fade: 0 }` dan panggil `face.update(delta)` bersama `animator.update(delta)` di loop di atas.

- [Benda di tangan](docs/wiki/Rig-and-animation.md#objects-in-the-hand) menunjukkan cara `clipProps` memilih tangan dan genggaman untuk sebuah klip, dan cara `attachToHand` membuat properti Anda mengikuti tangan.
- [Duduk di kursi](docs/wiki/Rig-and-animation.md#sit-at-a-chair) menunjukkan cara `startForEnd` menemukan tempat avatar harus berdiri agar pinggulnya mendarat di dudukan saat klip berakhir, dan cara `placementAfter` memulai klip berikutnya (berdiri) di tempat klip tersebut berakhir.

### Berganti level detail

```ts
import { Group } from 'three';
import { avatarLod, loadAvatar } from 'rocketbox-threejs';

const [mid, low] = await Promise.all([
  loadAvatar({ id: 'Male_Adult_01', lod: 'mid', baseUrl: '/avatars' }),
  loadAvatar({ id: 'Male_Adult_01', lod: 'low', baseUrl: '/avatars' }),
]);
const person = new Group();
person.add(mid.scene, low.scene);
scene.add(person);

// setiap frame: low di atas 12 m, dengan pita 10% untuk mencegah kedipan
avatarLod(camera, person, { mid, low }, { low: 12, hysteresis: 0.1 });
```

Setiap salinan memiliki kerangkanya sendiri, jadi berikan masing-masing `AvatarAnimator` tersendiri, atau animasikan hanya salinan yang sedang ditampilkan.

### Tulang

```ts
avatar.getBone('Bip01 Head'); // Bip01_Head versi GLTFLoader
avatar.getBone('Bip01'); // undefined: Bip01 adalah node root, bukan tulang
avatar.scene.getObjectByName('Bip01'); // node root
```

112 avatar memiliki 80 tulang. Female_Adult_16 memiliki 53 (tanpa tulang wajah), sedangkan Police_Female_01 dan Police_Male_02 memiliki 64 (tanpa `Bip01 MNose`): `getBone` mengembalikan `undefined` untuk tulang yang tidak ada pada rig, dan `AvatarAnimator` mengabaikan track milik tulang yang tidak ada.

### Salinan dan pembersihan

```ts
const second = avatar.clone(); // tulang dan bobot wajah sendiri, data GPU bersama
scene.add(second.scene);

second.dispose(); // data GPU tetap ada: aslinya masih menggunakannya
avatar.dispose(); // pengguna terakhir: geometri, material, dan tekstur dibebaskan
```

API lengkap, yang telah dicocokkan dengan kode sumber: [docs/api.md](docs/api.md).

## Menggunakan berkas secara langsung

Pustaka loader tidak diperlukan untuk menampilkan avatar; berkasnya hanya membutuhkan decoder meshopt dari three:

```js
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const gltf = await loader.loadAsync('/avatars/Female_Adult_01.mid.glb');
scene.add(gltf.scene);

// bentuk wajah adalah morph target pada mesh kepala dan rambut
gltf.scene.traverse((object) => {
  const index = object.morphTargetDictionary?.AK_25_JawOpen;
  if (index !== undefined) object.morphTargetInfluences[index] = 0.4;
});
```

Hal-hal yang perlu diketahui:

- GLTFLoader mengganti spasi pada nama node dengan garis bawah: `Bip01 L Thigh` menjadi `Bip01_L_Thigh` (nama aslinya disimpan di `userData.name`).
- Material rambut dan bulu mata menggunakan alpha blending. Mengatur `material.alphaTest = 0.02` dan menggambar rambut setelah tubuh (`renderOrder`) menghindari sebagian besar artefak pengurutan; loader melakukannya secara bawaan (opsi `hair`).
- Tubuh adalah mesh terpisah tanpa morph target, sehingga data morph di GPU tetap kecil; kepala dan rambut yang membawa bentuk wajah.

## Membangun dari sumber

Persyaratan:

- Node 22.12 atau yang lebih baru;
- [Blender](https://www.blender.org/) 4.2 atau yang lebih baru (diuji dengan 5.3.1), dijalankan tanpa jendela. Atur `BLENDER` ke berkas executable-nya jika Blender tidak berada di salah satu lokasi yang umum (`/Applications/Blender.app/Contents/MacOS/Blender`, `/usr/bin/blender`, `/usr/local/bin/blender`, `/snap/bin/blender`);
- ruang disk: 10.24 GB untuk berkas sumber dan sekitar 6 GB untuk hasil build (4.7 GB di antaranya adalah ekspor mentah Blender di `out/raw/`).

```bash
npm install
npm run download                   # berkas FBX, TGA, dan PNG asli, ke cache/
npm run build                      # Blender, lalu optimasi: setiap avatar, setiap level, ke out/
node pipeline/download-anims.mjs   # berkas FBX animasi, ke cache/Animations/
node pipeline/build-anims.mjs      # dua set klip, ke out/animations/
npm run package                    # zip rilis dan index.json, ke out/release/
```

`npm run download` (`pipeline/download.mjs`) mengambil 1,331 berkas sumber (10.24 GB) dari 115 avatar dari repositori Rocketbox yang telah diarsipkan pada commit tetap (`pipeline/upstream.json`) dan menatanya di `cache/` seperti di upstream: `cache/<Category>/<Name>/Export/*.fbx`, `cache/<Category>/<Name>/Textures/*.tga`, dan pratinjau PNG. Perintah ini memeriksa ukuran dan hash konten setiap berkas terhadap `pipeline/avatars.json`: berkas yang sudah ada di `cache/` dilewati jika keduanya cocok dan diunduh ulang jika tidak, sehingga unduhan dapat dihentikan lalu dijalankan kembali. Opsi: `--only <Name>`, `--category adults|children|professions`, `--jobs <n>` (bawaan 6), dan `--check`, yang memverifikasi `cache/` tanpa mengunduh. Baik berkas sumber maupun berkas hasil konversi tidak di-commit.

Proses build terdiri dari dua langkah:

1. `pipeline/convert.py` (Blender): FBX ke glTF. Membangun ulang material dari tekstur di disk, menerapkan skala dan rotasi armature agar rest pose berdiri di atas tanah dalam satuan meter, membatasi bobot skin hingga 4 per vertex, dan mengekspor shape key sebagai morph target.
2. `pipeline/build.mjs` (glTF-Transform, meshoptimizer, sharp): untuk setiap level, memindahkan tubuh ke mesh tanpa morph target, mempertahankan bentuk wajah yang dipilih, menyederhanakan mesh `low`, mengubah ukuran tekstur dan mengodekannya sebagai WebP, lalu melakukan kuantisasi dan mengompresi geometri dengan meshopt.

Build memproses beberapa avatar sekaligus; avatar yang gagal membuat proses keluar dengan kode 1, tanpa menghentikan avatar lainnya. Build tidak pernah menghapus keluaran yang tidak dapat digantinya: avatar yang sumbernya tidak ada dilewati, dan avatar yang gagal dibangun ulang tetap menyimpan berkas sebelumnya. Laporan mencantumkan avatar tanpa keluaran di bawah `failed` dan avatar yang berkasnya berasal dari build sebelumnya di bawah `stale`; `npm run package` menolak keduanya, begitu pula setiap `.glb` avatar tanpa pemberitahuan Rocketbox di `asset.copyright`. Seluruh pustaka membutuhkan sekitar 4 menit dengan `--jobs 4` pada Apple M3 Pro. Opsi:

```bash
npm run build -- --only Male_Adult_01          # satu avatar, salah satu dari 115
npm run build -- --category children           # adults, children, atau professions
npm run build -- --jobs 6                      # jumlah avatar sekaligus (bawaan 4)
npm run build -- --resume                      # lewati langkah yang output-nya lebih baru dari input-nya
npm run build -- --skip-blender                # optimasi ulang dari out/raw/
npm run build -- --morphs arkit,visemes,facs   # set: arkit, visemes, facs, sranipal, extras; atau all
```

Yang ditulisnya:

```
out/<Name>.<level>.glb    high, mid, low, dan full
out/thumbs/<Name>.webp    pratinjau upstream, 256 x 144 (pose A)
out/raw/                  ekspor Blender, temuan convert.py, log
out/report.json           ukuran, segitiga, tulang, bentuk wajah, tekstur, kegagalan
```

Thumbnail rilis berpose: `node scripts/readme-images.mjs thumbs` merender setiap avatar secara headless dengan klip `idle_breathe` (Playwright dan GPU, sekitar 20 s untuk ke-115 avatar) ke `out/thumbs-posed/<Name>.webp`, 256 x 144 seperti pratinjau yang digantikannya. Demo menampilkannya bila ada.

Selanjutnya `npm run package` (`pipeline/package.mjs`) menulis `out/release/` (atau `--out <dir>`): satu zip per level, zip thumbnail, zip animasi, dan `index.json` (lihat [Unduhan](#unduhan)). Perintah ini menolak set yang tidak lengkap: laporan yang berisi kegagalan, jumlah avatar yang berbeda dari `pipeline/avatars.json`, avatar yang dibangun dengan set `--morphs` berbeda, berkas klip yang hilang atau tidak cocok dengan `out/animations/index.json` (lihat langkah animasi di bawah), `.glb` tanpa pemberitahuan Rocketbox di `asset.copyright`, atau `out/thumbs-posed/` yang tidak memuat salah satu avatar atau berisi thumbnail berpose yang lebih lama daripada berkas `mid` avatarnya atau set klipnya (`out/animations/rocketbox-anims-<skeleton>.glb`); pesannya menyebutkan masukan yang lebih baru dan perintah untuk merender ulang thumbnail. Tanpa `out/thumbs-posed/`, perintah ini memaketkan pratinjau upstream dan menampilkan peringatan. `--allow-partial` tetap membuat paket, kecuali bila ada `.glb` avatar tanpa pemberitahuan itu. Folder tujuan hanya dikosongkan lebih dulu bila folder itu merupakan rilis sebelumnya: `out/`, root repositori, folder induk dari salah satunya, dan folder tidak kosong yang memuat apa pun yang tidak ditulis oleh skrip ini (termasuk arsip yang sudah diekstrak) ditolak dan dibiarkan utuh, sedangkan `.DS_Store`, `Thumbs.db`, dan `desktop.ini` tidak disentuh.

Satu avatar secara manual di Blender, untuk opsi yang hanya dimiliki `convert.py` (`--alpha clip` untuk rambut dengan alpha clip, `--no-roughness` untuk roughness datar); lalu optimalkan dengan `--skip-blender`:

```bash
Blender -b -P pipeline/convert.py -- --input cache/Adults/Male_Adult_01/Export \
  --name Male_Adult_01 --output out/raw/Male_Adult_01.glb \
  --report out/raw/Male_Adult_01.json [--alpha clip] [--no-roughness]
npm run build -- --skip-blender --only Male_Adult_01
```

Klip animasi memiliki dua langkahnya sendiri. Langkah ini memerlukan berkas FBX dari dua avatar referensi, `Female_Adult_01` dan `Male_Adult_01`, di `cache/`, karena setiap klip ditransfer ke rig mereka. `npm run download` penuh sudah menyertakannya; jika tidak, unduh dua avatar ini saja:

```bash
npm run download -- --only Female_Adult_01
npm run download -- --only Male_Adult_01
node pipeline/download-anims.mjs   # 50 klip FBX (133.8 MB) ke cache/Animations/<variant>/
node pipeline/build-anims.mjs      # Blender, lalu pengemasan: out/animations/
```

`download-anims.mjs` memeriksa ukuran setiap berkas dan melewati berkas yang sudah ada, sehingga dapat dihentikan lalu dijalankan kembali. `build-anims.mjs` menjalankan 4 proses Blender sekaligus (`--jobs <n>`) dan melewati klip yang ekspor mentahnya lebih baru daripada sumbernya dan laporannya menyebut sumber yang diminta `clips.json`, sehingga mengubah `source` sebuah klip akan mengonversinya ulang (dan `--pack-only`, yang memaketkan tanpa Blender, menolak ekspor dari sumber lain); `--force` mengonversi ulang semuanya dan `--only <clip>` mengonversi satu klip saja. Perintah ini menulis dua berkas klip dan `index.json` ke `out/animations/`. `npm run package` menambahkannya ke rilis sebagai `rocketbox-threejs-animations.zip` dan menolak membuat paket jika ada berkas klip yang hilang, tidak cocok dengan `index.json`, atau tidak memiliki pemberitahuan Rocketbox di `asset.copyright`.

Halaman demo menampilkan hasil yang ditulis oleh build:

```bash
npm run demo          # http://localhost:5173, menyajikan out/
npm run screenshots   # tangkapan layar headless ke docs/phase1/
```

Penampil memiliki pemilih animasi: pilih kategori dan klip, lalu atur Loop, In place, Pause, dan durasi crossfade. Penampil memuat set klip yang sesuai dengan avatar dan menunjukkan set mana yang sedang diputar.

Pustaka loader:

```bash
npm run lint       # ESLint di semua tempat, Prettier pada src/
npm run typecheck
npm test           # Vitest
npm run build:lib  # menulis src/dist/
```

## Struktur proyek

```
pipeline/   unduhan (download.mjs), konversi Blender (convert.py),
            optimasi (build.mjs), zip rilis (package.mjs),
            katalog upstream (catalog.mjs, avatars.json, animations.json),
            klip animasi (clips.json, download-anims.mjs,
            convert-anim.py, build-anims.mjs)
src/        loader rocketbox-threejs: lib/ (sumber), test/ (Vitest)
demo/       halaman Vite untuk menjelajahi avatar hasil konversi
examples/   contoh siap jalan: HTML biasa, Vite, React Three Fiber, face tracking, tabel avatar
docs/       laporan fase, katalog upstream, referensi API
cache/      berkas sumber yang diunduh (tidak di-commit)
out/        hasil build: berkas .glb, thumbs/, animations/, raw/, report.json,
            release/ (tidak di-commit)
```

## Peta jalan

- **Fase 1, selesai:** tiga avatar uji coba dikonversi dan diukur, level detail, set bentuk wajah, pustaka loader, dan demo. [docs/phase1.md](docs/phase1.md)
- **Fase 2, selesai:** seluruh 115 avatar dikonversi dalam empat level (129 MB pada `mid`, 59 MB pada `low` untuk semuanya), pengunduh dengan pemeriksaan hash, build paralel, dan zip rilis. [docs/phase2.md](docs/phase2.md)
- **Fase 3, selesai:** 25 klip animasi bersama untuk kedua kerangka, total 2.8 MB, disesuaikan dengan setiap tubuh oleh loader, serta pemilih animasi di demo. [docs/phase3.md](docs/phase3.md)
- **Berikutnya:** lebih banyak klip dari berkas animasi Rocketbox ([docs/catalog.md](docs/catalog.md#animations) mencantumkan seluruh 471 klip), opsi tekstur KTX2 untuk adegan dengan banyak avatar, dan tipe TypeScript untuk `index.json` rilis.

## Digunakan di

[![Orang Rocketbox berjalan, mengetik, dan berdiri di sebuah ruangan Three.js House Builder](docs/images/used-in-house-builder.webp)](https://ch-bas.github.io/threejs-sims-house-builder/)

**[Three.js House Builder](https://ch-bas.github.io/threejs-sims-house-builder/)** ([kode sumber](https://github.com/ch-bas/threejs-sims-house-builder)): pembuat rumah yang berjalan di browser, tempat orang berjalan, duduk, dan tinggal di rumah yang Anda bangun. rocketbox-threejs dimulai untuk memberinya manusia yang realistis.

## Berkontribusi

Laporan bug, masalah avatar, dan pull request sangat diterima: lihat [CONTRIBUTING.md](CONTRIBUTING.md) dan [kode etik](CODE_OF_CONDUCT.md). Masalah keamanan: [SECURITY.md](SECURITY.md). Perubahan dicatat di [CHANGELOG.md](CHANGELOG.md).

## Privasi

Halaman demo menghitung kunjungan dengan [GoatCounter](https://www.goatcounter.com/): tanpa cookie dan tanpa data pribadi. Halaman ini mencatat halaman dan avatar mana yang dilihat, pada level apa, serta kontrol mana yang digunakan (Talk, Copy, pencahayaan, filter, slider wajah berdasarkan nama bentuk). Teks yang diketik di kotak pencarian tidak pernah dikirim. Pustaka loader dan berkas `.glb` tidak berisi pelacakan apa pun.

## Kredit dan lisensi

Avatar dan animasi berasal dari pustaka [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox), MIT License, Copyright (c) 2020 Microsoft. Lisensinya disimpan di [LICENSE-ROCKETBOX.md](LICENSE-ROCKETBOX.md); kredit dan makalah yang perlu dikutip ada di [CREDITS.md](CREDITS.md).

Kode dalam repositori ini (pipeline, loader, demo) berlisensi MIT; lihat [LICENSE](LICENSE).

Proyek ini tidak berafiliasi dengan maupun didukung oleh Microsoft.

Terjemahan ini disediakan untuk kemudahan; README berbahasa Inggris adalah acuan resmi.
