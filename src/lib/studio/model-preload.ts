type Connection = { saveData?: boolean; effectiveType?: string };

export function allowModelPreload(connection?: Connection) {
  return !connection?.saveData && !["slow-2g", "2g", "3g"].includes(connection?.effectiveType ?? "");
}

export function canWarmModels() {
  const network = navigator as Navigator & { connection?: Connection };
  return allowModelPreload(network.connection);
}
