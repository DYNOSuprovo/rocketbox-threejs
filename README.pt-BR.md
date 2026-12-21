<p align="center"><a href="README.md">English</a> · <a href="README.de.md">Deutsch</a> · <a href="README.tr.md">Türkçe</a> · <a href="README.fr.md">Français</a> · <a href="README.zh-Hans.md">中文</a> · <a href="README.ja.md">日本語</a> · <a href="README.id.md">Bahasa Indonesia</a> · <a href="README.es.md">Español</a> · <b>Português</b> · <a href="README.hi.md">हिन्दी</a></p>

# rocketbox-threejs

Os avatares do Microsoft Rocketbox, convertidos para glTF otimizado para three.js.

[![CI](https://github.com/ch-bas/rocketbox-threejs/actions/workflows/ci.yml/badge.svg)](https://github.com/ch-bas/rocketbox-threejs/actions/workflows/ci.yml) [![Licence: MIT](https://img.shields.io/badge/licence-MIT-blue.svg)](LICENSE) [![npm](https://img.shields.io/npm/v/rocketbox-threejs.svg)](https://www.npmjs.com/package/rocketbox-threejs)

<p align="center">
  <a href="https://ch-bas.github.io/rocketbox-threejs/"><img src="docs/images/hero.webp" alt="Onze avatares do Rocketbox no mesmo chão, em poses dos clipes compartilhados: ao telefone, caminhando, acenando, conversando e bebendo" width="100%"></a>
</p>

O [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) é uma biblioteca de 115 avatares humanos com rig, blendshapes faciais e licença MIT, criada para pesquisa e VR. As fontes são arquivos FBX e texturas TGA sem compressão, cerca de 10 GB no total. Este projeto os transforma em arquivos `.glb` pequenos que o three.js carrega diretamente e adiciona um loader enxuto para formas faciais, animação e níveis de detalhe. [Demo ao vivo](https://ch-bas.github.io/rocketbox-threejs/).

> **Status:** as fases 1, 2 e 3 estão concluídas. Os 115 avatares são
> convertidos sem nenhuma falha, em quatro níveis:
>
> | Nível  | 115 avatares | gzip     | Por avatar |
> | ------ | -----------: | -------: | ---------: |
> | `high` |     358.5 MB | 331.2 MB |    3.12 MB |
> | `mid`  |     129.1 MB | 102.4 MB |    1.12 MB |
> | `low`  |      59.0 MB |  37.9 MB |    0.51 MB |
> | `full` |     185.3 MB | 117.6 MB |    1.61 MB |
>
> 25 clipes de animação compartilhados funcionam em todos os avatares: um
> arquivo por esqueleto, 1.32 MB para os clipes femininos e 1.46 MB para os
> masculinos. A biblioteca do loader está escrita e testada. Resultados:
> [docs/phase1.md](docs/phase1.md), [docs/phase2.md](docs/phase2.md),
> [docs/phase3.md](docs/phase3.md).

<table>
  <tr>
    <td width="50%"><a href="https://ch-bas.github.io/rocketbox-threejs/"><img src="docs/demo/gallery-desktop.jpg" alt="A galeria da demo: cards de avatares com busca e filtros de idade, gênero e profissão" width="100%"></a></td>
    <td width="50%"><a href="https://ch-bas.github.io/rocketbox-threejs/"><img src="docs/demo/viewer-desktop.jpg" alt="O visualizador da demo: Business_Female_01 acenando, com o seletor de nível, o seletor de animações e as estatísticas do arquivo" width="100%"></a></td>
  </tr>
  <tr>
    <td align="center"><sub>Galeria: busque e filtre os 115 avatares</sub></td>
    <td align="center"><sub>Visualizador: níveis de detalhe, clipes, formas faciais e estatísticas</sub></td>
  </tr>
</table>

<p align="center">
  <a href="https://ch-bas.github.io/rocketbox-threejs/"><img src="docs/demo/gallery-phone.jpg" alt="A galeria em um celular" width="180"></a>&nbsp;&nbsp;
  <a href="https://ch-bas.github.io/rocketbox-threejs/"><img src="docs/demo/viewer-phone.jpg" alt="O visualizador em um celular" width="180"></a>&nbsp;&nbsp;
  <a href="https://ch-bas.github.io/rocketbox-threejs/"><img src="docs/demo/viewer-phone-controls.jpg" alt="O seletor de animações em um celular" width="180"></a>
  <br><sub>Em um celular</sub>
</p>

## Download

Os arquivos convertidos são publicados como zips na [página de releases](https://github.com/ch-bas/rocketbox-threejs/releases), a partir da release `v0.1.0`. Cada zip contém todos os avatares em um nível, além de `index.json` (metadados, tamanhos de arquivo e sha256 de cada avatar), `LICENSE-ROCKETBOX.md` e `CREDITS.md`:

| Arquivo                        |  Tamanho |
| ------------------------------ | -------: |
| `rocketbox-threejs-mid.zip`    | 102.4 MB |
| `rocketbox-threejs-low.zip`    |  38.0 MB |
| `rocketbox-threejs-full.zip`   | 117.6 MB |
| `rocketbox-threejs-high.zip`   | 331.3 MB |
| `rocketbox-threejs-thumbs.zip` |   0.5 MB |
| `rocketbox-threejs-animations.zip` | 1.7 MB |

O zip de thumbs contém uma miniatura WebP de 256 × 144 px de cada avatar, com fundo transparente. Depois da v0.1.0 elas são posadas: uma pose de repouso relaxada dos clipes compartilhados, vista de três quartos da cabeça aos pés, com a luz de estúdio da imagem do topo, todas na mesma escala, então as crianças aparecem menores. A v0.1.0 tem as prévias do upstream em pose A. O zip de animações contém os dois arquivos de clipes e o `index.json` deles (veja [Animações](#animações)); descompacte-o em uma pasta `animations/`. Uma cópia do `index.json` ao lado dos zips também lista os tamanhos e o sha256 deles. Aqui, MB equivale a 2^20 bytes. Para usar um avatar, descompacte um nível e copie os arquivos `.glb` dele para o seu app.

## Sumário

- [Download](#download)
- [Recursos](#recursos)
- [Os avatares](#os-avatares)
- [Animações](#animações)
- [Primeiros passos](#primeiros-passos)
- [Usando os arquivos diretamente](#usando-os-arquivos-diretamente)
- [Exemplos](examples/)
- [Build a partir do código-fonte](#build-a-partir-do-código-fonte)
- [Estrutura do projeto](#estrutura-do-projeto)
- [Roadmap](#roadmap)
- [Como contribuir](#como-contribuir)
- [Créditos e licença](#créditos-e-licença)

## Recursos

- **Arquivos pequenos.** Texturas WebP e geometria comprimida com meshopt: em média 1.12 MB por avatar no nível `mid` e 0.51 MB no `low`, partindo de 37 a 230 MB de arquivos-fonte por avatar.
- **glTF puro.** Arquivos `.glb` padrão que carregam com o `GLTFLoader` e o `MeshoptDecoder` do próprio three.js, ou em qualquer visualizador glTF que leia `EXT_meshopt_compression` e `EXT_texture_webp`.
- **Rigs limpos.** Metros, pés em y = 0, voltados para +Z, raiz com transformação identidade, e os nomes e eixos originais dos ossos do Biped do 3ds Max, para que as animações do Rocketbox continuem batendo osso a osso.
- **Formas faciais.** Blendshapes do ARKit e visemas em todos os arquivos, para face tracking e lip sync; as 175 formas originais em um arquivo separado.
- **Materiais corrigidos.** Mapas de cor sem tingimento, cards de cabelo que não brilham feito vidro, corpo e cabeça nunca transparentes, rugosidade derivada dos mapas especulares.
- **Animações compartilhadas.** 25 clipes (idles, caminhadas, sentar, gestos, ações do dia a dia) para os dois esqueletos, em dois arquivos de 1.32 e 1.46 MB. Eles funcionam nos 115 avatares, inclusive nas crianças.
- **Um loader enxuto** (`rocketbox-threejs`, TypeScript, sem dependências além do three.js): carregue por nome, defina formas faciais por nome, reproduza clipes com crossfade e caminhada no lugar, ajuste os clipes a cada corpo, troque o nível de detalhe pela distância e libere com segurança os recursos de GPU compartilhados.
- **[Expressões, objetos e assentos](#expressões-objetos-e-assentos).** Faça transições entre sete expressões, coloque uma xícara em uma mão em movimento ou alinhe uma animação de sentar com uma cadeira da sua cena.

## Os avatares

115 avatares no commit fixado do upstream ([docs/catalog.md](docs/catalog.md)), todos convertidos:

| Categoria     | Feminino | Masculino |   Total |
| ------------- | -------: | --------: | ------: |
| Adultos       |       19 |        21 |      40 |
| Crianças      |        2 |         2 |       4 |
| Profissões    |       20 |        51 |      71 |
| **Todos**     |   **41** |    **74** | **115** |

Profissões: negócios 11, bombeiros 10, construção 9, saúde 8, militares 8, polícia 8, esportes 6, pilotos 5, segurança 2, e um de cada para chef, entregador, jardineiro e marcenaria (nomes tirados dos prefixos do upstream).

<details>
<summary><b>Todos os 115 avatares</b></summary>
<br>
<img src="docs/images/avatars.webp" alt="Os 115 avatares na mesma pose parada, cada um com seu nome" width="100%">
</details>

### Níveis

Cada avatar é gravado como `<Name>.<level>.glb`, nos quatro níveis:

| Nível  | Texturas | Malha                                         | Formas faciais | Tamanho por avatar |
| ------ | -------- | --------------------------------------------- | -------------: | -----------------: |
| `mid`  | 1024 px  | completa, de 4,344 a 15,517 triângulos        |             67 |    0.37 a 2.15 MB |
| `low`  | 512 px   | simplificada: 50 a 75% dos triângulos mantidos |            67 |    0.16 a 0.96 MB |
| `full` | 1024 px  | completa                                      |            175 |    0.47 a 2.79 MB |
| `high` | 2048 px  | completa                                      |             67 |    1.16 a 7.24 MB |

`mid` é o padrão; `low` é pensado para multidões e celulares; considerando os 115 avatares, ele mantém 62% dos triângulos. Um servidor que serve arquivos `.glb` com gzip economiza mais 21% no `mid` e 36% no `low` (totais de todos os avatares). Tamanhos em MB de 2^20 bytes, tirados de `out/report.json`.

### Formas faciais

Os arquivos padrão mantêm 67 das 175 formas originais:

- **ARKit** (52): de `AK_01_BrowDownLeft` a `AK_52_TongueOut`, o conjunto usado pelo face tracking na web;
- **visemas** (15): de `AA_VI_00_Sil` a `AA_VI_14_U`, o conjunto de lip sync da Oculus.

O nível `full` adiciona as unidades de ação FACS (`AU_…`, 48), o SRanipal (`SR_…`, 42) e os extras de mandíbula, língua e narinas do Headbox (`HB_…`, 17), para pesquisa e face trackers de VR. Outras seleções podem ser geradas com `--morphs` (veja [Build a partir do código-fonte](#build-a-partir-do-código-fonte)).

## Animações

<p align="center">
  <img src="docs/images/clips.webp" alt="Cinco avatares tocando cinco clipes em loop: walk, talk, wave, phone_talk e drink">
</p>

As animações do Rocketbox foram feitas em dois esqueletos, um feminino e um masculino. 25 clipes da [lista selecionada](docs/catalog.md#shortlist-for-a-house-or-walkthrough-app) foram convertidos para os dois, um arquivo por esqueleto:

| Arquivo                      | Clipes | Tamanho |    gzip |
| ---------------------------- | -----: | ------: | ------: |
| `rocketbox-anims-female.glb` |     25 | 1.32 MB | 0.81 MB |
| `rocketbox-anims-male.glb`   |     25 | 1.46 MB | 0.94 MB |
| `index.json`                 |        |   30 KB |         |

Os arquivos FBX de origem desses clipes somam 133.8 MB, ou seja, os arquivos glTF são 48 vezes menores. Os dois arquivos têm os mesmos 25 nomes de clipes:

| Categoria | Clipes |
| --------- | ----- |
| idle     | `idle`, `idle_breathe`, `idle_look_around`, `yawn` |
| walk     | `walk`, `stroll`, `walk_start`, `walk_stop`, `turn_left_90`, `turn_right_90` |
| sit      | `sit_down_chair`, `sit_chair_idle`, `stand_up_chair`, `sit_down_table`, `sit_table_idle`, `stand_up_table` |
| gesture  | `talk`, `listen`, `wave` |
| action   | `phone_talk`, `phone_text`, `drink`, `newspaper`, `knock_door`, `work_table` |

O `index.json` lista cada clipe com sua categoria, flag de loop, root motion, duração, velocidade de caminhada e tamanho. Os arquivos contêm apenas dados de animação: nem malha nem skin. Os clipes também funcionam nos avatares do outro esqueleto e nas crianças, cujo quadril o loader escala para o tamanho delas. Detalhes, medições e problemas conhecidos: [docs/phase3.md](docs/phase3.md).

## Primeiros passos

Exemplos executáveis para você copiar estão em [`examples/`](examples/): um único arquivo HTML sem etapa de build, o loader com Vite (uma multidão com dois níveis de detalhe), React Three Fiber, face tracking com MediaPipe e uma tabela de avatares feita com FrontFamily ao lado de um visualizador three.js ([`examples/react-avatar-table/`](examples/react-avatar-table/)). Você também pode [testá-los ao vivo no site de demonstração](https://ch-bas.github.io/rocketbox-threejs/#examples).

Instale o loader pelo npm; o three.js é uma peer dependency. O pacote é somente ESM (não há build CommonJS): carregue-o com `import`, ou com `require()` no Node 22.12+ e 20.19+; em versões mais antigas use `await import('rocketbox-threejs')`:

```bash
npm install rocketbox-threejs three
```

Para trabalhar no próprio loader, faça o build a partir deste repositório e use a pasta `src/` como dependência:

```bash
npm install
npm run build:lib   # gera src/dist/; um checkout novo não tem dist/ até rodar isto
```

No seu app, rode `npm install ../rocketbox-threejs/src` (ou use uma dependência `file:` ou de workspace). Ao contrário do pacote do npm, uma instalação vinculada assim pode resolver uma segunda cópia do three.js, a que está no `node_modules` do próprio repositório, e duas cópias quebram as verificações de `instanceof` e o estado compartilhado. Com Vite, faça o dedupe:

```js
// vite.config.js
export default { resolve: { dedupe: ['three'] } };
```

O loader também funciona com o `WebGPURenderer` do three: testado com three r187, em WebGPU e no fallback WebGL 2 dele. Importe de `three/webgpu`, chame `await renderer.init()` antes do primeiro frame e garanta que `three` e `three/webgpu` sejam uma única cópia do three. Veja [Renderizadores](docs/api.md#renderers).

Os arquivos `.glb` não estão no git. Pegue-os nos [zips da release](#download) ou gere-os você mesmo (veja [Build a partir do código-fonte](#build-a-partir-do-código-fonte)) e sirva-os a partir do seu app, por exemplo em `/avatars/`.

### Carregar um avatar

```ts
import { loadAvatar } from 'rocketbox-threejs';

const avatar = await loadAvatar({ id: 'Female_Adult_01', lod: 'mid', baseUrl: '/avatars' }, { castShadow: true });
scene.add(avatar.scene);
```

`lod` pode ser `'high'`, `'mid'` (o padrão), `'low'` ou `'full'`. Use um `id` não vazio. Uma query em `baseUrl` permanece no final da URL do arquivo. `loadAvatar` também aceita uma URL simples (`'/avatars/Female_Adult_01.full.glb'`) e, opcionalmente, um `GLTFLoader` seu, que precisa estar com o decoder meshopt configurado.

Quando uma escolha mais recente ultrapassa um carregamento (num seletor de avatares, por exemplo), cancele-o com um `AbortSignal`: o carregamento é rejeitado com um `AbortError`, o download para e a biblioteca libera o que já tinha carregado. `loadClipSet` também aceita um `signal`.

```ts
let latest: AbortController | undefined;
let shown: Avatar | undefined;

async function show(id: string) {
  latest?.abort(); // o carregamento ultrapassado para, e o que ele carregou é liberado
  latest = new AbortController();
  try {
    const avatar = await loadAvatar({ id, baseUrl: '/avatars' }, { signal: latest.signal });
    shown?.dispose(); // também o tira da cena
    shown = avatar;
    scene.add(avatar.scene);
  } catch (error) {
    if ((error as Error).name !== 'AbortError') throw error;
  }
}
```

### Definir uma forma facial

```ts
avatar.setMorph('AK_44_MouthSmileLeft', 0.8);
avatar.setMorph('AK_45_MouthSmileRight', 0.8);
avatar.setMorph('AA_VI_13_O', 0.5); // visema "O"

console.log([...avatar.morphs.keys()]); // todas as formas do arquivo
avatar.resetMorphs();
```

`setMorph` aplica a forma em todas as malhas que a possuem (cabeça, cílios) e retorna `false` quando o arquivo não tem uma forma com esse nome.

### Reproduzir uma animação

Sirva os arquivos de clipes a partir do seu app, por exemplo em `/animations/`, e carregue o conjunto adequado ao avatar. `clipFor` retorna um clipe ajustado ao corpo daquele avatar; `AvatarAnimator` o reproduz com crossfades.

```ts
import { Timer } from 'three'; // r179 ou posterior, veja abaixo
import { AvatarAnimator, clipInfo, clipSetUrl, clipSkeletonFor, loadClipSet } from 'rocketbox-threejs';

// O conjunto de clipes feito no esqueleto deste avatar. As crianças não
// correspondem a nenhum dos esqueletos: para elas, escolha o conjunto do gênero.
const skeleton = clipSkeletonFor(avatar) ?? (isMale ? 'male' : 'female');
const clips = await loadClipSet(clipSetUrl(skeleton, '/animations/'));
console.log(clips.names); // ['idle', 'idle_breathe', …, 'work_table']

const animator = new AvatarAnimator(avatar, { fade: 0.3 });
const idle = clips.clipFor('idle', avatar); // trilha do quadril escalada para este corpo
if (idle) animator.play(idle);

let speed = 0; // m/s
const timer = new Timer();
timer.connect(document); // sem salto no tempo depois que a aba ficou oculta
renderer.setAnimationLoop((time) => {
  timer.update(time);
  const delta = timer.getDelta();
  avatar.scene.position.addScaledVector(direction, speed * delta);
  animator.update(delta);
  renderer.render(scene, camera);
});

// depois: crossfade para uma caminhada no lugar, movendo o avatar
// na velocidade do próprio clipe, para que os pés não deslizem
const walk = clips.clipFor('walk', avatar);
if (walk) {
  animator.play(walk, { inPlace: true, fade: 0.5 });
  speed = clipInfo(walk)?.speed ?? 0; // já escalada para este corpo
}
```

`direction` é um `Vector3` unitário no plano do chão; os avatares ficam voltados para +Z. `clipSkeletonFor` retorna `'female'`, `'male'` ou `null`. Quatro mulheres foram construídas sobre o esqueleto masculino, e a função encontra o conjunto certo para elas. Os arquivos de clipes precisam do decoder meshopt: `loadClipSet` cria um `GLTFLoader` com ele ou aceita o seu como `{ loader }`. Chamadas com a mesma URL e o mesmo loader compartilham um conjunto; trate os clipes dele como somente leitura. Use [`clearClipSetCache`](docs/api.md#clearclipsetcacheurl-options) para liberar uma entrada em cache.

`AvatarAnimator` também reproduz qualquer outro `AnimationClip` cujas trilhas usem os nomes de ossos do Biped (`Bip01 Pelvis` ou `Bip01_Pelvis`, …). `Timer` substitui o `Clock`, que o three.js r183 marca como obsoleto (ele emite um aviso). O `Timer` faz parte do `three` desde o r179: do r160 ao r178, importe-o de `three/addons/misc/Timer.js`, e antes do r174 remova também `timer.connect(document)`, que essa versão faz sozinha.

O animador também mantém a esfera envolvente de cada malha em torno do corpo enquanto um clipe o move, de modo que um avatar que se afasta de onde começou continua sendo desenhado e selecionável ali; `bounds: false` desativa isso ([como](docs/api.md#bounds-and-culling)).

### Expressões, objetos e assentos

[`FaceExpression`](docs/api.md#face-expressions) define uma expressão pelo nome e faz a transição entre elas:

```ts
import { FaceExpression } from 'rocketbox-threejs';
const face = new FaceExpression(avatar);
face.set('happy', { fade: 0 });
```

Para fazer a transição até o sorriso, omita `{ fade: 0 }` e chame `face.update(delta)` junto com `animator.update(delta)` no loop acima.

- [Objetos na mão](docs/wiki/Rig-and-animation.md#objects-in-the-hand) mostra como `clipProps` escolhe a mão e a pegada para um clipe e como `attachToHand` faz o seu objeto acompanhar a mão.
- [Sentar em uma cadeira](docs/wiki/Rig-and-animation.md#sit-at-a-chair) mostra como `startForEnd` encontra onde o avatar deve ficar para que o quadril pouse no assento quando o clipe termina, e como `placementAfter` começa o próximo clipe (levantar) onde aquele terminou.

### Trocar o nível de detalhe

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

// a cada frame: low além de 12 m, com uma faixa de 10% contra cintilação
avatarLod(camera, person, { mid, low }, { low: 12, hysteresis: 0.1 });
```

Cada cópia tem seu próprio esqueleto, então dê a cada uma o seu próprio `AvatarAnimator`, ou anime apenas a que está visível.

### Ossos

```ts
avatar.getBone('Bip01 Head'); // o Bip01_Head do GLTFLoader
avatar.getBone('Bip01'); // undefined: Bip01 é o nó raiz, não um osso
avatar.scene.getObjectByName('Bip01'); // o nó raiz
```

112 avatares têm 80 ossos. Female_Adult_16 tem 53 (sem ossos faciais), Police_Female_01 e Police_Male_02 têm 64 (sem `Bip01 MNose`): `getBone` retorna `undefined` para um osso que o rig não tem, e `AvatarAnimator` descarta as trilhas de ossos ausentes.

### Cópias e limpeza

```ts
const second = avatar.clone(); // ossos e pesos faciais próprios, dados de GPU compartilhados
scene.add(second.scene);

second.dispose(); // os dados de GPU continuam: o original ainda os usa
avatar.dispose(); // último usuário: geometrias, materiais e texturas são liberados
```

A API completa, conferida com o código-fonte: [docs/api.md](docs/api.md).

## Usando os arquivos diretamente

Você não precisa da biblioteca do loader para exibir um avatar; os arquivos só precisam do decoder meshopt do three:

```js
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const gltf = await loader.loadAsync('/avatars/Female_Adult_01.mid.glb');
scene.add(gltf.scene);

// as formas faciais são morph targets nas malhas da cabeça e do cabelo
gltf.scene.traverse((object) => {
  const index = object.morphTargetDictionary?.AK_25_JawOpen;
  if (index !== undefined) object.morphTargetInfluences[index] = 0.4;
});
```

Bom saber:

- O GLTFLoader substitui os espaços dos nomes de nós por sublinhados: `Bip01 L Thigh` vira `Bip01_L_Thigh` (o original fica em `userData.name`).
- O material do cabelo e dos cílios usa alpha blending. Definir `material.alphaTest = 0.02` e desenhar o cabelo depois do corpo (`renderOrder`) evita a maioria dos artefatos de ordenação; o loader faz isso por padrão (a opção `hair`).
- O corpo é uma malha separada sem morph targets, o que mantém pequenos os dados de morph na GPU; a cabeça e o cabelo carregam as formas faciais.

## Build a partir do código-fonte

Requisitos:

- Node 22.12 ou mais recente;
- [Blender](https://www.blender.org/) 4.2 ou mais recente (testado com o 5.3.1), executado sem janela. Defina `BLENDER` com o caminho do executável se ele não estiver em um dos lugares habituais (`/Applications/Blender.app/Contents/MacOS/Blender`, `/usr/bin/blender`, `/usr/local/bin/blender`, `/snap/bin/blender`);
- espaço em disco: 10.24 GB para as fontes e cerca de 6 GB para a saída do build (4.7 GB disso são as exportações brutas do Blender em `out/raw/`).

```bash
npm install
npm run download                   # os arquivos FBX, TGA e PNG originais, em cache/
npm run build                      # Blender, depois otimização: todos os avatares, todos os níveis, em out/
node pipeline/download-anims.mjs   # os arquivos FBX das animações, em cache/Animations/
node pipeline/build-anims.mjs      # os dois conjuntos de clipes, em out/animations/
npm run package                    # os zips da release e o index.json, em out/release/
```

`npm run download` (`pipeline/download.mjs`) baixa os 1,331 arquivos-fonte (10.24 GB) dos 115 avatares do repositório arquivado do Rocketbox em um commit fixo (`pipeline/upstream.json`) e os organiza em `cache/` como no upstream: `cache/<Category>/<Name>/Export/*.fbx`, `cache/<Category>/<Name>/Textures/*.tga` e a prévia em PNG. Ele confere o tamanho e o hash de conteúdo de cada arquivo com `pipeline/avatars.json`: um arquivo que já está em `cache/` é pulado quando os dois batem e baixado de novo quando não batem, então o download pode ser interrompido e executado outra vez. Opções: `--only <Name>`, `--category adults|children|professions`, `--jobs <n>` (padrão 6) e `--check`, que verifica o `cache/` sem baixar nada. Nem as fontes nem os arquivos convertidos vão para o repositório.

O build tem duas etapas:

1. `pipeline/convert.py` (Blender): de FBX para glTF. Reconstrói os materiais a partir das texturas no disco, aplica a escala e a rotação da armature para que a pose de repouso fique em metros sobre o chão, limita os pesos de skin a 4 por vértice e exporta as shape keys como morph targets.
2. `pipeline/build.mjs` (glTF-Transform, meshoptimizer, sharp): para cada nível, move o corpo para uma malha sem morph targets, mantém as formas faciais escolhidas, simplifica a malha `low`, redimensiona as texturas e as codifica em WebP, depois quantiza e comprime a geometria com meshopt.

O build processa vários avatares ao mesmo tempo; um que falhe faz a execução sair com código 1, sem interromper os outros. Um build nunca apaga uma saída que não consegue substituir: um avatar cujas fontes estão faltando é pulado, e um cuja reconstrução falha mantém seus arquivos anteriores. O relatório lista os avatares sem saída em `failed` e os avatares cujos arquivos são de um build anterior em `stale`; `npm run package` recusa ambos, assim como qualquer `.glb` de avatar sem o aviso da Rocketbox em `asset.copyright`. A biblioteca inteira leva cerca de 4 minutos com `--jobs 4` em um Apple M3 Pro. Opções:

```bash
npm run build -- --only Male_Adult_01          # um avatar, qualquer um dos 115
npm run build -- --category children           # adults, children ou professions
npm run build -- --jobs 6                      # avatares em paralelo (padrão 4)
npm run build -- --resume                      # pula as etapas cujas saídas são mais novas que as entradas
npm run build -- --skip-blender                # otimiza de novo a partir de out/raw/
npm run build -- --morphs arkit,visemes,facs   # conjuntos: arkit, visemes, facs, sranipal, extras; ou all
```

O que ele gera:

```
out/<Name>.<level>.glb    high, mid, low e full
out/thumbs/<Name>.webp    a prévia do upstream, 256 x 144 (pose A)
out/raw/                  a exportação do Blender, o que o convert.py encontrou, logs
out/report.json           tamanhos, triângulos, ossos, formas faciais, texturas, falhas
```

As miniaturas da release são posadas: `node scripts/readme-images.mjs thumbs` renderiza cada avatar sem janela no clipe `idle_breathe` (Playwright e uma GPU, cerca de 20 s para os 115) em `out/thumbs-posed/<Name>.webp`, em 256 x 144 como as prévias que substituem. A demo as mostra quando existem.

Em seguida, `npm run package` (`pipeline/package.mjs`) gera `out/release/` (ou `--out <dir>`): um zip por nível, o zip de miniaturas, o zip de animações e o `index.json` (veja [Download](#download)). Ele se recusa a empacotar um conjunto incompleto: um relatório com falhas, um número de avatares diferente do de `pipeline/avatars.json`, avatares gerados com conjuntos de `--morphs` diferentes, arquivos de clipes ausentes ou que não batem com `out/animations/index.json` (veja as etapas de animação abaixo), um `.glb` sem o aviso da Rocketbox em `asset.copyright`, ou um `out/thumbs-posed/` em que falta um avatar ou que contém uma miniatura posada mais antiga que o arquivo `mid` do seu avatar ou que o seu conjunto de clipes (`out/animations/rocketbox-anims-<skeleton>.glb`); a mensagem informa qual arquivo de entrada é mais recente que a miniatura e o comando que renderiza as miniaturas de novo. Sem `out/thumbs-posed/`, ele empacota as prévias do upstream e mostra um aviso. `--allow-partial` empacota mesmo assim, exceto quando falta esse aviso em um `.glb` de avatar. A pasta de destino só é esvaziada antes quando é uma release anterior: `out/`, a raiz do repositório, uma pasta acima de qualquer uma das duas e uma pasta não vazia com qualquer coisa que o empacotador não grava (inclusive arquivos zip já extraídos) são recusadas e ficam intactas, enquanto `.DS_Store`, `Thumbs.db` e `desktop.ini` são deixados como estão.

Um avatar manualmente no Blender, para as opções que só o `convert.py` tem (`--alpha clip` para cabelo com alpha clip, `--no-roughness` para uma rugosidade uniforme); depois otimize-o com `--skip-blender`:

```bash
Blender -b -P pipeline/convert.py -- --input cache/Adults/Male_Adult_01/Export \
  --name Male_Adult_01 --output out/raw/Male_Adult_01.glb \
  --report out/raw/Male_Adult_01.json [--alpha clip] [--no-roughness]
npm run build -- --skip-blender --only Male_Adult_01
```

Os clipes de animação têm as próprias duas etapas. Eles precisam dos arquivos FBX dos dois avatares de referência, `Female_Adult_01` e `Male_Adult_01`, em `cache/`, porque cada clipe é transferido para os rigs deles. Um `npm run download` completo já os inclui; caso contrário, baixe só esses dois:

```bash
npm run download -- --only Female_Adult_01
npm run download -- --only Male_Adult_01
node pipeline/download-anims.mjs   # os 50 clipes FBX (133.8 MB) em cache/Animations/<variant>/
node pipeline/build-anims.mjs      # Blender, depois empacotamento: out/animations/
```

`download-anims.mjs` confere o tamanho de cada arquivo e pula os que já existem, então pode ser interrompido e executado de novo. `build-anims.mjs` roda 4 processos do Blender ao mesmo tempo (`--jobs <n>`) e pula os clipes cuja exportação bruta é mais nova que a fonte e cujo relatório cita a fonte pedida em `clips.json`, então mudar o `source` de um clipe faz com que ele seja convertido de novo (e `--pack-only`, que empacota sem o Blender, recusa uma exportação de outra fonte); `--force` converte todos de novo e `--only <clip>` converte apenas um. Ele grava os dois arquivos de clipes e o `index.json` em `out/animations/`. `npm run package` os adiciona à release como `rocketbox-threejs-animations.zip` e se recusa a empacotar quando um arquivo de clipe está ausente, não bate com o `index.json` ou não tem o aviso da Rocketbox em `asset.copyright`.

A página de demo permite navegar pelo que o build gerou:

```bash
npm run demo          # http://localhost:5173, serve out/
npm run screenshots   # capturas de tela headless em docs/phase1/
```

O visualizador tem um seletor de animações: escolha uma categoria e um clipe e alterne Loop, In place, Pause e o tempo de crossfade. Ele carrega o conjunto de clipes adequado ao avatar e informa qual está reproduzindo.

A biblioteca do loader:

```bash
npm run lint       # ESLint em tudo, Prettier em src/
npm run typecheck
npm test           # Vitest
npm run build:lib  # gera src/dist/
```

## Estrutura do projeto

```
pipeline/   download (download.mjs), conversão no Blender (convert.py),
            otimização (build.mjs), zips da release (package.mjs),
            catálogo do upstream (catalog.mjs, avatars.json, animations.json),
            clipes de animação (clips.json, download-anims.mjs,
            convert-anim.py, build-anims.mjs)
src/        o loader rocketbox-threejs: lib/ (código-fonte), test/ (Vitest)
demo/       uma página Vite para navegar pelos avatares convertidos
examples/   exemplos executáveis: HTML puro, Vite, React Three Fiber, face tracking, tabela de avatares
docs/       relatórios das fases, o catálogo do upstream, a referência da API
cache/      fontes baixadas (não versionadas)
out/        saída do build: arquivos .glb, thumbs/, animations/, raw/, report.json,
            release/ (não versionados)
```

## Roadmap

- **Fase 1, concluída:** três avatares de teste convertidos e medidos, níveis de detalhe, conjuntos de formas faciais, a biblioteca do loader e a demo. [docs/phase1.md](docs/phase1.md)
- **Fase 2, concluída:** os 115 avatares convertidos em quatro níveis (129 MB no `mid` e 59 MB no `low` para todos eles), o downloader com verificação de hash, o build paralelo e os zips da release. [docs/phase2.md](docs/phase2.md)
- **Fase 3, concluída:** 25 clipes de animação compartilhados para os dois esqueletos, 2.8 MB no total, ajustados a cada corpo pelo loader, e um seletor de animações na demo. [docs/phase3.md](docs/phase3.md)
- **Próximos passos:** mais clipes a partir dos arquivos de animação do Rocketbox ([docs/catalog.md](docs/catalog.md#animations) lista todos os 471), uma opção de textura KTX2 para cenas com muitos avatares e tipos TypeScript para o `index.json` da release.

## Usado em

[![Pessoas do Rocketbox andando, digitando e em pé em um cômodo do Three.js House Builder](docs/images/used-in-house-builder.webp)](https://ch-bas.github.io/threejs-sims-house-builder/)

**[Three.js House Builder](https://ch-bas.github.io/threejs-sims-house-builder/)** ([código-fonte](https://github.com/ch-bas/threejs-sims-house-builder)): um construtor de casas que roda no navegador, onde as pessoas andam, sentam e vivem nas casas que você constrói. O rocketbox-threejs foi criado para dar a ele pessoas realistas.

## Como contribuir

Relatos de bugs, problemas em avatares e pull requests são bem-vindos: veja o [CONTRIBUTING.md](CONTRIBUTING.md) e o [código de conduta](CODE_OF_CONDUCT.md). Problemas de segurança: [SECURITY.md](SECURITY.md). As mudanças são listadas no [CHANGELOG.md](CHANGELOG.md).

## Privacidade

A página de demo conta visitas com o [GoatCounter](https://www.goatcounter.com/): sem cookies e sem dados pessoais. Ela registra quais páginas e avatares são vistos, em qual nível, e quais controles são usados (Talk, Copy, iluminação, filtros, sliders faciais pelo nome da forma). O texto digitado na caixa de busca nunca é enviado. A biblioteca do loader e os arquivos `.glb` não contêm nenhum rastreamento.

## Créditos e licença

Os avatares e as animações vêm da biblioteca [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox), MIT License, Copyright (c) 2020 Microsoft. A licença deles está em [LICENSE-ROCKETBOX.md](LICENSE-ROCKETBOX.md); os créditos e o artigo a ser citado estão em [CREDITS.md](CREDITS.md).

O código deste repositório (pipeline, loader, demo) está sob a licença MIT; veja [LICENSE](LICENSE).

Este projeto não é afiliado à Microsoft nem endossado por ela.

Esta tradução é oferecida por conveniência; o README em inglês é a versão oficial.
