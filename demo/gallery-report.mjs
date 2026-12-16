// Only the fields the gallery and the viewer read, plus source attribution.
export function slimGalleryReport({ upstream, copyright, avatars }) {
  return {
    upstream,
    copyright,
    avatars: avatars.map(({ name, category, lods }) => ({
      name,
      category,
      lods: Object.fromEntries(
        Object.entries(lods ?? {}).map(([level, stats]) => {
          const { file, bytes, gzipBytes, textureBytes, otherBytes, bones, triangles, morphTargets, textures } = stats;
          return [
            level,
            {
              file,
              bytes,
              gzipBytes,
              textureBytes,
              otherBytes,
              bones,
              triangles,
              morphTargets,
              textures: textures?.map(({ width, mimeType }) => ({ width, mimeType })),
            },
          ];
        }),
      ),
    })),
  };
}
