import type { Interpolant, InterpolationModes, KeyframeTrack } from 'three';

type TrackConstructor = new (
  name: string,
  times: ArrayLike<number>,
  values: ArrayLike<number>,
  interpolation?: InterpolationModes,
) => KeyframeTrack;

type InterpolantFactory = ((this: KeyframeTrack, result?: unknown) => Interpolant) & {
  isInterpolantFactoryMethodGLTFCubicSpline?: boolean;
};
type TrackWithFactory = KeyframeTrack & { createInterpolant: InterpolantFactory };

/** GLTFLoader marks its cubic-spline interpolant factory with this flag. */
export function isGltfCubicSpline(track: KeyframeTrack): boolean {
  return (track as TrackWithFactory).createInterpolant.isInterpolantFactoryMethodGLTFCubicSpline === true;
}

/** Like three's clone, preserves a loader's interpolant, but shares keyframes unless values are replaced. */
export function copyTrack(track: KeyframeTrack, name: string, values: ArrayLike<number> = track.values): KeyframeTrack {
  const Track = track.constructor as TrackConstructor;
  const copy = new Track(name, track.times, values, track.getInterpolation()) as TrackWithFactory;
  copy.createInterpolant = (track as TrackWithFactory).createInterpolant;
  return copy;
}
