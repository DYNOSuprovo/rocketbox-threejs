export type { AvatarTarget } from './avatar-target.js';
export * from './clips.js';
export { AvatarAnimator, type AvatarAnimatorOptions, type BindReport, type PlayOptions } from './animator.js';
export {
  Avatar,
  avatarFromGltf,
  avatarUrl,
  defaultAvatarLoader,
  loadAvatar,
  type AvatarLodLevel,
  type AvatarOptions,
  type AvatarRef,
  type HairOptions,
  type LoadAvatarOptions,
  type MorphBinding,
} from './avatar.js';
export { EXPRESSIONS, FaceExpression, type ExpressionName, type ExpressionSetOptions } from './expressions.js';
export {
  attachToHand,
  CLIP_PROPS,
  clipProps,
  HAND_GRIPS,
  HAND_RIGS,
  type Grip,
  type Hand,
  type HandGrip,
  type HandProp,
} from './hands.js';
export { avatarLod, type AvatarLodDistances } from './lod.js';
export { boneKey } from './names.js';
