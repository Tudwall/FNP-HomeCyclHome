export const TIMEZONE = 'Europe/Paris';
export const SLOT_HOURS = [9, 10, 11, 14, 15, 16, 17] as const;
export const SLOT_MINUTES = 60;
export const HORIZON_DAYS = 30;
export const MIN_LEAD_MINUTES = 60;
const SUNDAY = 7;

export interface Slot {
  startsAt: Temporal.Instant;
  endsAt: Temporal.Instant;
}

export function buildDaySlots(date: Temporal.PlainDate): Slot[] {
  if (date.dayOfWeek === SUNDAY) return [];
  return SLOT_HOURS.map((hour) => {
    const start = date.toZonedDateTime({
      timeZone: TIMEZONE,
      plainTime: { hour },
    });
    return {
      startsAt: start.toInstant(),
      endsAt: start.add({ minutes: SLOT_MINUTES }).toInstant(),
    };
  });
}

export function buildSlots(now: Temporal.Instant): Slot[] {
  const today = now.toZonedDateTimeISO(TIMEZONE).toPlainDate();
  const earliest = now.add({ minutes: MIN_LEAD_MINUTES });
  return Array.from({ length: HORIZON_DAYS }, (_, i) => today.add({ days: i }))
    .flatMap((date) => buildDaySlots(date))
    .filter((slot) => Temporal.Instant.compare(slot.startsAt, earliest) >= 0);
}
