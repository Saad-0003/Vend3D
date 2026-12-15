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
  // Loaded-while-offline browsers start disabled; the banner then verifies.
  status: typeof navigator !== "undefined" && !navigator.onLine ? "offline" : "online",
  setStatus: (status) => set({ status }),
}));

/** Non-reactive read for plain async helpers (the cart mirror). */
export function connectionStatus(): ConnectionStatus {
  return useOfflineStore.getState().status;
}
