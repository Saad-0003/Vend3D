/** Remove only the signed-out account's mirrors. Guest work and other accounts stay untouched. */
export function clearAccountCopies(storage: Storage, owner: string) {
  if (!owner) return;
  const prefixes = [`vend3d-configurator:${owner}:`, `vend3d-svg-editor:${owner}:`];
  const keys = ["designs", "orders", "cart", "cart-sync-pending"].map((name) => `vend3d-${name}:${owner}`);
  for (let index = storage.length - 1; index >= 0; index--) {
    const key = storage.key(index);
    if (key && (keys.includes(key) || prefixes.some((prefix) => key.startsWith(prefix)))) {
      storage.removeItem(key);
    }
  }
}
