<p align="center"><a href="README.md">English</a> · <a href="README.de.md">Deutsch</a> · <a href="README.tr.md">Türkçe</a> · <a href="README.fr.md">Français</a> · <a href="README.zh-Hans.md">中文</a> · <b>日本語</b> · <a href="README.id.md">Bahasa Indonesia</a> · <a href="README.es.md">Español</a> · <a href="README.pt-BR.md">Português</a> · <a href="README.hi.md">हिन्दी</a></p>

# rocketbox-threejs

Microsoft Rocketbox のアバターを、three.js 向けに最適化した glTF に変換したものです。

[![CI](https://github.com/ch-bas/rocketbox-threejs/actions/workflows/ci.yml/badge.svg)](https://github.com/ch-bas/rocketbox-threejs/actions/workflows/ci.yml) [![Licence: MIT](https://img.shields.io/badge/licence-MIT-blue.svg)](LICENSE) [![npm](https://img.shields.io/npm/v/rocketbox-threejs.svg)](https://www.npmjs.com/package/rocketbox-threejs)

<p align="center">
  <a href="https://ch-bas.github.io/rocketbox-threejs/"><img src="docs/images/hero.webp" alt="同じ床に並んだ 11 体の Rocketbox アバター。共通クリップのポーズ：電話、歩く、手を振る、話す、飲む" width="100%"></a>
</p>

[Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) は、研究や VR 向けに作られた、リギング済みで MIT ライセンスの人物アバター 115 体を収録したライブラリで、顔のブレンドシェイプも備えています。ソースは FBX ファイルと非圧縮の TGA テクスチャで、合計約 10 GB あります。このプロジェクトはそれらを three.js がそのまま読み込める小さな `.glb` ファイルに変換し、フェイスシェイプ、アニメーション、詳細レベル (LOD) を扱う小さなローダーを提供します。[ライブデモ](https://ch-bas.github.io/rocketbox-threejs/)。

> **ステータス：** フェーズ 1、2、3 は完了しています。115 体すべてのアバターが
> 1 体の失敗もなく、4 つのレベルで変換されます：
>
> | レベル | 115 体合計  | gzip     | 1 体あたり |
> | ------ | ----------: | -------: | ---------: |
> | `high` |    358.5 MB | 331.2 MB |    3.12 MB |
> | `mid`  |    129.1 MB | 102.4 MB |    1.12 MB |
> | `low`  |     59.0 MB |  37.9 MB |    0.51 MB |
> | `full` |    185.3 MB | 117.6 MB |    1.61 MB |
>
> 25 個の共通アニメーションクリップは、すべてのアバターで再生できます。
> ファイルはスケルトンごとに 1 つで、女性用クリップが 1.32 MB、男性用クリップが
> 1.46 MB です。ローダーライブラリは実装とテストが済んでいます。調査結果：
> [docs/phase1.md](docs/phase1.md)、[docs/phase2.md](docs/phase2.md)、
> [docs/phase3.md](docs/phase3.md)。

<table>
  <tr>
    <td width="50%"><a href="https://ch-bas.github.io/rocketbox-threejs/"><img src="docs/demo/gallery-desktop.jpg" alt="デモのギャラリー：検索と、年齢・性別・職業で絞り込めるアバターカード" width="100%"></a></td>
    <td width="50%"><a href="https://ch-bas.github.io/rocketbox-threejs/"><img src="docs/demo/viewer-desktop.jpg" alt="デモのビューア：手を振る Business_Female_01。レベル切り替え、アニメーション選択、ファイル情報を表示" width="100%"></a></td>
  </tr>
  <tr>
    <td align="center"><sub>ギャラリー：115 体のアバターを検索・絞り込み</sub></td>
    <td align="center"><sub>ビューア：詳細レベル、クリップ、フェイスシェイプ、ファイル情報</sub></td>
  </tr>
</table>

<p align="center">
  <a href="https://ch-bas.github.io/rocketbox-threejs/"><img src="docs/demo/gallery-phone.jpg" alt="スマートフォンで表示したギャラリー" width="180"></a>&nbsp;&nbsp;
  <a href="https://ch-bas.github.io/rocketbox-threejs/"><img src="docs/demo/viewer-phone.jpg" alt="スマートフォンで表示したビューア" width="180"></a>&nbsp;&nbsp;
  <a href="https://ch-bas.github.io/rocketbox-threejs/"><img src="docs/demo/viewer-phone-controls.jpg" alt="スマートフォンで表示したアニメーション選択" width="180"></a>
  <br><sub>スマートフォンでの表示</sub>
</p>

## ダウンロード

変換済みのファイルは、リリース `v0.1.0` 以降、[リリースページ](https://github.com/ch-bas/rocketbox-threejs/releases)で zip として公開されます。各 zip には 1 つのレベルの全アバターに加えて、`index.json`（各アバターのメタデータ、ファイルサイズ、sha256）、`LICENSE-ROCKETBOX.md`、`CREDITS.md` が含まれます：

| ファイル                       |   サイズ |
| ------------------------------ | -------: |
| `rocketbox-threejs-mid.zip`    | 102.4 MB |
| `rocketbox-threejs-low.zip`    |  38.0 MB |
| `rocketbox-threejs-full.zip`   | 117.6 MB |
| `rocketbox-threejs-high.zip`   | 331.3 MB |
| `rocketbox-threejs-thumbs.zip` |   0.5 MB |
| `rocketbox-threejs-animations.zip` | 1.7 MB |

thumbs の zip には、各アバターの 256 × 144 px の WebP サムネイルが透明な背景で入っています。v0.1.0 より後のリリースでは、共有クリップのリラックスした待機ポーズを、斜め前から頭から足先まで、冒頭の画像と同じスタジオライトで撮っています。縮尺はすべて同じなので、子どもは小さく写ります。v0.1.0 には上流の A ポーズのプレビューが入っています。animations の zip には 2 つのクリップファイルと、それ専用の `index.json` が入っています（[アニメーション](#アニメーション)を参照）。`animations/` フォルダに展開してください。zip と並べて置かれた `index.json` のコピーにも、各 zip のサイズと sha256 が記載されています。ここでの MB は 2^20 バイトです。特定のアバターだけを使う場合は、レベルの zip を展開し、その `.glb` ファイルをアプリにコピーしてください。

## 目次

- [ダウンロード](#ダウンロード)
- [特長](#特長)
- [アバター](#アバター)
- [アニメーション](#アニメーション)
- [クイックスタート](#クイックスタート)
- [ファイルを直接使う](#ファイルを直接使う)
- [サンプル](examples/)
- [ソースからビルドする](#ソースからビルドする)
- [プロジェクト構成](#プロジェクト構成)
- [ロードマップ](#ロードマップ)
- [コントリビュート](#コントリビュート)
- [クレジットとライセンス](#クレジットとライセンス)

## 特長

- **小さなファイル。** WebP テクスチャと meshopt で圧縮したジオメトリにより、1 体あたりの平均は `mid` で 1.12 MB、`low` で 0.51 MB です。ソースファイルは 1 体あたり 37〜230 MB あります。
- **素の glTF。** three.js 標準の `GLTFLoader` と `MeshoptDecoder` で読み込める、あるいは `EXT_meshopt_compression` と `EXT_texture_webp` に対応した任意の glTF ビューアで開ける、標準的な `.glb` ファイルです。
- **整ったリグ。** 単位はメートル、足は y = 0、向きは +Z、ルートは単位変換で、3ds Max Biped のボーン名と軸はオリジナルのままです。そのため Rocketbox のアニメーションはボーン単位でそのまま対応します。
- **フェイスシェイプ。** すべてのファイルに ARKit のブレンドシェイプとビゼームを収録しており、フェイストラッキングやリップシンクに使えます。上流の 175 個すべてのシェイプは別ファイルに収録しています。
- **修正済みのマテリアル。** カラーマップに色が乗らなくなり、ヘアカードはガラスのように光らず、体と頭が透けることはなく、ラフネスはスペキュラマップから算出しています。
- **共通アニメーション。** 両スケルトン向けに 25 個のクリップ（待機、歩行、着席、ジェスチャー、日常動作）を、1.32 MB と 1.46 MB の 2 ファイルにまとめています。子どもを含む 115 体すべてのアバターで再生できます。
- **小さなローダー**（`rocketbox-threejs`、TypeScript、three.js 以外の依存なし）：名前による読み込み、名前によるフェイスシェイプの設定、クロスフェードやその場歩行でのクリップ再生、体格に合わせたクリップの調整、距離に応じた詳細レベルの切り替え、共有 GPU リソースの安全な解放ができます。
- **[表情、小道具、着席](#表情小道具着席)。** 7 種類の表情をフェードで切り替えたり、動く手にカップを持たせたり、座るアニメーションをシーン内の椅子に合わせたりできます。

## アバター

固定した上流コミットに含まれる 115 体のアバター（[docs/catalog.md](docs/catalog.md)）をすべて変換しています：

| カテゴリ    |   女性 |   男性 |    合計 |
| ----------- | -----: | -----: | ------: |
| 大人        |     19 |     21 |      40 |
| 子ども      |      2 |      2 |       4 |
| 職業        |     20 |     51 |      71 |
| **全体**    | **41** | **74** | **115** |

職業の内訳：ビジネス 11、消防 10、建設 9、医療 8、軍 8、警察 8、スポーツ 6、パイロット 5、警備 2、そしてシェフ、配達員、庭師、木工が各 1 です（名称は上流のプレフィックスに基づきます）。

<details>
<summary><b>全 115 体のアバター</b></summary>
<br>
<img src="docs/images/avatars.webp" alt="同じ待機ポーズの全 115 体のアバター。それぞれに名前を表示" width="100%">
</details>

### 詳細レベル

各アバターは `<Name>.<level>.glb` という名前で、4 つのレベルすべてが出力されます：

| レベル | テクスチャ | メッシュ                                    | フェイスシェイプ | 1 体あたりのサイズ |
| ------ | -------- | --------------------------------------------- | ----------: | --------------: |
| `mid`  | 1024 px  | フル、4,344〜15,517 トライアングル            |          67 | 0.37〜2.15 MB |
| `low`  | 512 px   | 簡略化：トライアングルの 50〜75% を保持       |          67 | 0.16〜0.96 MB |
| `full` | 1024 px  | フル                                          |         175 | 0.47〜2.79 MB |
| `high` | 2048 px  | フル                                          |          67 | 1.16〜7.24 MB |

デフォルトは `mid` です。`low` は群衆やスマートフォン向けで、115 体全体ではトライアングルの 62% を保持します。`.glb` ファイルを gzip 配信するサーバーなら、さらに `mid` で 21%、`low` で 36% 削減できます（全アバターの合計）。サイズは 2^20 バイトを 1 MB とした値で、`out/report.json` によるものです。

### フェイスシェイプ

デフォルトのファイルには、上流の 175 個のシェイプのうち 67 個を残しています：

- **ARKit**（52 個）：`AK_01_BrowDownLeft` から `AK_52_TongueOut` まで。Web のフェイストラッキングで使われるセットです。
- **ビゼーム**（15 個）：`AA_VI_00_Sil` から `AA_VI_14_U` まで。Oculus のリップシンク用セットです。

`full` にはさらに、FACS のアクションユニット（`AU_…`、48 個）、SRanipal（`SR_…`、42 個）、Headbox の顎・舌・鼻孔用の追加シェイプ（`HB_…`、17 個）が含まれ、研究用途や VR のフェイストラッカー向けです。そのほかの組み合わせは `--morphs` でビルドできます（[ソースからビルドする](#ソースからビルドする)を参照）。

## アニメーション

<p align="center">
  <img src="docs/images/clips.webp" alt="5 体のアバターが 5 つのクリップをループ再生：walk、talk、wave、phone_talk、drink">
</p>

Rocketbox のアニメーションは、女性用と男性用の 2 つのスケルトンで作られています。[候補リスト](docs/catalog.md#shortlist-for-a-house-or-walkthrough-app)のうち 25 個のクリップを両方のスケルトン向けに変換し、スケルトンごとに 1 ファイルにしています：

| ファイル                     | クリップ数 |    サイズ |    gzip |
| ---------------------------- | ----: | ------: | ------: |
| `rocketbox-anims-female.glb` |    25 | 1.32 MB | 0.81 MB |
| `rocketbox-anims-male.glb`   |    25 | 1.46 MB | 0.94 MB |
| `index.json`                 |       |   30 KB |         |

これらのクリップのソース FBX は 133.8 MB あるので、glTF ファイルは 48 分の 1 のサイズになっています。2 つのファイルには同じ 25 個のクリップ名が入っています：

| カテゴリ | クリップ |
| -------- | ----- |
| idle     | `idle`, `idle_breathe`, `idle_look_around`, `yawn` |
| walk     | `walk`, `stroll`, `walk_start`, `walk_stop`, `turn_left_90`, `turn_right_90` |
| sit      | `sit_down_chair`, `sit_chair_idle`, `stand_up_chair`, `sit_down_table`, `sit_table_idle`, `stand_up_table` |
| gesture  | `talk`, `listen`, `wave` |
| action   | `phone_talk`, `phone_text`, `drink`, `newspaper`, `knock_door`, `work_table` |

`index.json` には、各クリップのカテゴリ、ループの有無、ルートモーション、長さ、歩行速度、サイズが記載されています。ファイルにはアニメーションデータだけが含まれ、メッシュやスキンはありません。クリップはもう一方のスケルトンのアバターでも、子どもでも再生できます。子どもについては、ローダーが腰の動きを体格に合わせてスケーリングします。詳細、計測値、既知の問題：[docs/phase3.md](docs/phase3.md)。

## クイックスタート

そのまま動かせるサンプルが [`examples/`](examples/) にあります：ビルド不要の単一 HTML ファイル、Vite を使ったローダー（2 段階の詳細レベルを持つ群衆）、React Three Fiber、MediaPipe によるフェイストラッキング、そして FrontFamily で作ったアバター一覧表と three.js ビューア（[`examples/react-avatar-table/`](examples/react-avatar-table/)）です。[デモサイトでそのまま試すこともできます](https://ch-bas.github.io/rocketbox-threejs/#examples)。

ローダーは npm からインストールします。three.js は peer dependency です。このパッケージは ESM 専用です（CommonJS ビルドはありません）。`import` で読み込んでください。Node 22.12 以降または 20.19 以降では `require()` も使えます。それより古いバージョンでは `await import('rocketbox-threejs')` を使ってください：

```bash
npm install rocketbox-threejs three
```

ローダー自体を開発する場合は、このリポジトリからビルドして `src/` フォルダに依存してください：

```bash
npm install
npm run build:lib   # src/dist/ を出力します。クローン直後はこれを実行するまで dist/ はありません
```

アプリ側では `npm install ../rocketbox-threejs/src`（または `file:` 依存やワークスペース依存）を使います。npm パッケージと違い、このようなリンク形式のインストールでは、リポジトリ自身の `node_modules` にある 2 つ目の three.js が解決されることがあり、コピーが 2 つあると `instanceof` チェックや共有状態が壊れます。Vite では dedupe を指定してください：

```js
// vite.config.js
export default { resolve: { dedupe: ['three'] } };
```

ローダーは three の `WebGPURenderer` でも動作します。three r187 で、WebGPU とその WebGL 2 フォールバックの両方でテストしています。`three/webgpu` から import し、最初のフレームの前に `await renderer.init()` を呼び、`three` と `three/webgpu` が同じ 1 つの three になるようにしてください。詳しくは[レンダラー](docs/api.md#renderers)を参照してください。

`.glb` ファイルは git には含まれていません。[リリースの zip](#ダウンロード) から入手するか、自分でビルドし（[ソースからビルドする](#ソースからビルドする)を参照）、たとえば `/avatars/` からアプリで配信してください。

### アバターを読み込む

```ts
import { loadAvatar } from 'rocketbox-threejs';

const avatar = await loadAvatar({ id: 'Female_Adult_01', lod: 'mid', baseUrl: '/avatars' }, { castShadow: true });
scene.add(avatar.scene);
```

`lod` には `'high'`、`'mid'`（デフォルト）、`'low'`、`'full'` を指定します。`id` には空でない値を指定してください。`baseUrl` に付けたクエリは、ファイル URL の末尾に残ります。`loadAvatar` は通常の URL（`'/avatars/Female_Adult_01.full.glb'`）も受け付け、独自の `GLTFLoader` を任意で渡すこともできます。その場合は meshopt デコーダーを設定しておく必要があります。

新しい選択が読み込みを追い越したとき（アバター選択など）は、`AbortSignal` で取り消せます。読み込みは `AbortError` で reject され、ダウンロードは止まり、すでに読み込んだものはライブラリが解放します。`loadClipSet` も `signal` を受け取ります。

```ts
let latest: AbortController | undefined;
let shown: Avatar | undefined;

async function show(id: string) {
  latest?.abort(); // 追い越された読み込みは止まり、読み込んだものは解放される
  latest = new AbortController();
  try {
    const avatar = await loadAvatar({ id, baseUrl: '/avatars' }, { signal: latest.signal });
    shown?.dispose(); // シーンからも取り除かれる
    shown = avatar;
    scene.add(avatar.scene);
  } catch (error) {
    if ((error as Error).name !== 'AbortError') throw error;
  }
}
```

### フェイスシェイプを設定する

```ts
avatar.setMorph('AK_44_MouthSmileLeft', 0.8);
avatar.setMorph('AK_45_MouthSmileRight', 0.8);
avatar.setMorph('AA_VI_13_O', 0.5); // ビゼーム "O"

console.log([...avatar.morphs.keys()]); // ファイル内のすべてのシェイプ
avatar.resetMorphs();
```

`setMorph` は、そのシェイプを持つすべてのメッシュ（頭、まつ毛）に値を設定し、その名前のシェイプがファイルにない場合は `false` を返します。

### アニメーションを再生する

クリップファイルをアプリから（たとえば `/animations/` で）配信し、アバターに合ったセットを読み込みます。`clipFor` はそのアバターの体格に合わせたクリップを返し、`AvatarAnimator` がクロスフェードで再生します。

```ts
import { Timer } from 'three'; // r179 以降。下記を参照
import { AvatarAnimator, clipInfo, clipSetUrl, clipSkeletonFor, loadClipSet } from 'rocketbox-threejs';

// このアバターのスケルトンで作られたクリップセット。子どもはどちらの
// スケルトンにも一致しないので、性別に合ったセットを選びます。
const skeleton = clipSkeletonFor(avatar) ?? (isMale ? 'male' : 'female');
const clips = await loadClipSet(clipSetUrl(skeleton, '/animations/'));
console.log(clips.names); // ['idle', 'idle_breathe', …, 'work_table']

const animator = new AvatarAnimator(avatar, { fade: 0.3 });
const idle = clips.clipFor('idle', avatar); // 腰のトラックをこの体格に合わせてスケーリング済み
if (idle) animator.play(idle);

let speed = 0; // m/s
const timer = new Timer();
timer.connect(document); // タブが非表示になった後も時間が飛ばない
renderer.setAnimationLoop((time) => {
  timer.update(time);
  const delta = timer.getDelta();
  avatar.scene.position.addScaledVector(direction, speed * delta);
  animator.update(delta);
  renderer.render(scene, camera);
});

// 後で：その場で歩く walk にクロスフェードし、クリップ自身の速度で
// アバターを移動させると、足が滑りません
const walk = clips.clipFor('walk', avatar);
if (walk) {
  animator.play(walk, { inPlace: true, fade: 0.5 });
  speed = clipInfo(walk)?.speed ?? 0; // すでにこの体格に合わせてスケーリング済み
}
```

`direction` は地面上の単位 `Vector3` で、アバターは +Z を向いています。`clipSkeletonFor` は `'female'`、`'male'`、`null` のいずれかを返します。4 人の女性は男性用スケルトンで作られていますが、この関数は彼女たちにも正しいセットを見つけます。クリップファイルには meshopt デコーダーが必要です。`loadClipSet` はデコーダー付きの `GLTFLoader` を自動で作成しますが、`{ loader }` で独自のものを渡すこともできます。同じ URL とローダーでの呼び出しは 1 つのセットを共有するため、そのクリップは読み取り専用として扱ってください。キャッシュされたエントリを解放するには [`clearClipSetCache`](docs/api.md#clearclipsetcacheurl-options) を使います。

`AvatarAnimator` は、トラックが Biped のボーン名（`Bip01 Pelvis` や `Bip01_Pelvis` など）を使っていれば、ほかの `AnimationClip` も再生できます。`Timer` は `Clock` の代わりです。`Clock` は three.js r183 で非推奨になりました（警告が出力されます）。`Timer` は r179 から `three` に含まれています。r160 から r178 では `three/addons/misc/Timer.js` からインポートしてください。r174 より前では `timer.connect(document)` も省きます（そのバージョンでは自動的に行われます）。

アニメーターは、クリップが体を動かしている間、各メッシュのバウンディングスフィアを体の周りに保ちます。そのため、開始位置から歩いて離れたアバターも、その場所で描画され、ピックできます。`bounds: false` でこの動作を無効にできます（[仕組み](docs/api.md#bounds-and-culling)）。

### 表情、小道具、着席

[`FaceExpression`](docs/api.md#face-expressions) は名前で表情を設定し、表情どうしをフェードで切り替えます。

```ts
import { FaceExpression } from 'rocketbox-threejs';
const face = new FaceExpression(avatar);
face.set('happy', { fade: 0 });
```

笑顔へフェードさせるには、`{ fade: 0 }` を省き、上のループで `animator.update(delta)` と一緒に `face.update(delta)` を呼び出します。

- [手に持つ物](docs/wiki/Rig-and-animation.md#objects-in-the-hand) では、`clipProps` がクリップに合わせて手と握り方を選ぶ方法と、`attachToHand` で小道具を手に追従させる方法を説明しています。
- [椅子に座る](docs/wiki/Rig-and-animation.md#sit-at-a-chair) では、クリップの終わりに腰が座面に収まるよう `startForEnd` でアバターが立つべき位置を求める方法と、`placementAfter` で次のクリップ（立ち上がり）をそのクリップが終わった位置から始める方法を説明しています。

### 詳細レベルを切り替える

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

// 毎フレーム：12 m より遠ければ low、ちらつき防止に 10% のヒステリシス幅
avatarLod(camera, person, { mid, low }, { low: 12, hysteresis: 0.1 });
```

各コピーはそれぞれ独自のスケルトンを持つため、コピーごとに `AvatarAnimator` を用意するか、表示中のものだけをアニメーションさせてください。

### ボーン

```ts
avatar.getBone('Bip01 Head'); // GLTFLoader 上の Bip01_Head
avatar.getBone('Bip01'); // undefined：Bip01 はルートノードでありボーンではない
avatar.scene.getObjectByName('Bip01'); // ルートノード
```

112 体のアバターは 80 本のボーンを持ちます。Female_Adult_16 は 53 本（顔のボーンなし）、Police_Female_01 と Police_Male_02 は 64 本（`Bip01 MNose` なし）です。リグにないボーンに対して `getBone` は `undefined` を返し、`AvatarAnimator` は存在しないボーンのトラックを無視します。

### 複製と破棄

```ts
const second = avatar.clone(); // ボーンと顔のウェイトは独立、GPU データは共有
scene.add(second.scene);

second.dispose(); // GPU データは残る：元のアバターがまだ使っている
avatar.dispose(); // 最後の利用者：ジオメトリ、マテリアル、テクスチャを解放
```

ソースと照合済みの API 全体：[docs/api.md](docs/api.md)。

## ファイルを直接使う

アバターを表示するだけならローダーライブラリは不要です。ファイルに必要なのは three の meshopt デコーダーだけです：

```js
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const gltf = await loader.loadAsync('/avatars/Female_Adult_01.mid.glb');
scene.add(gltf.scene);

// フェイスシェイプは頭と髪のメッシュにあるモーフターゲット
gltf.scene.traverse((object) => {
  const index = object.morphTargetDictionary?.AK_25_JawOpen;
  if (index !== undefined) object.morphTargetInfluences[index] = 0.4;
});
```

知っておくべきこと：

- GLTFLoader はノード名のスペースをアンダースコアに置き換えます。`Bip01 L Thigh` は `Bip01_L_Thigh` になります（元の名前は `userData.name` に残ります）。
- 髪とまつ毛のマテリアルはアルファブレンドです。`material.alphaTest = 0.02` を設定し、髪を体の後に描画する（`renderOrder`）と、ソートによる不具合のほとんどを避けられます。ローダーはデフォルトでこれを行います（`hair` オプション）。
- 体はモーフターゲットを持たない別メッシュになっており、GPU のモーフデータを小さく抑えています。フェイスシェイプは頭と髪が持っています。

## ソースからビルドする

必要なもの：

- Node 22.12 以降
- [Blender](https://www.blender.org/) 4.2 以降（5.3.1 で動作確認済み）。ウィンドウなしで実行します。通常の場所（`/Applications/Blender.app/Contents/MacOS/Blender`、`/usr/bin/blender`、`/usr/local/bin/blender`、`/snap/bin/blender`）のいずれにもない場合は、`BLENDER` に実行ファイルのパスを設定してください。
- ディスク容量：ソース用に 10.24 GB、ビルド出力用に約 6 GB （そのうち 4.7 GB は `out/raw/` にある Blender の生エクスポート）。

```bash
npm install
npm run download                   # オリジナルの FBX、TGA、PNG ファイルを cache/ へ
npm run build                      # Blender の後に最適化：全アバター・全レベルを out/ へ
node pipeline/download-anims.mjs   # アニメーションの FBX ファイルを cache/Animations/ へ
node pipeline/build-anims.mjs      # 2 つのクリップセットを out/animations/ へ
npm run package                    # リリース zip と index.json を out/release/ へ
```

`npm run download`（`pipeline/download.mjs`）は、アーカイブ済みの Rocketbox リポジトリの固定コミット（`pipeline/upstream.json`）から、115 体分の 1,331 個のソースファイル（10.24 GB）を取得し、上流と同じ構成で `cache/` に配置します：`cache/<Category>/<Name>/Export/*.fbx`、`cache/<Category>/<Name>/Textures/*.tga`、そして PNG プレビューです。各ファイルのサイズとコンテンツハッシュを `pipeline/avatars.json` と照合し、`cache/` にすでにあるファイルは両方が一致すればスキップ、一致しなければ再取得するので、ダウンロードは途中で止めて再実行できます。オプション：`--only <Name>`、`--category adults|children|professions`、`--jobs <n>`（デフォルト 6）、そしてダウンロードせずに `cache/` を検証する `--check` です。ソースも変換済みファイルもコミットはされません。

ビルドは 2 段階です：

1. `pipeline/convert.py`（Blender）：FBX から glTF へ。ディスク上のテクスチャからマテリアルを再構築し、アーマチュアのスケールと回転を適用してレストポーズがメートル単位で地面に立つようにし、スキンウェイトを 1 頂点あたり 4 つに制限し、シェイプキーをモーフターゲットとしてエクスポートします。
2. `pipeline/build.mjs`（glTF-Transform、meshoptimizer、sharp）：レベルごとに、体をモーフターゲットのないメッシュへ移し、選択したフェイスシェイプを残し、`low` のメッシュを簡略化し、テクスチャをリサイズして WebP にエンコードし、最後にジオメトリを量子化して meshopt で圧縮します。

ビルドは複数のアバターを並列に処理します。失敗したアバターがあると実行は終了コード 1 で終わりますが、ほかのアバターの処理は止まりません。ビルドは、置き換えられない出力を削除しません。ソースがないアバターはスキップされ、再ビルドに失敗したアバターは以前のファイルを保持します。レポートには、出力のないアバターが `failed` に、ファイルが以前のビルドのものであるアバターが `stale` に記録されます。`npm run package` はどちらも拒否し、`asset.copyright` に Rocketbox の著作権表示がないアバターの `.glb` も拒否します。Apple M3 Pro で `--jobs 4` を指定すると、ライブラリ全体で約 4 分かかります。オプション：

```bash
npm run build -- --only Male_Adult_01          # 115 体のうち任意の 1 体
npm run build -- --category children           # adults、children、professions のいずれか
npm run build -- --jobs 6                      # 同時に処理するアバター数（デフォルト 4）
npm run build -- --resume                      # 出力が入力より新しいステップをスキップ
npm run build -- --skip-blender                # out/raw/ から最適化をやり直す
npm run build -- --morphs arkit,visemes,facs   # セット：arkit、visemes、facs、sranipal、extras、または all
```

出力されるもの：

```
out/<Name>.<level>.glb    high、mid、low、full
out/thumbs/<Name>.webp    上流のプレビュー、256 x 144（A ポーズ）
out/raw/                  Blender のエクスポート、convert.py の検出結果、ログ
out/report.json           サイズ、トライアングル、ボーン、フェイスシェイプ、テクスチャ、失敗
```

リリースのサムネイルはポーズ付きです。`node scripts/readme-images.mjs thumbs` が各アバターを `idle_breathe` クリップでヘッドレスにレンダリングし（Playwright と GPU、115 体で約 20 秒）、置き換え前のプレビューと同じ 256 x 144 で `out/thumbs-posed/<Name>.webp` に書き出します。デモは、これがあればこちらを表示します。

続いて `npm run package`（`pipeline/package.mjs`）が `out/release/`（または `--out <dir>`）を出力します。レベルごとの zip、サムネイルの zip、アニメーションの zip、そして `index.json` です（[ダウンロード](#ダウンロード)を参照）。不完全なセットは拒否します。具体的には、失敗を含むレポート、`pipeline/avatars.json` とアバター数が異なる場合、異なる `--morphs` セットでビルドされたアバターが混在する場合、クリップファイルが欠けている、または `out/animations/index.json` と一致しない場合（後述のアニメーションの手順を参照）、`.glb` の `asset.copyright` に Rocketbox の著作権表示がない場合、`out/thumbs-posed/` に欠けているアバターがある、またはポーズ付きサムネイルがそのアバターの `mid` ファイルまたはクリップセット（`out/animations/rocketbox-anims-<skeleton>.glb`）より古い場合です。メッセージには、新しいほうの入力ファイルと、サムネイルを再レンダリングするコマンドが示されます。`out/thumbs-posed/` がない場合は、上流のプレビューを梱包して警告を出します。`--allow-partial` を付けると、それでもパッケージ化します。ただし、アバターの `.glb` にこの著作権表示がない場合は除きます。出力先フォルダを最初に空にするのは、それが以前のリリースである場合だけです。`out/`、リポジトリのルート、そのいずれかの親フォルダ、そしてこのスクリプトが書き出さないもの（展開済みのアーカイブを含む）が入った空でないフォルダは拒否され、変更されません。`.DS_Store`、`Thumbs.db`、`desktop.ini` はそのまま残します。

`convert.py` にしかないオプション（髪をアルファクリップにする `--alpha clip`、ラフネスを一定にする `--no-roughness`）を使う場合は、Blender で 1 体を手動で変換し、その後 `--skip-blender` で最適化します：

```bash
Blender -b -P pipeline/convert.py -- --input cache/Adults/Male_Adult_01/Export \
  --name Male_Adult_01 --output out/raw/Male_Adult_01.glb \
  --report out/raw/Male_Adult_01.json [--alpha clip] [--no-roughness]
npm run build -- --skip-blender --only Male_Adult_01
```

アニメーションクリップには独自の 2 つの手順があります。各クリップは 2 体のリファレンスアバター `Female_Adult_01` と `Male_Adult_01` のリグに転送されるため、それらの FBX ファイルが `cache/` に必要です。`npm run download` をすべて実行していればそろっています。そうでなければ、この 2 体だけをダウンロードしてください：

```bash
npm run download -- --only Female_Adult_01
npm run download -- --only Male_Adult_01
node pipeline/download-anims.mjs   # 50 個の FBX クリップ（133.8 MB）を cache/Animations/<variant>/ へ
node pipeline/build-anims.mjs      # Blender の後にパッキング：out/animations/
```

`download-anims.mjs` は各ファイルのサイズを確認し、すでにあるファイルはスキップするので、途中で止めて再実行できます。`build-anims.mjs` は Blender プロセスを同時に 4 つ実行し（`--jobs <n>`）、生のエクスポートがソースより新しく、かつレポートに記録されたソースが `clips.json` の指定と一致するクリップはスキップします。そのため、クリップの `source` を変更すると再変換されます（Blender を使わずにパックする `--pack-only` は、別のソースからのエクスポートを拒否します）。`--force` ですべてを再変換し、`--only <clip>` で 1 つだけを変換します。2 つのクリップファイルと `index.json` は `out/animations/` に出力されます。`npm run package` はそれらを `rocketbox-threejs-animations.zip` としてリリースに加え、クリップファイルが欠けている場合、`index.json` と一致しない場合、`asset.copyright` に Rocketbox の著作権表示がない場合はパッケージ化を拒否します。

デモページでビルドの出力を閲覧できます：

```bash
npm run demo          # http://localhost:5173、out/ を配信
npm run screenshots   # ヘッドレスでスクリーンショットを docs/phase1/ へ
```

ビューアにはアニメーションピッカーがあります。カテゴリとクリップを選び、Loop、In place、Pause、クロスフェード時間を切り替えられます。アバターに合ったクリップセットを読み込み、どちらのセットを再生しているかを表示します。

ローダーライブラリ：

```bash
npm run lint       # 全体に ESLint、src/ に Prettier
npm run typecheck
npm test           # Vitest
npm run build:lib  # src/dist/ を出力
```

## プロジェクト構成

```
pipeline/   ダウンロード（download.mjs）、Blender 変換（convert.py）、
            最適化（build.mjs）、リリース zip（package.mjs）、
            上流カタログ（catalog.mjs、avatars.json、animations.json）、
            アニメーションクリップ（clips.json、download-anims.mjs、
            convert-anim.py、build-anims.mjs）
src/        rocketbox-threejs ローダー：lib/（ソース）、test/（Vitest）
demo/       変換済みアバターを閲覧する Vite ページ
examples/   動かせるサンプル：素の HTML、Vite、React Three Fiber、フェイストラッキング、アバター一覧表
docs/       フェーズごとのレポート、上流カタログ、API リファレンス
cache/      ダウンロードしたソース（コミットしない）
out/        ビルド出力：.glb ファイル、thumbs/、animations/、raw/、report.json、
            release/（コミットしない）
```

## ロードマップ

- **フェーズ 1（完了）：** 試験用アバター 3 体の変換と計測、詳細レベル、フェイスシェイプのセット、ローダーライブラリ、デモ。[docs/phase1.md](docs/phase1.md)
- **フェーズ 2（完了）：** 115 体すべてのアバターを 4 つのレベルで変換（全体で `mid` が 129 MB、`low` が 59 MB）、ハッシュ検証付きのダウンローダー、並列ビルド、リリース zip。[docs/phase2.md](docs/phase2.md)
- **フェーズ 3（完了）：** 両スケルトン向けの共通アニメーションクリップ 25 個（合計 2.8 MB）、ローダーによる体格への調整、デモのアニメーションピッカー。[docs/phase3.md](docs/phase3.md)
- **次の予定：** Rocketbox のアニメーションファイルからのクリップ追加（[docs/catalog.md](docs/catalog.md#animations) に全 471 個を掲載）、多数のアバターを置くシーン向けの KTX2 テクスチャオプション、リリースの `index.json` 用の TypeScript 型。

## 使用例

[![Three.js House Builder の部屋で歩き、メールを打ち、立っている Rocketbox の人物](docs/images/used-in-house-builder.webp)](https://ch-bas.github.io/threejs-sims-house-builder/)

**[Three.js House Builder](https://ch-bas.github.io/threejs-sims-house-builder/)**（[ソースコード](https://github.com/ch-bas/threejs-sims-house-builder)）：ブラウザで動く家づくりツールで、建てた家の中を人が歩き、座り、暮らします。rocketbox-threejs は、このツールにリアルな人物を持たせるために始まりました。

## コントリビュート

バグ報告、アバターの不具合報告、プルリクエストを歓迎します。[CONTRIBUTING.md](CONTRIBUTING.md) と [行動規範](CODE_OF_CONDUCT.md)をご覧ください。セキュリティの問題については [SECURITY.md](SECURITY.md) を参照してください。変更内容は [CHANGELOG.md](CHANGELOG.md) に記載しています。

## プライバシー

デモページは [GoatCounter](https://www.goatcounter.com/) でアクセス数を計測しています。Cookie は使わず、個人データも扱いません。記録するのは、閲覧されたページとアバター、そのレベル、使われたコントロール（Talk、Copy、ライティング、フィルター、シェイプ名ごとのフェイススライダー）です。検索ボックスに入力したテキストが送信されることはありません。ローダーライブラリと `.glb` ファイルにはトラッキングは一切含まれていません。

## クレジットとライセンス

アバターとアニメーションは [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) ライブラリのもので、MIT License、Copyright (c) 2020 Microsoft です。そのライセンスは [LICENSE-ROCKETBOX.md](LICENSE-ROCKETBOX.md) に収録しています。クレジットと引用すべき論文は [CREDITS.md](CREDITS.md) にあります。

このリポジトリのコード（パイプライン、ローダー、デモ）は MIT ライセンスです。[LICENSE](LICENSE) を参照してください。

このプロジェクトは Microsoft とは提携しておらず、Microsoft による承認も受けていません。

この翻訳は利便性のために提供しているものです。正式な内容は英語版の README を参照してください。
