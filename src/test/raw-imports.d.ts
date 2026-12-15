// Vite/Vitest `?raw` imports (a file's text), used by api-docs.test.ts.
// The package has no vite/client types: it builds with plain tsc.
declare module '*?raw' {
  const content: string;
  export default content;
}
