<p align="center"><a href="README.md">English</a> · <a href="README.de.md">Deutsch</a> · <a href="README.tr.md">Türkçe</a> · <b>Français</b> · <a href="README.zh-Hans.md">中文</a> · <a href="README.ja.md">日本語</a> · <a href="README.id.md">Bahasa Indonesia</a> · <a href="README.es.md">Español</a> · <a href="README.pt-BR.md">Português</a> · <a href="README.hi.md">हिन्दी</a></p>

# rocketbox-threejs

Les avatars Microsoft Rocketbox, convertis en glTF optimisé pour three.js.

[![CI](https://github.com/ch-bas/rocketbox-threejs/actions/workflows/ci.yml/badge.svg)](https://github.com/ch-bas/rocketbox-threejs/actions/workflows/ci.yml) [![Licence: MIT](https://img.shields.io/badge/licence-MIT-blue.svg)](LICENSE) [![npm](https://img.shields.io/npm/v/rocketbox-threejs.svg)](https://www.npmjs.com/package/rocketbox-threejs)

<p align="center">
  <a href="https://ch-bas.github.io/rocketbox-threejs/"><img src="docs/images/hero.webp" alt="Onze avatars Rocketbox sur un même sol, posés avec les clips partagés : au téléphone, en marche, saluant, parlant et buvant" width="100%"></a>
</p>

[Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) est une bibliothèque de 115 avatars humains riggés, sous licence MIT, dotés de blendshapes faciales, conçue pour la recherche et la VR. Ses sources sont des fichiers FBX et des textures TGA non compressées, environ 10 GB au total. Ce projet les transforme en petits fichiers `.glb` que three.js charge directement, et y ajoute un chargeur léger pour les blendshapes, les animations et les niveaux de détail. [Démo en direct](https://ch-bas.github.io/rocketbox-threejs/).

> **État :** les phases 1, 2 et 3 sont terminées. Les 115 avatars sont
> convertis, sans aucun échec, en quatre niveaux :
>
> | Niveau | 115 avatars | gzip     | Par avatar |
> | ------ | ----------: | -------: | ---------: |
> | `high` |    358.5 MB | 331.2 MB |    3.12 MB |
> | `mid`  |    129.1 MB | 102.4 MB |    1.12 MB |
> | `low`  |     59.0 MB |  37.9 MB |    0.51 MB |
> | `full` |    185.3 MB | 117.6 MB |    1.61 MB |
>
> 25 clips d’animation partagés fonctionnent sur tous les avatars : un
> fichier par squelette, 1.32 MB pour les clips féminins et 1.46 MB pour
> les clips masculins. La bibliothèque de chargement est écrite et testée.
> Résultats : [docs/phase1.md](docs/phase1.md),
> [docs/phase2.md](docs/phase2.md), [docs/phase3.md](docs/phase3.md).

<table>
  <tr>
    <td width="50%"><a href="https://ch-bas.github.io/rocketbox-threejs/"><img src="docs/demo/gallery-desktop.jpg" alt="La galerie de la démo : des cartes d’avatars avec une recherche et des filtres par âge, genre et profession" width="100%"></a></td>
    <td width="50%"><a href="https://ch-bas.github.io/rocketbox-threejs/"><img src="docs/demo/viewer-desktop.jpg" alt="La visionneuse de la démo : Business_Female_01 salue, avec le choix du niveau, le choix de l’animation et les statistiques du fichier" width="100%"></a></td>
  </tr>
  <tr>
    <td align="center"><sub>Galerie : chercher et filtrer les 115 avatars</sub></td>
    <td align="center"><sub>Visionneuse : niveaux de détail, clips, blendshapes et statistiques</sub></td>
  </tr>
</table>

<p align="center">
  <a href="https://ch-bas.github.io/rocketbox-threejs/"><img src="docs/demo/gallery-phone.jpg" alt="La galerie sur un téléphone" width="180"></a>&nbsp;&nbsp;
  <a href="https://ch-bas.github.io/rocketbox-threejs/"><img src="docs/demo/viewer-phone.jpg" alt="La visionneuse sur un téléphone" width="180"></a>&nbsp;&nbsp;
  <a href="https://ch-bas.github.io/rocketbox-threejs/"><img src="docs/demo/viewer-phone-controls.jpg" alt="Le choix de l’animation sur un téléphone" width="180"></a>
  <br><sub>Sur un téléphone</sub>
</p>

## Téléchargement

Les fichiers convertis sont publiés sous forme d’archives zip sur la [page des releases](https://github.com/ch-bas/rocketbox-threejs/releases), à partir de la release `v0.1.0`. Chaque archive contient tous les avatars à un niveau donné, ainsi que `index.json` (les métadonnées, tailles de fichiers et sha256 de chaque avatar), `LICENSE-ROCKETBOX.md` et `CREDITS.md` :

| Fichier                        |   Taille |
| ------------------------------ | -------: |
| `rocketbox-threejs-mid.zip`    | 102.4 MB |
| `rocketbox-threejs-low.zip`    |  38.0 MB |
| `rocketbox-threejs-full.zip`   | 117.6 MB |
| `rocketbox-threejs-high.zip`   | 331.3 MB |
| `rocketbox-threejs-thumbs.zip` |   0.5 MB |
| `rocketbox-threejs-animations.zip` | 1.7 MB |

L’archive thumbs contient une vignette WebP de 256 × 144 px pour chaque avatar, sur fond transparent. Après v0.1.0, elles sont posées : une pose de repos détendue tirée des clips partagés, vue de trois quarts de la tête aux pieds, sous la lumière de studio de l’image du haut, toutes à la même échelle, si bien que les enfants paraissent plus petits. v0.1.0 contient les aperçus upstream en pose A. L’archive animations contient les deux fichiers de clips et leur propre `index.json` (voir [Animations](#animations)) ; décompressez-la dans un dossier `animations/`. Une copie de `index.json` placée à côté des archives indique aussi leurs tailles et leur sha256. Ici, MB désigne 2^20 octets. Pour utiliser un avatar, décompressez un niveau et copiez ses fichiers `.glb` dans votre application.

## Sommaire

- [Téléchargement](#téléchargement)
- [Fonctionnalités](#fonctionnalités)
- [Les avatars](#les-avatars)
- [Animations](#animations)
- [Démarrage rapide](#démarrage-rapide)
- [Utiliser les fichiers directement](#utiliser-les-fichiers-directement)
- [Exemples](examples/)
- [Compiler depuis les sources](#compiler-depuis-les-sources)
- [Structure du projet](#structure-du-projet)
- [Feuille de route](#feuille-de-route)
- [Contribuer](#contribuer)
- [Crédits et licence](#crédits-et-licence)

## Fonctionnalités

- **Des fichiers légers.** Textures WebP et géométrie compressée avec meshopt : en moyenne 1.12 MB par avatar en `mid` et 0.51 MB en `low`, contre 37 à 230 MB de fichiers sources par avatar.
- **Du glTF standard.** Des fichiers `.glb` classiques qui se chargent avec le `GLTFLoader` et le `MeshoptDecoder` de three.js, ou dans n’importe quelle visionneuse glTF prenant en charge `EXT_meshopt_compression` et `EXT_texture_webp`.
- **Des rigs propres.** En mètres, pieds sur y = 0, orientés vers +Z, une racine identité, et les noms et axes d’os d’origine du Biped de 3ds Max, pour que les animations Rocketbox correspondent toujours os pour os.
- **Blendshapes.** Blendshapes ARKit et visèmes dans chaque fichier, pour le suivi du visage et la synchronisation labiale ; les 175 formes d’origine dans un fichier séparé.
- **Des matériaux corrigés.** Des textures de couleur qui ne sont plus teintées, des cartes de cheveux qui ne brillent plus comme du verre, un corps et une tête jamais transparents, une rugosité dérivée des maps spéculaires.
- **Des animations partagées.** 25 clips (attente, marche, position assise, gestes, actions du quotidien) pour les deux squelettes, dans deux fichiers de 1.32 et 1.46 MB. Ils fonctionnent sur les 115 avatars, enfants compris.
- **Un chargeur léger** (`rocketbox-threejs`, TypeScript, aucune dépendance hormis three.js) : chargement par nom, blendshapes par nom, lecture de clips avec fondus enchaînés et marche sur place, adaptation des clips à chaque morphologie, changement de niveau de détail selon la distance, et libération sûre des ressources GPU partagées.
- **[Expressions, objets et position assise](#expressions-objets-et-position-assise).** Passez en fondu d’une expression à l’autre parmi sept, placez une tasse dans une main en mouvement ou alignez une animation assise sur une chaise de votre scène.

## Les avatars

115 avatars au commit upstream épinglé ([docs/catalog.md](docs/catalog.md)), tous convertis :

| Catégorie   | Femmes | Hommes |   Total |
| ----------- | -----: | -----: | ------: |
| Adultes     |     19 |     21 |      40 |
| Enfants     |      2 |      2 |       4 |
| Professions |     20 |     51 |      71 |
| **Tous**    | **41** | **74** | **115** |

Professions : affaires 11, pompiers 10, bâtiment 9, médical 8, militaire 8, police 8, sport 6, pilote 5, sécurité 2, et un seul pour cuisinier, livreur, jardinier et bûcheron (noms tirés des préfixes upstream).

<details>
<summary><b>Les 115 avatars</b></summary>
<br>
<img src="docs/images/avatars.webp" alt="Les 115 avatars dans la même pose de repos, chacun avec son nom" width="100%">
</details>

### Niveaux de détail

Chaque avatar est écrit sous la forme `<Name>.<level>.glb`, dans les quatre niveaux :

| Niveau | Textures | Maillage                                        | Blendshapes | Taille par avatar |
| ------ | -------- | ----------------------------------------------- | ----------: | ----------------: |
| `mid`  | 1024 px  | complet, 4,344 à 15,517 triangles               |          67 |   0.37 à 2.15 MB |
| `low`  | 512 px   | simplifié : 50 à 75% des triangles conservés    |          67 |   0.16 à 0.96 MB |
| `full` | 1024 px  | complet                                         |         175 |   0.47 à 2.79 MB |
| `high` | 2048 px  | complet                                         |          67 |   1.16 à 7.24 MB |

`mid` est le niveau par défaut ; `low` est destiné aux foules et aux téléphones ; sur l’ensemble des 115 avatars, il conserve 62% des triangles. Un serveur qui compresse les fichiers `.glb` en gzip économise encore 21% en `mid` et 36% en `low` (totaux sur tous les avatars). Tailles en MB de 2^20 octets, issues de `out/report.json`.

### Blendshapes du visage

Les fichiers par défaut conservent 67 des 175 formes d’origine :

- **ARKit** (52) : de `AK_01_BrowDownLeft` à `AK_52_TongueOut`, le jeu utilisé par le suivi du visage sur le web ;
- **visèmes** (15) : de `AA_VI_00_Sil` à `AA_VI_14_U`, le jeu de synchronisation labiale d’Oculus.

`full` ajoute les unités d’action FACS (`AU_…`, 48), SRanipal (`SR_…`, 42) et les extras Headbox pour la mâchoire, la langue et les narines (`HB_…`, 17), pour la recherche et les traqueurs faciaux VR. D’autres sélections peuvent être compilées avec `--morphs` (voir [Compiler depuis les sources](#compiler-depuis-les-sources)).

## Animations

<p align="center">
  <img src="docs/images/clips.webp" alt="Cinq avatars jouent cinq clips en boucle : walk, talk, wave, phone_talk et drink">
</p>

Les animations Rocketbox ont été créées sur deux squelettes, l’un féminin, l’autre masculin. 25 clips de la [liste restreinte](docs/catalog.md#shortlist-for-a-house-or-walkthrough-app) sont convertis pour les deux, un fichier par squelette :

| Fichier                      | Clips |  Taille |    gzip |
| ---------------------------- | ----: | ------: | ------: |
| `rocketbox-anims-female.glb` |    25 | 1.32 MB | 0.81 MB |
| `rocketbox-anims-male.glb`   |    25 | 1.46 MB | 0.94 MB |
| `index.json`                 |       |   30 KB |         |

Les fichiers FBX sources de ces clips pèsent 133.8 MB : les fichiers glTF sont donc 48 fois plus petits. Les deux fichiers ont les mêmes 25 noms de clips :

| Catégorie | Clips |
| --------- | ----- |
| idle     | `idle`, `idle_breathe`, `idle_look_around`, `yawn` |
| walk     | `walk`, `stroll`, `walk_start`, `walk_stop`, `turn_left_90`, `turn_right_90` |
| sit      | `sit_down_chair`, `sit_chair_idle`, `stand_up_chair`, `sit_down_table`, `sit_table_idle`, `stand_up_table` |
| gesture  | `talk`, `listen`, `wave` |
| action   | `phone_talk`, `phone_text`, `drink`, `newspaper`, `knock_door`, `work_table` |

`index.json` décrit chaque clip : catégorie, indicateur de boucle, root motion, durée, vitesse de marche et taille. Les fichiers ne contiennent que des données d’animation : ni maillage ni skin. Les clips fonctionnent aussi sur les avatars de l’autre squelette, ainsi que sur les enfants, dont le chargeur adapte les hanches à leur taille. Détails, mesures et problèmes connus : [docs/phase3.md](docs/phase3.md).

## Démarrage rapide

Des exemples exécutables à copier se trouvent dans [`examples/`](examples/) : un simple fichier HTML sans étape de build, le chargeur avec Vite (une foule avec deux niveaux de détail), React Three Fiber, le suivi du visage avec MediaPipe, et un tableau des avatars construit avec FrontFamily à côté d’une visionneuse three.js ([`examples/react-avatar-table/`](examples/react-avatar-table/)). Vous pouvez aussi [les essayer en direct sur le site de démo](https://ch-bas.github.io/rocketbox-threejs/#examples).

Installez le chargeur depuis npm ; three.js est une dépendance peer. Le paquet est uniquement en ESM (il n’y a pas de version CommonJS) : chargez-le avec `import`, ou avec `require()` sur Node 22.12+ et 20.19+ ; sur les versions plus anciennes, utilisez `await import('rocketbox-threejs')` :

```bash
npm install rocketbox-threejs three
```

Pour travailler sur le chargeur lui-même, compilez-le depuis ce dépôt et ajoutez le dossier `src/` comme dépendance :

```bash
npm install
npm run build:lib   # écrit src/dist/ ; un checkout neuf n'a pas de dist/ avant cela
```

Dans votre application, `npm install ../rocketbox-threejs/src` (ou une dépendance `file:` ou de workspace). Contrairement au paquet npm, une installation liée de ce type peut résoudre une seconde copie de three.js, celle du `node_modules` du dépôt, et deux copies cassent les vérifications `instanceof` et l’état partagé. Avec Vite, dédupliquez-la :

```js
// vite.config.js
export default { resolve: { dedupe: ['three'] } };
```

Le chargeur fonctionne aussi avec le `WebGPURenderer` de three : testé avec three r187, sur WebGPU et sur son repli WebGL 2. Importez depuis `three/webgpu`, appelez `await renderer.init()` avant la première image, et vérifiez que `three` et `three/webgpu` sont une seule et même copie de three. Voir [Moteurs de rendu](docs/api.md#renderers).

Les fichiers `.glb` ne sont pas dans git. Récupérez-les dans les [archives de release](#téléchargement), ou compilez-les (voir [Compiler depuis les sources](#compiler-depuis-les-sources)), puis servez-les depuis votre application, par exemple depuis `/avatars/`.

### Charger un avatar

```ts
import { loadAvatar } from 'rocketbox-threejs';

const avatar = await loadAvatar({ id: 'Female_Adult_01', lod: 'mid', baseUrl: '/avatars' }, { castShadow: true });
scene.add(avatar.scene);
```

`lod` vaut `'high'`, `'mid'` (par défaut), `'low'` ou `'full'`. Utilisez un `id` non vide. Une chaîne de requête dans `baseUrl` reste à la fin de l’URL du fichier. `loadAvatar` accepte aussi une URL simple (`'/avatars/Female_Adult_01.full.glb'`) et, en option, votre propre `GLTFLoader`, sur lequel le décodeur meshopt doit être défini.

Quand un choix plus récent dépasse un chargement (dans un sélecteur d’avatars, par exemple), annulez-le avec un `AbortSignal` : le chargement est rejeté avec une `AbortError`, le téléchargement s’arrête et la bibliothèque libère ce qu’elle avait déjà chargé. `loadClipSet` accepte aussi un `signal`.

```ts
let latest: AbortController | undefined;
let shown: Avatar | undefined;

async function show(id: string) {
  latest?.abort(); // le chargement dépassé s'arrête, et ce qu'il avait chargé est libéré
  latest = new AbortController();
  try {
    const avatar = await loadAvatar({ id, baseUrl: '/avatars' }, { signal: latest.signal });
    shown?.dispose(); // le retire aussi de la scène
    shown = avatar;
    scene.add(avatar.scene);
  } catch (error) {
    if ((error as Error).name !== 'AbortError') throw error;
  }
}
```

### Appliquer une blendshape

```ts
avatar.setMorph('AK_44_MouthSmileLeft', 0.8);
avatar.setMorph('AK_45_MouthSmileRight', 0.8);
avatar.setMorph('AA_VI_13_O', 0.5); // visème « O »

console.log([...avatar.morphs.keys()]); // toutes les formes du fichier
avatar.resetMorphs();
```

`setMorph` applique la forme sur chaque maillage qui la porte (tête, cils) et renvoie `false` si le fichier ne contient aucune forme de ce nom.

### Lancer une animation

Servez les fichiers de clips depuis votre application, par exemple depuis `/animations/`, et chargez le jeu qui correspond à l’avatar. `clipFor` renvoie un clip adapté à la morphologie de cet avatar ; `AvatarAnimator` le joue avec des fondus enchaînés.

```ts
import { Timer } from 'three'; // r179 ou plus récent, voir plus bas
import { AvatarAnimator, clipInfo, clipSetUrl, clipSkeletonFor, loadClipSet } from 'rocketbox-threejs';

// Le jeu de clips créé sur le squelette de cet avatar. Les enfants ne
// correspondent à aucun squelette : pour eux, choisissez le jeu de leur genre.
const skeleton = clipSkeletonFor(avatar) ?? (isMale ? 'male' : 'female');
const clips = await loadClipSet(clipSetUrl(skeleton, '/animations/'));
console.log(clips.names); // ['idle', 'idle_breathe', …, 'work_table']

const animator = new AvatarAnimator(avatar, { fade: 0.3 });
const idle = clips.clipFor('idle', avatar); // piste des hanches mise à l'échelle de ce corps
if (idle) animator.play(idle);

let speed = 0; // m/s
const timer = new Timer();
timer.connect(document); // pas de saut dans le temps après que l'onglet a été masqué
renderer.setAnimationLoop((time) => {
  timer.update(time);
  const delta = timer.getDelta();
  avatar.scene.position.addScaledVector(direction, speed * delta);
  animator.update(delta);
  renderer.render(scene, camera);
});

// plus tard : fondu vers une marche sur place, et déplacement de l'avatar
// à la vitesse propre du clip, pour que les pieds ne glissent pas
const walk = clips.clipFor('walk', avatar);
if (walk) {
  animator.play(walk, { inPlace: true, fade: 0.5 });
  speed = clipInfo(walk)?.speed ?? 0; // déjà mise à l'échelle de ce corps
}
```

`direction` est un `Vector3` unitaire au sol ; les avatars regardent vers +Z. `clipSkeletonFor` renvoie `'female'`, `'male'` ou `null`. Quatre femmes sont construites sur le squelette masculin, et la fonction trouve le bon jeu pour elles. Les fichiers de clips nécessitent le décodeur meshopt : `loadClipSet` crée un `GLTFLoader` qui l’utilise, ou accepte le vôtre via `{ loader }`. Les appels avec la même URL et le même chargeur partagent un jeu ; traitez ses clips en lecture seule. Utilisez [`clearClipSetCache`](docs/api.md#clearclipsetcacheurl-options) pour libérer une entrée mise en cache.

`AvatarAnimator` joue aussi tout autre `AnimationClip` dont les pistes utilisent les noms d’os Biped (`Bip01 Pelvis` ou `Bip01_Pelvis`, …). `Timer` remplace `Clock`, que three.js r183 déclare obsolète (il affiche un avertissement). `Timer` fait partie de `three` depuis r179 : de r160 à r178, importez-le plutôt depuis `three/addons/misc/Timer.js`, et avant r174, retirez aussi `timer.connect(document)`, que cette version fait d’elle-même.

L’animateur maintient aussi la sphère englobante de chaque maillage autour du corps pendant qu’un clip le déplace : un avatar qui s’éloigne de son point de départ reste donc dessiné et sélectionnable là où il se trouve ; `bounds: false` désactive ce comportement ([comment](docs/api.md#bounds-and-culling)).

### Expressions, objets et position assise

[`FaceExpression`](docs/api.md#face-expressions) applique une expression par son nom et passe de l’une à l’autre en fondu :

```ts
import { FaceExpression } from 'rocketbox-threejs';
const face = new FaceExpression(avatar);
face.set('happy', { fade: 0 });
```

Pour arriver au sourire en fondu, omettez `{ fade: 0 }` et appelez `face.update(delta)` avec `animator.update(delta)` dans la boucle ci-dessus.

- [Objets dans la main](docs/wiki/Rig-and-animation.md#objects-in-the-hand) montre comment `clipProps` choisit la main et la prise pour un clip, et comment `attachToHand` fait suivre la main à votre objet.
- [S’asseoir sur une chaise](docs/wiki/Rig-and-animation.md#sit-at-a-chair) montre comment `startForEnd` trouve où l’avatar doit se tenir pour que ses hanches arrivent sur l’assise à la fin du clip, et comment `placementAfter` démarre le clip suivant (se lever) là où le précédent s’est terminé.

### Changer de niveau de détail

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

// à chaque frame : low au-delà de 12 m, avec une marge de 10 % contre le scintillement
avatarLod(camera, person, { mid, low }, { low: 12, hysteresis: 0.1 });
```

Chaque copie a son propre squelette : donnez donc à chacune son propre `AvatarAnimator`, ou n’animez que celle qui est affichée.

### Os

```ts
avatar.getBone('Bip01 Head'); // Bip01_Head pour GLTFLoader
avatar.getBone('Bip01'); // undefined : Bip01 est le nœud racine, pas un os
avatar.scene.getObjectByName('Bip01'); // le nœud racine
```

112 avatars ont 80 os. Female_Adult_16 en a 53 (pas d’os du visage), Police_Female_01 et Police_Male_02 en ont 64 (pas de `Bip01 MNose`) : `getBone` renvoie `undefined` pour un os absent du rig, et `AvatarAnimator` ignore les pistes des os manquants.

### Copies et libération des ressources

```ts
const second = avatar.clone(); // ses propres os et poids de blendshapes, données GPU partagées
scene.add(second.scene);

second.dispose(); // les données GPU restent : l'original les utilise encore
avatar.dispose(); // dernier utilisateur : géométries, matériaux et textures sont libérés
```

L’API complète, vérifiée par rapport au code source : [docs/api.md](docs/api.md).

## Utiliser les fichiers directement

Aucune bibliothèque de chargement n’est nécessaire pour afficher un avatar ; les fichiers n’ont besoin que du décodeur meshopt de three :

```js
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const gltf = await loader.loadAsync('/avatars/Female_Adult_01.mid.glb');
scene.add(gltf.scene);

// les blendshapes sont des morph targets sur les maillages de la tête et des cheveux
gltf.scene.traverse((object) => {
  const index = object.morphTargetDictionary?.AK_25_JawOpen;
  if (index !== undefined) object.morphTargetInfluences[index] = 0.4;
});
```

À savoir :

- GLTFLoader remplace les espaces des noms de nœuds par des tirets bas : `Bip01 L Thigh` devient `Bip01_L_Thigh` (l’original est conservé dans `userData.name`).
- Le matériau des cheveux et des cils utilise l’alpha blending. Définir `material.alphaTest = 0.02` et dessiner les cheveux après le corps (`renderOrder`) évite la plupart des artefacts de tri ; le chargeur le fait par défaut (son option `hair`).
- Le corps est un maillage séparé sans morph targets, ce qui limite la taille des données de morphing sur le GPU ; la tête et les cheveux portent les blendshapes.

## Compiler depuis les sources

Prérequis :

- Node 22.12 ou ultérieur ;
- [Blender](https://www.blender.org/) 4.2 ou ultérieur (testé avec 5.3.1), exécuté sans fenêtre. Définissez `BLENDER` avec le chemin de son exécutable s’il ne se trouve pas à l’un des emplacements habituels (`/Applications/Blender.app/Contents/MacOS/Blender`, `/usr/bin/blender`, `/usr/local/bin/blender`, `/snap/bin/blender`) ;
- espace disque : 10.24 GB pour les sources et environ 6 GB pour la sortie du build (dont 4.7 GB d’exports bruts de Blender dans `out/raw/`).

```bash
npm install
npm run download                   # les fichiers FBX, TGA et PNG d'origine, dans cache/
npm run build                      # Blender, puis optimisation : chaque avatar, chaque niveau, dans out/
node pipeline/download-anims.mjs   # les fichiers FBX d'animation, dans cache/Animations/
node pipeline/build-anims.mjs      # les deux jeux de clips, dans out/animations/
npm run package                    # les archives de release et index.json, dans out/release/
```

`npm run download` (`pipeline/download.mjs`) récupère les 1,331 fichiers sources (10.24 GB) des 115 avatars depuis le dépôt Rocketbox archivé, à un commit fixe (`pipeline/upstream.json`), et les range dans `cache/` comme le fait upstream : `cache/<Category>/<Name>/Export/*.fbx`, `cache/<Category>/<Name>/Textures/*.tga` et l’aperçu PNG. Il vérifie la taille et le hash du contenu de chaque fichier par rapport à `pipeline/avatars.json` : un fichier déjà présent dans `cache/` est ignoré si les deux correspondent, et téléchargé à nouveau sinon ; le téléchargement peut donc être interrompu puis relancé. Options : `--only <Name>`, `--category adults|children|professions`, `--jobs <n>` (6 par défaut) et `--check`, qui vérifie `cache/` sans rien télécharger. Ni les sources ni les fichiers convertis ne sont versionnés.

Le build comporte deux étapes :

1. `pipeline/convert.py` (Blender) : de FBX à glTF. Reconstruit les matériaux à partir des textures présentes sur le disque, applique l’échelle et la rotation de l’armature pour que la pose de repos se tienne en mètres sur le sol, limite les poids de skin à 4 par sommet et exporte les shape keys en morph targets.
2. `pipeline/build.mjs` (glTF-Transform, meshoptimizer, sharp) : pour chaque niveau, déplace le corps dans un maillage sans morph targets, conserve les blendshapes choisies, simplifie le maillage `low`, redimensionne les textures et les encode en WebP, puis quantifie et compresse la géométrie avec meshopt.

Le build traite plusieurs avatars en parallèle ; un avatar en échec fait sortir l’exécution avec le code 1, sans interrompre les autres. Un build ne supprime jamais une sortie qu’il ne peut pas remplacer : un avatar dont les sources manquent est ignoré, et un avatar dont la reconstruction échoue conserve ses fichiers précédents. Le rapport liste les avatars sans sortie sous `failed` et ceux dont les fichiers proviennent d’un build antérieur sous `stale` ; `npm run package` refuse les deux, ainsi que tout `.glb` d’avatar sans la mention Rocketbox dans `asset.copyright`. La bibliothèque complète prend environ 4 minutes avec `--jobs 4` sur un Apple M3 Pro. Options :

```bash
npm run build -- --only Male_Adult_01          # un seul avatar, n'importe lequel des 115
npm run build -- --category children           # adults, children ou professions
npm run build -- --jobs 6                      # avatars en parallèle (4 par défaut)
npm run build -- --resume                      # ignore les étapes dont les sorties sont plus récentes que les entrées
npm run build -- --skip-blender                # optimise à nouveau depuis out/raw/
npm run build -- --morphs arkit,visemes,facs   # jeux : arkit, visemes, facs, sranipal, extras ; ou all
```

Ce qu’il écrit :

```
out/<Name>.<level>.glb    high, mid, low et full
out/thumbs/<Name>.webp    l'aperçu upstream, 256 x 144 (pose A)
out/raw/                  l'export de Blender, ce que convert.py a trouvé, logs
out/report.json           tailles, triangles, os, blendshapes, textures, échecs
```

Les vignettes de la release sont posées : `node scripts/readme-images.mjs thumbs` rend chaque avatar sans fenêtre dans le clip `idle_breathe` (Playwright et un GPU, environ 20 s pour les 115) dans `out/thumbs-posed/<Name>.webp`, en 256 x 144 comme les aperçus qu’elles remplacent. La démo les affiche quand elles existent.

`npm run package` (`pipeline/package.mjs`) écrit ensuite `out/release/` (ou `--out <dir>`) : une archive par niveau, l’archive des vignettes, l’archive des animations et `index.json` (voir [Téléchargement](#téléchargement)). Il refuse un ensemble incomplet : un rapport contenant des échecs, un nombre d’avatars différent de celui de `pipeline/avatars.json`, des avatars compilés avec des jeux `--morphs` différents, des fichiers de clips manquants ou qui ne correspondent pas à `out/animations/index.json` (voir les étapes d’animation ci-dessous), un `.glb` sans la mention Rocketbox dans `asset.copyright`, ou un `out/thumbs-posed/` où il manque un avatar ou qui contient une vignette posée plus ancienne que le fichier `mid` de son avatar ou que son jeu de clips (`out/animations/rocketbox-anims-<skeleton>.glb`) ; le message indique le fichier d’entrée plus récent que la vignette et la commande qui refait le rendu des vignettes. Sans `out/thumbs-posed/`, il empaquette les aperçus d’origine (upstream) et affiche un avertissement. `--allow-partial` force l’empaquetage malgré tout, sauf si cette mention manque dans un `.glb` d’avatar. Le dossier cible n’est vidé au préalable que s’il s’agit d’une release précédente : `out/`, la racine du dépôt, un dossier parent de l’un ou de l’autre et un dossier non vide contenant quoi que ce soit que le script n’écrit pas (archives décompressées comprises) sont refusés et restent intacts, tandis que `.DS_Store`, `Thumbs.db` et `desktop.ini` sont laissés en place.

Un avatar à la main dans Blender, pour les options que seul `convert.py` propose (`--alpha clip` pour des cheveux en alpha clipping, `--no-roughness` pour une rugosité uniforme) ; optimisez-le ensuite avec `--skip-blender` :

```bash
Blender -b -P pipeline/convert.py -- --input cache/Adults/Male_Adult_01/Export \
  --name Male_Adult_01 --output out/raw/Male_Adult_01.glb \
  --report out/raw/Male_Adult_01.json [--alpha clip] [--no-roughness]
npm run build -- --skip-blender --only Male_Adult_01
```

Les clips d’animation ont leurs propres deux étapes. Ils nécessitent les fichiers FBX des deux avatars de référence, `Female_Adult_01` et `Male_Adult_01`, dans `cache/`, car chaque clip est transféré sur leurs rigs. Un `npm run download` complet les contient ; sinon, téléchargez uniquement ces deux-là :

```bash
npm run download -- --only Female_Adult_01
npm run download -- --only Male_Adult_01
node pipeline/download-anims.mjs   # les 50 clips FBX (133.8 MB) dans cache/Animations/<variant>/
node pipeline/build-anims.mjs      # Blender, puis empaquetage : out/animations/
```

`download-anims.mjs` vérifie la taille de chaque fichier et ignore ceux qu’il possède déjà ; il peut donc être interrompu puis relancé. `build-anims.mjs` lance 4 processus Blender à la fois (`--jobs <n>`) et ignore les clips dont l’export brut est plus récent que la source et dont le rapport nomme la source demandée par `clips.json` ; changer la `source` d’un clip entraîne donc sa reconversion (et `--pack-only`, qui empaquette sans Blender, refuse un export issu d’une autre source) ; `--force` les reconvertit tous et `--only <clip>` n’en convertit qu’un. Il écrit les deux fichiers de clips et `index.json` dans `out/animations/`. `npm run package` les ajoute à la release sous le nom `rocketbox-threejs-animations.zip` et refuse d’empaqueter si un fichier de clips manque, ne correspond pas à `index.json` ou n’a pas la mention Rocketbox dans `asset.copyright`.

La page de démo permet de parcourir ce que le build a produit :

```bash
npm run demo          # http://localhost:5173, sert out/
npm run screenshots   # captures d'écran headless dans docs/phase1/
```

La visionneuse dispose d’un sélecteur d’animation : choisissez une catégorie et un clip, et basculez Loop, In place, Pause et la durée du fondu. Elle charge le jeu de clips adapté à l’avatar et indique lequel elle joue.

La bibliothèque de chargement :

```bash
npm run lint       # ESLint partout, Prettier sur src/
npm run typecheck
npm test           # Vitest
npm run build:lib  # écrit src/dist/
```

## Structure du projet

```
pipeline/   téléchargement (download.mjs), conversion Blender (convert.py),
            optimisation (build.mjs), archives de release (package.mjs),
            catalogue upstream (catalog.mjs, avatars.json, animations.json),
            clips d'animation (clips.json, download-anims.mjs,
            convert-anim.py, build-anims.mjs)
src/        le chargeur rocketbox-threejs : lib/ (sources), test/ (Vitest)
demo/       une page Vite pour parcourir les avatars convertis
examples/   exemples exécutables : HTML simple, Vite, React Three Fiber, suivi du visage, tableau des avatars
docs/       rapports de phase, le catalogue upstream, la référence de l'API
cache/      sources téléchargées (non versionnées)
out/        sortie du build : fichiers .glb, thumbs/, animations/, raw/, report.json,
            release/ (non versionnés)
```

## Feuille de route

- **Phase 1, terminée :** trois avatars d’essai convertis et mesurés, niveaux de détail, jeux de blendshapes, la bibliothèque de chargement et la démo. [docs/phase1.md](docs/phase1.md)
- **Phase 2, terminée :** les 115 avatars convertis en quatre niveaux (129 MB en `mid`, 59 MB en `low` pour l’ensemble), le téléchargeur avec vérification des hashes, le build parallèle et les archives de release. [docs/phase2.md](docs/phase2.md)
- **Phase 3, terminée :** 25 clips d’animation partagés pour les deux squelettes, 2.8 MB au total, adaptés à chaque morphologie par le chargeur, et un sélecteur d’animation dans la démo. [docs/phase3.md](docs/phase3.md)
- **Ensuite :** davantage de clips issus des fichiers d’animation Rocketbox ([docs/catalog.md](docs/catalog.md#animations) les liste tous les 471), une option de textures KTX2 pour les scènes comptant de nombreux avatars, et des types TypeScript pour le fichier `index.json` de la release.

## Utilisé dans

[![Des personnages Rocketbox marchent, écrivent un SMS et se tiennent debout dans une pièce du Three.js House Builder](docs/images/used-in-house-builder.webp)](https://ch-bas.github.io/threejs-sims-house-builder/)

**[Three.js House Builder](https://ch-bas.github.io/threejs-sims-house-builder/)** ([code source](https://github.com/ch-bas/threejs-sims-house-builder)) : un outil de construction de maisons qui tourne dans le navigateur, où des personnages marchent, s’assoient et vivent dans les maisons que vous construisez. rocketbox-threejs a été créé pour lui donner des personnages réalistes.

## Contribuer

Les rapports de bugs, les problèmes d’avatars et les pull requests sont les bienvenus : voir [CONTRIBUTING.md](CONTRIBUTING.md) et le [code de conduite](CODE_OF_CONDUCT.md). Problèmes de sécurité : [SECURITY.md](SECURITY.md). Les changements sont listés dans [CHANGELOG.md](CHANGELOG.md).

## Confidentialité

La page de démo compte les visites avec [GoatCounter](https://www.goatcounter.com/) : sans cookies et sans données personnelles. Elle enregistre les pages et avatars consultés, à quel niveau, et les contrôles utilisés (Talk, Copy, éclairage, filtres, curseurs de blendshapes par nom de forme). Le texte saisi dans le champ de recherche n’est jamais envoyé. La bibliothèque de chargement et les fichiers `.glb` ne contiennent aucun pistage.

## Crédits et licence

Les avatars et les animations proviennent de la bibliothèque [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox), MIT License, Copyright (c) 2020 Microsoft. Leur licence est conservée dans [LICENSE-ROCKETBOX.md](LICENSE-ROCKETBOX.md) ; les crédits et l’article à citer se trouvent dans [CREDITS.md](CREDITS.md).

Le code de ce dépôt (pipeline, chargeur, démo) est sous licence MIT ; voir [LICENSE](LICENSE).

Ce projet n’est ni affilié à Microsoft ni approuvé par Microsoft.

Cette traduction est fournie à titre indicatif ; seul le README en anglais fait foi.
