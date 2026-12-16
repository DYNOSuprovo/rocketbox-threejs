import type { Object3D } from 'three';

/** A scene or a handle to one, including handles from another package copy. */
export type AvatarTarget = Object3D | { readonly scene: Object3D };

function isObject3D(target: AvatarTarget): target is Object3D {
  return (target as Object3D).isObject3D === true;
}

export function avatarScene(target: AvatarTarget): Object3D {
  return isObject3D(target) ? target : target.scene;
}
