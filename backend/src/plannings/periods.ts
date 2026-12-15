export interface Period {
  dayOfWeek: number;
  startMinute: number;
  endMinute: number;
}

export function arePeriodsValid(periods: Period[]): boolean {
  const sorted = periods.toSorted(
    (a, b) => a.dayOfWeek - b.dayOfWeek || a.startMinute - b.startMinute,
  );
  return sorted.every(
    (period, i) =>
      period.endMinute > period.startMinute &&
      (i === 0 ||
        sorted[i - 1].dayOfWeek !== period.dayOfWeek ||
        sorted[i - 1].endMinute <= period.startMinute),
  );
}
