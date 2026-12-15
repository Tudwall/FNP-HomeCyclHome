import {
  buildDaySlots,
  buildFreeSlots,
  buildSlots,
  overlaps,
  type Period,
} from './slots';

const iso = (instant: Temporal.Instant) => instant.toString();
const slot = (startsAt: string, endsAt: string) => ({
  startsAt: Temporal.Instant.from(startsAt),
  endsAt: Temporal.Instant.from(endsAt),
});

const MONDAY_TO_SATURDAY: Period[] = [1, 2, 3, 4, 5, 6].flatMap((dayOfWeek) => [
  { dayOfWeek, startMinute: 540, endMinute: 720 },
  { dayOfWeek, startMinute: 840, endMinute: 1080 },
]);

const startsOf = (now: string, periods = MONDAY_TO_SATURDAY) =>
  buildSlots(Temporal.Instant.from(now), periods).map((s) => iso(s.startsAt));

describe('buildDaySlots', () => {
  it('ne retourne aucun créneau un jour sans plage horaire', () => {
    expect(
      buildDaySlots(Temporal.PlainDate.from('2027-03-28'), MONDAY_TO_SATURDAY),
    ).toEqual([]);
  });

  it("découpe les plages en créneaux d'une heure en heure de Paris", () => {
    const slots = buildDaySlots(
      Temporal.PlainDate.from('2027-03-27'),
      MONDAY_TO_SATURDAY,
    );

    expect(slots.map((s) => iso(s.startsAt))).toEqual([
      '2027-03-27T08:00:00Z',
      '2027-03-27T09:00:00Z',
      '2027-03-27T10:00:00Z',
      '2027-03-27T13:00:00Z',
      '2027-03-27T14:00:00Z',
      '2027-03-27T15:00:00Z',
      '2027-03-27T16:00:00Z',
    ]);
    expect(iso(slots[0].endsAt)).toBe('2027-03-27T09:00:00Z');
  });

  it('gère une plage à la demi-heure et ignore la tranche incomplète', () => {
    const slots = buildDaySlots(Temporal.PlainDate.from('2027-03-22'), [
      { dayOfWeek: 1, startMinute: 570, endMinute: 720 },
    ]);

    expect(slots.map((s) => iso(s.startsAt))).toEqual([
      '2027-03-22T08:30:00Z',
      '2027-03-22T09:30:00Z',
    ]);
  });

  it("change l'heure UTC après passage à l'heure d'été", () => {
    const [first] = buildDaySlots(
      Temporal.PlainDate.from('2027-03-29'),
      MONDAY_TO_SATURDAY,
    );

    expect(iso(first.startsAt)).toBe('2027-03-29T07:00:00Z');
  });
});

describe('buildSlots', () => {
  it('garde un slot démarrant exactement à maintenant + 60 minutes', () => {
    expect(startsOf('2027-03-22T07:00:00Z')[0]).toBe('2027-03-22T08:00:00Z');
  });

  it('drop un slot qui démarre dans moins de 60 minutes', () => {
    expect(startsOf('2027-03-22T07:01:00Z')[0]).toBe('2027-03-22T09:00:00Z');
  });

  it("couvre 30 jours à partir d'aujourd'hui", () => {
    const starts = startsOf('2027-03-22T07:00:00Z');

    expect(starts).toHaveLength(182);
    expect(starts.at(-1)).toBe('2027-04-20T15:00:00Z');
  });

  it("calcule aujourd'hui en heure de paris et pas en UTC", () => {
    expect(startsOf('2027-03-22T23:30:00Z').at(-1)).toBe(
      '2027-04-21T15:00:00Z',
    );
  });

  it('sans plage horaire, aucun créneau', () => {
    expect(startsOf('2027-03-22T07:00:00Z', [])).toEqual([]);
  });
});

describe('overlaps', () => {
  it('détecte un chevauchement partiel', () => {
    expect(
      overlaps(
        slot('2027-03-22T08:00:00Z', '2027-03-22T09:00:00Z'),
        slot('2027-03-22T08:30:00Z', '2027-03-22T09:30:00Z'),
      ),
    ).toBe(true);
  });

  it('deux créneaux qui se touchent ne se chevauchent pas', () => {
    expect(
      overlaps(
        slot('2027-03-22T08:00:00Z', '2027-03-22T09:00:00Z'),
        slot('2027-03-22T09:00:00Z', '2027-03-22T10:00:00Z'),
      ),
    ).toBe(false);
  });
});

describe('buildFreeSlots', () => {
  it('retire les créneaux chevauchés par une intervention du mécanicien, ignore celles des autres', () => {
    const free = buildFreeSlots(
      Temporal.Instant.from('2027-03-22T07:00:00Z'),
      {
        mechanicId: 1,
        periods: [{ dayOfWeek: 1, startMinute: 540, endMinute: 720 }],
      },
      [
        {
          mechanicId: 1,
          ...slot('2027-03-22T08:30:00Z', '2027-03-22T09:30:00Z'),
        },
        {
          mechanicId: 2,
          ...slot('2027-03-22T10:00:00Z', '2027-03-22T11:00:00Z'),
        },
      ],
    );

    expect(iso(free[0].startsAt)).toBe('2027-03-22T10:00:00Z');
  });
});
