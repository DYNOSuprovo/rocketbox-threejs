<p align="center"><a href="README.md">English</a> · <a href="README.de.md">Deutsch</a> · <a href="README.tr.md">Türkçe</a> · <a href="README.fr.md">Français</a> · <a href="README.zh-Hans.md">中文</a> · <a href="README.ja.md">日本語</a> · <a href="README.id.md">Bahasa Indonesia</a> · <a href="README.es.md">Español</a> · <a href="README.pt-BR.md">Português</a> · <b>हिन्दी</b></p>

# rocketbox-threejs

Microsoft Rocketbox के अवतार, three.js के लिए ऑप्टिमाइज़ किए गए glTF में बदले हुए।

[![CI](https://github.com/ch-bas/rocketbox-threejs/actions/workflows/ci.yml/badge.svg)](https://github.com/ch-bas/rocketbox-threejs/actions/workflows/ci.yml) [![Licence: MIT](https://img.shields.io/badge/licence-MIT-blue.svg)](LICENSE) [![npm](https://img.shields.io/npm/v/rocketbox-threejs.svg)](https://www.npmjs.com/package/rocketbox-threejs)

<p align="center">
  <a href="https://ch-bas.github.io/rocketbox-threejs/"><img src="docs/images/hero.webp" alt="एक ही फ़र्श पर ग्यारह Rocketbox अवतार, साझा क्लिपों के पोज़ में: फ़ोन पर बात करते, चलते, हाथ हिलाते, बोलते और पीते हुए" width="100%"></a>
</p>

[Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) 115 रिग किए हुए, MIT लाइसेंस वाले मानव अवतारों की एक लाइब्रेरी है, जिनमें चेहरे के blendshapes भी हैं; इसे रिसर्च और VR के लिए बनाया गया था। इसके सोर्स FBX फ़ाइलें और बिना कंप्रेस किए TGA टेक्सचर हैं, कुल मिलाकर लगभग 10 GB। यह प्रोजेक्ट उन्हें छोटी `.glb` फ़ाइलों में बदलता है, जिन्हें three.js सीधे लोड कर सकता है, और साथ में फ़ेस शेप, एनिमेशन और डिटेल लेवल के लिए एक छोटा लोडर देता है। [लाइव डेमो](https://ch-bas.github.io/rocketbox-threejs/)।

> **स्थिति:** फ़ेज़ 1, 2 और 3 पूरे हो चुके हैं। सभी 115 अवतार कन्वर्ट होते हैं,
> एक भी फ़ेल नहीं होता, चार लेवल में:
>
> | लेवल   | 115 अवतार   | gzip     | प्रति अवतार |
> | ------ | ----------: | -------: | ---------: |
> | `high` |    358.5 MB | 331.2 MB |    3.12 MB |
> | `mid`  |    129.1 MB | 102.4 MB |    1.12 MB |
> | `low`  |     59.0 MB |  37.9 MB |    0.51 MB |
> | `full` |    185.3 MB | 117.6 MB |    1.61 MB |
>
> 25 साझा एनिमेशन क्लिप हर अवतार पर चलती हैं: हर skeleton के लिए एक फ़ाइल,
> महिला क्लिप के लिए 1.32 MB और पुरुष क्लिप के लिए 1.46 MB। लोडर लाइब्रेरी
> लिखी और टेस्ट की जा चुकी है। निष्कर्ष:
> [docs/phase1.md](docs/phase1.md), [docs/phase2.md](docs/phase2.md),
> [docs/phase3.md](docs/phase3.md)।

<table>
  <tr>
    <td width="50%"><a href="https://ch-bas.github.io/rocketbox-threejs/"><img src="docs/demo/gallery-desktop.jpg" alt="डेमो की गैलरी: अवतार कार्ड, खोज और उम्र, जेंडर व पेशे के फ़िल्टर के साथ" width="100%"></a></td>
    <td width="50%"><a href="https://ch-bas.github.io/rocketbox-threejs/"><img src="docs/demo/viewer-desktop.jpg" alt="डेमो का व्यूअर: हाथ हिलाती Business_Female_01, लेवल स्विच, एनिमेशन चुनने के विकल्प और फ़ाइल आँकड़ों के साथ" width="100%"></a></td>
  </tr>
  <tr>
    <td align="center"><sub>गैलरी: 115 अवतार खोजें और फ़िल्टर करें</sub></td>
    <td align="center"><sub>व्यूअर: डिटेल लेवल, क्लिप, फ़ेस शेप और फ़ाइल आँकड़े</sub></td>
  </tr>
</table>

<p align="center">
  <a href="https://ch-bas.github.io/rocketbox-threejs/"><img src="docs/demo/gallery-phone.jpg" alt="फ़ोन पर गैलरी" width="180"></a>&nbsp;&nbsp;
  <a href="https://ch-bas.github.io/rocketbox-threejs/"><img src="docs/demo/viewer-phone.jpg" alt="फ़ोन पर व्यूअर" width="180"></a>&nbsp;&nbsp;
  <a href="https://ch-bas.github.io/rocketbox-threejs/"><img src="docs/demo/viewer-phone-controls.jpg" alt="फ़ोन पर एनिमेशन चुनना" width="180"></a>
  <br><sub>फ़ोन पर</sub>
</p>

## डाउनलोड

कन्वर्ट की गई फ़ाइलें [releases पेज](https://github.com/ch-bas/rocketbox-threejs/releases) पर zip के रूप में प्रकाशित की जाती हैं, रिलीज़ `v0.1.0` से आगे। हर zip में एक लेवल के सभी अवतार होते हैं, साथ में `index.json` (हर अवतार का मेटाडेटा, फ़ाइल साइज़ और sha256), `LICENSE-ROCKETBOX.md` और `CREDITS.md`:

| फ़ाइल                          |    साइज़ |
| ------------------------------ | -------: |
| `rocketbox-threejs-mid.zip`    | 102.4 MB |
| `rocketbox-threejs-low.zip`    |  38.0 MB |
| `rocketbox-threejs-full.zip`   | 117.6 MB |
| `rocketbox-threejs-high.zip`   | 331.3 MB |
| `rocketbox-threejs-thumbs.zip` |   0.5 MB |
| `rocketbox-threejs-animations.zip` | 1.7 MB |

thumbs zip में हर अवतार का 256 × 144 px का WebP थंबनेल है, पारदर्शी बैकग्राउंड पर। v0.1.0 के बाद ये पोज़ में हैं: साझा क्लिप से एक आरामदेह idle पोज़, सिर से पैर तक तीन-चौथाई व्यू, ऊपर वाली तस्वीर जैसी स्टूडियो लाइट, और सब एक ही स्केल पर, इसलिए बच्चे छोटे दिखते हैं। v0.1.0 में upstream के A-pose प्रीव्यू हैं। animations zip में दो क्लिप फ़ाइलें और उनकी अपनी `index.json` है (देखें [एनिमेशन](#एनिमेशन)); इसे `animations/` फ़ोल्डर में अनज़िप करें। zip फ़ाइलों के साथ रखी `index.json` की एक कॉपी में भी उनके साइज़ और sha256 दिए गए हैं। यहाँ MB का मतलब 2^20 बाइट है। किसी एक अवतार का इस्तेमाल करने के लिए, किसी लेवल को अनज़िप करें और उसकी `.glb` फ़ाइलें अपने ऐप में कॉपी कर लें।

## विषय-सूची

- [डाउनलोड](#डाउनलोड)
- [विशेषताएँ](#विशेषताएँ)
- [अवतार](#अवतार)
- [एनिमेशन](#एनिमेशन)
- [क्विक स्टार्ट](#क्विक-स्टार्ट)
- [फ़ाइलों का सीधा इस्तेमाल](#फ़ाइलों-का-सीधा-इस्तेमाल)
- [उदाहरण](examples/)
- [सोर्स से बिल्ड करना](#सोर्स-से-बिल्ड-करना)
- [प्रोजेक्ट की संरचना](#प्रोजेक्ट-की-संरचना)
- [रोडमैप](#रोडमैप)
- [योगदान](#योगदान)
- [क्रेडिट और लाइसेंस](#क्रेडिट-और-लाइसेंस)

## विशेषताएँ

- **छोटी फ़ाइलें।** WebP टेक्सचर और meshopt से कंप्रेस की गई ज्योमेट्री: औसतन `mid` पर प्रति अवतार 1.12 MB और `low` पर 0.51 MB, जबकि हर अवतार की सोर्स फ़ाइलें 37 से 230 MB की हैं।
- **सादा glTF।** मानक `.glb` फ़ाइलें, जो three.js के अपने `GLTFLoader` और `MeshoptDecoder` से लोड होती हैं, या किसी भी ऐसे glTF व्यूअर में खुलती हैं जो `EXT_meshopt_compression` और `EXT_texture_webp` पढ़ता हो।
- **साफ़ रिग।** मीटर में माप, पैर y = 0 पर, चेहरा +Z की ओर, identity root, और 3ds Max Biped के मूल bone नाम और axes, ताकि Rocketbox एनिमेशन अब भी हर bone से मेल खाएँ।
- **फ़ेस शेप।** हर फ़ाइल में ARKit blendshapes और visemes, फ़ेस ट्रैकिंग और लिप सिंक के लिए; upstream के सभी 175 शेप एक अलग फ़ाइल में।
- **सुधारे गए मटीरियल।** कलर मैप पर अब कोई रंगत नहीं, बालों के कार्ड कांच की तरह नहीं चमकते, शरीर और सिर कभी पारदर्शी नहीं होते, और roughness specular मैप से निकाली जाती है।
- **साझा एनिमेशन।** दोनों skeletons के लिए 25 क्लिप (idle, चलना, बैठना, हाव-भाव, रोज़मर्रा के काम), 1.32 और 1.46 MB की दो फ़ाइलों में। ये बच्चों समेत सभी 115 अवतारों पर चलती हैं।
- **एक छोटा लोडर** (`rocketbox-threejs`, TypeScript, three.js के अलावा कोई dependency नहीं): नाम से लोड करें, नाम से फ़ेस शेप सेट करें, crossfade और in-place walking के साथ क्लिप चलाएँ, क्लिप को हर शरीर के हिसाब से फ़िट करें, दूरी के हिसाब से डिटेल लेवल बदलें, और साझा GPU रिसोर्स सुरक्षित तरीके से dispose करें।
- **[एक्सप्रेशन, प्रॉप्स और बैठना](#एक्सप्रेशन-प्रॉप्स-और-बैठना)।** सात एक्सप्रेशन के बीच fade करें, चलते हुए हाथ में कप थमाएँ, या बैठने के एनिमेशन को अपने सीन की किसी कुर्सी के साथ मिलाएँ।

## अवतार

पिन किए गए upstream कमिट में 115 अवतार हैं ([docs/catalog.md](docs/catalog.md)), और सभी कन्वर्ट किए गए हैं:

| कैटेगरी     |  महिला |  पुरुष |     कुल |
| ----------- | -----: | -----: | ------: |
| वयस्क       |     19 |     21 |      40 |
| बच्चे       |      2 |      2 |       4 |
| पेशेवर      |     20 |     51 |      71 |
| **सभी**     | **41** | **74** | **115** |

पेशे: बिज़नेस 11, फ़ायर 10, कंस्ट्रक्शन 9, मेडिकल 8, मिलिट्री 8, पुलिस 8, स्पोर्ट्स 6, पायलट 5, सिक्योरिटी 2, और शेफ़, डिलीवरी, माली और लकड़ी के काम (wood) का एक-एक (नाम upstream के prefixes से लिए गए हैं)।

<details>
<summary><b>सभी 115 अवतार</b></summary>
<br>
<img src="docs/images/avatars.webp" alt="एक ही आइडल पोज़ में सभी 115 अवतार, हर एक पर उसका नाम" width="100%">
</details>

### डिटेल लेवल

हर अवतार `<Name>.<level>.glb` के रूप में, चारों लेवल में लिखा जाता है:

| लेवल   | टेक्सचर  | मेश                                           | फ़ेस शेप | प्रति अवतार साइज़ |
| ------ | -------- | --------------------------------------------- | ----------: | --------------: |
| `mid`  | 1024 px  | पूरा, 4,344 से 15,517 त्रिभुज                 |          67 | 0.37 से 2.15 MB |
| `low`  | 512 px   | सरल किया गया: 50 से 75% त्रिभुज रखे गए         |          67 | 0.16 से 0.96 MB |
| `full` | 1024 px  | पूरा                                          |         175 | 0.47 से 2.79 MB |
| `high` | 2048 px  | पूरा                                          |          67 | 1.16 से 7.24 MB |

`mid` डिफ़ॉल्ट है; `low` भीड़ और फ़ोन के लिए है; सभी 115 अवतारों को मिलाकर यह 62% त्रिभुज रखता है। जो सर्वर `.glb` फ़ाइलों को gzip करता है, वह `mid` पर 21% और `low` पर 36% और बचाता है (सभी अवतारों का कुल)। साइज़ 2^20 बाइट वाले MB में हैं, `out/report.json` से।

### फ़ेस शेप

डिफ़ॉल्ट फ़ाइलें upstream के 175 शेप में से 67 रखती हैं:

- **ARKit** (52): `AK_01_BrowDownLeft` से `AK_52_TongueOut` तक, वही सेट जो वेब फ़ेस ट्रैकिंग इस्तेमाल करती है;
- **visemes** (15): `AA_VI_00_Sil` से `AA_VI_14_U` तक, Oculus का लिप-सिंक सेट।

`full` इसके अलावा FACS action units (`AU_…`, 48), SRanipal (`SR_…`, 42) और Headbox के जबड़े, जीभ और नथुनों वाले अतिरिक्त शेप (`HB_…`, 17) जोड़ता है, रिसर्च और VR फ़ेस ट्रैकर्स के लिए। दूसरे सेलेक्शन `--morphs` से बिल्ड किए जा सकते हैं (देखें [सोर्स से बिल्ड करना](#सोर्स-से-बिल्ड-करना))।

## एनिमेशन

<p align="center">
  <img src="docs/images/clips.webp" alt="पाँच अवतार लूप में पाँच क्लिप चलाते हुए: walk, talk, wave, phone_talk और drink">
</p>

Rocketbox के एनिमेशन दो skeletons पर बनाए गए थे, एक महिला और एक पुरुष। [shortlist](docs/catalog.md#shortlist-for-a-house-or-walkthrough-app) की 25 क्लिप दोनों के लिए कन्वर्ट की गई हैं, हर skeleton के लिए एक फ़ाइल:

| फ़ाइल                        | क्लिप |   साइज़ |    gzip |
| ---------------------------- | ----: | ------: | ------: |
| `rocketbox-anims-female.glb` |    25 | 1.32 MB | 0.81 MB |
| `rocketbox-anims-male.glb`   |    25 | 1.46 MB | 0.94 MB |
| `index.json`                 |       |   30 KB |         |

इन क्लिप की सोर्स FBX फ़ाइलें 133.8 MB की हैं, यानी glTF फ़ाइलें 48 गुना छोटी हैं। दोनों फ़ाइलों में वही 25 क्लिप नाम हैं:

| कैटेगरी  | क्लिप |
| -------- | ----- |
| idle     | `idle`, `idle_breathe`, `idle_look_around`, `yawn` |
| walk     | `walk`, `stroll`, `walk_start`, `walk_stop`, `turn_left_90`, `turn_right_90` |
| sit      | `sit_down_chair`, `sit_chair_idle`, `stand_up_chair`, `sit_down_table`, `sit_table_idle`, `stand_up_table` |
| gesture  | `talk`, `listen`, `wave` |
| action   | `phone_talk`, `phone_text`, `drink`, `newspaper`, `knock_door`, `work_table` |

`index.json` में हर क्लिप की कैटेगरी, loop फ़्लैग, root motion, अवधि, चलने की गति और साइज़ दिए गए हैं। इन फ़ाइलों में सिर्फ़ एनिमेशन डेटा है: न मेश, न skin। क्लिप दूसरे skeleton वाले अवतारों पर भी चलती हैं, और बच्चों पर भी, जिनके hips को लोडर उनके आकार के हिसाब से scale करता है। विवरण, माप और ज्ञात समस्याएँ: [docs/phase3.md](docs/phase3.md)।

## क्विक स्टार्ट

कॉपी करने लायक चलने वाले उदाहरण [`examples/`](examples/) में हैं: बिना बिल्ड स्टेप वाली एक HTML फ़ाइल, Vite के साथ लोडर (डिटेल के दो लेवल वाली एक भीड़), React Three Fiber, MediaPipe फ़ेस ट्रैकिंग, और three.js व्यूअर के साथ FrontFamily से बनी अवतार टेबल ([`examples/react-avatar-table/`](examples/react-avatar-table/))। आप इन्हें [डेमो साइट पर लाइव आज़मा भी सकते हैं](https://ch-bas.github.io/rocketbox-threejs/#examples)।

लोडर को npm से इंस्टॉल करें; three.js एक peer dependency है। यह पैकेज केवल ESM है (कोई CommonJS build नहीं है): इसे `import` से लोड करें, या Node 22.12+ और 20.19+ पर `require()` से; पुराने वर्ज़न पर `await import('rocketbox-threejs')` इस्तेमाल करें:

```bash
npm install rocketbox-threejs three
```

ख़ुद लोडर पर काम करने के लिए, इसे इसी रिपॉज़िटरी से बिल्ड करें और `src/` फ़ोल्डर को dependency बनाएँ:

```bash
npm install
npm run build:lib   # src/dist/ लिखता है; नए checkout में तब तक dist/ नहीं होता
```

अपने ऐप में `npm install ../rocketbox-threejs/src` चलाएँ (या `file:` या workspace dependency इस्तेमाल करें)। npm पैकेज के विपरीत, इस तरह का linked install three.js की दूसरी कॉपी, यानी रिपॉज़िटरी के अपने `node_modules` वाली, resolve कर सकता है, और दो कॉपियाँ `instanceof` जाँच और साझा state को तोड़ देती हैं। Vite में इसे dedupe करें:

```js
// vite.config.js
export default { resolve: { dedupe: ['three'] } };
```

लोडर three के `WebGPURenderer` के साथ भी काम करता है: three r187 के साथ, WebGPU पर और उसके WebGL 2 fallback पर टेस्ट किया गया है। `three/webgpu` से import करें, पहले frame से पहले `await renderer.init()` कॉल करें, और पक्का करें कि `three` और `three/webgpu` three की एक ही कॉपी हों। देखें [Renderers](docs/api.md#renderers)।

`.glb` फ़ाइलें git में नहीं हैं। उन्हें [रिलीज़ zip](#डाउनलोड) से लें, या बिल्ड करें (देखें [सोर्स से बिल्ड करना](#सोर्स-से-बिल्ड-करना)), और अपने ऐप से serve करें, उदाहरण के लिए `/avatars/` से।

### अवतार लोड करना

```ts
import { loadAvatar } from 'rocketbox-threejs';

const avatar = await loadAvatar({ id: 'Female_Adult_01', lod: 'mid', baseUrl: '/avatars' }, { castShadow: true });
scene.add(avatar.scene);
```

`lod` का मान `'high'`, `'mid'` (डिफ़ॉल्ट), `'low'` या `'full'` होता है। ऐसा `id` दें जो खाली न हो। `baseUrl` में दी गई query फ़ाइल के URL के अंत में बनी रहती है। `loadAvatar` एक सादा URL (`'/avatars/Female_Adult_01.full.glb'`) भी लेता है, और वैकल्पिक रूप से आपका अपना `GLTFLoader`, जिसमें meshopt डिकोडर सेट होना चाहिए।

जब कोई नया चुनाव किसी लोड से आगे निकल जाए (जैसे अवतार चुनने वाली सूची में), तो उसे `AbortSignal` से रद्द करें: लोड `AbortError` के साथ reject होता है, डाउनलोड रुक जाता है, और लाइब्रेरी वह सब free कर देती है जो वह लोड कर चुकी थी। `loadClipSet` भी `signal` लेता है।

```ts
let latest: AbortController | undefined;
let shown: Avatar | undefined;

async function show(id: string) {
  latest?.abort(); // पीछे छूटा लोड रुक जाता है, और उसने जो लोड किया था वह free हो जाता है
  latest = new AbortController();
  try {
    const avatar = await loadAvatar({ id, baseUrl: '/avatars' }, { signal: latest.signal });
    shown?.dispose(); // इसे सीन से भी हटा देता है
    shown = avatar;
    scene.add(avatar.scene);
  } catch (error) {
    if ((error as Error).name !== 'AbortError') throw error;
  }
}
```

### फ़ेस शेप सेट करना

```ts
avatar.setMorph('AK_44_MouthSmileLeft', 0.8);
avatar.setMorph('AK_45_MouthSmileRight', 0.8);
avatar.setMorph('AA_VI_13_O', 0.5); // viseme "O"

console.log([...avatar.morphs.keys()]); // फ़ाइल का हर शेप
avatar.resetMorphs();
```

`setMorph` उस शेप को हर उस मेश पर सेट करता है जिसमें वह है (सिर, पलकें), और अगर फ़ाइल में उस नाम का कोई शेप नहीं है तो `false` लौटाता है।

### एनिमेशन चलाना

क्लिप फ़ाइलें अपने ऐप से serve करें, उदाहरण के लिए `/animations/` से, और वह सेट लोड करें जो अवतार पर फ़िट बैठता है। `clipFor` उस अवतार के शरीर के हिसाब से फ़िट की गई क्लिप लौटाता है; `AvatarAnimator` उसे crossfade के साथ चलाता है।

```ts
import { Timer } from 'three'; // r179 या उसके बाद, नीचे देखें
import { AvatarAnimator, clipInfo, clipSetUrl, clipSkeletonFor, loadClipSet } from 'rocketbox-threejs';

// इस अवतार के skeleton पर बना क्लिप सेट। बच्चे किसी भी skeleton से मेल
// नहीं खाते: उनके लिए उनके जेंडर वाला सेट चुनें।
const skeleton = clipSkeletonFor(avatar) ?? (isMale ? 'male' : 'female');
const clips = await loadClipSet(clipSetUrl(skeleton, '/animations/'));
console.log(clips.names); // ['idle', 'idle_breathe', …, 'work_table']

const animator = new AvatarAnimator(avatar, { fade: 0.3 });
const idle = clips.clipFor('idle', avatar); // hip ट्रैक इस शरीर के हिसाब से scale किया गया
if (idle) animator.play(idle);

let speed = 0; // m/s
const timer = new Timer();
timer.connect(document); // टैब छिपने के बाद समय में कोई छलाँग नहीं
renderer.setAnimationLoop((time) => {
  timer.update(time);
  const delta = timer.getDelta();
  avatar.scene.position.addScaledVector(direction, speed * delta);
  animator.update(delta);
  renderer.render(scene, camera);
});

// बाद में: अपनी जगह पर रहने वाली walk पर crossfade करें, और अवतार को
// क्लिप की अपनी गति से आगे बढ़ाएँ, ताकि पैर न फिसलें
const walk = clips.clipFor('walk', avatar);
if (walk) {
  animator.play(walk, { inPlace: true, fade: 0.5 });
  speed = clipInfo(walk)?.speed ?? 0; // पहले से इस शरीर के हिसाब से scale की हुई
}
```

`direction` ज़मीन पर एक unit `Vector3` है; अवतारों का चेहरा +Z की ओर है। `clipSkeletonFor` `'female'`, `'male'` या `null` लौटाता है। चार महिलाएँ पुरुष skeleton पर बनी हैं, और यह उनके लिए भी सही सेट ढूँढ लेता है। क्लिप फ़ाइलों को meshopt डिकोडर चाहिए: `loadClipSet` उसके साथ एक `GLTFLoader` बनाता है, या `{ loader }` के रूप में आपका अपना ले लेता है। एक ही URL और loader वाली कॉल एक ही सेट साझा करती हैं; उसके क्लिप को केवल पढ़ने के लिए मानें। कैश की गई किसी एंट्री को छोड़ने के लिए [`clearClipSetCache`](docs/api.md#clearclipsetcacheurl-options) का उपयोग करें।

`AvatarAnimator` कोई भी दूसरा `AnimationClip` भी चला सकता है जिसके ट्रैक Biped bone नाम (`Bip01 Pelvis` या `Bip01_Pelvis`, …) इस्तेमाल करते हों। `Timer`, `Clock` की जगह लेता है, जिसे three.js r183 में deprecate कर दिया गया है (यह एक warning लॉग करता है)। `Timer` r179 से `three` का हिस्सा है: r160 से r178 तक इसे `three/addons/misc/Timer.js` से import करें, और r174 से पहले `timer.connect(document)` भी हटा दें, क्योंकि वह वर्ज़न यह काम खुद करता है।

जब कोई क्लिप शरीर को हिलाता है, तब एनिमेटर हर मेश के bounding sphere को भी शरीर के आसपास बनाए रखता है, इसलिए जो अवतार अपनी शुरुआती जगह से चलकर दूर चला जाता है वह वहाँ भी ड्रॉ होता है और pick किया जा सकता है; `bounds: false` इसे बंद कर देता है ([कैसे](docs/api.md#bounds-and-culling))।

### एक्सप्रेशन, प्रॉप्स और बैठना

[`FaceExpression`](docs/api.md#face-expressions) नाम से एक्सप्रेशन सेट करता है और उनके बीच fade करता है:

```ts
import { FaceExpression } from 'rocketbox-threejs';
const face = new FaceExpression(avatar);
face.set('happy', { fade: 0 });
```

मुस्कान में fade होने के लिए `{ fade: 0 }` हटा दें और ऊपर वाले लूप में `animator.update(delta)` के साथ `face.update(delta)` भी कॉल करें।

- [हाथ में चीज़ें](docs/wiki/Rig-and-animation.md#objects-in-the-hand) दिखाता है कि `clipProps` किसी क्लिप के लिए हाथ और पकड़ (grip) कैसे चुनता है, और `attachToHand` आपके prop को हाथ के साथ कैसे चलाता है।
- [कुर्सी पर बैठना](docs/wiki/Rig-and-animation.md#sit-at-a-chair) दिखाता है कि `startForEnd` कैसे पता लगाता है कि अवतार को कहाँ खड़ा होना चाहिए ताकि क्लिप खत्म होने पर उसके कूल्हे सीट पर आएँ, और `placementAfter` अगली क्लिप (उठना) वहीं से कैसे शुरू करता है जहाँ पिछली क्लिप खत्म हुई थी।

### डिटेल लेवल बदलना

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

// हर फ़्रेम: 12 m से आगे low, फ़्लिकर रोकने के लिए 10% का बैंड
avatarLod(camera, person, { mid, low }, { low: 12, hysteresis: 0.1 });
```

हर कॉपी का अपना skeleton होता है, इसलिए हर एक को अपना `AvatarAnimator` दें, या सिर्फ़ उसी को एनिमेट करें जो दिख रही है।

### बोन्स

```ts
avatar.getBone('Bip01 Head'); // GLTFLoader का Bip01_Head
avatar.getBone('Bip01'); // undefined: Bip01 root node है, bone नहीं
avatar.scene.getObjectByName('Bip01'); // root node
```

112 अवतारों में 80 bones हैं। Female_Adult_16 में 53 हैं (चेहरे के bones नहीं), Police_Female_01 और Police_Male_02 में 64 हैं (`Bip01 MNose` नहीं): रिग में जो bone नहीं है उसके लिए `getBone` `undefined` लौटाता है, और `AvatarAnimator` गायब bones के ट्रैक छोड़ देता है।

### कॉपी और क्लीन-अप

```ts
const second = avatar.clone(); // अपने bones और face weights, साझा GPU डेटा
scene.add(second.scene);

second.dispose(); // GPU डेटा बना रहता है: मूल अवतार अब भी इसे इस्तेमाल करता है
avatar.dispose(); // आख़िरी उपयोगकर्ता: ज्योमेट्री, मटीरियल और टेक्सचर free हो जाते हैं
```

पूरी API, सोर्स से मिलान करके: [docs/api.md](docs/api.md)।

## फ़ाइलों का सीधा इस्तेमाल

अवतार दिखाने के लिए किसी लोडर लाइब्रेरी की ज़रूरत नहीं है; फ़ाइलों को बस three का meshopt डिकोडर चाहिए:

```js
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const gltf = await loader.loadAsync('/avatars/Female_Adult_01.mid.glb');
scene.add(gltf.scene);

// फ़ेस शेप सिर और बालों के मेश पर morph targets हैं
gltf.scene.traverse((object) => {
  const index = object.morphTargetDictionary?.AK_25_JawOpen;
  if (index !== undefined) object.morphTargetInfluences[index] = 0.4;
});
```

ध्यान देने वाली बातें:

- GLTFLoader नोड नामों के spaces को underscores से बदल देता है: `Bip01 L Thigh`, `Bip01_L_Thigh` बन जाता है (मूल नाम `userData.name` में रहता है)।
- बालों और पलकों का मटीरियल alpha-blended है। `material.alphaTest = 0.02` सेट करने और बालों को शरीर के बाद ड्रॉ करने (`renderOrder`) से sorting की ज़्यादातर गड़बड़ियाँ नहीं आतीं; लोडर डिफ़ॉल्ट रूप से यही करता है (इसका `hair` विकल्प)।
- शरीर बिना morph targets वाला एक अलग मेश है, जिससे GPU का morph डेटा छोटा रहता है; फ़ेस शेप सिर और बालों में होते हैं।

## सोर्स से बिल्ड करना

ज़रूरतें:

- Node 22.12 या बाद का;
- [Blender](https://www.blender.org/) 4.2 या बाद का (5.3.1 के साथ टेस्ट किया गया), बिना विंडो के चलाया गया। अगर यह सामान्य जगहों (`/Applications/Blender.app/Contents/MacOS/Blender`, `/usr/bin/blender`, `/usr/local/bin/blender`, `/snap/bin/blender`) में से किसी पर नहीं है तो `BLENDER` को इसके executable पर सेट करें;
- डिस्क स्पेस: सोर्स के लिए 10.24 GB और बिल्ड आउटपुट के लिए लगभग 6 GB (जिसमें से 4.7 GB `out/raw/` में Blender के raw exports हैं)।

```bash
npm install
npm run download                   # मूल FBX, TGA और PNG फ़ाइलें, cache/ में
npm run build                      # पहले Blender, फिर ऑप्टिमाइज़: हर अवतार, हर लेवल, out/ में
node pipeline/download-anims.mjs   # एनिमेशन की FBX फ़ाइलें, cache/Animations/ में
node pipeline/build-anims.mjs      # दोनों क्लिप सेट, out/animations/ में
npm run package                    # रिलीज़ zip और index.json, out/release/ में
```

`npm run download` (`pipeline/download.mjs`) 115 अवतारों की 1,331 सोर्स फ़ाइलें (10.24 GB) archive किए गए Rocketbox रिपॉज़िटरी के एक तय कमिट (`pipeline/upstream.json`) से लेता है और उन्हें `cache/` में upstream की तरह ही रखता है: `cache/<Category>/<Name>/Export/*.fbx`, `cache/<Category>/<Name>/Textures/*.tga` और PNG प्रीव्यू। यह हर फ़ाइल का साइज़ और content hash `pipeline/avatars.json` से जाँचता है: `cache/` में पहले से मौजूद फ़ाइल दोनों मेल खाने पर छोड़ दी जाती है और न मिलने पर फिर से डाउनलोड होती है, इसलिए डाउनलोड को रोककर दोबारा चलाया जा सकता है। विकल्प: `--only <Name>`, `--category adults|children|professions`, `--jobs <n>` (डिफ़ॉल्ट 6), और `--check`, जो बिना डाउनलोड किए `cache/` की जाँच करता है। न सोर्स और न कन्वर्ट की गई फ़ाइलें कमिट की जाती हैं।

बिल्ड के दो चरण हैं:

1. `pipeline/convert.py` (Blender): FBX से glTF। डिस्क पर मौजूद टेक्सचर से मटीरियल फिर से बनाता है, armature का scale और rotation लागू करता है ताकि rest pose मीटर में ज़मीन पर खड़ा हो, skin weights को प्रति vertex 4 तक सीमित करता है और shape keys को morph targets के रूप में export करता है।
2. `pipeline/build.mjs` (glTF-Transform, meshoptimizer, sharp): हर लेवल के लिए, शरीर को बिना morph targets वाले मेश में ले जाता है, चुने गए फ़ेस शेप रखता है, `low` मेश को सरल करता है, टेक्सचर का साइज़ बदलकर उन्हें WebP में encode करता है, और फिर ज्योमेट्री को quantise करके meshopt से कंप्रेस करता है।

बिल्ड एक साथ कई अवतार चलाता है; जो फ़ेल होता है वह रन को 1 के साथ exit कराता है, बाकी को रोके बिना। बिल्ड कभी ऐसा आउटपुट नहीं हटाता जिसे वह बदल नहीं सकता: जिस अवतार के स्रोत मौजूद नहीं हैं उसे छोड़ दिया जाता है, और जिसका दोबारा बिल्ड फ़ेल होता है उसकी पिछली फ़ाइलें बनी रहती हैं। रिपोर्ट बिना आउटपुट वाले अवतारों को `failed` के अंतर्गत और उन अवतारों को `stale` के अंतर्गत लिखती है जिनकी फ़ाइलें किसी पिछले बिल्ड की हैं; `npm run package` दोनों को अस्वीकार करता है, और अवतार की ऐसी हर `.glb` को भी जिसके `asset.copyright` में Rocketbox का कॉपीराइट नोटिस न हो। Apple M3 Pro पर `--jobs 4` के साथ पूरी लाइब्रेरी में लगभग 4 मिनट लगते हैं। विकल्प:

```bash
npm run build -- --only Male_Adult_01          # एक अवतार, 115 में से कोई भी
npm run build -- --category children           # adults, children या professions
npm run build -- --jobs 6                      # एक साथ कितने अवतार (डिफ़ॉल्ट 4)
npm run build -- --resume                      # वे चरण छोड़ें जिनके आउटपुट इनपुट से नए हैं
npm run build -- --skip-blender                # out/raw/ से फिर से ऑप्टिमाइज़ करें
npm run build -- --morphs arkit,visemes,facs   # सेट: arkit, visemes, facs, sranipal, extras; या all
```

यह क्या लिखता है:

```
out/<Name>.<level>.glb    high, mid, low और full
out/thumbs/<Name>.webp    upstream प्रीव्यू, 256 x 144 (A-pose)
out/raw/                  Blender का export, convert.py को क्या मिला, लॉग
out/report.json           साइज़, त्रिभुज, bones, फ़ेस शेप, टेक्सचर, विफलताएँ
```

रिलीज़ के थंबनेल पोज़ में होते हैं: `node scripts/readme-images.mjs thumbs` हर अवतार को `idle_breathe` क्लिप में headless रेंडर करके `out/thumbs-posed/<Name>.webp` में लिखता है (Playwright और GPU, सभी 115 के लिए लगभग 20 s), 256 x 144, उन्हीं प्रीव्यू जितने जिनकी जगह ये लेते हैं। ये मौजूद हों तो डेमो इन्हें ही दिखाता है।

इसके बाद `npm run package` (`pipeline/package.mjs`) `out/release/` (या `--out <dir>`) लिखता है: हर लेवल का एक zip, थंबनेल zip, एनिमेशन zip और `index.json` (देखें [डाउनलोड](#डाउनलोड))। यह अधूरे सेट को अस्वीकार करता है: विफलताओं वाली रिपोर्ट, `pipeline/avatars.json` से अलग अवतार संख्या, अलग-अलग `--morphs` सेट से बने अवतार, ऐसी क्लिप फ़ाइलें जो गायब हों या `out/animations/index.json` से मेल न खाएँ (नीचे एनिमेशन के चरण देखें), ऐसी `.glb` जिसके `asset.copyright` में Rocketbox का कॉपीराइट नोटिस न हो, या ऐसा `out/thumbs-posed/` जिसमें किसी अवतार का थंबनेल न हो या कोई पोज़ वाला थंबनेल अपने अवतार की `mid` फ़ाइल या उसके क्लिप सेट (`out/animations/rocketbox-anims-<skeleton>.glb`) से पुराना हो; संदेश में ज़्यादा नई इनपुट फ़ाइल का नाम और थंबनेल फिर से रेंडर करने का कमांड होता है। `out/thumbs-posed/` न हो तो यह upstream प्रीव्यू पैक करता है और चेतावनी देता है। `--allow-partial` फिर भी पैकेज कर देता है, सिवाय तब जब किसी अवतार की `.glb` में वह नोटिस न हो। लक्ष्य फ़ोल्डर पहले तभी खाली किया जाता है जब वह कोई पिछली रिलीज़ हो: `out/`, रिपॉज़िटरी का रूट, इन दोनों में से किसी का पैरेंट फ़ोल्डर, और ऐसा गैर-खाली फ़ोल्डर जिसमें कुछ भी ऐसा हो जो यह स्क्रिप्ट नहीं लिखती (अनज़िप किए गए आर्काइव भी), अस्वीकार कर दिए जाते हैं और जैसे के तैसे रहते हैं, जबकि `.DS_Store`, `Thumbs.db` और `desktop.ini` को छेड़ा नहीं जाता।

उन विकल्पों के लिए जो सिर्फ़ `convert.py` में हैं (alpha-clipped बालों के लिए `--alpha clip`, एकसमान roughness के लिए `--no-roughness`), Blender में एक अवतार हाथ से कन्वर्ट करें; फिर उसे `--skip-blender` से ऑप्टिमाइज़ करें:

```bash
Blender -b -P pipeline/convert.py -- --input cache/Adults/Male_Adult_01/Export \
  --name Male_Adult_01 --output out/raw/Male_Adult_01.glb \
  --report out/raw/Male_Adult_01.json [--alpha clip] [--no-roughness]
npm run build -- --skip-blender --only Male_Adult_01
```

एनिमेशन क्लिप के अपने दो चरण हैं। उन्हें `cache/` में दो reference अवतारों, `Female_Adult_01` और `Male_Adult_01`, की FBX फ़ाइलें चाहिए, क्योंकि हर क्लिप उनके रिग पर transfer की जाती है। पूरे `npm run download` में ये मौजूद होती हैं; वरना सिर्फ़ इन दोनों को डाउनलोड करें:

```bash
npm run download -- --only Female_Adult_01
npm run download -- --only Male_Adult_01
node pipeline/download-anims.mjs   # 50 FBX क्लिप (133.8 MB), cache/Animations/<variant>/ में
node pipeline/build-anims.mjs      # पहले Blender, फिर packing: out/animations/
```

`download-anims.mjs` हर फ़ाइल का साइज़ जाँचता है और पहले से मौजूद फ़ाइलें छोड़ देता है, इसलिए इसे रोककर दोबारा चलाया जा सकता है। `build-anims.mjs` एक साथ 4 Blender प्रोसेस चलाता है (`--jobs <n>`) और उन क्लिप को छोड़ देता है जिनका raw एक्सपोर्ट सोर्स से नया है और जिनकी रिपोर्ट में वही सोर्स दर्ज है जो `clips.json` माँगता है, इसलिए किसी क्लिप का `source` बदलने पर वह फिर से कन्वर्ट होती है (और `--pack-only`, जो Blender के बिना पैक करता है, किसी दूसरे सोर्स के एक्सपोर्ट को अस्वीकार करता है); `--force` सबको फिर से कन्वर्ट करता है और `--only <clip>` एक को। यह दोनों क्लिप फ़ाइलें और `index.json` `out/animations/` में लिखता है। `npm run package` उन्हें रिलीज़ में `rocketbox-threejs-animations.zip` के रूप में जोड़ता है, और अगर कोई क्लिप फ़ाइल गायब हो, `index.json` से मेल न खाए या उसके `asset.copyright` में Rocketbox का कॉपीराइट नोटिस न हो, तो पैकेज करने से मना कर देता है।

डेमो पेज बिल्ड का आउटपुट ब्राउज़ करने के लिए है:

```bash
npm run demo          # http://localhost:5173, out/ को serve करता है
npm run screenshots   # headless स्क्रीनशॉट, docs/phase1/ में
```

व्यूअर में एक एनिमेशन पिकर है: कोई कैटेगरी और क्लिप चुनें, और Loop, In place, Pause तथा crossfade का समय बदलें। यह अवतार पर फ़िट बैठने वाला क्लिप सेट लोड करता है और बताता है कि कौन-सा चल रहा है।

लोडर लाइब्रेरी:

```bash
npm run lint       # हर जगह ESLint, src/ पर Prettier
npm run typecheck
npm test           # Vitest
npm run build:lib  # src/dist/ लिखता है
```

## प्रोजेक्ट की संरचना

```
pipeline/   डाउनलोड (download.mjs), Blender कन्वर्ज़न (convert.py),
            ऑप्टिमाइज़ेशन (build.mjs), रिलीज़ zip (package.mjs),
            upstream कैटलॉग (catalog.mjs, avatars.json, animations.json),
            एनिमेशन क्लिप (clips.json, download-anims.mjs,
            convert-anim.py, build-anims.mjs)
src/        rocketbox-threejs लोडर: lib/ (सोर्स), test/ (Vitest)
demo/       कन्वर्ट किए गए अवतार ब्राउज़ करने के लिए एक Vite पेज
examples/   चलने वाले उदाहरण: सादा HTML, Vite, React Three Fiber, फ़ेस ट्रैकिंग, अवतार टेबल
docs/       फ़ेज़ रिपोर्ट, upstream कैटलॉग, API रेफ़रेंस
cache/      डाउनलोड किए गए सोर्स (कमिट नहीं होते)
out/        बिल्ड आउटपुट: .glb फ़ाइलें, thumbs/, animations/, raw/, report.json,
            release/ (कमिट नहीं होते)
```

## रोडमैप

- **फ़ेज़ 1, पूरा:** तीन ट्रायल अवतार कन्वर्ट करके मापे गए, डिटेल लेवल, फ़ेस शेप सेट, लोडर लाइब्रेरी और डेमो। [docs/phase1.md](docs/phase1.md)
- **फ़ेज़ 2, पूरा:** सभी 115 अवतार चार लेवल में कन्वर्ट (सभी मिलाकर `mid` पर 129 MB, `low` पर 59 MB), hash जाँच वाला downloader, parallel बिल्ड और रिलीज़ zip। [docs/phase2.md](docs/phase2.md)
- **फ़ेज़ 3, पूरा:** दोनों skeletons के लिए 25 साझा एनिमेशन क्लिप, कुल 2.8 MB, लोडर द्वारा हर शरीर पर फ़िट की गईं, और डेमो में एक एनिमेशन पिकर। [docs/phase3.md](docs/phase3.md)
- **आगे:** Rocketbox की एनिमेशन फ़ाइलों से और क्लिप ([docs/catalog.md](docs/catalog.md#animations) में सभी 471 की सूची है), बहुत सारे अवतारों वाले सीन के लिए KTX2 टेक्सचर विकल्प, और रिलीज़ के `index.json` के लिए TypeScript types।

## जहाँ इस्तेमाल होता है

[![Three.js House Builder के एक कमरे में चलते, मैसेज करते और खड़े Rocketbox लोग](docs/images/used-in-house-builder.webp)](https://ch-bas.github.io/threejs-sims-house-builder/)

**[Three.js House Builder](https://ch-bas.github.io/threejs-sims-house-builder/)** ([सोर्स कोड](https://github.com/ch-bas/threejs-sims-house-builder)): ब्राउज़र में चलने वाला घर बनाने का टूल, जिसमें लोग आपके बनाए घरों में चलते, बैठते और रहते हैं। rocketbox-threejs को इसे असली जैसे दिखने वाले लोग देने के लिए शुरू किया गया था।

## योगदान

बग रिपोर्ट, अवतारों से जुड़ी समस्याएँ और pull requests का स्वागत है: देखें [CONTRIBUTING.md](CONTRIBUTING.md) और [आचार संहिता](CODE_OF_CONDUCT.md)। सुरक्षा संबंधी समस्याएँ: [SECURITY.md](SECURITY.md)। बदलावों की सूची [CHANGELOG.md](CHANGELOG.md) में है।

## गोपनीयता

डेमो पेज [GoatCounter](https://www.goatcounter.com/) से विज़िट गिनता है: न कोई cookie, न कोई निजी डेटा। यह दर्ज करता है कि कौन-से पेज और अवतार देखे गए, किस लेवल पर, और कौन-से कंट्रोल इस्तेमाल हुए (Talk, Copy, लाइटिंग, फ़िल्टर, शेप के नाम के हिसाब से फ़ेस स्लाइडर)। सर्च बॉक्स में टाइप किया गया टेक्स्ट कभी नहीं भेजा जाता। लोडर लाइब्रेरी और `.glb` फ़ाइलों में कोई ट्रैकिंग नहीं है।

## क्रेडिट और लाइसेंस

अवतार और एनिमेशन [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) लाइब्रेरी से हैं, MIT License, Copyright (c) 2020 Microsoft। उनका लाइसेंस [LICENSE-ROCKETBOX.md](LICENSE-ROCKETBOX.md) में रखा गया है; क्रेडिट और उद्धृत करने लायक पेपर [CREDITS.md](CREDITS.md) में हैं।

इस रिपॉज़िटरी का कोड (pipeline, लोडर, डेमो) MIT लाइसेंस के तहत है; देखें [LICENSE](LICENSE)।

यह प्रोजेक्ट Microsoft से संबद्ध नहीं है और न ही Microsoft द्वारा समर्थित है।

यह अनुवाद केवल सुविधा के लिए दिया गया है; आधिकारिक संस्करण अंग्रेज़ी README ही है।
