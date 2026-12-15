# Plain HTML

One `index.html`, no build step and no loader library: three.js from a CDN (pinned to 0.187.0 through an import map), `GLTFLoader` with `MeshoptDecoder`, one avatar, and two sliders that move its face shapes (`AK_25_JawOpen`, `AK_44_MouthSmileLeft` / `AK_45_MouthSmileRight`), plus a blink every few seconds.

![Screenshot](screenshot.jpg)

## Run it

The page needs a web server (module scripts do not load from `file://`) and the avatar file next to it:

```
plain-html/
  index.html
  avatars/Female_Adult_01.mid.glb
```

```bash
cp ../../out/Female_Adult_01.mid.glb avatars/   # or a downloaded file
npx serve .                                      # any static server works
```

Then open the URL it prints.

## Where the files come from

`AVATAR_BASE` defaults to `./avatars/`. Add `?base=<url>` to the page URL to load from another folder or server, for example `?base=http://localhost:8080/` when serving the build's `out/` folder there (that server must allow cross-origin requests).

Download `.glb` files from the project's [GitHub releases](https://github.com/ch-bas/rocketbox-threejs/releases) (or add `?base=https://ch-bas.github.io/rocketbox-threejs/` to the page URL), or build them from source (see the main README).

## What to look at

- `setMeshoptDecoder(MeshoptDecoder)`: every converted file needs it.
- `setMorph()`: the face shapes live on two meshes (head, and hair/lashes), so one name is set on every mesh whose `morphTargetDictionary` has it. The loader library's `avatar.setMorph` does the same.
- The hair material gets `alphaTest = 0.02` and `renderOrder = 1` (see the wiki page "Materials and rendering tips").
