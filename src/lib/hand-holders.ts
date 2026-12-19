import type { Object3D } from 'three';

/** The holders `attachToHand` puts on hand bones. */
const holders = new WeakSet<Object3D>();

/** Marks a node as a hand holder, so `Avatar.clone()` leaves it out. */
export function markHandHolder(holder: Object3D): void {
  holders.add(holder);
}

/** True for a holder `attachToHand` made: a clone of the avatar must not copy it. */
export function isHandHolder(object: Object3D): boolean {
  return holders.has(object);
}
