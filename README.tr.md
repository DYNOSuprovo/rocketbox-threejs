<p align="center"><a href="README.md">English</a> · <a href="README.de.md">Deutsch</a> · <b>Türkçe</b> · <a href="README.fr.md">Français</a> · <a href="README.zh-Hans.md">中文</a> · <a href="README.ja.md">日本語</a> · <a href="README.id.md">Bahasa Indonesia</a> · <a href="README.es.md">Español</a> · <a href="README.pt-BR.md">Português</a> · <a href="README.hi.md">हिन्दी</a></p>

# rocketbox-threejs

Microsoft Rocketbox avatarları, three.js için optimize edilmiş glTF biçiminde.

[![CI](https://github.com/ch-bas/rocketbox-threejs/actions/workflows/ci.yml/badge.svg)](https://github.com/ch-bas/rocketbox-threejs/actions/workflows/ci.yml) [![Licence: MIT](https://img.shields.io/badge/licence-MIT-blue.svg)](LICENSE) [![npm](https://img.shields.io/npm/v/rocketbox-threejs.svg)](https://www.npmjs.com/package/rocketbox-threejs)

<p align="center">
  <a href="https://ch-bas.github.io/rocketbox-threejs/"><img src="docs/images/hero.webp" alt="Aynı zeminde on bir Rocketbox avatarı, ortak kliplerden pozlarla: telefonda, yürürken, el sallarken, konuşurken ve bir şey içerken" width="100%"></a>
</p>

[Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox), araştırma ve VR için hazırlanmış, rig'li, yüz blendshape'lerine sahip ve MIT lisanslı 115 insan avatarından oluşan bir kütüphanedir. Kaynak dosyaları FBX ve sıkıştırılmamış TGA dokularıdır; toplamda yaklaşık 10 GB tutar. Bu proje onları three.js'in doğrudan yükleyebildiği küçük `.glb` dosyalarına dönüştürür ve yüz şekilleri, animasyon ve ayrıntı seviyeleri için küçük bir yükleyici ekler. [Canlı demo](https://ch-bas.github.io/rocketbox-threejs/).

> **Durum:** 1., 2. ve 3. aşamalar tamamlandı. 115 avatarın tamamı hatasız
> dönüştürülüyor, dört seviyede:
>
> | Seviye | 115 avatar  | gzip     | Avatar başına |
> | ------ | ----------: | -------: | ------------: |
> | `high` |    358.5 MB | 331.2 MB |       3.12 MB |
> | `mid`  |    129.1 MB | 102.4 MB |       1.12 MB |
> | `low`  |     59.0 MB |  37.9 MB |       0.51 MB |
> | `full` |    185.3 MB | 117.6 MB |       1.61 MB |
>
> 25 ortak animasyon klibi her avatarda oynatılabilir: iskelet başına bir
> dosya, kadın klipleri için 1.32 MB ve erkek klipleri için 1.46 MB.
> Yükleyici kütüphanesi yazıldı ve test edildi. Bulgular:
> [docs/phase1.md](docs/phase1.md), [docs/phase2.md](docs/phase2.md),
> [docs/phase3.md](docs/phase3.md).

<table>
  <tr>
    <td width="50%"><a href="https://ch-bas.github.io/rocketbox-threejs/"><img src="docs/demo/gallery-desktop.jpg" alt="Demo galerisi: arama ve yaş, cinsiyet, meslek filtreleriyle avatar kartları" width="100%"></a></td>
    <td width="50%"><a href="https://ch-bas.github.io/rocketbox-threejs/"><img src="docs/demo/viewer-desktop.jpg" alt="Demo görüntüleyicisi: el sallayan Business_Female_01; seviye seçici, animasyon seçici ve dosya istatistikleriyle" width="100%"></a></td>
  </tr>
  <tr>
    <td align="center"><sub>Galeri: 115 avatarı arayın ve filtreleyin</sub></td>
    <td align="center"><sub>Görüntüleyici: ayrıntı seviyeleri, klipler, yüz şekilleri ve dosya istatistikleri</sub></td>
  </tr>
</table>

<p align="center">
  <a href="https://ch-bas.github.io/rocketbox-threejs/"><img src="docs/demo/gallery-phone.jpg" alt="Telefonda galeri" width="180"></a>&nbsp;&nbsp;
  <a href="https://ch-bas.github.io/rocketbox-threejs/"><img src="docs/demo/viewer-phone.jpg" alt="Telefonda görüntüleyici" width="180"></a>&nbsp;&nbsp;
  <a href="https://ch-bas.github.io/rocketbox-threejs/"><img src="docs/demo/viewer-phone-controls.jpg" alt="Telefonda animasyon seçici" width="180"></a>
  <br><sub>Telefonda</sub>
</p>

## Dosyaları indirme

Dönüştürülmüş dosyalar, [sürümler sayfasında](https://github.com/ch-bas/rocketbox-threejs/releases) `v0.1.0` sürümünden itibaren zip olarak yayımlanır. Her zip, tek bir seviyedeki tüm avatarları, ayrıca `index.json` (her avatarın meta verileri, dosya boyutları ve sha256 değeri), `LICENSE-ROCKETBOX.md` ve `CREDITS.md` dosyalarını içerir:

| Dosya                          |    Boyut |
| ------------------------------ | -------: |
| `rocketbox-threejs-mid.zip`    | 102.4 MB |
| `rocketbox-threejs-low.zip`    |  38.0 MB |
| `rocketbox-threejs-full.zip`   | 117.6 MB |
| `rocketbox-threejs-high.zip`   | 331.3 MB |
| `rocketbox-threejs-thumbs.zip` |   0.5 MB |
| `rocketbox-threejs-animations.zip` | 1.7 MB |

Thumbs zip'i her avatar için şeffaf arka planlı, 256 × 144 px boyutunda bir WebP küçük resim içerir. v0.1.0'dan sonraki sürümlerde bunlar pozludur: ortak kliplerden rahat bir bekleme pozu, baştan ayağa üç çeyrek açıdan, en üstteki görselin stüdyo ışığıyla ve hepsi aynı ölçekte, bu yüzden çocuklar daha küçük görünür. v0.1.0, upstream'in A pozundaki önizlemelerini içerir. Animasyon zip'i iki klip dosyasını ve bunlara ait `index.json` dosyasını içerir (bkz. [Animasyonlar](#animasyonlar)); bunu bir `animations/` klasörüne açın. Zip'lerin yanındaki `index.json` kopyası da onların boyutlarını ve sha256 değerlerini listeler. Buradaki MB, 2^20 bayttır. Tek bir avatarı kullanmak için bir seviyenin zip'ini açın ve ilgili `.glb` dosyalarını uygulamanıza kopyalayın.

## İçindekiler

- [Dosyaları indirme](#dosyaları-indirme)
- [Özellikler](#özellikler)
- [Avatarlar](#avatarlar)
- [Animasyonlar](#animasyonlar)
- [Hızlı başlangıç](#hızlı-başlangıç)
- [Dosyaları doğrudan kullanma](#dosyaları-doğrudan-kullanma)
- [Örnekler](examples/)
- [Kaynaktan derleme](#kaynaktan-derleme)
- [Proje yapısı](#proje-yapısı)
- [Yol haritası](#yol-haritası)
- [Katkıda bulunma](#katkıda-bulunma)
- [Emeği geçenler ve lisans](#emeği-geçenler-ve-lisans)

## Özellikler

- **Küçük dosyalar.** WebP dokular ve meshopt ile sıkıştırılmış geometri: avatar başına ortalama `mid` seviyesinde 1.12 MB, `low` seviyesinde 0.51 MB; kaynak dosyalar ise avatar başına 37 ile 230 MB arasında.
- **Sade glTF.** three.js'in kendi `GLTFLoader` ve `MeshoptDecoder` bileşenleriyle ya da `EXT_meshopt_compression` ve `EXT_texture_webp` uzantılarını okuyabilen herhangi bir glTF görüntüleyicide açılan standart `.glb` dosyaları.
- **Temiz rig'ler.** Birim metre, ayaklar y = 0 üzerinde, yüz +Z yönüne dönük, birim (identity) kök dönüşümü; orijinal 3ds Max Biped kemik adları ve eksenleri korunduğu için Rocketbox animasyonları kemik kemik uyuşmaya devam eder.
- **Yüz şekilleri.** Yüz takibi ve dudak senkronu için her dosyada ARKit blendshape'leri ve visemeler; upstream'deki 175 şeklin tamamı ise ayrı bir dosyada.
- **Düzeltilmiş malzemeler.** Renk haritaları artık renklendirilmiyor, saç kartları cam gibi parlamıyor, gövde ve baş hiçbir zaman saydam değil, pürüzlülük specular haritalarından türetiliyor.
- **Ortak animasyonlar.** Her iki iskelet için 25 klip (bekleme, yürüme, oturma, jestler, gündelik hareketler), 1.32 ve 1.46 MB'lık iki dosyada. Çocuklar dahil 115 avatarın hepsinde oynatılabilir.
- **Küçük bir yükleyici** (`rocketbox-threejs`, TypeScript, three.js dışında bağımlılık yok): ada göre yükleme, yüz şekillerini ada göre ayarlama, klipleri geçişli (crossfade) ve yerinde yürüme ile oynatma, klipleri her vücuda uydurma, ayrıntı seviyesini mesafeye göre değiştirme ve paylaşılan GPU kaynaklarını güvenle serbest bırakma.
- **[Yüz ifadeleri, eşyalar ve oturma](#yüz-ifadeleri-eşyalar-ve-oturma).** Yedi ifade arasında geçiş yapın, hareket eden bir ele fincan verin ya da bir oturma animasyonunu sahnenizdeki bir sandalyeyle hizalayın.

## Avatarlar

Sabitlenmiş upstream commit'inde 115 avatar var ([docs/catalog.md](docs/catalog.md)) ve hepsi dönüştürüldü:

| Kategori    |  Kadın |  Erkek |  Toplam |
| ----------- | -----: | -----: | ------: |
| Yetişkinler |     19 |     21 |      40 |
| Çocuklar    |      2 |      2 |       4 |
| Meslekler   |     20 |     51 |      71 |
| **Tümü**    | **41** | **74** | **115** |

Meslekler: iş dünyası 11, itfaiye 10, inşaat 9, sağlık 8, askeri 8, polis 8, spor 6, pilot 5, güvenlik 2; aşçı, kurye, bahçıvan ve ahşap işçiliğinden birer tane (adlar upstream öneklerinden alınmıştır).

<details>
<summary><b>115 avatarın tamamı</b></summary>
<br>
<img src="docs/images/avatars.webp" alt="115 avatarın tamamı aynı bekleme pozunda, her biri adıyla etiketli" width="100%">
</details>

### Ayrıntı seviyeleri

Her avatar dört seviyenin hepsinde `<Name>.<level>.glb` olarak yazılır:

| Seviye | Dokular  | Mesh                                          | Yüz şekilleri | Avatar başına boyut |
| ------ | -------- | --------------------------------------------- | ------------: | ------------------: |
| `mid`  | 1024 px  | tam, 4,344 ile 15,517 arası üçgen             |            67 |     0.37 – 2.15 MB |
| `low`  | 512 px   | sadeleştirilmiş: üçgenlerin %50–75'i korunur  |            67 |     0.16 – 0.96 MB |
| `full` | 1024 px  | tam                                           |           175 |     0.47 – 2.79 MB |
| `high` | 2048 px  | tam                                           |            67 |     1.16 – 7.24 MB |

Varsayılan seviye `mid`'dir; `low` kalabalıklar ve telefonlar için düşünülmüştür ve 115 avatarın genelinde üçgenlerin %62'sini korur. `.glb` dosyalarını gzip ile sunan bir sunucu `mid` seviyesinde %21, `low` seviyesinde %36 daha tasarruf sağlar (tüm avatarların toplamı üzerinden). Boyutlar 2^20 baytlık MB cinsindendir ve `out/report.json` dosyasından alınmıştır.

### Yüz şekilleri

Varsayılan dosyalar upstream'deki 175 şeklin 67'sini içerir:

- **ARKit** (52): `AK_01_BrowDownLeft` ile `AK_52_TongueOut` arası; web tabanlı yüz takibinin kullandığı set;
- **visemeler** (15): `AA_VI_00_Sil` ile `AA_VI_14_U` arası; Oculus dudak senkronu seti.

`full` seviyesi bunlara araştırma ve VR yüz takipçileri için FACS aksiyon birimlerini (`AU_…`, 48), SRanipal'ı (`SR_…`, 42) ve Headbox'ın çene, dil ve burun deliği eklerini (`HB_…`, 17) ekler. Başka seçimler `--morphs` ile derlenebilir (bkz. [Kaynaktan derleme](#kaynaktan-derleme)).

## Animasyonlar

<p align="center">
  <img src="docs/images/clips.webp" alt="Beş avatar beş klibi döngüde oynatıyor: walk, talk, wave, phone_talk ve drink">
</p>

Rocketbox animasyonları biri kadın, biri erkek olmak üzere iki iskelet üzerinde hazırlanmıştır. [Kısa listedeki](docs/catalog.md#shortlist-for-a-house-or-walkthrough-app) 25 klip her ikisi için de dönüştürülmüştür; iskelet başına bir dosya:

| Dosya                        | Klip  |   Boyut |    gzip |
| ---------------------------- | ----: | ------: | ------: |
| `rocketbox-anims-female.glb` |    25 | 1.32 MB | 0.81 MB |
| `rocketbox-anims-male.glb`   |    25 | 1.46 MB | 0.94 MB |
| `index.json`                 |       |   30 KB |         |

Bu kliplerin kaynak FBX dosyaları 133.8 MB tutar; yani glTF dosyaları 48 kat daha küçüktür. İki dosyada da aynı 25 klip adı bulunur:

| Kategori | Klipler |
| -------- | ----- |
| idle     | `idle`, `idle_breathe`, `idle_look_around`, `yawn` |
| walk     | `walk`, `stroll`, `walk_start`, `walk_stop`, `turn_left_90`, `turn_right_90` |
| sit      | `sit_down_chair`, `sit_chair_idle`, `stand_up_chair`, `sit_down_table`, `sit_table_idle`, `stand_up_table` |
| gesture  | `talk`, `listen`, `wave` |
| action   | `phone_talk`, `phone_text`, `drink`, `newspaper`, `knock_door`, `work_table` |

`index.json` her klibi kategorisi, döngü bayrağı, kök hareketi, süresi, yürüme hızı ve boyutuyla birlikte listeler. Dosyalar yalnızca animasyon verisi içerir: mesh ve skin yoktur. Klipler diğer iskeletin avatarlarında da oynatılabilir; çocuklarda da öyle, onların kalçasını yükleyici boylarına göre ölçekler. Ayrıntılar, ölçümler ve bilinen sorunlar: [docs/phase3.md](docs/phase3.md).

## Hızlı başlangıç

Kopyalayıp kullanabileceğiniz çalışır örnekler [`examples/`](examples/) klasöründe: derleme adımı gerektirmeyen tek bir HTML dosyası, Vite ile yükleyici (iki ayrıntı seviyeli bir kalabalık), React Three Fiber, MediaPipe ile yüz takibi ve bir three.js görüntüleyicinin yanında FrontFamily ile yapılmış bir avatar tablosu ([`examples/react-avatar-table/`](examples/react-avatar-table/)). Ayrıca [demo sitesinde canlı olarak deneyebilirsiniz](https://ch-bas.github.io/rocketbox-threejs/#examples).

Yükleyiciyi npm'den kurun; three.js bir peer bağımlılığıdır. Paket yalnızca ESM'dir (CommonJS derlemesi yoktur): `import` ile ya da Node 22.12+ ve 20.19+ üzerinde `require()` ile yükleyin; daha eski sürümlerde `await import('rocketbox-threejs')` kullanın:

```bash
npm install rocketbox-threejs three
```

Yükleyicinin kendisi üzerinde çalışmak için onu bu depodan derleyin ve `src/` klasörüne bağımlılık ekleyin:

```bash
npm install
npm run build:lib   # src/dist/ klasörünü yazar; yeni bir checkout'ta bundan önce dist/ yoktur
```

Uygulamanızda `npm install ../rocketbox-threejs/src` çalıştırın (ya da bir `file:` veya workspace bağımlılığı kullanın). npm paketinden farklı olarak, bu şekilde bağlanan bir kurulum deponun kendi `node_modules` klasöründeki ikinci bir three.js kopyasını çözümleyebilir; iki kopya ise `instanceof` kontrollerini ve paylaşılan durumu bozar. Vite kullanıyorsanız tekilleştirin:

```js
// vite.config.js
export default { resolve: { dedupe: ['three'] } };
```

Yükleyici three'nin `WebGPURenderer`'ı ile de çalışır: three r187 ile, WebGPU üzerinde ve onun WebGL 2 yedeği üzerinde test edilmiştir. `three/webgpu`'dan içe aktarın, ilk kareden önce `await renderer.init()` çağırın ve `three` ile `three/webgpu`'nun three'nin tek bir kopyası olduğundan emin olun. Bkz. [Oluşturucular](docs/api.md#renderers).

`.glb` dosyaları git'te değildir. Onları [sürüm zip'lerinden](#dosyaları-indirme) alın ya da derleyin (bkz. [Kaynaktan derleme](#kaynaktan-derleme)) ve uygulamanızdan, örneğin `/avatars/` altından sunun.

### Avatar yükleme

```ts
import { loadAvatar } from 'rocketbox-threejs';

const avatar = await loadAvatar({ id: 'Female_Adult_01', lod: 'mid', baseUrl: '/avatars' }, { castShadow: true });
scene.add(avatar.scene);
```

`lod` değeri `'high'`, `'mid'` (varsayılan), `'low'` veya `'full'` olabilir. Boş olmayan bir `id` kullanın. `baseUrl` içindeki sorgu dizesi dosya URL'sinin sonunda kalır. `loadAvatar` düz bir URL'yi de (`'/avatars/Female_Adult_01.full.glb'`) ve isteğe bağlı olarak kendi `GLTFLoader` örneğinizi de kabul eder; bu örnekte meshopt çözücüsünün ayarlanmış olması gerekir.

Daha yeni bir seçim bir yüklemenin önüne geçtiğinde (örneğin bir avatar seçicide), onu bir `AbortSignal` ile iptal edin: yükleme bir `AbortError` ile reddedilir, indirme durur ve kütüphane o ana kadar yüklediklerini serbest bırakır. `loadClipSet` de bir `signal` alır.

```ts
let latest: AbortController | undefined;
let shown: Avatar | undefined;

async function show(id: string) {
  latest?.abort(); // geride kalan yükleme durur, yüklediği her şey serbest bırakılır
  latest = new AbortController();
  try {
    const avatar = await loadAvatar({ id, baseUrl: '/avatars' }, { signal: latest.signal });
    shown?.dispose(); // onu sahneden de çıkarır
    shown = avatar;
    scene.add(avatar.scene);
  } catch (error) {
    if ((error as Error).name !== 'AbortError') throw error;
  }
}
```

### Yüz şekli ayarlama

```ts
avatar.setMorph('AK_44_MouthSmileLeft', 0.8);
avatar.setMorph('AK_45_MouthSmileRight', 0.8);
avatar.setMorph('AA_VI_13_O', 0.5); // "O" viseme'i

console.log([...avatar.morphs.keys()]); // dosyadaki tüm şekiller
avatar.resetMorphs();
```

`setMorph`, şekli onu taşıyan her mesh'e (baş, kirpikler) uygular ve dosyada o adda bir şekil yoksa `false` döndürür.

### Animasyon oynatma

Klip dosyalarını uygulamanızdan, örneğin `/animations/` altından sunun ve avatara uyan seti yükleyin. `clipFor`, o avatarın vücuduna uydurulmuş bir klip döndürür; `AvatarAnimator` onu geçişlerle oynatır.

```ts
import { Timer } from 'three'; // r179 veya sonrası, aşağıya bakın
import { AvatarAnimator, clipInfo, clipSetUrl, clipSkeletonFor, loadClipSet } from 'rocketbox-threejs';

// Bu avatarın iskeleti üzerinde hazırlanmış klip seti. Çocuklar iki
// iskelete de uymaz: onlar için cinsiyetlerine uygun seti seçin.
const skeleton = clipSkeletonFor(avatar) ?? (isMale ? 'male' : 'female');
const clips = await loadClipSet(clipSetUrl(skeleton, '/animations/'));
console.log(clips.names); // ['idle', 'idle_breathe', …, 'work_table']

const animator = new AvatarAnimator(avatar, { fade: 0.3 });
const idle = clips.clipFor('idle', avatar); // kalça izi bu vücuda göre ölçeklenir
if (idle) animator.play(idle);

let speed = 0; // m/s
const timer = new Timer();
timer.connect(document); // sekme gizlendikten sonra zamanda sıçrama olmaz
renderer.setAnimationLoop((time) => {
  timer.update(time);
  const delta = timer.getDelta();
  avatar.scene.position.addScaledVector(direction, speed * delta);
  animator.update(delta);
  renderer.render(scene, camera);
});

// sonra: yerinde kalan bir yürümeye geçiş yapın ve avatarı klibin
// kendi hızında hareket ettirin; böylece ayaklar kaymaz
const walk = clips.clipFor('walk', avatar);
if (walk) {
  animator.play(walk, { inPlace: true, fade: 0.5 });
  speed = clipInfo(walk)?.speed ?? 0; // zaten bu vücuda göre ölçeklenmiş
}
```

`direction`, zemin üzerinde birim uzunlukta bir `Vector3`'tür; avatarlar +Z yönüne bakar. `clipSkeletonFor`, `'female'`, `'male'` veya `null` döndürür. Dört kadın avatar erkek iskeleti üzerine kurulmuştur ve fonksiyon onlar için de doğru seti bulur. Klip dosyaları meshopt çözücüsüne ihtiyaç duyar: `loadClipSet` bu çözücüyle bir `GLTFLoader` oluşturur ya da sizinkini `{ loader }` olarak alır. Aynı URL ve yükleyiciyle yapılan çağrılar tek bir seti paylaşır; kliplerini salt okunur kabul edin. Önbellekteki bir girdiyi bırakmak için [`clearClipSetCache`](docs/api.md#clearclipsetcacheurl-options) kullanın.

`AvatarAnimator`, izleri Biped kemik adlarını (`Bip01 Pelvis` veya `Bip01_Pelvis`, …) kullanan başka herhangi bir `AnimationClip`'i de oynatır. `Timer`, three.js r183'te kullanımdan kaldırılan (uyarı loglayan) `Clock`'un yerini alır. `Timer`, r179'dan beri `three` paketinin parçasıdır: r160 ile r178 arasında onu `three/addons/misc/Timer.js` dosyasından içe aktarın; r174'ten önce `timer.connect(document)` satırını da çıkarın, çünkü o sürüm bunu kendisi yapar.

Animatör ayrıca bir klip gövdeyi hareket ettirirken her mesh'in sınırlayıcı küresini gövdenin çevresinde tutar; böylece başladığı yerden yürüyerek uzaklaşan bir avatar bulunduğu yerde çizilmeye ve seçilebilmeye devam eder; `bounds: false` bunu kapatır ([nasıl](docs/api.md#bounds-and-culling)).

### Yüz ifadeleri, eşyalar ve oturma

[`FaceExpression`](docs/api.md#face-expressions) adıyla bir ifade ayarlar ve ifadeler arasında yumuşak geçiş yapar:

```ts
import { FaceExpression } from 'rocketbox-threejs';
const face = new FaceExpression(avatar);
face.set('happy', { fade: 0 });
```

Gülümsemeye yumuşak bir geçişle varmak için `{ fade: 0 }` kısmını çıkarın ve yukarıdaki döngüde `animator.update(delta)` ile birlikte `face.update(delta)` çağırın.

- [Eldeki nesneler](docs/wiki/Rig-and-animation.md#objects-in-the-hand), `clipProps`'un bir klip için eli ve tutuşu nasıl seçtiğini ve `attachToHand`'in eşyanızın eli izlemesini nasıl sağladığını gösterir.
- [Sandalyeye oturma](docs/wiki/Rig-and-animation.md#sit-at-a-chair), klip bittiğinde kalçaların oturağa gelmesi için avatarın nerede durması gerektiğini `startForEnd`'in nasıl bulduğunu ve `placementAfter`'ın sonraki klibi (kalkma) öncekinin bittiği yerde nasıl başlattığını gösterir.

### Ayrıntı seviyesi değiştirme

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

// her karede: 12 m'nin ötesinde low, titremeye karşı %10'luk bir bantla
avatarLod(camera, person, { mid, low }, { low: 12, hysteresis: 0.1 });
```

Her kopyanın kendi iskeleti vardır; bu yüzden her birine ayrı bir `AvatarAnimator` verin ya da yalnızca görünen kopyayı canlandırın.

### Kemikler

```ts
avatar.getBone('Bip01 Head'); // GLTFLoader'daki adıyla Bip01_Head
avatar.getBone('Bip01'); // undefined: Bip01 bir kemik değil, kök düğümdür
avatar.scene.getObjectByName('Bip01'); // kök düğüm
```

112 avatarda 80 kemik vardır. Female_Adult_16'da 53 (yüz kemikleri yok), Police_Female_01 ve Police_Male_02'de 64 (`Bip01 MNose` yok) kemik bulunur: `getBone`, rig'de olmayan bir kemik için `undefined` döndürür ve `AvatarAnimator` eksik kemiklerin izlerini atlar.

### Kopyalar ve temizlik

```ts
const second = avatar.clone(); // kendi kemikleri ve yüz ağırlıkları, ortak GPU verisi
scene.add(second.scene);

second.dispose(); // GPU verisi kalır: orijinal hâlâ onu kullanıyor
avatar.dispose(); // son kullanıcı: geometriler, malzemeler ve dokular serbest bırakılır
```

Kaynak koda göre doğrulanmış API'nin tamamı: [docs/api.md](docs/api.md).

## Dosyaları doğrudan kullanma

Bir avatarı göstermek için yükleyici kütüphanesine gerek yoktur; dosyaların tek ihtiyacı three'nin meshopt çözücüsüdür:

```js
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const gltf = await loader.loadAsync('/avatars/Female_Adult_01.mid.glb');
scene.add(gltf.scene);

// yüz şekilleri, baş ve saç mesh'lerindeki morph target'lardır
gltf.scene.traverse((object) => {
  const index = object.morphTargetDictionary?.AK_25_JawOpen;
  if (index !== undefined) object.morphTargetInfluences[index] = 0.4;
});
```

Bilinmesi gerekenler:

- GLTFLoader düğüm adlarındaki boşlukları alt çizgiyle değiştirir: `Bip01 L Thigh`, `Bip01_L_Thigh` olur (orijinal ad `userData.name` içinde saklanır).
- Saç ve kirpik malzemesi alfa karışımlıdır (alpha-blended). `material.alphaTest = 0.02` ayarlamak ve saçı gövdeden sonra çizmek (`renderOrder`) sıralama kusurlarının çoğunu önler; yükleyici bunu varsayılan olarak yapar (`hair` seçeneği).
- Gövde, morph target içermeyen ayrı bir mesh'tir; bu da GPU'daki morph verisini küçük tutar. Yüz şekillerini baş ve saç taşır.

## Kaynaktan derleme

Gereksinimler:

- Node 22.12 veya üzeri;
- [Blender](https://www.blender.org/) 4.2 veya üzeri (5.3.1 ile test edildi), penceresiz çalıştırılır. Blender olağan konumlardan birinde (`/Applications/Blender.app/Contents/MacOS/Blender`, `/usr/bin/blender`, `/usr/local/bin/blender`, `/snap/bin/blender`) değilse `BLENDER` değişkenini çalıştırılabilir dosyasına ayarlayın;
- disk alanı: kaynaklar için 10.24 GB ve derleme çıktısı için yaklaşık 6 GB (bunun 4.7 GB'ı `out/raw/` içindeki ham Blender dışa aktarımlarıdır).

```bash
npm install
npm run download                   # orijinal FBX, TGA ve PNG dosyaları, cache/ içine
npm run build                      # önce Blender, sonra optimizasyon: her avatar, her seviye, out/ içine
node pipeline/download-anims.mjs   # animasyon FBX dosyaları, cache/Animations/ içine
node pipeline/build-anims.mjs      # iki klip seti, out/animations/ içine
npm run package                    # sürüm zip'leri ve index.json, out/release/ içine
```

`npm run download` (`pipeline/download.mjs`), 115 avatarın 1,331 kaynak dosyasını (10.24 GB) arşivlenmiş Rocketbox deposundan sabit bir commit'te (`pipeline/upstream.json`) indirir ve `cache/` içine upstream'deki düzende yerleştirir: `cache/<Category>/<Name>/Export/*.fbx`, `cache/<Category>/<Name>/Textures/*.tga` ve PNG önizleme. Her dosyanın boyutunu ve içerik hash'ini `pipeline/avatars.json` ile karşılaştırır: `cache/` içinde zaten bulunan bir dosya ikisi de eşleşiyorsa atlanır, eşleşmiyorsa yeniden indirilir; böylece indirme durdurulup yeniden başlatılabilir. Seçenekler: `--only <Name>`, `--category adults|children|professions`, `--jobs <n>` (varsayılan 6) ve indirme yapmadan `cache/` klasörünü doğrulayan `--check`. Ne kaynaklar ne de dönüştürülmüş dosyalar commit'lenir.

Derleme iki adımdan oluşur:

1. `pipeline/convert.py` (Blender): FBX'ten glTF'e. Malzemeleri diskteki dokulardan yeniden oluşturur, armature'ın ölçeğini ve dönüşünü uygulayarak dinlenme pozunun metre cinsinden zeminde durmasını sağlar, skin ağırlıklarını vertex başına 4 ile sınırlar ve shape key'leri morph target olarak dışa aktarır.
2. `pipeline/build.mjs` (glTF-Transform, meshoptimizer, sharp): her seviye için gövdeyi morph target içermeyen bir mesh'e taşır, seçilen yüz şekillerini korur, `low` mesh'ini sadeleştirir, dokuları yeniden boyutlandırıp WebP olarak kodlar, ardından geometriyi kuantize edip meshopt ile sıkıştırır.

Derleme birden çok avatarı aynı anda işler; başarısız olan bir avatar, diğerlerini durdurmadan çalıştırmanın 1 koduyla çıkmasına yol açar. Derleme, yerine yenisini koyamadığı çıktıyı asla silmez: kaynakları eksik olan bir avatar atlanır, yeniden derlemesi başarısız olan bir avatar ise önceki dosyalarını korur. Rapor, çıktısı olmayan avatarları `failed` altında, dosyaları önceki bir derlemeden kalan avatarları `stale` altında listeler; `npm run package` ikisini de, ayrıca `asset.copyright` alanında Rocketbox telif hakkı bildirimi olmayan her avatar `.glb` dosyasını reddeder. Kütüphanenin tamamı bir Apple M3 Pro'da `--jobs 4` ile yaklaşık 4 dakika sürer. Seçenekler:

```bash
npm run build -- --only Male_Adult_01          # tek avatar, 115'ten herhangi biri
npm run build -- --category children           # adults, children veya professions
npm run build -- --jobs 6                      # aynı anda işlenen avatar sayısı (varsayılan 4)
npm run build -- --resume                      # çıktıları girdilerinden yeni olan adımları atla
npm run build -- --skip-blender                # out/raw/ üzerinden yeniden optimize et
npm run build -- --morphs arkit,visemes,facs   # setler: arkit, visemes, facs, sranipal, extras; ya da all
```

Yazdığı dosyalar:

```
out/<Name>.<level>.glb    high, mid, low ve full
out/thumbs/<Name>.webp    upstream önizlemesi, 256 x 144 (A pozu)
out/raw/                  Blender dışa aktarımı, convert.py'nin bulguları, loglar
out/report.json           boyutlar, üçgenler, kemikler, yüz şekilleri, dokular, hatalar
```

Sürümün küçük resimleri pozludur: `node scripts/readme-images.mjs thumbs` her avatarı `idle_breathe` klibiyle görünmez bir tarayıcıda işler (Playwright ve GPU, 115'inin tamamı için yaklaşık 20 s) ve `out/thumbs-posed/<Name>.webp` olarak, yerini aldığı önizlemeler gibi 256 x 144 boyutunda yazar. Bunlar varsa demo bunları gösterir.

Ardından `npm run package` (`pipeline/package.mjs`), `out/release/` (veya `--out <dir>`) klasörünü yazar: seviye başına bir zip, küçük resim zip'i, animasyon zip'i ve `index.json` (bkz. [Dosyaları indirme](#dosyaları-indirme)). Eksik bir seti paketlemeyi reddeder: hata içeren bir rapor, `pipeline/avatars.json` dosyasındakinden farklı sayıda avatar, farklı `--morphs` setleriyle derlenmiş avatarlar, eksik olan veya `out/animations/index.json` ile eşleşmeyen klip dosyaları (aşağıdaki animasyon adımlarına bakın), `asset.copyright` alanında Rocketbox telif hakkı bildirimi olmayan bir `.glb` ya da bir avatarı eksik olan veya avatarının `mid` dosyasından ya da klip setinden (`out/animations/rocketbox-anims-<skeleton>.glb`) daha eski bir pozlu küçük resim içeren bir `out/thumbs-posed/`; ileti, daha yeni olan girdiyi ve küçük resimleri yeniden oluşturan komutu belirtir. `out/thumbs-posed/` yoksa upstream önizlemelerini paketler ve uyarı verir. `--allow-partial` yine de paketler; bir avatar `.glb` dosyasında bu bildirimin eksik olması bunun dışındadır. Hedef klasör yazma işleminden önce boşaltılır, ama yalnızca önceki bir sürümse: `out/`, deponun kök dizini, bu ikisinden birinin üst klasörü ve betiğin yazmadığı herhangi bir şey içeren (açılmış arşivler dahil) boş olmayan bir klasör reddedilir ve olduğu gibi bırakılır; `.DS_Store`, `Thumbs.db` ve `desktop.ini` dosyalarına dokunulmaz.

Yalnızca `convert.py`'de bulunan seçenekler için (alfa kesmeli saç için `--alpha clip`, düz pürüzlülük için `--no-roughness`) tek bir avatarı Blender'da elle dönüştürüp ardından `--skip-blender` ile optimize edebilirsiniz:

```bash
Blender -b -P pipeline/convert.py -- --input cache/Adults/Male_Adult_01/Export \
  --name Male_Adult_01 --output out/raw/Male_Adult_01.glb \
  --report out/raw/Male_Adult_01.json [--alpha clip] [--no-roughness]
npm run build -- --skip-blender --only Male_Adult_01
```

Animasyon kliplerinin kendi iki adımı vardır. Her klip referans avatarların rig'lerine aktarıldığı için bu adımlar, iki referans avatarın (`Female_Adult_01` ve `Male_Adult_01`) FBX dosyalarının `cache/` içinde bulunmasını gerektirir. Tam bir `npm run download` bunları içerir; aksi halde yalnızca bu ikisini indirin:

```bash
npm run download -- --only Female_Adult_01
npm run download -- --only Male_Adult_01
node pipeline/download-anims.mjs   # 50 FBX klibi (133.8 MB), cache/Animations/<variant>/ içine
node pipeline/build-anims.mjs      # önce Blender, sonra paketleme: out/animations/
```

`download-anims.mjs` her dosyanın boyutunu kontrol eder ve zaten var olan dosyaları atlar; bu yüzden durdurulup yeniden çalıştırılabilir. `build-anims.mjs` aynı anda 4 Blender süreci çalıştırır (`--jobs <n>`) ve ham dışa aktarımı kaynağından yeni olan ve raporunda `clips.json` dosyasının istediği kaynak yazan klipleri atlar; bu yüzden bir klibin `source` değerini değiştirmek onu yeniden dönüştürür (Blender olmadan paketleyen `--pack-only` ise başka bir kaynaktan gelen dışa aktarımı reddeder); `--force` hepsini yeniden dönüştürür, `--only <clip>` ise tek bir klibi dönüştürür. İki klip dosyasını ve `index.json` dosyasını `out/animations/` içine yazar. `npm run package` bunları sürüme `rocketbox-threejs-animations.zip` olarak ekler ve bir klip dosyası eksikse, `index.json` ile eşleşmiyorsa veya `asset.copyright` alanında Rocketbox telif hakkı bildirimi yoksa paketlemeyi reddeder.

Demo sayfası derlemenin ürettiği dosyalarda gezinmenizi sağlar:

```bash
npm run demo          # http://localhost:5173, out/ klasörünü sunar
npm run screenshots   # docs/phase1/ içine headless ekran görüntüleri
```

Görüntüleyicide bir animasyon seçici bulunur: bir kategori ve klip seçin; Loop, In place, Pause ve geçiş süresini değiştirin. Avatara uyan klip setini yükler ve hangisini oynattığını gösterir.

Yükleyici kütüphanesi:

```bash
npm run lint       # her yerde ESLint, src/ üzerinde Prettier
npm run typecheck
npm test           # Vitest
npm run build:lib  # src/dist/ klasörünü yazar
```

## Proje yapısı

```
pipeline/   indirme (download.mjs), Blender dönüşümü (convert.py),
            optimizasyon (build.mjs), sürüm zip'leri (package.mjs),
            upstream kataloğu (catalog.mjs, avatars.json, animations.json),
            animasyon klipleri (clips.json, download-anims.mjs,
            convert-anim.py, build-anims.mjs)
src/        rocketbox-threejs yükleyicisi: lib/ (kaynak), test/ (Vitest)
demo/       dönüştürülmüş avatarlarda gezinmek için bir Vite sayfası
examples/   çalışır örnekler: düz HTML, Vite, React Three Fiber, yüz takibi, avatar tablosu
docs/       aşama raporları, upstream kataloğu, API referansı
cache/      indirilen kaynaklar (commit'lenmez)
out/        derleme çıktısı: .glb dosyaları, thumbs/, animations/, raw/, report.json,
            release/ (commit'lenmez)
```

## Yol haritası

- **1. aşama, tamamlandı:** üç deneme avatarı dönüştürülüp ölçüldü; ayrıntı seviyeleri, yüz şekli setleri, yükleyici kütüphanesi ve demo. [docs/phase1.md](docs/phase1.md)
- **2. aşama, tamamlandı:** 115 avatarın tamamı dört seviyede dönüştürüldü (hepsi için `mid` seviyesinde 129 MB, `low` seviyesinde 59 MB); hash kontrollü indirici, paralel derleme ve sürüm zip'leri. [docs/phase2.md](docs/phase2.md)
- **3. aşama, tamamlandı:** her iki iskelet için toplam 2.8 MB tutan 25 ortak animasyon klibi, yükleyici tarafından her vücuda uydurulur; demoda bir animasyon seçici. [docs/phase3.md](docs/phase3.md)
- **Sırada:** Rocketbox animasyon dosyalarından daha fazla klip ([docs/catalog.md](docs/catalog.md#animations) 471'inin tamamını listeler), çok sayıda avatar içeren sahneler için bir KTX2 doku seçeneği ve sürümdeki `index.json` için TypeScript türleri.

## Kullanıldığı yerler

[![Three.js House Builder’da bir odada yürüyen, mesajlaşan ve duran Rocketbox insanları](docs/images/used-in-house-builder.webp)](https://ch-bas.github.io/threejs-sims-house-builder/)

**[Three.js House Builder](https://ch-bas.github.io/threejs-sims-house-builder/)** ([kaynak kod](https://github.com/ch-bas/threejs-sims-house-builder)): tarayıcıda çalışan, kurduğunuz evlerde insanların yürüdüğü, oturduğu ve yaşadığı bir ev tasarım aracı. rocketbox-threejs, ona gerçekçi insanlar kazandırmak için başlatıldı.

## Katkıda bulunma

Hata bildirimleri, avatar sorunları ve pull request'ler memnuniyetle karşılanır: [CONTRIBUTING.md](CONTRIBUTING.md) ve [davranış kuralları](CODE_OF_CONDUCT.md) belgelerine bakın. Güvenlik sorunları: [SECURITY.md](SECURITY.md). Değişiklikler [CHANGELOG.md](CHANGELOG.md) dosyasında listelenir.

## Gizlilik

Demo sayfası ziyaretleri [GoatCounter](https://www.goatcounter.com/) ile sayar: çerez yok, kişisel veri yok. Hangi sayfaların ve avatarların hangi seviyede görüntülendiğini ve hangi kontrollerin kullanıldığını (Talk, Copy, aydınlatma, filtreler, şekil adına göre yüz kaydırıcıları) kaydeder. Arama kutusuna yazılan metin asla gönderilmez. Yükleyici kütüphanesi ve `.glb` dosyaları hiçbir izleme içermez.

## Emeği geçenler ve lisans

Avatarlar ve animasyonlar [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) kütüphanesinden alınmıştır; MIT License, Copyright (c) 2020 Microsoft. Lisansları [LICENSE-ROCKETBOX.md](LICENSE-ROCKETBOX.md) dosyasında korunmaktadır; emeği geçenler ve atıf yapılacak makale [CREDITS.md](CREDITS.md) dosyasındadır.

Bu depodaki kod (pipeline, yükleyici, demo) MIT lisanslıdır; bkz. [LICENSE](LICENSE).

Bu proje Microsoft ile bağlantılı değildir ve Microsoft tarafından onaylanmamıştır.

Bu çeviri kolaylık amacıyla sunulmuştur; esas alınacak metin İngilizce README'dir.
