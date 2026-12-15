/**
 * The pending-sync marker for cart mutations made while offline. The cart
 * lines themselves already live in localStorage (`vend3d-cart`), so they are
 * the queue's payload; this flag only records that a flush is still owed.
 */
const PENDING_KEY = "vend3d-cart-sync-pending";

export function enqueueCartSync(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PENDING_KEY, "1");
  } catch {
    // Storage disabled/private mode: in-memory cart still works this visit.
  }
}

export function hasPendingCartSync(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(PENDING_KEY) === "1";
  } catch {
    return false;
  }
}

export function clearCartSync(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(PENDING_KEY);
  } catch {
    // Nothing to clear if storage is unavailable.
  }
}
