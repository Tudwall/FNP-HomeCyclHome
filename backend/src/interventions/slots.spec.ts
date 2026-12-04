import { buildDaySlots, buildSlots } from './slots';

const iso = (instant: Temporal.Instant) => instant.toString();
const startsOf = (now: string) =>
  buildSlots(Temporal.Instant.from(now)).map((s) => iso(s.startsAt));

describe('buildDaySlots', () => {
  it('retourne pas de slots le dimance', () => {
    expect(buildDaySlots(Temporal.PlainDate.from('2027-03-28'))).toEqual([]);
  });

  it("retourne 7 slots d'une heure en heure de Paris le samedi", () => {
    const slots = buildDaySlots(Temporal.PlainDate.from('2027-03-27'));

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

  it("change l'heure UTC après passage à l'heure d'été", () => {
    const [first] = buildDaySlots(Temporal.PlainDate.from('2027-03-29'));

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

  it("couvre 30 jours à partir d'aujourd'hui sans les dimanches", () => {
    const starts = startsOf('2027-03-22T07:00:00Z');

    expect(starts).toHaveLength(182);
    expect(starts.at(-1)).toBe('2027-04-20T15:00:00Z');
  });

  it("calcule aujourd'hui en heure de paris et pas en UTC", () => {
    expect(startsOf('2027-03-22T23:30:00Z').at(-1)).toBe(
      '2027-04-21T15:00:00Z',
    );
  });
});
