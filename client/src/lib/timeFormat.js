export function hoursFromSeconds(seconds) {
  const s = Number(seconds) || 0;
  return Math.round((s / 3600) * 100) / 100;
}
