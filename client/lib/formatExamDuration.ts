export function formatExamDuration(duration: number | string | null | undefined): string {
  if (duration === null || duration === undefined || duration === "") {
    return "Duration unavailable";
  }

  const value = Number(duration);
  if (!Number.isFinite(value) || value < 0) {
    return "Duration unavailable";
  }

  const minutes = value >= 60_000 ? Math.round(value / 60_000) : value;
  return `${minutes}m`;
}
