"use client";

import { create } from "zustand";

/**
 * One connection status for the whole app: the banner renders it and the
 * checkout buttons read it. "Checking" is deliberately not "online" — the
 * money path stays disabled until a real request has confirmed recovery.
 */
export type ConnectionStatus = "online" | "offline" | "checking";

type OfflineState = {
  status: ConnectionStatus;
  setStatus: (status: ConnectionStatus) => void;
};

export const useOfflineStore = create<OfflineState>((set) => ({
  // Always start online: a fresh load must never show the banner, even if the
  // browser reports a stale `navigator.onLine`. Only a mid-session `offline`
  // event moves this off "online".
  status: "online",
  setStatus: (status) => set({ status }),
}));

/** Non-reactive read for plain async helpers (the cart mirror). */
export function connectionStatus(): ConnectionStatus {
  return useOfflineStore.getState().status;
}
