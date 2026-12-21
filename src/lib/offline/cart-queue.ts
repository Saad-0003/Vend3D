/**
 * The pending-sync marker for cart mutations made while offline. The cart
 * lines themselves already live in localStorage (`vend3d-cart`), so they are
 * the queue's payload; this flag only records that a flush is still owed.
 */
let pendingKey = "vend3d-cart-sync-pending";

export function setCartOwner(owner: string | null) {
  pendingKey = `vend3d-cart-sync-pending:${owner ?? "guest"}`;
}

export function enqueueCartSync(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(pendingKey, "1");
  } catch {
    // Storage disabled/private mode: in-memory cart still works this visit.
  }
}

export function hasPendingCartSync(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(pendingKey) === "1";
  } catch {
    return false;
  }
}

export function clearCartSync(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(pendingKey);
  } catch {
    // Nothing to clear if storage is unavailable.
  }
}
