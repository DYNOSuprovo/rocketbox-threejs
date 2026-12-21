import { expect, it, vi } from 'vitest';

// This test lives in a file of its own, with no static import of the
// library: three is loaded outside Vitest's module registry, so a
// `vi.resetModules()` in a file that already imported the library
// would not evaluate three's decoder module again, and the spy would
// be set after the WebAssembly had already been compiled.
it('importing the package compiles no WebAssembly', async () => {
  const instantiate = vi.spyOn(WebAssembly, 'instantiate');
  await import('../lib/index.js');
  expect(instantiate).not.toHaveBeenCalled();
  instantiate.mockRestore();
});
