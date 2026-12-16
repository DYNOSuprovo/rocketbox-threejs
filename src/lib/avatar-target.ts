import type { Object3D } from 'three';

/** A scene or a handle to one, including handles from another package copy. */
export type AvatarTarget = Object3D | { readonly scene: Object3D };

export function avatarScene(target: AvatarTarget): Object3D {
  return 'scene' in target ? target.scene : target;
}
