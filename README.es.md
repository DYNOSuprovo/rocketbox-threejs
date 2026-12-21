<p align="center"><a href="README.md">English</a> · <a href="README.de.md">Deutsch</a> · <a href="README.tr.md">Türkçe</a> · <a href="README.fr.md">Français</a> · <a href="README.zh-Hans.md">中文</a> · <a href="README.ja.md">日本語</a> · <a href="README.id.md">Bahasa Indonesia</a> · <b>Español</b> · <a href="README.pt-BR.md">Português</a> · <a href="README.hi.md">हिन्दी</a></p>

# rocketbox-threejs

Los avatares de Microsoft Rocketbox, convertidos a glTF optimizado para three.js.

[![CI](https://github.com/ch-bas/rocketbox-threejs/actions/workflows/ci.yml/badge.svg)](https://github.com/ch-bas/rocketbox-threejs/actions/workflows/ci.yml) [![Licence: MIT](https://img.shields.io/badge/licence-MIT-blue.svg)](LICENSE) [![npm](https://img.shields.io/npm/v/rocketbox-threejs.svg)](https://www.npmjs.com/package/rocketbox-threejs)

<p align="center">
  <a href="https://ch-bas.github.io/rocketbox-threejs/"><img src="docs/images/hero.webp" alt="Once avatares de Rocketbox sobre un mismo suelo, en poses de los clips compartidos: al teléfono, caminando, saludando, hablando y bebiendo" width="100%"></a>
</p>

[Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) es una biblioteca de 115 avatares humanos con rig, bajo licencia MIT y con blendshapes faciales, creada para investigación y VR. Sus fuentes son archivos FBX y texturas TGA sin comprimir, unos 10 GB en total. Este proyecto los convierte en pequeños archivos `.glb` que three.js carga directamente, y añade un cargador ligero para blendshapes, animaciones y niveles de detalle. [Demo en vivo](https://ch-bas.github.io/rocketbox-threejs/).

> **Estado:** las fases 1, 2 y 3 están terminadas. Los 115 avatares se
> convierten sin ningún fallo, en cuatro niveles:
>
> | Nivel  | 115 avatares | gzip     | Por avatar |
> | ------ | -----------: | -------: | ---------: |
> | `high` |     358.5 MB | 331.2 MB |    3.12 MB |
> | `mid`  |     129.1 MB | 102.4 MB |    1.12 MB |
> | `low`  |      59.0 MB |  37.9 MB |    0.51 MB |
> | `full` |     185.3 MB | 117.6 MB |    1.61 MB |
>
> 25 clips de animación compartidos funcionan en todos los avatares: un
> archivo por esqueleto, 1.32 MB para los clips femeninos y 1.46 MB para
> los masculinos. La biblioteca del cargador está escrita y probada.
> Resultados: [docs/phase1.md](docs/phase1.md),
> [docs/phase2.md](docs/phase2.md), [docs/phase3.md](docs/phase3.md).

<table>
  <tr>
    <td width="50%"><a href="https://ch-bas.github.io/rocketbox-threejs/"><img src="docs/demo/gallery-desktop.jpg" alt="La galería de la demo: tarjetas de avatares con búsqueda y filtros por edad, género y profesión" width="100%"></a></td>
    <td width="50%"><a href="https://ch-bas.github.io/rocketbox-threejs/"><img src="docs/demo/viewer-desktop.jpg" alt="El visor de la demo: Business_Female_01 saludando, con el selector de nivel, el selector de animaciones y las estadísticas del archivo" width="100%"></a></td>
  </tr>
  <tr>
    <td align="center"><sub>Galería: busca y filtra los 115 avatares</sub></td>
    <td align="center"><sub>Visor: niveles de detalle, clips, blendshapes y estadísticas</sub></td>
  </tr>
</table>

<p align="center">
  <a href="https://ch-bas.github.io/rocketbox-threejs/"><img src="docs/demo/gallery-phone.jpg" alt="La galería en un móvil" width="180"></a>&nbsp;&nbsp;
  <a href="https://ch-bas.github.io/rocketbox-threejs/"><img src="docs/demo/viewer-phone.jpg" alt="El visor en un móvil" width="180"></a>&nbsp;&nbsp;
  <a href="https://ch-bas.github.io/rocketbox-threejs/"><img src="docs/demo/viewer-phone-controls.jpg" alt="El selector de animaciones en un móvil" width="180"></a>
  <br><sub>En un móvil</sub>
</p>

## Descarga

Los archivos convertidos se publican como zips en la [página de releases](https://github.com/ch-bas/rocketbox-threejs/releases), a partir de la release `v0.1.0`. Cada zip contiene todos los avatares en un nivel, además de `index.json` (los metadatos, tamaños de archivo y sha256 de cada avatar), `LICENSE-ROCKETBOX.md` y `CREDITS.md`:

| Archivo                        |   Tamaño |
| ------------------------------ | -------: |
| `rocketbox-threejs-mid.zip`    | 102.4 MB |
| `rocketbox-threejs-low.zip`    |  38.0 MB |
| `rocketbox-threejs-full.zip`   | 117.6 MB |
| `rocketbox-threejs-high.zip`   | 331.3 MB |
| `rocketbox-threejs-thumbs.zip` |   0.5 MB |
| `rocketbox-threejs-animations.zip` | 1.7 MB |

El zip de thumbs contiene una miniatura WebP de 256 × 144 px de cada avatar, con fondo transparente. Después de v0.1.0 están en pose: una pose de reposo relajada de los clips compartidos, vista de tres cuartos de la cabeza a los pies, con la luz de estudio de la imagen del principio, todas a la misma escala, así que los niños se ven más pequeños. v0.1.0 tiene las vistas previas en pose A de upstream. El zip de animaciones contiene los dos archivos de clips y su propio `index.json` (consulta [Animaciones](#animaciones)); descomprímelo en una carpeta `animations/`. Una copia de `index.json` junto a los zips también indica sus tamaños y sha256. Aquí, MB equivale a 2^20 bytes. Para usar un avatar, descomprime un nivel y copia sus archivos `.glb` en tu aplicación.

## Contenido

- [Descarga](#descarga)
- [Características](#características)
- [Los avatares](#los-avatares)
- [Animaciones](#animaciones)
- [Inicio rápido](#inicio-rápido)
- [Usar los archivos directamente](#usar-los-archivos-directamente)
- [Ejemplos](examples/)
- [Compilar desde el código fuente](#compilar-desde-el-código-fuente)
- [Estructura del proyecto](#estructura-del-proyecto)
- [Hoja de ruta](#hoja-de-ruta)
- [Contribuir](#contribuir)
- [Créditos y licencia](#créditos-y-licencia)

## Características

- **Archivos pequeños.** Texturas WebP y geometría comprimida con meshopt: de media, 1.12 MB por avatar en `mid` y 0.51 MB en `low`, frente a los 37 a 230 MB de archivos fuente por avatar.
- **glTF estándar.** Archivos `.glb` normales que se cargan con el `GLTFLoader` y el `MeshoptDecoder` de three.js, o en cualquier visor glTF compatible con `EXT_meshopt_compression` y `EXT_texture_webp`.
- **Rigs limpios.** En metros, pies en y = 0, mirando hacia +Z, una raíz identidad y los nombres y ejes de huesos originales del Biped de 3ds Max, para que las animaciones de Rocketbox sigan encajando hueso a hueso.
- **Blendshapes.** Blendshapes de ARKit y visemas en cada archivo, para seguimiento facial y sincronización labial; las 175 formas originales en un archivo aparte.
- **Materiales corregidos.** Mapas de color sin tinte, tarjetas de pelo que ya no brillan como el cristal, cuerpo y cabeza nunca transparentes, y rugosidad derivada de los mapas especulares.
- **Animaciones compartidas.** 25 clips (reposo, caminar, sentarse, gestos, acciones cotidianas) para ambos esqueletos, en dos archivos de 1.32 y 1.46 MB. Funcionan en los 115 avatares, incluidos los niños.
- **Un cargador ligero** (`rocketbox-threejs`, TypeScript, sin más dependencias que three.js): carga por nombre, blendshapes por nombre, reproducción de clips con fundidos cruzados y caminar en el sitio, ajuste de los clips a cada cuerpo, cambio de nivel de detalle según la distancia y liberación segura de los recursos de GPU compartidos.
- **[Expresiones, objetos y asientos](#expresiones-objetos-y-asientos).** Haz fundidos entre siete expresiones, pon una taza en una mano que se mueve o alinea una animación de sentarse con una silla de tu escena.

## Los avatares

115 avatares en el commit fijado de upstream ([docs/catalog.md](docs/catalog.md)), todos convertidos:

| Categoría   | Mujeres | Hombres |   Total |
| ----------- | ------: | ------: | ------: |
| Adultos     |      19 |      21 |      40 |
| Niños       |       2 |       2 |       4 |
| Profesiones |      20 |      51 |      71 |
| **Todos**   |  **41** |  **74** | **115** |

Profesiones: negocios 11, bomberos 10, construcción 9, medicina 8, ejército 8, policía 8, deportes 6, piloto 5, seguridad 2, y uno de cada para cocinero, repartidor, jardinero y leñador (nombres tomados de los prefijos de upstream).

<details>
<summary><b>Los 115 avatares</b></summary>
<br>
<img src="docs/images/avatars.webp" alt="Los 115 avatares en la misma pose de reposo, cada uno con su nombre" width="100%">
</details>

### Niveles de detalle

Cada avatar se escribe como `<Name>.<level>.glb`, en los cuatro niveles:

| Nivel  | Texturas | Malla                                           | Blendshapes | Tamaño por avatar |
| ------ | -------- | ----------------------------------------------- | ----------: | ----------------: |
| `mid`  | 1024 px  | completa, de 4,344 a 15,517 triángulos          |          67 | de 0.37 a 2.15 MB |
| `low`  | 512 px   | simplificada: se conserva del 50 al 75% de los triángulos |  67 | de 0.16 a 0.96 MB |
| `full` | 1024 px  | completa                                        |         175 | de 0.47 a 2.79 MB |
| `high` | 2048 px  | completa                                        |          67 | de 1.16 a 7.24 MB |

`mid` es el nivel por defecto; `low` está pensado para multitudes y móviles, y en el conjunto de los 115 avatares conserva el 62% de los triángulos. Un servidor que sirva los archivos `.glb` con gzip ahorra otro 21% en `mid` y un 36% en `low` (totales de todos los avatares). Tamaños en MB de 2^20 bytes, tomados de `out/report.json`.

### Blendshapes faciales

Los archivos por defecto conservan 67 de las 175 formas originales:

- **ARKit** (52): de `AK_01_BrowDownLeft` a `AK_52_TongueOut`, el conjunto que usa el seguimiento facial en la web;
- **visemas** (15): de `AA_VI_00_Sil` a `AA_VI_14_U`, el conjunto de sincronización labial de Oculus.

`full` añade las unidades de acción FACS (`AU_…`, 48), SRanipal (`SR_…`, 42) y los extras de Headbox para mandíbula, lengua y fosas nasales (`HB_…`, 17), para investigación y seguidores faciales de VR. Se pueden compilar otras selecciones con `--morphs` (consulta [Compilar desde el código fuente](#compilar-desde-el-código-fuente)).

## Animaciones

<p align="center">
  <img src="docs/images/clips.webp" alt="Cinco avatares reproducen cinco clips en bucle: walk, talk, wave, phone_talk y drink">
</p>

Las animaciones de Rocketbox se crearon sobre dos esqueletos, uno femenino y otro masculino. 25 clips de la [lista corta](docs/catalog.md#shortlist-for-a-house-or-walkthrough-app) están convertidos para ambos, un archivo por esqueleto:

| Archivo                      | Clips |  Tamaño |    gzip |
| ---------------------------- | ----: | ------: | ------: |
| `rocketbox-anims-female.glb` |    25 | 1.32 MB | 0.81 MB |
| `rocketbox-anims-male.glb`   |    25 | 1.46 MB | 0.94 MB |
| `index.json`                 |       |   30 KB |         |

Los archivos FBX fuente de estos clips ocupan 133.8 MB, así que los archivos glTF son 48 veces más pequeños. Ambos archivos tienen los mismos 25 nombres de clip:

| Categoría | Clips |
| --------- | ----- |
| idle     | `idle`, `idle_breathe`, `idle_look_around`, `yawn` |
| walk     | `walk`, `stroll`, `walk_start`, `walk_stop`, `turn_left_90`, `turn_right_90` |
| sit      | `sit_down_chair`, `sit_chair_idle`, `stand_up_chair`, `sit_down_table`, `sit_table_idle`, `stand_up_table` |
| gesture  | `talk`, `listen`, `wave` |
| action   | `phone_talk`, `phone_text`, `drink`, `newspaper`, `knock_door`, `work_table` |

`index.json` describe cada clip con su categoría, indicador de bucle, root motion, duración, velocidad al caminar y tamaño. Los archivos solo contienen datos de animación: ni malla ni skin. Los clips también funcionan en los avatares del otro esqueleto y en los niños, cuyas caderas el cargador escala a su tamaño. Detalles, mediciones y problemas conocidos: [docs/phase3.md](docs/phase3.md).

## Inicio rápido

En [`examples/`](examples/) tienes ejemplos ejecutables para copiar: un único archivo HTML sin paso de build, el cargador con Vite (una multitud con dos niveles de detalle), React Three Fiber, seguimiento facial con MediaPipe y una tabla de avatares hecha con FrontFamily junto a un visor de three.js ([`examples/react-avatar-table/`](examples/react-avatar-table/)). También puedes [probarlos en vivo en el sitio de demostración](https://ch-bas.github.io/rocketbox-threejs/#examples).

Instala el cargador desde npm; three.js es una dependencia peer. El paquete es solo ESM (no hay compilación CommonJS): cárgalo con `import`, o con `require()` en Node 22.12+ y 20.19+; en versiones anteriores usa `await import('rocketbox-threejs')`:

```bash
npm install rocketbox-threejs three
```

Para trabajar en el propio cargador, compílalo desde este repositorio y usa la carpeta `src/` como dependencia:

```bash
npm install
npm run build:lib   # escribe src/dist/; un checkout nuevo no tiene dist/ hasta entonces
```

En tu aplicación, `npm install ../rocketbox-threejs/src` (o una dependencia `file:` o de workspace). A diferencia del paquete de npm, una instalación enlazada como esta puede resolver una segunda copia de three.js, la del `node_modules` del repositorio, y dos copias rompen las comprobaciones `instanceof` y el estado compartido. Con Vite, deduplícala:

```js
// vite.config.js
export default { resolve: { dedupe: ['three'] } };
```

El cargador también funciona con el `WebGPURenderer` de three: probado con three r187, sobre WebGPU y sobre su alternativa WebGL 2. Importa desde `three/webgpu`, llama a `await renderer.init()` antes del primer fotograma y asegúrate de que `three` y `three/webgpu` sean una sola copia de three. Consulta [Renderizadores](docs/api.md#renderers).

Los archivos `.glb` no están en git. Tómalos de los [zips de la release](#descarga), o compílalos (consulta [Compilar desde el código fuente](#compilar-desde-el-código-fuente)), y sírvelos desde tu aplicación, por ejemplo desde `/avatars/`.

### Cargar un avatar

```ts
import { loadAvatar } from 'rocketbox-threejs';

const avatar = await loadAvatar({ id: 'Female_Adult_01', lod: 'mid', baseUrl: '/avatars' }, { castShadow: true });
scene.add(avatar.scene);
```

`lod` es `'high'`, `'mid'` (por defecto), `'low'` o `'full'`. Usa un `id` que no esté vacío. Una query en `baseUrl` se mantiene al final de la URL del archivo. `loadAvatar` también acepta una URL simple (`'/avatars/Female_Adult_01.full.glb'`) y, opcionalmente, tu propio `GLTFLoader`, que debe tener configurado el decodificador meshopt.

Cuando una elección más reciente adelanta a una carga (en un selector de avatares, por ejemplo), cancélala con un `AbortSignal`: la carga se rechaza con un `AbortError`, la descarga se detiene y la biblioteca libera lo que ya había cargado. `loadClipSet` también acepta un `signal`.

```ts
let latest: AbortController | undefined;
let shown: Avatar | undefined;

async function show(id: string) {
  latest?.abort(); // la carga adelantada se detiene y se libera lo que había cargado
  latest = new AbortController();
  try {
    const avatar = await loadAvatar({ id, baseUrl: '/avatars' }, { signal: latest.signal });
    shown?.dispose(); // también lo quita de la escena
    shown = avatar;
    scene.add(avatar.scene);
  } catch (error) {
    if ((error as Error).name !== 'AbortError') throw error;
  }
}
```

### Aplicar una blendshape

```ts
avatar.setMorph('AK_44_MouthSmileLeft', 0.8);
avatar.setMorph('AK_45_MouthSmileRight', 0.8);
avatar.setMorph('AA_VI_13_O', 0.5); // visema "O"

console.log([...avatar.morphs.keys()]); // todas las formas del archivo
avatar.resetMorphs();
```

`setMorph` aplica la forma en cada malla que la contiene (cabeza, pestañas) y devuelve `false` cuando el archivo no tiene ninguna forma con ese nombre.

### Reproducir una animación

Sirve los archivos de clips desde tu aplicación, por ejemplo desde `/animations/`, y carga el conjunto que corresponde al avatar. `clipFor` devuelve un clip ajustado al cuerpo de ese avatar; `AvatarAnimator` lo reproduce con fundidos cruzados.

```ts
import { Timer } from 'three'; // r179 o posterior, ver más abajo
import { AvatarAnimator, clipInfo, clipSetUrl, clipSkeletonFor, loadClipSet } from 'rocketbox-threejs';

// El conjunto de clips creado sobre el esqueleto de este avatar. Los niños no
// encajan con ningún esqueleto: para ellos, elige el conjunto de su género.
const skeleton = clipSkeletonFor(avatar) ?? (isMale ? 'male' : 'female');
const clips = await loadClipSet(clipSetUrl(skeleton, '/animations/'));
console.log(clips.names); // ['idle', 'idle_breathe', …, 'work_table']

const animator = new AvatarAnimator(avatar, { fade: 0.3 });
const idle = clips.clipFor('idle', avatar); // pista de la cadera escalada a este cuerpo
if (idle) animator.play(idle);

let speed = 0; // m/s
const timer = new Timer();
timer.connect(document); // sin saltos de tiempo después de que la pestaña estuviera oculta
renderer.setAnimationLoop((time) => {
  timer.update(time);
  const delta = timer.getDelta();
  avatar.scene.position.addScaledVector(direction, speed * delta);
  animator.update(delta);
  renderer.render(scene, camera);
});

// más tarde: fundido a un caminar en el sitio, moviendo el avatar a la
// velocidad propia del clip para que los pies no resbalen
const walk = clips.clipFor('walk', avatar);
if (walk) {
  animator.play(walk, { inPlace: true, fade: 0.5 });
  speed = clipInfo(walk)?.speed ?? 0; // ya escalada a este cuerpo
}
```

`direction` es un `Vector3` unitario sobre el suelo; los avatares miran hacia +Z. `clipSkeletonFor` devuelve `'female'`, `'male'` o `null`. Cuatro mujeres están construidas sobre el esqueleto masculino, y la función encuentra el conjunto correcto para ellas. Los archivos de clips necesitan el decodificador meshopt: `loadClipSet` crea un `GLTFLoader` con él, o acepta el tuyo como `{ loader }`. Las llamadas con la misma URL y el mismo cargador comparten un conjunto; trata sus clips como de solo lectura. Usa [`clearClipSetCache`](docs/api.md#clearclipsetcacheurl-options) para liberar una entrada en caché.

`AvatarAnimator` también reproduce cualquier otro `AnimationClip` cuyas pistas usen los nombres de huesos de Biped (`Bip01 Pelvis` o `Bip01_Pelvis`, …). `Timer` sustituye a `Clock`, que three.js r183 marca como obsoleto (muestra una advertencia). `Timer` forma parte de `three` desde r179: de r160 a r178, impórtalo en su lugar desde `three/addons/misc/Timer.js`, y antes de r174 omite también `timer.connect(document)`, que esa versión hace por sí sola.

El animador también mantiene la esfera envolvente de cada malla alrededor del cuerpo mientras un clip lo mueve, de modo que un avatar que se aleja de donde empezó se sigue dibujando y se puede seleccionar allí; `bounds: false` lo desactiva ([cómo](docs/api.md#bounds-and-culling)).

### Expresiones, objetos y asientos

[`FaceExpression`](docs/api.md#face-expressions) aplica una expresión por su nombre y hace fundidos entre ellas:

```ts
import { FaceExpression } from 'rocketbox-threejs';
const face = new FaceExpression(avatar);
face.set('happy', { fade: 0 });
```

Para llegar a la sonrisa con un fundido, omite `{ fade: 0 }` y llama a `face.update(delta)` junto con `animator.update(delta)` en el bucle anterior.

- [Objetos en la mano](docs/wiki/Rig-and-animation.md#objects-in-the-hand) muestra cómo `clipProps` elige la mano y el agarre para un clip y cómo `attachToHand` hace que tu objeto siga a la mano.
- [Sentarse en una silla](docs/wiki/Rig-and-animation.md#sit-at-a-chair) muestra cómo `startForEnd` encuentra dónde debe colocarse el avatar para que sus caderas queden sobre el asiento cuando termina el clip, y cómo `placementAfter` empieza el siguiente clip (levantarse) donde terminó ese.

### Cambiar el nivel de detalle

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

// en cada frame: low a partir de 12 m, con una banda del 10% contra el parpadeo
avatarLod(camera, person, { mid, low }, { low: 12, hysteresis: 0.1 });
```

Cada copia tiene su propio esqueleto, así que dale a cada una su propio `AvatarAnimator`, o anima solo la que se muestra.

### Huesos

```ts
avatar.getBone('Bip01 Head'); // Bip01_Head en GLTFLoader
avatar.getBone('Bip01'); // undefined: Bip01 es el nodo raíz, no un hueso
avatar.scene.getObjectByName('Bip01'); // el nodo raíz
```

112 avatares tienen 80 huesos. Female_Adult_16 tiene 53 (sin huesos faciales), Police_Female_01 y Police_Male_02 tienen 64 (sin `Bip01 MNose`): `getBone` devuelve `undefined` para un hueso que no está en el rig, y `AvatarAnimator` descarta las pistas de los huesos que faltan.

### Copias y liberación de recursos

```ts
const second = avatar.clone(); // huesos y pesos de blendshapes propios, datos de GPU compartidos
scene.add(second.scene);

second.dispose(); // los datos de GPU se mantienen: el original aún los usa
avatar.dispose(); // último usuario: se liberan geometrías, materiales y texturas
```

La API completa, contrastada con el código fuente: [docs/api.md](docs/api.md).

## Usar los archivos directamente

No hace falta ninguna biblioteca de carga para mostrar un avatar; los archivos solo necesitan el decodificador meshopt de three:

```js
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const gltf = await loader.loadAsync('/avatars/Female_Adult_01.mid.glb');
scene.add(gltf.scene);

// las blendshapes son morph targets en las mallas de la cabeza y el pelo
gltf.scene.traverse((object) => {
  const index = object.morphTargetDictionary?.AK_25_JawOpen;
  if (index !== undefined) object.morphTargetInfluences[index] = 0.4;
});
```

Conviene saber:

- GLTFLoader sustituye los espacios de los nombres de nodo por guiones bajos: `Bip01 L Thigh` pasa a ser `Bip01_L_Thigh` (el original se conserva en `userData.name`).
- El material del pelo y las pestañas usa alpha blending. Con `material.alphaTest = 0.02` y dibujando el pelo después del cuerpo (`renderOrder`) se evitan la mayoría de los artefactos de ordenación; el cargador lo hace por defecto (su opción `hair`).
- El cuerpo es una malla aparte sin morph targets, lo que mantiene pequeños los datos de morph en la GPU; la cabeza y el pelo llevan las blendshapes.

## Compilar desde el código fuente

Requisitos:

- Node 22.12 o posterior;
- [Blender](https://www.blender.org/) 4.2 o posterior (probado con 5.3.1), ejecutado sin ventana. Define `BLENDER` con la ruta de su ejecutable si no está en uno de los lugares habituales (`/Applications/Blender.app/Contents/MacOS/Blender`, `/usr/bin/blender`, `/usr/local/bin/blender`, `/snap/bin/blender`);
- espacio en disco: 10.24 GB para las fuentes y unos 6 GB para la salida del build (4.7 GB de ellos, exportaciones en bruto de Blender en `out/raw/`).

```bash
npm install
npm run download                   # los archivos FBX, TGA y PNG originales, en cache/
npm run build                      # Blender y luego optimización: cada avatar, cada nivel, en out/
node pipeline/download-anims.mjs   # los archivos FBX de animación, en cache/Animations/
node pipeline/build-anims.mjs      # los dos conjuntos de clips, en out/animations/
npm run package                    # los zips de la release e index.json, en out/release/
```

`npm run download` (`pipeline/download.mjs`) descarga los 1,331 archivos fuente (10.24 GB) de los 115 avatares desde el repositorio archivado de Rocketbox en un commit fijo (`pipeline/upstream.json`) y los organiza en `cache/` igual que upstream: `cache/<Category>/<Name>/Export/*.fbx`, `cache/<Category>/<Name>/Textures/*.tga` y la vista previa PNG. Comprueba el tamaño y el hash del contenido de cada archivo contra `pipeline/avatars.json`: un archivo que ya está en `cache/` se omite si ambos coinciden y se vuelve a descargar si no, así que la descarga se puede detener y reanudar. Opciones: `--only <Name>`, `--category adults|children|professions`, `--jobs <n>` (6 por defecto) y `--check`, que verifica `cache/` sin descargar nada. Ni las fuentes ni los archivos convertidos se suben al repositorio.

El build tiene dos pasos:

1. `pipeline/convert.py` (Blender): de FBX a glTF. Reconstruye los materiales a partir de las texturas del disco, aplica la escala y el giro del armature para que la pose de reposo quede en metros sobre el suelo, limita los pesos de skin a 4 por vértice y exporta las shape keys como morph targets.
2. `pipeline/build.mjs` (glTF-Transform, meshoptimizer, sharp): para cada nivel, mueve el cuerpo a una malla sin morph targets, conserva las blendshapes elegidas, simplifica la malla `low`, redimensiona las texturas y las codifica en WebP, y después cuantiza y comprime la geometría con meshopt.

El build procesa varios avatares a la vez; uno que falla hace que la ejecución termine con código 1, sin detener a los demás. Un build nunca borra una salida que no puede reemplazar: un avatar cuyas fuentes faltan se omite, y uno cuya reconstrucción falla conserva sus archivos anteriores. El informe lista los avatares sin salida en `failed` y aquellos cuyos archivos proceden de un build anterior en `stale`; `npm run package` rechaza ambos casos, así como cualquier `.glb` de avatar sin el aviso de Rocketbox en `asset.copyright`. La biblioteca completa tarda unos 4 minutos con `--jobs 4` en un Apple M3 Pro. Opciones:

```bash
npm run build -- --only Male_Adult_01          # un avatar, cualquiera de los 115
npm run build -- --category children           # adults, children o professions
npm run build -- --jobs 6                      # avatares a la vez (4 por defecto)
npm run build -- --resume                      # omite los pasos cuyas salidas son más recientes que sus entradas
npm run build -- --skip-blender                # vuelve a optimizar desde out/raw/
npm run build -- --morphs arkit,visemes,facs   # conjuntos: arkit, visemes, facs, sranipal, extras; o all
```

Lo que escribe:

```
out/<Name>.<level>.glb    high, mid, low y full
out/thumbs/<Name>.webp    la vista previa de upstream, 256 x 144 (pose A)
out/raw/                  la exportación de Blender, lo que encontró convert.py, logs
out/report.json           tamaños, triángulos, huesos, blendshapes, texturas, fallos
```

Las miniaturas de la release están en pose: `node scripts/readme-images.mjs thumbs` renderiza cada avatar sin ventana con el clip `idle_breathe` (Playwright y una GPU, unos 20 s para los 115) en `out/thumbs-posed/<Name>.webp`, a 256 x 144 como las vistas previas que sustituyen. La demo las muestra cuando existen.

`npm run package` (`pipeline/package.mjs`) escribe después `out/release/` (o `--out <dir>`): un zip por nivel, el zip de miniaturas, el zip de animaciones e `index.json` (consulta [Descarga](#descarga)). Rechaza un conjunto incompleto: un informe con fallos, un número de avatares distinto al de `pipeline/avatars.json`, avatares compilados con conjuntos `--morphs` diferentes, archivos de clips que faltan o no coinciden con `out/animations/index.json` (consulta los pasos de animación más abajo), un `.glb` sin el aviso de Rocketbox en `asset.copyright`, o un `out/thumbs-posed/` en el que falta un avatar o hay una miniatura en pose más antigua que el archivo `mid` de su avatar o que su conjunto de clips (`out/animations/rocketbox-anims-<skeleton>.glb`); el mensaje indica qué archivo de entrada es más reciente que la miniatura y el comando que vuelve a renderizar las miniaturas. Sin `out/thumbs-posed/`, empaqueta las vistas previas originales de upstream y muestra una advertencia. `--allow-partial` empaqueta de todos modos, salvo si a un `.glb` de avatar le falta ese aviso. La carpeta de destino solo se vacía antes si es una release anterior: `out/`, la raíz del repositorio, una carpeta superior a cualquiera de las dos y una carpeta no vacía que contenga algo que el empaquetador no escribe (incluidos los archivos zip descomprimidos) se rechazan y quedan intactas, mientras que `.DS_Store`, `Thumbs.db` y `desktop.ini` se dejan como están.

Un avatar a mano en Blender, para las opciones que solo tiene `convert.py` (`--alpha clip` para pelo con alpha clipping, `--no-roughness` para una rugosidad uniforme); después, optimízalo con `--skip-blender`:

```bash
Blender -b -P pipeline/convert.py -- --input cache/Adults/Male_Adult_01/Export \
  --name Male_Adult_01 --output out/raw/Male_Adult_01.glb \
  --report out/raw/Male_Adult_01.json [--alpha clip] [--no-roughness]
npm run build -- --skip-blender --only Male_Adult_01
```

Los clips de animación tienen sus propios dos pasos. Necesitan los archivos FBX de los dos avatares de referencia, `Female_Adult_01` y `Male_Adult_01`, en `cache/`, porque cada clip se transfiere a sus rigs. Un `npm run download` completo los incluye; si no, descarga solo esos dos:

```bash
npm run download -- --only Female_Adult_01
npm run download -- --only Male_Adult_01
node pipeline/download-anims.mjs   # los 50 clips FBX (133.8 MB) en cache/Animations/<variant>/
node pipeline/build-anims.mjs      # Blender y luego empaquetado: out/animations/
```

`download-anims.mjs` comprueba el tamaño de cada archivo y omite los que ya tiene, así que se puede detener y reanudar. `build-anims.mjs` ejecuta 4 procesos de Blender a la vez (`--jobs <n>`) y omite los clips cuya exportación sin procesar es más reciente que la fuente y cuyo informe nombra la fuente que pide `clips.json`, de modo que cambiar el `source` de un clip hace que se vuelva a convertir (y `--pack-only`, que empaqueta sin Blender, rechaza una exportación de otra fuente); `--force` los vuelve a convertir todos y `--only <clip>` convierte solo uno. Escribe los dos archivos de clips e `index.json` en `out/animations/`. `npm run package` los añade a la release como `rocketbox-threejs-animations.zip` y se niega a empaquetar si un archivo de clips falta, no coincide con `index.json` o no lleva el aviso de Rocketbox en `asset.copyright`.

La página de demo permite explorar lo que ha generado el build:

```bash
npm run demo          # http://localhost:5173, sirve out/
npm run screenshots   # capturas de pantalla headless en docs/phase1/
```

El visor tiene un selector de animaciones: elige una categoría y un clip, y activa o desactiva Loop, In place, Pause y el tiempo del fundido. Carga el conjunto de clips que corresponde al avatar e indica cuál está reproduciendo.

La biblioteca del cargador:

```bash
npm run lint       # ESLint en todo el proyecto, Prettier en src/
npm run typecheck
npm test           # Vitest
npm run build:lib  # escribe src/dist/
```

## Estructura del proyecto

```
pipeline/   descarga (download.mjs), conversión con Blender (convert.py),
            optimización (build.mjs), zips de la release (package.mjs),
            catálogo de upstream (catalog.mjs, avatars.json, animations.json),
            clips de animación (clips.json, download-anims.mjs,
            convert-anim.py, build-anims.mjs)
src/        el cargador rocketbox-threejs: lib/ (código fuente), test/ (Vitest)
demo/       una página Vite para explorar los avatares convertidos
examples/   ejemplos ejecutables: HTML simple, Vite, React Three Fiber, seguimiento facial, tabla de avatares
docs/       informes de cada fase, el catálogo de upstream, la referencia de la API
cache/      fuentes descargadas (no se suben al repositorio)
out/        salida del build: archivos .glb, thumbs/, animations/, raw/, report.json,
            release/ (no se suben al repositorio)
```

## Hoja de ruta

- **Fase 1, terminada:** tres avatares de prueba convertidos y medidos, niveles de detalle, conjuntos de blendshapes, la biblioteca del cargador y la demo. [docs/phase1.md](docs/phase1.md)
- **Fase 2, terminada:** los 115 avatares convertidos en cuatro niveles (129 MB en `mid` y 59 MB en `low` para todos ellos), el descargador con comprobación de hashes, el build en paralelo y los zips de la release. [docs/phase2.md](docs/phase2.md)
- **Fase 3, terminada:** 25 clips de animación compartidos para ambos esqueletos, 2.8 MB en total, ajustados a cada cuerpo por el cargador, y un selector de animaciones en la demo. [docs/phase3.md](docs/phase3.md)
- **Próximamente:** más clips de los archivos de animación de Rocketbox ([docs/catalog.md](docs/catalog.md#animations) enumera los 471), una opción de texturas KTX2 para escenas con muchos avatares y tipos de TypeScript para el `index.json` de la release.

## Se usa en

[![Personas de Rocketbox caminan, escriben mensajes y están de pie en una habitación del Three.js House Builder](docs/images/used-in-house-builder.webp)](https://ch-bas.github.io/threejs-sims-house-builder/)

**[Three.js House Builder](https://ch-bas.github.io/threejs-sims-house-builder/)** ([código fuente](https://github.com/ch-bas/threejs-sims-house-builder)): un constructor de casas que funciona en el navegador, donde las personas caminan, se sientan y viven en las casas que construyes. rocketbox-threejs nació para darle personas realistas.

## Contribuir

Los informes de errores, los problemas con avatares y las pull requests son bienvenidos: consulta [CONTRIBUTING.md](CONTRIBUTING.md) y el [código de conducta](CODE_OF_CONDUCT.md). Problemas de seguridad: [SECURITY.md](SECURITY.md). Los cambios se recogen en [CHANGELOG.md](CHANGELOG.md).

## Privacidad

La página de demo cuenta las visitas con [GoatCounter](https://www.goatcounter.com/): sin cookies y sin datos personales. Registra qué páginas y avatares se ven, en qué nivel, y qué controles se usan (Talk, Copy, iluminación, filtros, controles faciales por nombre de forma). El texto escrito en el cuadro de búsqueda nunca se envía. La biblioteca del cargador y los archivos `.glb` no contienen ningún tipo de seguimiento.

## Créditos y licencia

Los avatares y las animaciones proceden de la biblioteca [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox), MIT License, Copyright (c) 2020 Microsoft. Su licencia se incluye en [LICENSE-ROCKETBOX.md](LICENSE-ROCKETBOX.md); los créditos y el artículo que hay que citar están en [CREDITS.md](CREDITS.md).

El código de este repositorio (pipeline, cargador, demo) tiene licencia MIT; consulta [LICENSE](LICENSE).

Este proyecto no está afiliado a Microsoft ni cuenta con su respaldo.

Esta traducción se ofrece por comodidad; la versión en inglés del README es la que prevalece.
