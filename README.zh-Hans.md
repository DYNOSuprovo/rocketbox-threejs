<p align="center"><a href="README.md">English</a> · <a href="README.de.md">Deutsch</a> · <a href="README.tr.md">Türkçe</a> · <a href="README.fr.md">Français</a> · <b>中文</b> · <a href="README.ja.md">日本語</a> · <a href="README.id.md">Bahasa Indonesia</a> · <a href="README.es.md">Español</a> · <a href="README.pt-BR.md">Português</a> · <a href="README.hi.md">हिन्दी</a></p>

# rocketbox-threejs

将 Microsoft Rocketbox 虚拟形象转换为面向 three.js 优化的 glTF。

[![CI](https://github.com/ch-bas/rocketbox-threejs/actions/workflows/ci.yml/badge.svg)](https://github.com/ch-bas/rocketbox-threejs/actions/workflows/ci.yml) [![Licence: MIT](https://img.shields.io/badge/licence-MIT-blue.svg)](LICENSE) [![npm](https://img.shields.io/npm/v/rocketbox-threejs.svg)](https://www.npmjs.com/package/rocketbox-threejs)

<p align="center">
  <a href="https://ch-bas.github.io/rocketbox-threejs/"><img src="docs/images/hero.webp" alt="十一个 Rocketbox 虚拟形象站在同一块地面上，摆出共享动画片段中的姿势：打电话、走路、挥手、说话和喝水" width="100%"></a>
</p>

[Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) 是一个包含 115 个已绑定骨骼、采用 MIT 许可的人物虚拟形象库，带有面部混合形状，面向科研和 VR 场景。它的源文件是 FBX 文件和未压缩的 TGA 纹理，总计约 10 GB。本项目把它们转换成 three.js 可以直接加载的小体积 `.glb` 文件，并提供一个轻量的加载器，用于处理面部形态键、动画和细节层级。[在线演示](https://ch-bas.github.io/rocketbox-threejs/)。

> **状态：** 第 1、2、3 阶段均已完成。全部 115 个虚拟形象转换成功，
> 无一失败，共四个级别：
>
> | 级别   | 115 个虚拟形象 | gzip     | 每个虚拟形象 |
> | ------ | ----------: | -------: | ---------: |
> | `high` |    358.5 MB | 331.2 MB |    3.12 MB |
> | `mid`  |    129.1 MB | 102.4 MB |    1.12 MB |
> | `low`  |     59.0 MB |  37.9 MB |    0.51 MB |
> | `full` |    185.3 MB | 117.6 MB |    1.61 MB |
>
> 25 个共享动画片段可在所有虚拟形象上播放：每套骨骼一个文件，
> 女性片段 1.32 MB，男性片段 1.46 MB。加载器库已完成编写并通过测试。
> 详细结论：
> [docs/phase1.md](docs/phase1.md)、[docs/phase2.md](docs/phase2.md)、
> [docs/phase3.md](docs/phase3.md)。

<table>
  <tr>
    <td width="50%"><a href="https://ch-bas.github.io/rocketbox-threejs/"><img src="docs/demo/gallery-desktop.jpg" alt="演示的图库页：虚拟形象卡片，可搜索，并按年龄、性别和职业筛选" width="100%"></a></td>
    <td width="50%"><a href="https://ch-bas.github.io/rocketbox-threejs/"><img src="docs/demo/viewer-desktop.jpg" alt="演示的查看器：正在挥手的 Business_Female_01，带级别切换、动画选择和文件统计" width="100%"></a></td>
  </tr>
  <tr>
    <td align="center"><sub>图库：搜索和筛选 115 个虚拟形象</sub></td>
    <td align="center"><sub>查看器：细节层级、动画片段、面部形态键和文件统计</sub></td>
  </tr>
</table>

<p align="center">
  <a href="https://ch-bas.github.io/rocketbox-threejs/"><img src="docs/demo/gallery-phone.jpg" alt="手机上的图库" width="180"></a>&nbsp;&nbsp;
  <a href="https://ch-bas.github.io/rocketbox-threejs/"><img src="docs/demo/viewer-phone.jpg" alt="手机上的查看器" width="180"></a>&nbsp;&nbsp;
  <a href="https://ch-bas.github.io/rocketbox-threejs/"><img src="docs/demo/viewer-phone-controls.jpg" alt="手机上的动画选择" width="180"></a>
  <br><sub>在手机上</sub>
</p>

## 下载

转换后的文件以 zip 形式发布在 [Releases 页面](https://github.com/ch-bas/rocketbox-threejs/releases)上，从 `v0.1.0` 版本开始提供。每个 zip 包含某一级别下的全部虚拟形象，另附 `index.json`（每个虚拟形象的元数据、文件大小和 sha256）、`LICENSE-ROCKETBOX.md` 和 `CREDITS.md`：

| 文件                           |     大小 |
| ------------------------------ | -------: |
| `rocketbox-threejs-mid.zip`    | 102.4 MB |
| `rocketbox-threejs-low.zip`    |  38.0 MB |
| `rocketbox-threejs-full.zip`   | 117.6 MB |
| `rocketbox-threejs-high.zip`   | 331.3 MB |
| `rocketbox-threejs-thumbs.zip` |   0.5 MB |
| `rocketbox-threejs-animations.zip` | 1.7 MB |

thumbs 压缩包为每个虚拟形象提供一张 256 × 144 px、透明背景的 WebP 缩略图。v0.1.0 之后的版本使用摆好姿势的缩略图：取自共享动画片段的放松待机姿势，从头到脚的四分之三侧视角，采用与顶部图片相同的影棚灯光，全部使用同一比例，因此儿童显得更小。v0.1.0 中是上游的 A 字姿势预览图。animations 压缩包包含两个动画片段文件及其自己的 `index.json`（见 [动画](#动画)），请解压到 `animations/` 文件夹中。与各 zip 放在一起的 `index.json` 副本同样列出了它们的大小和 sha256。此处的 MB 指 2^20 字节。如果只需要某个虚拟形象，解压对应级别后，把它的 `.glb` 文件复制到你的应用中即可。

## 目录

- [下载](#下载)
- [功能特性](#功能特性)
- [虚拟形象](#虚拟形象)
- [动画](#动画)
- [快速上手](#快速上手)
- [直接使用文件](#直接使用文件)
- [示例](examples/)
- [从源码构建](#从源码构建)
- [项目结构](#项目结构)
- [路线图](#路线图)
- [参与贡献](#参与贡献)
- [致谢与许可](#致谢与许可)

## 功能特性

- **文件小。** WebP 纹理加 meshopt 压缩的几何体：平均每个虚拟形象在 `mid` 级别为 1.12 MB，在 `low` 级别为 0.51 MB，而每个虚拟形象的源文件有 37 到 230 MB。
- **标准 glTF。** 标准的 `.glb` 文件，可直接用 three.js 自带的 `GLTFLoader` 和 `MeshoptDecoder` 加载，也可在任何支持 `EXT_meshopt_compression` 和 `EXT_texture_webp` 的 glTF 查看器中打开。
- **干净的骨骼绑定。** 单位为米，双脚位于 y = 0，面朝 +Z，根节点为单位变换，并保留原始的 3ds Max Biped 骨骼名称和坐标轴，因此 Rocketbox 动画依然能逐根骨骼对应。
- **面部形态键。** 每个文件都包含 ARKit 混合形状和视位（viseme），可用于面部捕捉和口型同步；上游全部 175 个形态键放在单独的文件中。
- **修正后的材质。** 颜色贴图不再被染色，头发面片不再像玻璃一样反光，身体和头部始终不透明，粗糙度由高光贴图推导而来。
- **共享动画。** 两套骨骼各有 25 个片段（待机、行走、坐下、手势、日常动作），分别存放在 1.32 MB 和 1.46 MB 的两个文件中。它们可在全部 115 个虚拟形象上播放，儿童也包括在内。
- **轻量加载器**（`rocketbox-threejs`，TypeScript，除 three.js 外无其他依赖）：按名称加载，按名称设置面部形态键，以交叉淡入淡出和原地行走方式播放片段，让片段适配每个身体，根据距离切换细节层级，并安全释放共享的 GPU 资源。
- **[表情、道具与坐姿](#表情道具与坐姿)。** 在七种表情之间淡入淡出，把杯子放进正在运动的手中，或让坐下动画对准场景中的椅子。

## 虚拟形象

固定的上游提交中共有 115 个虚拟形象（[docs/catalog.md](docs/catalog.md)），已全部转换：

| 类别        |   女性 |   男性 |    合计 |
| ----------- | -----: | -----: | ------: |
| 成人        |     19 |     21 |      40 |
| 儿童        |      2 |      2 |       4 |
| 职业        |     20 |     51 |      71 |
| **全部**    | **41** | **74** | **115** |

职业：商务 11、消防 10、建筑 9、医疗 8、军人 8、警察 8、运动 6、飞行员 5、安保 2，厨师、快递员、园丁和木工各 1 （名称取自上游的文件名前缀）。

<details>
<summary><b>全部 115 个虚拟形象</b></summary>
<br>
<img src="docs/images/avatars.webp" alt="全部 115 个虚拟形象，同一个待机姿势，各自标有名称" width="100%">
</details>

### 细节层级

每个虚拟形象以 `<Name>.<level>.glb` 命名，四个级别齐全：

| 级别   | 纹理     | 网格                                          | 面部形态键 | 每个虚拟形象大小 |
| ------ | -------- | --------------------------------------------- | ----------: | --------------: |
| `mid`  | 1024 px  | 完整，4,344 至 15,517 个三角形                |          67 | 0.37 至 2.15 MB |
| `low`  | 512 px   | 简化：保留 50% 至 75% 的三角形                |          67 | 0.16 至 0.96 MB |
| `full` | 1024 px  | 完整                                          |         175 | 0.47 至 2.79 MB |
| `high` | 2048 px  | 完整                                          |          67 | 1.16 至 7.24 MB |

`mid` 是默认级别；`low` 适用于人群场景和手机；在全部 115 个虚拟形象上，它平均保留 62% 的三角形。如果服务器对 `.glb` 文件启用 gzip，`mid` 还能再节省 21%，`low` 再节省 36%（按全部虚拟形象合计）。大小以 MB（2^20 字节）计，数据来自 `out/report.json`。

### 面部形态键

默认文件保留了上游 175 个形态键中的 67 个：

- **ARKit**（52 个）：`AK_01_BrowDownLeft` 至 `AK_52_TongueOut`，即 Web 面部捕捉所用的那一套；
- **视位**（15 个）：`AA_VI_00_Sil` 至 `AA_VI_14_U`，即 Oculus 口型同步那一套。

`full` 级别另外包含 FACS 动作单元（`AU_…`，48 个）、SRanipal（`SR_…`，42 个）以及 Headbox 的下颌、舌头和鼻孔附加形态键（`HB_…`，17 个），供科研和 VR 面部追踪设备使用。其他组合可以通过 `--morphs` 构建（见 [从源码构建](#从源码构建)）。

## 动画

<p align="center">
  <img src="docs/images/clips.webp" alt="五个虚拟形象循环播放五个动画片段：walk、talk、wave、phone_talk 和 drink">
</p>

Rocketbox 的动画制作在两套骨骼上，一套女性，一套男性。[候选清单](docs/catalog.md#shortlist-for-a-house-or-walkthrough-app)中的 25 个片段已为两套骨骼分别转换，每套骨骼一个文件：

| 文件                         | 片段数 |    大小 |    gzip |
| ---------------------------- | ----: | ------: | ------: |
| `rocketbox-anims-female.glb` |    25 | 1.32 MB | 0.81 MB |
| `rocketbox-anims-male.glb`   |    25 | 1.46 MB | 0.94 MB |
| `index.json`                 |       |   30 KB |         |

这些片段的 FBX 源文件共 133.8 MB，glTF 文件因此小了 48 倍。两个文件中的 25 个片段名称完全相同：

| 类别     | 片段 |
| -------- | ----- |
| idle     | `idle`, `idle_breathe`, `idle_look_around`, `yawn` |
| walk     | `walk`, `stroll`, `walk_start`, `walk_stop`, `turn_left_90`, `turn_right_90` |
| sit      | `sit_down_chair`, `sit_chair_idle`, `stand_up_chair`, `sit_down_table`, `sit_table_idle`, `stand_up_table` |
| gesture  | `talk`, `listen`, `wave` |
| action   | `phone_talk`, `phone_text`, `drink`, `newspaper`, `knock_door`, `work_table` |

`index.json` 列出了每个片段的类别、是否循环、根运动、时长、行走速度和大小。这些文件只包含动画数据：没有网格，也没有蒙皮。片段同样可以在另一套骨骼的虚拟形象上播放，也能用于儿童，加载器会按儿童的体型缩放髋部。详情、测量数据和已知问题：[docs/phase3.md](docs/phase3.md)。

## 快速上手

可直接参考的可运行示例位于 [`examples/`](examples/)：一个无需构建步骤的 HTML 单文件、基于 Vite 的加载器示例（两个细节层级的人群）、React Three Fiber、MediaPipe 面部捕捉，以及用 FrontFamily 构建的头像表格和 three.js 查看器（[`examples/react-avatar-table/`](examples/react-avatar-table/)）。也可以[在演示网站上在线试用](https://ch-bas.github.io/rocketbox-threejs/#examples)。

从 npm 安装加载器；three.js 是 peer dependency。该包仅支持 ESM（没有 CommonJS 构建）：请用 `import` 加载，或在 Node 22.12+ 和 20.19+ 上用 `require()` 加载；更旧的版本请使用 `await import('rocketbox-threejs')`：

```bash
npm install rocketbox-threejs three
```

如果要开发加载器本身，请从本仓库构建，并依赖 `src/` 文件夹：

```bash
npm install
npm run build:lib   # 生成 src/dist/；全新检出的仓库在此之前没有 dist/
```

在你的应用中执行 `npm install ../rocketbox-threejs/src`（或使用 `file:` 依赖、workspace 依赖）。与 npm 包不同，这种链接式安装可能会解析出第二份 three.js，即仓库自身 `node_modules` 中的那一份，而两份副本会破坏 `instanceof` 检查和共享状态。使用 Vite 时，可以这样去重：

```js
// vite.config.js
export default { resolve: { dedupe: ['three'] } };
```

加载器也可以与 three 的 `WebGPURenderer` 一起使用：已在 three r187 上测试，包括 WebGPU 及其 WebGL 2 回退。请从 `three/webgpu` 导入，在第一帧之前调用 `await renderer.init()`，并确保 `three` 和 `three/webgpu` 是同一份 three。参见[渲染器](docs/api.md#renderers)。

`.glb` 文件不在 git 中。请从 [Release 压缩包](#下载)获取，或自行构建（见[从源码构建](#从源码构建)），然后由你的应用提供这些文件，例如放在 `/avatars/` 下。

### 加载虚拟形象

```ts
import { loadAvatar } from 'rocketbox-threejs';

const avatar = await loadAvatar({ id: 'Female_Adult_01', lod: 'mid', baseUrl: '/avatars' }, { castShadow: true });
scene.add(avatar.scene);
```

`lod` 可取 `'high'`、`'mid'`（默认）、`'low'` 或 `'full'`。请使用非空的 `id`。`baseUrl` 上的查询参数会保留在文件 URL 的末尾。`loadAvatar` 也接受普通 URL（`'/avatars/Female_Adult_01.full.glb'`），以及一个可选的、你自己的 `GLTFLoader`，它必须已设置 meshopt 解码器。

当更新的选择盖过了一次加载时（例如在虚拟形象选择器中），用 `AbortSignal` 取消它：该加载以 `AbortError` 拒绝，下载停止，库会释放它已经加载的内容。`loadClipSet` 同样接受 `signal`。

```ts
let latest: AbortController | undefined;
let shown: Avatar | undefined;

async function show(id: string) {
  latest?.abort(); // 被盖过的加载会停止，已加载的内容会被释放
  latest = new AbortController();
  try {
    const avatar = await loadAvatar({ id, baseUrl: '/avatars' }, { signal: latest.signal });
    shown?.dispose(); // 同时把它从场景中移除
    shown = avatar;
    scene.add(avatar.scene);
  } catch (error) {
    if ((error as Error).name !== 'AbortError') throw error;
  }
}
```

### 设置面部形态键

```ts
avatar.setMorph('AK_44_MouthSmileLeft', 0.8);
avatar.setMorph('AK_45_MouthSmileRight', 0.8);
avatar.setMorph('AA_VI_13_O', 0.5); // 视位 "O"

console.log([...avatar.morphs.keys()]); // 文件中的所有形态键
avatar.resetMorphs();
```

`setMorph` 会在所有带有该形态键的网格（头部、睫毛）上设置它，如果文件中没有该名称的形态键则返回 `false`。

### 播放动画

由你的应用提供片段文件，例如放在 `/animations/` 下，并加载与虚拟形象匹配的那一套。`clipFor` 返回适配该虚拟形象体型的片段；`AvatarAnimator` 以交叉淡入淡出的方式播放它。

```ts
import { Timer } from 'three'; // r179 或更高版本，见下文
import { AvatarAnimator, clipInfo, clipSetUrl, clipSkeletonFor, loadClipSet } from 'rocketbox-threejs';

// 基于该虚拟形象骨骼制作的片段集。儿童与两套骨骼都不匹配：
// 对儿童，请按性别选择对应的片段集。
const skeleton = clipSkeletonFor(avatar) ?? (isMale ? 'male' : 'female');
const clips = await loadClipSet(clipSetUrl(skeleton, '/animations/'));
console.log(clips.names); // ['idle', 'idle_breathe', …, 'work_table']

const animator = new AvatarAnimator(avatar, { fade: 0.3 });
const idle = clips.clipFor('idle', avatar); // 髋部轨道已按该体型缩放
if (idle) animator.play(idle);

let speed = 0; // m/s
const timer = new Timer();
timer.connect(document); // 标签页隐藏后再显示时时间不会跳变
renderer.setAnimationLoop((time) => {
  timer.update(time);
  const delta = timer.getDelta();
  avatar.scene.position.addScaledVector(direction, speed * delta);
  animator.update(delta);
  renderer.render(scene, camera);
});

// 之后：交叉淡入到原地行走，并按片段自身的速度移动
// 虚拟形象，这样双脚就不会打滑
const walk = clips.clipFor('walk', avatar);
if (walk) {
  animator.play(walk, { inPlace: true, fade: 0.5 });
  speed = clipInfo(walk)?.speed ?? 0; // 已按该体型缩放
}
```

`direction` 是地面上的单位 `Vector3`；虚拟形象面朝 +Z。`clipSkeletonFor` 返回 `'female'`、`'male'` 或 `null`。有四名女性是基于男性骨骼制作的，它也能为她们找到正确的片段集。片段文件需要 meshopt 解码器：`loadClipSet` 会创建一个带解码器的 `GLTFLoader`，也可以通过 `{ loader }` 传入你自己的加载器。使用相同 URL 和加载器的调用会共享同一个片段集，请将其中的片段视为只读。使用 [`clearClipSetCache`](docs/api.md#clearclipsetcacheurl-options) 释放缓存的条目。

`AvatarAnimator` 也能播放其他任何轨道使用 Biped 骨骼名称（`Bip01 Pelvis` 或 `Bip01_Pelvis` 等）的 `AnimationClip`。`Timer` 取代了 `Clock`，后者在 three.js r183 中已被弃用（会输出警告）。`Timer` 从 r179 起属于 `three`：在 r160 到 r178 上，请改从 `three/addons/misc/Timer.js` 导入；在 r174 之前还要去掉 `timer.connect(document)`，那些版本会自动处理。

动画器还会在片段移动身体时，让每个网格的包围球始终围绕身体，因此从起始位置走开的虚拟形象仍会在所在位置被绘制和拾取；`bounds: false` 可关闭此行为（[原理](docs/api.md#bounds-and-culling)）。

### 表情、道具与坐姿

[`FaceExpression`](docs/api.md#face-expressions) 按名称设置表情，并在表情之间淡入淡出：

```ts
import { FaceExpression } from 'rocketbox-threejs';
const face = new FaceExpression(avatar);
face.set('happy', { fade: 0 });
```

若要淡入到微笑，请省略 `{ fade: 0 }`，并在上面的循环中与 `animator.update(delta)` 一起调用 `face.update(delta)`。

- [手中的物体](docs/wiki/Rig-and-animation.md#objects-in-the-hand) 介绍 `clipProps` 如何为片段选择手和握法，以及 `attachToHand` 如何让你的道具跟随手部。
- [坐到椅子上](docs/wiki/Rig-and-animation.md#sit-at-a-chair) 介绍 `startForEnd` 如何找出虚拟形象应站立的位置，使片段结束时臀部正好落在座面上，以及 `placementAfter` 如何让下一个片段（起身）从上一个片段结束的位置开始。

### 切换细节层级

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

// 每帧调用：超过 12 m 使用 low，并留 10% 的缓冲带以防闪烁
avatarLod(camera, person, { mid, low }, { low: 12, hysteresis: 0.1 });
```

每个副本都有自己的骨骼，因此要为每个副本单独创建 `AvatarAnimator`，或者只为当前显示的那个播放动画。

### 骨骼

```ts
avatar.getBone('Bip01 Head'); // 即 GLTFLoader 中的 Bip01_Head
avatar.getBone('Bip01'); // undefined：Bip01 是根节点，不是骨骼
avatar.scene.getObjectByName('Bip01'); // 根节点
```

112 个虚拟形象有 80 根骨骼。Female_Adult_16 有 53 根（没有面部骨骼），Police_Female_01 和 Police_Male_02 有 64 根（没有 `Bip01 MNose`）：对于绑定中缺失的骨骼，`getBone` 返回 `undefined`，`AvatarAnimator` 会丢弃缺失骨骼的轨道。

### 复制与清理

```ts
const second = avatar.clone(); // 独立的骨骼和面部权重，共享 GPU 数据
scene.add(second.scene);

second.dispose(); // GPU 数据保留：原对象仍在使用
avatar.dispose(); // 最后一个使用者：释放几何体、材质和纹理
```

完整 API（已与源码核对）：[docs/api.md](docs/api.md)。

## 直接使用文件

显示虚拟形象并不需要加载器库；这些文件只需要 three 的 meshopt 解码器：

```js
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const gltf = await loader.loadAsync('/avatars/Female_Adult_01.mid.glb');
scene.add(gltf.scene);

// 面部形态键是头部和头发网格上的变形目标（morph target）
gltf.scene.traverse((object) => {
  const index = object.morphTargetDictionary?.AK_25_JawOpen;
  if (index !== undefined) object.morphTargetInfluences[index] = 0.4;
});
```

需要注意：

- GLTFLoader 会把节点名称中的空格替换为下划线：`Bip01 L Thigh` 会变成 `Bip01_L_Thigh`（原名保存在 `userData.name` 中）。
- 头发和睫毛的材质使用 Alpha 混合。设置 `material.alphaTest = 0.02` 并让头发在身体之后绘制（`renderOrder`）可以避免大部分排序问题；加载器默认会这样做（即它的 `hair` 选项）。
- 身体是一个不带变形目标的独立网格，这样可以减小 GPU 上的变形数据；面部形态键由头部和头发承载。

## 从源码构建

环境要求：

- Node 22.12 或更高版本；
- [Blender](https://www.blender.org/) 4.2 或更高版本（已在 5.3.1 上测试），以无窗口模式运行。如果它不在常见位置之一（`/Applications/Blender.app/Contents/MacOS/Blender`、`/usr/bin/blender`、`/usr/local/bin/blender`、`/snap/bin/blender`），请将 `BLENDER` 设置为其可执行文件的路径；
- 磁盘空间：源文件需要 10.24 GB，构建输出约需 6 GB （其中 4.7 GB 是 `out/raw/` 中 Blender 的原始导出）。

```bash
npm install
npm run download                   # 原始 FBX、TGA 和 PNG 文件，下载到 cache/
npm run build                      # 先 Blender，再优化：全部虚拟形象、全部级别，输出到 out/
node pipeline/download-anims.mjs   # 动画 FBX 文件，下载到 cache/Animations/
node pipeline/build-anims.mjs      # 两套片段集，输出到 out/animations/
npm run package                    # Release 压缩包和 index.json，输出到 out/release/
```

`npm run download`（`pipeline/download.mjs`）会从已归档的 Rocketbox 仓库的某个固定提交（`pipeline/upstream.json`）获取 115 个虚拟形象的 1,331 个源文件（10.24 GB），并按上游的方式放入 `cache/`：`cache/<Category>/<Name>/Export/*.fbx`、`cache/<Category>/<Name>/Textures/*.tga` 以及 PNG 预览图。它会对照 `pipeline/avatars.json` 检查每个文件的大小和内容哈希：`cache/` 中已有的文件两者都匹配时跳过，否则重新获取，因此下载可以中途停止后再次运行。选项：`--only <Name>`、`--category adults|children|professions`、`--jobs <n>`（默认 6），以及 `--check`，它只校验 `cache/` 而不下载。源文件和转换后的文件都不会提交到仓库。

构建分两步：

1. `pipeline/convert.py`（Blender）：FBX 转 glTF。根据磁盘上的纹理重建材质，应用骨架的缩放和旋转，使静止姿势以米为单位站在地面上，将每个顶点的蒙皮权重限制为 4 个，并把形态键导出为变形目标。
2. `pipeline/build.mjs`（glTF-Transform、meshoptimizer、sharp）：针对每个级别，把身体移到不带变形目标的网格中，保留所选的面部形态键，简化 `low` 网格，缩放纹理并编码为 WebP，然后用 meshopt 对几何体进行量化和压缩。

构建会同时处理多个虚拟形象；失败的虚拟形象会使本次运行以 1 退出，但不会中断其他虚拟形象。构建绝不会删除它无法替换的输出：缺少源文件的虚拟形象会被跳过，重新构建失败的虚拟形象会保留之前的文件。报告会把没有输出的虚拟形象列在 `failed` 中，把文件来自之前构建的虚拟形象列在 `stale` 中；`npm run package` 对这两种情况都会拒绝，也会拒绝 `asset.copyright` 中没有 Rocketbox 版权声明的虚拟形象 `.glb`。在 Apple M3 Pro 上使用 `--jobs 4` 构建整个库约需 4 分钟。选项：

```bash
npm run build -- --only Male_Adult_01          # 单个虚拟形象，115 个中任意一个
npm run build -- --category children           # adults、children 或 professions
npm run build -- --jobs 6                      # 同时处理的虚拟形象数（默认 4）
npm run build -- --resume                      # 跳过输出比输入更新的步骤
npm run build -- --skip-blender                # 从 out/raw/ 重新优化
npm run build -- --morphs arkit,visemes,facs   # 可选集合：arkit、visemes、facs、sranipal、extras；或 all
```

输出内容：

```
out/<Name>.<level>.glb    high、mid、low 和 full
out/thumbs/<Name>.webp    上游预览图，256 x 144（A 字姿势）
out/raw/                  Blender 的导出、convert.py 的发现、日志
out/report.json           大小、三角形、骨骼、面部形态键、纹理、失败项
```

发布版的缩略图是摆好姿势的：`node scripts/readme-images.mjs thumbs` 以无界面方式把每个虚拟形象渲染为 `idle_breathe` 动画中的姿势（需要 Playwright 和 GPU，全部 115 个约 20 秒），写入 `out/thumbs-posed/<Name>.webp`，尺寸与被替换的预览图相同，为 256 x 144。存在这些文件时，演示页面会显示它们。

随后 `npm run package`（`pipeline/package.mjs`）会写入 `out/release/`（或 `--out <dir>`）：每个级别一个 zip、缩略图 zip、动画 zip 以及 `index.json`（见 [下载](#下载)）。它会拒绝不完整的集合：报告中有失败项、虚拟形象数量与 `pipeline/avatars.json` 不一致、虚拟形象使用了不同的 `--morphs` 集合构建、片段文件缺失或与 `out/animations/index.json` 不匹配（见下文的动画构建步骤）、某个 `.glb` 的 `asset.copyright` 中没有 Rocketbox 版权声明，或者 `out/thumbs-posed/` 缺少某个虚拟形象，或其中某张摆好姿势的缩略图比对应虚拟形象的 `mid` 文件或其片段集（`out/animations/rocketbox-anims-<skeleton>.glb`）更旧；提示信息会指出较新的输入文件，以及重新渲染缩略图的命令。如果没有 `out/thumbs-posed/`，它会打包上游预览图并发出警告。使用 `--allow-partial` 可以强制打包，但虚拟形象的 `.glb` 缺少该声明时除外。只有当目标文件夹是之前的发布版时，才会先将其清空：`out/`、仓库根目录、二者的任一上级文件夹，以及包含任何非本脚本写入内容（包括已解压的压缩包）的非空文件夹都会被拒绝，并保持原样；`.DS_Store`、`Thumbs.db` 和 `desktop.ini` 则不会被改动。

如需使用只有 `convert.py` 才有的选项（`--alpha clip` 用于 Alpha 裁剪的头发，`--no-roughness` 用于统一的粗糙度），可以在 Blender 中手动转换单个虚拟形象；然后用 `--skip-blender` 对其进行优化：

```bash
Blender -b -P pipeline/convert.py -- --input cache/Adults/Male_Adult_01/Export \
  --name Male_Adult_01 --output out/raw/Male_Adult_01.glb \
  --report out/raw/Male_Adult_01.json [--alpha clip] [--no-roughness]
npm run build -- --skip-blender --only Male_Adult_01
```

动画片段有自己的两个步骤。它们需要 `cache/` 中有两个参考虚拟形象 `Female_Adult_01` 和 `Male_Adult_01` 的 FBX 文件，因为每个片段都要迁移到它们的骨骼绑定上。完整执行过 `npm run download` 就已包含这两个；否则只下载这两个即可：

```bash
npm run download -- --only Female_Adult_01
npm run download -- --only Male_Adult_01
node pipeline/download-anims.mjs   # 50 个 FBX 片段（133.8 MB），下载到 cache/Animations/<variant>/
node pipeline/build-anims.mjs      # 先 Blender，再打包：out/animations/
```

`download-anims.mjs` 会检查每个文件的大小并跳过已有的文件，因此可以中途停止后再次运行。`build-anims.mjs` 同时运行 4 个 Blender 进程（`--jobs <n>`），并跳过原始导出比源文件更新、且报告中记录的源与 `clips.json` 所要求的一致的片段，因此更改某个片段的 `source` 会使其重新转换（`--pack-only` 不使用 Blender、只进行打包，它会拒绝来自其他源的导出）；`--force` 重新转换全部片段，`--only <clip>` 只转换一个。它把两个片段文件和 `index.json` 写入 `out/animations/`。`npm run package` 会把它们作为 `rocketbox-threejs-animations.zip` 加入 Release；如果片段文件缺失、与 `index.json` 不匹配，或 `asset.copyright` 中没有 Rocketbox 版权声明，则拒绝打包。

演示页面用于浏览构建输出：

```bash
npm run demo          # http://localhost:5173，提供 out/ 目录
npm run screenshots   # 无头模式截图，保存到 docs/phase1/
```

查看器带有动画选择器：选择类别和片段，并可切换循环（Loop）、原地（In place）、暂停（Pause）以及交叉淡入淡出时长。它会加载与虚拟形象匹配的片段集，并显示当前播放的是哪一套。

加载器库：

```bash
npm run lint       # 全部代码跑 ESLint，src/ 跑 Prettier
npm run typecheck
npm test           # Vitest
npm run build:lib  # 生成 src/dist/
```

## 项目结构

```
pipeline/   下载（download.mjs）、Blender 转换（convert.py）、
            优化（build.mjs）、Release 压缩包（package.mjs）、
            上游目录（catalog.mjs、avatars.json、animations.json）、
            动画片段（clips.json、download-anims.mjs、
            convert-anim.py、build-anims.mjs）
src/        rocketbox-threejs 加载器：lib/（源码）、test/（Vitest）
demo/       用于浏览转换后虚拟形象的 Vite 页面
examples/   可运行示例：纯 HTML、Vite、React Three Fiber、面部捕捉、头像表格
docs/       各阶段报告、上游目录、API 参考
cache/      下载的源文件（不提交）
out/        构建输出：.glb 文件、thumbs/、animations/、raw/、report.json、
            release/（不提交）
```

## 路线图

- **第 1 阶段，已完成：** 转换并测量了三个试验虚拟形象，完成细节层级、面部形态键集合、加载器库和演示页面。[docs/phase1.md](docs/phase1.md)
- **第 2 阶段，已完成：** 全部 115 个虚拟形象转换为四个级别（全部合计 `mid` 129 MB、`low` 59 MB），带哈希校验的下载器、并行构建以及 Release 压缩包。[docs/phase2.md](docs/phase2.md)
- **第 3 阶段，已完成：** 两套骨骼共 25 个共享动画片段，总计 2.8 MB，由加载器适配到每个身体，并在演示中加入了动画选择器。[docs/phase3.md](docs/phase3.md)
- **下一步：** 从 Rocketbox 动画文件中转换更多片段（[docs/catalog.md](docs/catalog.md#animations) 列出了全部 471 个），为包含大量虚拟形象的场景提供 KTX2 纹理选项，并为 Release 中的 `index.json` 提供 TypeScript 类型。

## 使用案例

[![Rocketbox 人物在 Three.js House Builder 的房间里走动、发消息和站立](docs/images/used-in-house-builder.webp)](https://ch-bas.github.io/threejs-sims-house-builder/)

**[Three.js House Builder](https://ch-bas.github.io/threejs-sims-house-builder/)**（[源代码](https://github.com/ch-bas/threejs-sims-house-builder)）：一款在浏览器中运行的房屋搭建工具，人物会在你搭建的房子里走动、坐下和生活。rocketbox-threejs 正是为了给它带来逼真的人物而创建的。

## 参与贡献

欢迎提交 Bug 报告、虚拟形象问题和 Pull Request：请参阅 [CONTRIBUTING.md](CONTRIBUTING.md) 和 [行为准则](CODE_OF_CONDUCT.md)。安全问题请见 [SECURITY.md](SECURITY.md)。变更记录见 [CHANGELOG.md](CHANGELOG.md)。

## 隐私

演示页面使用 [GoatCounter](https://www.goatcounter.com/) 统计访问量：不使用 Cookie，不收集个人数据。它会记录浏览了哪些页面和虚拟形象、使用的级别，以及使用了哪些控件（Talk、Copy、光照、筛选、按形态键名称区分的面部滑块）。在搜索框中输入的文字永远不会被发送。加载器库和 `.glb` 文件不包含任何跟踪代码。

## 致谢与许可

虚拟形象和动画来自 [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) 库，MIT License，Copyright (c) 2020 Microsoft。其许可证保存在 [LICENSE-ROCKETBOX.md](LICENSE-ROCKETBOX.md) 中；致谢信息和应引用的论文见 [CREDITS.md](CREDITS.md)。

本仓库中的代码（转换流程、加载器、演示）采用 MIT 许可；见 [LICENSE](LICENSE)。

本项目与 Microsoft 无关，也未获得 Microsoft 的认可。

本译文仅为方便阅读而提供；如有出入，以英文版 README 为准。
