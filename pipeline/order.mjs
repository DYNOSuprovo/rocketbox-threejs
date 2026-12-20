// Code-unit order is the same on every machine, so generated files
// and their checksums do not depend on the locale.
export function byCodeUnit(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}
