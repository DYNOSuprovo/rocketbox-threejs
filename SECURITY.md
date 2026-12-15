# Security policy

## Supported versions

Security fixes go to the `main` branch and to the latest release only. Older releases do not receive security fixes; update to the latest release.

| Version | Supported |
| --- | --- |
| [Latest release](https://github.com/ch-bas/rocketbox-threejs/releases/latest) | Yes |
| Any older release | No |

## Reporting a vulnerability

Please do not open a public issue for a security problem. Report it privately through GitHub: on the repository's **Security** tab, choose **Report a vulnerability** (private vulnerability reporting). Include what is affected (the loader, the pipeline, the demo or a published file), how to reproduce it and what an attacker could do with it.

You should get a first answer within a week. Once a fix is ready, it is released and the advisory published, with credit to you unless you prefer otherwise.

## Scope

- **The loader (`rocketbox-threejs`)** runs in the browser and parses `.glb` files through three.js's `GLTFLoader`. Problems in three.js itself belong to the [three.js project](https://github.com/mrdoob/three.js); report them there.
- **The pipeline** runs Blender, glTF-Transform and sharp on files downloaded from a pinned commit of the upstream Rocketbox repository. It is a development tool, not meant to run on untrusted input.
- **The converted avatar files** are data, not code. A file that crashes a viewer or loader is welcome as an ordinary bug report, unless it points to a vulnerability in that viewer.
