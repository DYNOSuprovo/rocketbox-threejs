<p align="center"><a href="README.md">English</a> · <b>Deutsch</b> · <a href="README.tr.md">Türkçe</a> · <a href="README.fr.md">Français</a> · <a href="README.zh-Hans.md">中文</a> · <a href="README.ja.md">日本語</a> · <a href="README.id.md">Bahasa Indonesia</a> · <a href="README.es.md">Español</a> · <a href="README.pt-BR.md">Português</a> · <a href="README.hi.md">हिन्दी</a></p>

# rocketbox-threejs

Die Microsoft-Rocketbox-Avatare, konvertiert in optimiertes glTF für three.js.

[![CI](https://github.com/ch-bas/rocketbox-threejs/actions/workflows/ci.yml/badge.svg)](https://github.com/ch-bas/rocketbox-threejs/actions/workflows/ci.yml) [![Licence: MIT](https://img.shields.io/badge/licence-MIT-blue.svg)](LICENSE) [![npm](https://img.shields.io/npm/v/rocketbox-threejs.svg)](https://www.npmjs.com/package/rocketbox-threejs)

<p align="center">
  <a href="https://ch-bas.github.io/rocketbox-threejs/"><img src="docs/images/hero.webp" alt="Elf Rocketbox-Avatare auf einem Boden, mit den gemeinsamen Clips posiert: telefonierend, gehend, winkend, sprechend und trinkend" width="100%"></a>
</p>

[Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) ist eine Bibliothek mit 115 geriggten, MIT-lizenzierten menschlichen Avataren mit Gesichts-Blendshapes, entwickelt für Forschung und VR. Die Quellen sind FBX-Dateien und unkomprimierte TGA-Texturen, insgesamt rund 10 GB. Dieses Projekt macht daraus kleine `.glb`-Dateien, die three.js direkt lädt, und ergänzt einen schlanken Loader für Blendshapes, Animationen und Detailstufen. [Live-Demo](https://ch-bas.github.io/rocketbox-threejs/).

> **Status:** Phase 1, 2 und 3 sind abgeschlossen. Alle 115 Avatare werden
> fehlerfrei konvertiert, in vier Stufen:
>
> | Stufe  | 115 Avatare | gzip     | Pro Avatar |
> | ------ | ----------: | -------: | ---------: |
> | `high` |    358.5 MB | 331.2 MB |    3.12 MB |
> | `mid`  |    129.1 MB | 102.4 MB |    1.12 MB |
> | `low`  |     59.0 MB |  37.9 MB |    0.51 MB |
> | `full` |    185.3 MB | 117.6 MB |    1.61 MB |
>
> 25 gemeinsame Animationsclips laufen auf jedem Avatar: eine Datei pro
> Skelett, 1.32 MB für die weiblichen und 1.46 MB für die männlichen Clips.
> Die Loader-Bibliothek ist fertig und getestet. Ergebnisse:
> [docs/phase1.md](docs/phase1.md), [docs/phase2.md](docs/phase2.md),
> [docs/phase3.md](docs/phase3.md).

<table>
  <tr>
    <td width="50%"><a href="https://ch-bas.github.io/rocketbox-threejs/"><img src="docs/demo/gallery-desktop.jpg" alt="Die Galerie der Demo: Avatar-Karten mit Suche und Filtern für Alter, Geschlecht und Beruf" width="100%"></a></td>
    <td width="50%"><a href="https://ch-bas.github.io/rocketbox-threejs/"><img src="docs/demo/viewer-desktop.jpg" alt="Der Viewer der Demo: Business_Female_01 winkt, mit Stufenwahl, Animationsauswahl und Dateistatistik" width="100%"></a></td>
  </tr>
  <tr>
    <td align="center"><sub>Galerie: die 115 Avatare durchsuchen und filtern</sub></td>
    <td align="center"><sub>Viewer: Detailstufen, Clips, Blendshapes und Dateistatistik</sub></td>
  </tr>
</table>

<p align="center">
  <a href="https://ch-bas.github.io/rocketbox-threejs/"><img src="docs/demo/gallery-phone.jpg" alt="Die Galerie auf einem Smartphone" width="180"></a>&nbsp;&nbsp;
  <a href="https://ch-bas.github.io/rocketbox-threejs/"><img src="docs/demo/viewer-phone.jpg" alt="Der Viewer auf einem Smartphone" width="180"></a>&nbsp;&nbsp;
  <a href="https://ch-bas.github.io/rocketbox-threejs/"><img src="docs/demo/viewer-phone-controls.jpg" alt="Die Animationsauswahl auf einem Smartphone" width="180"></a>
  <br><sub>Auf dem Smartphone</sub>
</p>

## Download

Die konvertierten Dateien werden ab Release `v0.1.0` als ZIP-Archive auf der [Releases-Seite](https://github.com/ch-bas/rocketbox-threejs/releases) bereitgestellt. Jedes Archiv enthält alle Avatare in einer Stufe sowie `index.json` (Metadaten, Dateigrößen und sha256 jedes Avatars), `LICENSE-ROCKETBOX.md` und `CREDITS.md`:

| Datei                          |    Größe |
| ------------------------------ | -------: |
| `rocketbox-threejs-mid.zip`    | 102.4 MB |
| `rocketbox-threejs-low.zip`    |  38.0 MB |
| `rocketbox-threejs-full.zip`   | 117.6 MB |
| `rocketbox-threejs-high.zip`   | 331.3 MB |
| `rocketbox-threejs-thumbs.zip` |   0.5 MB |
| `rocketbox-threejs-animations.zip` | 1.7 MB |

Das Thumbs-Archiv enthält für jeden Avatar ein WebP-Vorschaubild mit 256 × 144 px auf transparentem Hintergrund. Nach v0.1.0 sind sie posiert: eine entspannte Ruhepose aus den gemeinsamen Clips, von schräg vorn und von Kopf bis Fuß, im Studiolicht des Bildes ganz oben, alle im selben Maßstab, sodass Kinder kleiner dastehen. v0.1.0 enthält die A-Pose-Vorschauen von Upstream. Das Animations-Archiv enthält die beiden Clip-Dateien und eine eigene `index.json` (siehe [Animationen](#animationen)); entpacken Sie es in einen Ordner `animations/`. Eine Kopie von `index.json` neben den Archiven listet auch deren Größen und sha256 auf. MB steht hier für 2^20 Bytes. Um einen Avatar zu verwenden, entpacken Sie eine Stufe und kopieren die `.glb`-Dateien in Ihre App.

## Inhalt

- [Download](#download)
- [Funktionen](#funktionen)
- [Die Avatare](#die-avatare)
- [Animationen](#animationen)
- [Schnellstart](#schnellstart)
- [Dateien direkt verwenden](#dateien-direkt-verwenden)
- [Beispiele](examples/)
- [Aus dem Quellcode bauen](#aus-dem-quellcode-bauen)
- [Projektstruktur](#projektstruktur)
- [Roadmap](#roadmap)
- [Mitwirken](#mitwirken)
- [Danksagungen und Lizenz](#danksagungen-und-lizenz)

## Funktionen

- **Kleine Dateien.** WebP-Texturen und mit meshopt komprimierte Geometrie: im Schnitt 1.12 MB pro Avatar in `mid` und 0.51 MB in `low`, bei 37 bis 230 MB Quelldateien pro Avatar.
- **Reines glTF.** Standard-`.glb`-Dateien, die mit three.js' eigenem `GLTFLoader` und `MeshoptDecoder` laden, oder in jedem glTF-Viewer, der `EXT_meshopt_compression` und `EXT_texture_webp` unterstützt.
- **Saubere Rigs.** Meter, Füße auf y = 0, Blickrichtung +Z, eine Identitäts-Root und die originalen Bone-Namen und Achsen des 3ds Max Biped, sodass Rocketbox-Animationen weiterhin Knochen für Knochen passen.
- **Blendshapes.** ARKit-Blendshapes und Viseme in jeder Datei, für Face-Tracking und Lippensynchronisation; alle 175 Original-Shapes in einer separaten Datei.
- **Korrigierte Materialien.** Farb-Maps ohne Einfärbung, Haarkarten, die nicht mehr wie Glas glänzen, Körper und Kopf nie transparent, Roughness aus den Specular-Maps abgeleitet.
- **Gemeinsame Animationen.** 25 Clips (Idle, Gehen, Sitzen, Gesten, Alltagshandlungen) für beide Skelette, in zwei Dateien mit 1.32 und 1.46 MB. Sie laufen auf allen 115 Avataren, auch auf den Kindern.
- **Ein schlanker Loader** (`rocketbox-threejs`, TypeScript, keine Abhängigkeiten außer three.js): Laden per Name, Blendshapes per Name setzen, Clips mit Überblendung und Gehen auf der Stelle abspielen, Clips an jeden Körper anpassen, Detailstufen nach Entfernung wechseln und gemeinsam genutzte GPU-Ressourcen sicher freigeben.
- **[Mimik, Gegenstände und Sitzen](#mimik-gegenstände-und-sitzen).** Zwischen sieben Gesichtsausdrücken überblenden, eine Tasse in eine bewegte Hand legen oder eine Sitzanimation an einem Stuhl in Ihrer Szene ausrichten.

## Die Avatare

115 Avatare im festgelegten Upstream-Commit ([docs/catalog.md](docs/catalog.md)), alle konvertiert:

| Kategorie   | Weiblich | Männlich |  Gesamt |
| ----------- | -------: | -------: | ------: |
| Erwachsene  |       19 |       21 |      40 |
| Kinder      |        2 |        2 |       4 |
| Berufe      |       20 |       51 |      71 |
| **Alle**    |   **41** |   **74** | **115** |

Berufe: Business 11, Feuerwehr 10, Bau 9, Medizin 8, Militär 8, Polizei 8, Sport 6, Pilot 5, Sicherheit 2 und je einer für Koch, Lieferung, Gärtner und Holzarbeiter (die Namen stammen aus den Upstream-Präfixen).

<details>
<summary><b>Alle 115 Avatare</b></summary>
<br>
<img src="docs/images/avatars.webp" alt="Alle 115 Avatare in derselben Ruhepose, jeder mit seinem Namen beschriftet" width="100%">
</details>

### Detailstufen

Jeder Avatar wird als `<Name>.<level>.glb` geschrieben, in allen vier Stufen:

| Stufe  | Texturen | Mesh                                             | Blendshapes | Größe pro Avatar |
| ------ | -------- | ------------------------------------------------ | ----------: | ---------------: |
| `mid`  | 1024 px  | vollständig, 4,344 bis 15,517 Dreiecke           |          67 |  0.37 bis 2.15 MB |
| `low`  | 512 px   | vereinfacht: 50 bis 75% der Dreiecke erhalten    |          67 |  0.16 bis 0.96 MB |
| `full` | 1024 px  | vollständig                                      |         175 |  0.47 bis 2.79 MB |
| `high` | 2048 px  | vollständig                                      |          67 |  1.16 bis 7.24 MB |

`mid` ist der Standard; `low` ist für Menschenmengen und Smartphones gedacht und behält über alle 115 Avatare 62% der Dreiecke. Ein Server, der `.glb`-Dateien mit gzip ausliefert, spart weitere 21% bei `mid` und 36% bei `low` (Summen über alle Avatare). Größen in MB zu 2^20 Bytes, aus `out/report.json`.

### Blendshapes

Die Standarddateien behalten 67 der 175 Original-Shapes:

- **ARKit** (52): `AK_01_BrowDownLeft` bis `AK_52_TongueOut`, der Satz, den Face-Tracking im Web verwendet;
- **Viseme** (15): `AA_VI_00_Sil` bis `AA_VI_14_U`, der Lippensync-Satz von Oculus.

`full` ergänzt die FACS Action Units (`AU_…`, 48), SRanipal (`SR_…`, 42) und die Headbox-Extras für Kiefer, Zunge und Nasenflügel (`HB_…`, 17), für Forschung und VR-Face-Tracker. Andere Auswahlen lassen sich mit `--morphs` bauen (siehe [Aus dem Quellcode bauen](#aus-dem-quellcode-bauen)).

## Animationen

<p align="center">
  <img src="docs/images/clips.webp" alt="Fünf Avatare spielen fünf Clips in Schleife: walk, talk, wave, phone_talk und drink">
</p>

Die Rocketbox-Animationen wurden auf zwei Skeletten erstellt, einem weiblichen und einem männlichen. 25 Clips der [Shortlist](docs/catalog.md#shortlist-for-a-house-or-walkthrough-app) sind für beide konvertiert, eine Datei pro Skelett:

| Datei                        | Clips |   Größe |    gzip |
| ---------------------------- | ----: | ------: | ------: |
| `rocketbox-anims-female.glb` |    25 | 1.32 MB | 0.81 MB |
| `rocketbox-anims-male.glb`   |    25 | 1.46 MB | 0.94 MB |
| `index.json`                 |       |   30 KB |         |

Die FBX-Quelldateien dieser Clips umfassen 133.8 MB, die glTF-Dateien sind also 48-mal kleiner. Beide Dateien enthalten dieselben 25 Clip-Namen:

| Kategorie | Clips |
| --------- | ----- |
| idle     | `idle`, `idle_breathe`, `idle_look_around`, `yawn` |
| walk     | `walk`, `stroll`, `walk_start`, `walk_stop`, `turn_left_90`, `turn_right_90` |
| sit      | `sit_down_chair`, `sit_chair_idle`, `stand_up_chair`, `sit_down_table`, `sit_table_idle`, `stand_up_table` |
| gesture  | `talk`, `listen`, `wave` |
| action   | `phone_talk`, `phone_text`, `drink`, `newspaper`, `knock_door`, `work_table` |

`index.json` listet jeden Clip mit Kategorie, Loop-Flag, Root Motion, Dauer, Gehgeschwindigkeit und Größe auf. Die Dateien enthalten nur Animationsdaten: kein Mesh und keinen Skin. Die Clips laufen auch auf den Avataren des jeweils anderen Skeletts und auf den Kindern, deren Hüfte der Loader an ihre Größe anpasst. Details, Messungen und bekannte Probleme: [docs/phase3.md](docs/phase3.md).

## Schnellstart

Lauffähige Beispiele zum Kopieren finden Sie in [`examples/`](examples/): eine einzelne HTML-Datei ohne Build-Schritt, der Loader mit Vite (eine Menschenmenge mit zwei Detailstufen), React Three Fiber, Face-Tracking mit MediaPipe und eine mit FrontFamily gebaute Avatar-Tabelle neben einem three.js-Viewer ([`examples/react-avatar-table/`](examples/react-avatar-table/)). Sie können sie auch [live auf der Demo-Seite ausprobieren](https://ch-bas.github.io/rocketbox-threejs/#examples).

Installieren Sie den Loader von npm; three.js ist eine Peer-Abhängigkeit. Das Paket ist reines ESM (es gibt keinen CommonJS-Build): Laden Sie es mit `import` oder mit `require()` ab Node 22.12 bzw. 20.19; in älteren Versionen mit `await import('rocketbox-threejs')`:

```bash
npm install rocketbox-threejs three
```

Um am Loader selbst zu arbeiten, bauen Sie ihn aus diesem Repository und binden den Ordner `src/` als Abhängigkeit ein:

```bash
npm install
npm run build:lib   # schreibt src/dist/; ein frischer Checkout hat bis dahin kein dist/
```

In Ihrer App: `npm install ../rocketbox-threejs/src` (oder eine `file:`- bzw. Workspace-Abhängigkeit). Anders als das npm-Paket kann eine solche verlinkte Installation eine zweite Kopie von three.js auflösen, nämlich die im `node_modules` des Repositorys, und zwei Kopien brechen `instanceof`-Prüfungen und gemeinsamen Zustand. Mit Vite deduplizieren Sie sie:

```js
// vite.config.js
export default { resolve: { dedupe: ['three'] } };
```

Der Loader funktioniert auch mit dem `WebGPURenderer` von three: getestet mit three r187, auf WebGPU und auf seinem WebGL-2-Fallback. Importieren Sie aus `three/webgpu`, rufen Sie vor dem ersten Frame `await renderer.init()` auf und sorgen Sie dafür, dass `three` und `three/webgpu` dieselbe Kopie von three sind. Siehe [Renderer](docs/api.md#renderers).

Die `.glb`-Dateien liegen nicht im Git. Nehmen Sie sie aus den [Release-Archiven](#download) oder bauen Sie sie selbst (siehe [Aus dem Quellcode bauen](#aus-dem-quellcode-bauen)) und liefern Sie sie aus Ihrer App aus, zum Beispiel unter `/avatars/`.

### Avatar laden

```ts
import { loadAvatar } from 'rocketbox-threejs';

const avatar = await loadAvatar({ id: 'Female_Adult_01', lod: 'mid', baseUrl: '/avatars' }, { castShadow: true });
scene.add(avatar.scene);
```

`lod` ist `'high'`, `'mid'` (der Standard), `'low'` oder `'full'`. Verwenden Sie eine nicht leere `id`. Ein Query-Teil an `baseUrl` bleibt am Ende der Datei-URL. `loadAvatar` akzeptiert auch eine einfache URL (`'/avatars/Female_Adult_01.full.glb'`) und optional einen eigenen `GLTFLoader`, bei dem der Meshopt-Decoder gesetzt sein muss.

Wenn eine neuere Auswahl einen Ladevorgang überholt (etwa in einer Avatar-Auswahl), brechen Sie ihn mit einem `AbortSignal` ab: Der Ladevorgang wird mit einem `AbortError` abgelehnt, der Download stoppt, und die Bibliothek gibt frei, was sie schon geladen hatte. Auch `loadClipSet` nimmt ein `signal`.

```ts
let latest: AbortController | undefined;
let shown: Avatar | undefined;

async function show(id: string) {
  latest?.abort(); // der überholte Ladevorgang stoppt, und was er geladen hat, wird freigegeben
  latest = new AbortController();
  try {
    const avatar = await loadAvatar({ id, baseUrl: '/avatars' }, { signal: latest.signal });
    shown?.dispose(); // nimmt ihn auch aus der Szene
    shown = avatar;
    scene.add(avatar.scene);
  } catch (error) {
    if ((error as Error).name !== 'AbortError') throw error;
  }
}
```

### Blendshape setzen

```ts
avatar.setMorph('AK_44_MouthSmileLeft', 0.8);
avatar.setMorph('AK_45_MouthSmileRight', 0.8);
avatar.setMorph('AA_VI_13_O', 0.5); // Visem "O"

console.log([...avatar.morphs.keys()]); // alle Shapes der Datei
avatar.resetMorphs();
```

`setMorph` setzt den Shape auf jedem Mesh, das ihn trägt (Kopf, Wimpern), und gibt `false` zurück, wenn die Datei keinen Shape dieses Namens enthält.

### Animation abspielen

Liefern Sie die Clip-Dateien aus Ihrer App aus, zum Beispiel unter `/animations/`, und laden Sie den Satz, der zum Avatar passt. `clipFor` liefert einen an den Körper dieses Avatars angepassten Clip; `AvatarAnimator` spielt ihn mit Überblendungen ab.

```ts
import { Timer } from 'three'; // ab r179, siehe unten
import { AvatarAnimator, clipInfo, clipSetUrl, clipSkeletonFor, loadClipSet } from 'rocketbox-threejs';

// Der Clip-Satz, der auf dem Skelett dieses Avatars erstellt wurde. Kinder
// passen zu keinem der Skelette: Wählen Sie für sie den Satz ihres Geschlechts.
const skeleton = clipSkeletonFor(avatar) ?? (isMale ? 'male' : 'female');
const clips = await loadClipSet(clipSetUrl(skeleton, '/animations/'));
console.log(clips.names); // ['idle', 'idle_breathe', …, 'work_table']

const animator = new AvatarAnimator(avatar, { fade: 0.3 });
const idle = clips.clipFor('idle', avatar); // Hüftspur auf diesen Körper skaliert
if (idle) animator.play(idle);

let speed = 0; // m/s
const timer = new Timer();
timer.connect(document); // kein Zeitsprung, nachdem der Tab verborgen war
renderer.setAnimationLoop((time) => {
  timer.update(time);
  const delta = timer.getDelta();
  avatar.scene.position.addScaledVector(direction, speed * delta);
  animator.update(delta);
  renderer.render(scene, camera);
});

// später: zu einem Gehen auf der Stelle überblenden und den Avatar mit der
// Geschwindigkeit des Clips bewegen, damit die Füße nicht rutschen
const walk = clips.clipFor('walk', avatar);
if (walk) {
  animator.play(walk, { inPlace: true, fade: 0.5 });
  speed = clipInfo(walk)?.speed ?? 0; // bereits auf diesen Körper skaliert
}
```

`direction` ist ein Einheits-`Vector3` auf dem Boden; die Avatare blicken in Richtung +Z. `clipSkeletonFor` gibt `'female'`, `'male'` oder `null` zurück. Vier Frauen sind auf dem männlichen Skelett aufgebaut, und die Funktion findet für sie den richtigen Satz. Die Clip-Dateien benötigen den Meshopt-Decoder: `loadClipSet` erzeugt einen `GLTFLoader` damit oder übernimmt Ihren eigenen als `{ loader }`. Aufrufe mit derselben URL und demselben Loader teilen sich einen Satz; behandeln Sie seine Clips als schreibgeschützt. Mit [`clearClipSetCache`](docs/api.md#clearclipsetcacheurl-options) geben Sie einen zwischengespeicherten Eintrag frei.

`AvatarAnimator` spielt auch jeden anderen `AnimationClip` ab, dessen Spuren die Biped-Bone-Namen verwenden (`Bip01 Pelvis` oder `Bip01_Pelvis`, …). `Timer` ersetzt `Clock`, das three.js r183 als veraltet markiert (es gibt eine Warnung aus). `Timer` gehört seit r179 zu `three`: Mit r160 bis r178 importieren Sie ihn stattdessen aus `three/addons/misc/Timer.js`, und vor r174 lassen Sie auch `timer.connect(document)` weg, denn das erledigt diese Version von selbst.

Der Animator hält außerdem die Bounding Sphere jedes Meshes um den Körper, während ein Clip ihn bewegt; ein Avatar, der sich von seinem Startpunkt entfernt, wird also auch dort noch gezeichnet und beim Picking getroffen; `bounds: false` schaltet das ab ([so funktioniert es](docs/api.md#bounds-and-culling)).

### Mimik, Gegenstände und Sitzen

[`FaceExpression`](docs/api.md#face-expressions) setzt einen Gesichtsausdruck per Name und blendet zwischen den Ausdrücken über:

```ts
import { FaceExpression } from 'rocketbox-threejs';
const face = new FaceExpression(avatar);
face.set('happy', { fade: 0 });
```

Um in das Lächeln überzublenden, lassen Sie `{ fade: 0 }` weg und rufen `face.update(delta)` zusammen mit `animator.update(delta)` in der Schleife oben auf.

- [Objekte in der Hand](docs/wiki/Rig-and-animation.md#objects-in-the-hand) zeigt, wie `clipProps` für einen Clip die Hand und den Griff wählt und wie `attachToHand` Ihren Gegenstand der Hand folgen lässt.
- [An einem Stuhl sitzen](docs/wiki/Rig-and-animation.md#sit-at-a-chair) zeigt, wie `startForEnd` die Stelle findet, an der der Avatar stehen muss, damit seine Hüfte am Ende des Clips auf der Sitzfläche landet, und wie `placementAfter` den nächsten Clip (das Aufstehen) dort beginnen lässt, wo der vorige endete.

### Detailstufen wechseln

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

// in jedem Frame: low ab 12 m, mit einem 10-%-Band gegen Flackern
avatarLod(camera, person, { mid, low }, { low: 12, hysteresis: 0.1 });
```

Jede Kopie hat ihr eigenes Skelett. Geben Sie daher jeder einen eigenen `AvatarAnimator`, oder animieren Sie nur die gerade sichtbare.

### Knochen

```ts
avatar.getBone('Bip01 Head'); // Bip01_Head beim GLTFLoader
avatar.getBone('Bip01'); // undefined: Bip01 ist der Root-Knoten, kein Knochen
avatar.scene.getObjectByName('Bip01'); // der Root-Knoten
```

112 Avatare haben 80 Knochen. Female_Adult_16 hat 53 (keine Gesichtsknochen), Police_Female_01 und Police_Male_02 haben 64 (kein `Bip01 MNose`): `getBone` gibt für einen Knochen, der dem Rig fehlt, `undefined` zurück, und `AvatarAnimator` verwirft die Spuren fehlender Knochen.

### Kopien und Aufräumen

```ts
const second = avatar.clone(); // eigene Knochen und Blendshape-Gewichte, gemeinsame GPU-Daten
scene.add(second.scene);

second.dispose(); // die GPU-Daten bleiben: das Original nutzt sie noch
avatar.dispose(); // letzter Nutzer: Geometrien, Materialien und Texturen werden freigegeben
```

Die vollständige API, mit dem Quellcode abgeglichen: [docs/api.md](docs/api.md).

## Dateien direkt verwenden

Um einen Avatar anzuzeigen, brauchen Sie keine Loader-Bibliothek; die Dateien benötigen nur den Meshopt-Decoder von three:

```js
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const gltf = await loader.loadAsync('/avatars/Female_Adult_01.mid.glb');
scene.add(gltf.scene);

// Blendshapes sind Morph Targets auf den Kopf- und Haar-Meshes
gltf.scene.traverse((object) => {
  const index = object.morphTargetDictionary?.AK_25_JawOpen;
  if (index !== undefined) object.morphTargetInfluences[index] = 0.4;
});
```

Gut zu wissen:

- GLTFLoader ersetzt Leerzeichen in Knotennamen durch Unterstriche: aus `Bip01 L Thigh` wird `Bip01_L_Thigh` (das Original bleibt in `userData.name` erhalten).
- Das Material für Haare und Wimpern verwendet Alpha-Blending. Mit `material.alphaTest = 0.02` und dem Zeichnen der Haare nach dem Körper (`renderOrder`) lassen sich die meisten Sortierartefakte vermeiden; der Loader macht das standardmäßig (Option `hair`).
- Der Körper ist ein separates Mesh ohne Morph Targets, was die Morph-Daten auf der GPU klein hält; Kopf und Haare tragen die Blendshapes.

## Aus dem Quellcode bauen

Voraussetzungen:

- Node 22.12 oder neuer;
- [Blender](https://www.blender.org/) 4.2 oder neuer (getestet mit 5.3.1), ohne Fenster ausgeführt. Setzen Sie `BLENDER` auf die ausführbare Datei, falls sie an keinem der üblichen Orte liegt (`/Applications/Blender.app/Contents/MacOS/Blender`, `/usr/bin/blender`, `/usr/local/bin/blender`, `/snap/bin/blender`);
- Speicherplatz: 10.24 GB für die Quellen und etwa 6 GB für die Build-Ausgabe (davon 4.7 GB Blenders Roh-Exporte in `out/raw/`).

```bash
npm install
npm run download                   # die originalen FBX-, TGA- und PNG-Dateien nach cache/
npm run build                      # Blender, dann Optimierung: jeder Avatar, jede Stufe, nach out/
node pipeline/download-anims.mjs   # die Animations-FBX-Dateien nach cache/Animations/
node pipeline/build-anims.mjs      # die beiden Clip-Sätze nach out/animations/
npm run package                    # die Release-Archive und index.json nach out/release/
```

`npm run download` (`pipeline/download.mjs`) lädt die 1,331 Quelldateien (10.24 GB) der 115 Avatare aus dem archivierten Rocketbox-Repository bei einem festen Commit (`pipeline/upstream.json`) und legt sie in `cache/` so ab wie upstream: `cache/<Category>/<Name>/Export/*.fbx`, `cache/<Category>/<Name>/Textures/*.tga` und die PNG-Vorschau. Dabei werden Größe und Inhalts-Hash jeder Datei gegen `pipeline/avatars.json` geprüft: Eine bereits in `cache/` vorhandene Datei wird übersprungen, wenn beides übereinstimmt, und andernfalls neu geladen, sodass der Download jederzeit abgebrochen und erneut gestartet werden kann. Optionen: `--only <Name>`, `--category adults|children|professions`, `--jobs <n>` (Standard 6) und `--check`, das `cache/` prüft, ohne etwas herunterzuladen. Weder die Quellen noch die konvertierten Dateien werden eingecheckt.

Der Build besteht aus zwei Schritten:

1. `pipeline/convert.py` (Blender): FBX zu glTF. Baut die Materialien aus den Texturen auf der Festplatte neu auf, wendet Skalierung und Drehung des Armatures an, damit die Ruhepose in Metern auf dem Boden steht, begrenzt die Skin-Gewichte auf 4 pro Vertex und exportiert die Shape Keys als Morph Targets.
2. `pipeline/build.mjs` (glTF-Transform, meshoptimizer, sharp): verschiebt pro Stufe den Körper in ein Mesh ohne Morph Targets, behält die gewählten Blendshapes, vereinfacht das `low`-Mesh, skaliert die Texturen und kodiert sie als WebP, quantisiert und komprimiert anschließend die Geometrie mit meshopt.

Der Build verarbeitet mehrere Avatare parallel; ein fehlgeschlagener Avatar lässt den Lauf mit Exit-Code 1 enden, ohne die anderen anzuhalten. Ein Build löscht nie Ausgabedateien, die er nicht ersetzen kann: Ein Avatar, dessen Quellen fehlen, wird übersprungen, und einer, dessen Neuaufbau fehlschlägt, behält seine früheren Dateien. Der Report führt Avatare ohne Ausgabe unter `failed` und Avatare, deren Dateien aus einem früheren Build stammen, unter `stale` auf; `npm run package` lehnt beides ab, ebenso jede Avatar-`.glb` ohne den Rocketbox-Hinweis in `asset.copyright`. Die gesamte Bibliothek braucht mit `--jobs 4` auf einem Apple M3 Pro etwa 4 Minuten. Optionen:

```bash
npm run build -- --only Male_Adult_01          # ein Avatar, beliebig aus den 115
npm run build -- --category children           # adults, children oder professions
npm run build -- --jobs 6                      # Avatare gleichzeitig (Standard 4)
npm run build -- --resume                      # Schritte überspringen, deren Ausgaben neuer als ihre Eingaben sind
npm run build -- --skip-blender                # erneut aus out/raw/ optimieren
npm run build -- --morphs arkit,visemes,facs   # Sätze: arkit, visemes, facs, sranipal, extras; oder all
```

Was er schreibt:

```
out/<Name>.<level>.glb    high, mid, low und full
out/thumbs/<Name>.webp    die Upstream-Vorschau, 256 x 144 (A-Pose)
out/raw/                  Blenders Export, was convert.py gefunden hat, Logs
out/report.json           Größen, Dreiecke, Knochen, Blendshapes, Texturen, Fehler
```

Die Vorschaubilder des Releases sind stattdessen posiert: `node scripts/readme-images.mjs thumbs` rendert jeden Avatar headless im Clip `idle_breathe` (Playwright und eine GPU, etwa 20 s für alle 115) nach `out/thumbs-posed/<Name>.webp`, 256 x 144 wie die Vorschauen, die sie ersetzen. Die Demo zeigt sie, sobald es sie gibt.

`npm run package` (`pipeline/package.mjs`) schreibt danach `out/release/` (oder `--out <dir>`): ein Archiv pro Stufe, das Thumbnail-Archiv, das Animations-Archiv und `index.json` (siehe [Download](#download)). Unvollständige Sätze lehnt es ab: einen Report mit Fehlern, eine andere Anzahl von Avataren als in `pipeline/avatars.json`, Avatare, die mit unterschiedlichen `--morphs`-Sätzen gebaut wurden, Clip-Dateien, die fehlen oder nicht zu `out/animations/index.json` passen (siehe die Animationsschritte unten), eine `.glb` ohne den Rocketbox-Hinweis in `asset.copyright` oder ein `out/thumbs-posed/`, in dem ein Avatar fehlt oder ein posiertes Vorschaubild älter ist als die `mid`-Datei seines Avatars oder dessen Clip-Satz (`out/animations/rocketbox-anims-<skeleton>.glb`); die Meldung nennt die neuere Eingabedatei und den Befehl, der die Vorschaubilder neu rendert. Ohne `out/thumbs-posed/` packt es die Upstream-Vorschauen und gibt eine Warnung aus. Mit `--allow-partial` wird trotzdem gepackt, außer wenn einer Avatar-`.glb` dieser Hinweis fehlt. Der Zielordner wird nur dann zuerst geleert, wenn er ein früheres Release ist: `out/`, das Stammverzeichnis des Repositorys, ein übergeordneter Ordner eines der beiden und ein nicht leerer Ordner mit irgendetwas, das das Skript nicht selbst schreibt (auch entpackte Archive), werden abgelehnt und bleiben unangetastet; `.DS_Store`, `Thumbs.db` und `desktop.ini` werden nicht angerührt.

Ein einzelner Avatar von Hand in Blender, für die Optionen, die nur `convert.py` kennt (`--alpha clip` für Haare mit Alpha-Clipping, `--no-roughness` für eine flache Roughness); anschließend mit `--skip-blender` optimieren:

```bash
Blender -b -P pipeline/convert.py -- --input cache/Adults/Male_Adult_01/Export \
  --name Male_Adult_01 --output out/raw/Male_Adult_01.glb \
  --report out/raw/Male_Adult_01.json [--alpha clip] [--no-roughness]
npm run build -- --skip-blender --only Male_Adult_01
```

Die Animationsclips haben ihre eigenen zwei Schritte. Sie benötigen die FBX-Dateien der beiden Referenz-Avatare `Female_Adult_01` und `Male_Adult_01` in `cache/`, weil jeder Clip auf deren Rigs übertragen wird. Ein vollständiges `npm run download` enthält sie; andernfalls laden Sie nur diese beiden herunter:

```bash
npm run download -- --only Female_Adult_01
npm run download -- --only Male_Adult_01
node pipeline/download-anims.mjs   # die 50 FBX-Clips (133.8 MB) nach cache/Animations/<variant>/
node pipeline/build-anims.mjs      # Blender, dann Packen: out/animations/
```

`download-anims.mjs` prüft die Größe jeder Datei und überspringt bereits vorhandene, sodass es jederzeit abgebrochen und erneut gestartet werden kann. `build-anims.mjs` startet 4 Blender-Prozesse gleichzeitig (`--jobs <n>`) und überspringt Clips, deren Rohexport neuer als die Quelle ist und deren Report die Quelle nennt, die `clips.json` verlangt; wer die `source` eines Clips ändert, lässt ihn also neu konvertieren (und `--pack-only`, das ohne Blender packt, lehnt einen Export aus einer anderen Quelle ab); `--force` konvertiert alle erneut und `--only <clip>` einen einzelnen. Es schreibt die beiden Clip-Dateien und `index.json` nach `out/animations/`. `npm run package` fügt sie dem Release als `rocketbox-threejs-animations.zip` hinzu und verweigert das Packen, wenn eine Clip-Datei fehlt, nicht zu `index.json` passt oder keinen Rocketbox-Hinweis in `asset.copyright` hat.

Die Demo-Seite zeigt, was der Build geschrieben hat:

```bash
npm run demo          # http://localhost:5173, liefert out/ aus
npm run screenshots   # Headless-Screenshots nach docs/phase1/
```

Der Viewer hat eine Animationsauswahl: Wählen Sie eine Kategorie und einen Clip und schalten Sie Loop, In place, Pause und die Überblendzeit um. Er lädt den Clip-Satz, der zum Avatar passt, und zeigt an, welchen er abspielt.

Die Loader-Bibliothek:

```bash
npm run lint       # ESLint überall, Prettier auf src/
npm run typecheck
npm test           # Vitest
npm run build:lib  # schreibt src/dist/
```

## Projektstruktur

```
pipeline/   Download (download.mjs), Blender-Konvertierung (convert.py),
            Optimierung (build.mjs), Release-Archive (package.mjs),
            Upstream-Katalog (catalog.mjs, avatars.json, animations.json),
            Animationsclips (clips.json, download-anims.mjs,
            convert-anim.py, build-anims.mjs)
src/        der Loader rocketbox-threejs: lib/ (Quellcode), test/ (Vitest)
demo/       eine Vite-Seite zum Durchsehen der konvertierten Avatare
examples/   lauffähige Beispiele: reines HTML, Vite, React Three Fiber, Face-Tracking, Avatar-Tabelle
docs/       Phasenberichte, der Upstream-Katalog, die API-Referenz
cache/      heruntergeladene Quellen (nicht eingecheckt)
out/        Build-Ausgabe: .glb-Dateien, thumbs/, animations/, raw/, report.json,
            release/ (nicht eingecheckt)
```

## Roadmap

- **Phase 1, abgeschlossen:** drei Test-Avatare konvertiert und vermessen, Detailstufen, Blendshape-Sätze, die Loader-Bibliothek und die Demo. [docs/phase1.md](docs/phase1.md)
- **Phase 2, abgeschlossen:** alle 115 Avatare in vier Stufen konvertiert (129 MB in `mid`, 59 MB in `low` für alle zusammen), der Downloader mit Hash-Prüfung, der parallele Build und die Release-Archive. [docs/phase2.md](docs/phase2.md)
- **Phase 3, abgeschlossen:** 25 gemeinsame Animationsclips für beide Skelette, insgesamt 2.8 MB, vom Loader an jeden Körper angepasst, und eine Animationsauswahl in der Demo. [docs/phase3.md](docs/phase3.md)
- **Als Nächstes:** weitere Clips aus den Rocketbox-Animationsdateien ([docs/catalog.md](docs/catalog.md#animations) listet alle 471 auf), eine KTX2-Texturoption für Szenen mit vielen Avataren und TypeScript-Typen für die `index.json` des Releases.

## Verwendet in

[![Rocketbox-Menschen gehen, tippen und stehen in einem Raum des Three.js House Builder](docs/images/used-in-house-builder.webp)](https://ch-bas.github.io/threejs-sims-house-builder/)

**[Three.js House Builder](https://ch-bas.github.io/threejs-sims-house-builder/)** ([Quellcode](https://github.com/ch-bas/threejs-sims-house-builder)): ein Hausbau-Programm im Browser, in dem Menschen durch die gebauten Häuser gehen, sich setzen und darin leben. rocketbox-threejs ist entstanden, um ihm realistische Menschen zu geben.

## Mitwirken

Fehlerberichte, Probleme mit Avataren und Pull Requests sind willkommen: siehe [CONTRIBUTING.md](CONTRIBUTING.md) und den [Verhaltenskodex](CODE_OF_CONDUCT.md). Sicherheitsprobleme: [SECURITY.md](SECURITY.md). Änderungen sind in [CHANGELOG.md](CHANGELOG.md) aufgeführt.

## Datenschutz

Die Demo-Seite zählt Besuche mit [GoatCounter](https://www.goatcounter.com/): ohne Cookies und ohne personenbezogene Daten. Erfasst wird, welche Seiten und Avatare in welcher Stufe angesehen und welche Bedienelemente verwendet werden (Talk, Copy, Beleuchtung, Filter, Blendshape-Regler nach Shape-Namen). Text, der ins Suchfeld eingegeben wird, wird nie gesendet. Die Loader-Bibliothek und die `.glb`-Dateien enthalten kein Tracking.

## Danksagungen und Lizenz

Die Avatare und Animationen stammen aus der [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox)-Bibliothek, MIT License, Copyright (c) 2020 Microsoft. Deren Lizenz liegt in [LICENSE-ROCKETBOX.md](LICENSE-ROCKETBOX.md); Danksagungen und die zu zitierende Veröffentlichung finden Sie in [CREDITS.md](CREDITS.md).

Der Code in diesem Repository (Pipeline, Loader, Demo) steht unter der MIT-Lizenz; siehe [LICENSE](LICENSE).

Dieses Projekt steht in keiner Verbindung zu Microsoft und wird nicht von Microsoft unterstützt.

Diese Übersetzung dient nur der Orientierung; maßgeblich ist das englische README.
