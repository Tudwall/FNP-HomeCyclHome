export const TIMEZONE = 'Europe/Paris';
export const SLOT_MINUTES = 60;
export const HORIZON_DAYS = 30;
export const MIN_LEAD_MINUTES = 60;

export interface Slot {
  startsAt: Temporal.Instant;
  endsAt: Temporal.Instant;
}

export interface Period {
  dayOfWeek: number;
  startMinute: number;
  endMinute: number;
}

export interface Schedule {
  mechanicId: number;
  periods: Period[];
}

export interface Booking extends Slot {
  mechanicId: number;
}

export function buildDaySlots(
  date: Temporal.PlainDate,
  periods: Period[],
): Slot[] {
  return periods
    .filter((period) => period.dayOfWeek === date.dayOfWeek)
    .flatMap((period) => {
      const count = Math.floor(
        (period.endMinute - period.startMinute) / SLOT_MINUTES,
      );
      return Array.from(
        { length: count },
        (_, i) => period.startMinute + i * SLOT_MINUTES,
      );
    })
    .map((minute) => {
      const start = date.toZonedDateTime({
        timeZone: TIMEZONE,
        plainTime: { hour: Math.floor(minute / 60), minute: minute % 60 },
      });
      return {
        startsAt: start.toInstant(),
        endsAt: start.add({ minutes: SLOT_MINUTES }).toInstant(),
      };
    });
}

export function buildSlots(now: Temporal.Instant, periods: Period[]): Slot[] {
  const today = now.toZonedDateTimeISO(TIMEZONE).toPlainDate();
  const earliest = now.add({ minutes: MIN_LEAD_MINUTES });
  return Array.from({ length: HORIZON_DAYS }, (_, i) => today.add({ days: i }))
    .flatMap((date) => buildDaySlots(date, periods))
    .filter((slot) => Temporal.Instant.compare(slot.startsAt, earliest) >= 0);
}

export function overlaps(a: Slot, b: Slot): boolean {
  return (
    Temporal.Instant.compare(a.startsAt, b.endsAt) < 0 &&
    Temporal.Instant.compare(b.startsAt, a.endsAt) < 0
  );
}

export function buildFreeSlots(
  now: Temporal.Instant,
  schedule: Schedule,
  bookings: Booking[],
): Slot[] {
  const busy = bookings.filter(
    (booking) => booking.mechanicId === schedule.mechanicId,
  );
  return buildSlots(now, schedule.periods).filter(
    (slot) => !busy.some((booking) => overlaps(slot, booking)),
  );
}
