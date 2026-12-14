import { arePeriodsValid } from './periods';

const p = (dayOfWeek: number, startMinute: number, endMinute: number) => ({
  dayOfWeek,
  startMinute,
  endMinute,
});

describe('arePeriodsValid', () => {
  it('accepte des plages disjointes, même dans le désordre', () => {
    expect(arePeriodsValid([p(1, 840, 1080), p(1, 540, 720)])).toBe(true);
  });

  it('accepte deux plages qui se touchent', () => {
    expect(arePeriodsValid([p(1, 540, 720), p(1, 720, 840)])).toBe(true);
  });

  it('accepte les mêmes horaires sur des jours différents', () => {
    expect(arePeriodsValid([p(1, 540, 720), p(2, 540, 720)])).toBe(true);
  });

  it('refuse deux plages qui se chevauchent le même jour', () => {
    expect(arePeriodsValid([p(1, 540, 720), p(1, 700, 840)])).toBe(false);
  });

  it('refuse une plage dont la fin précède le début', () => {
    expect(arePeriodsValid([p(1, 720, 540)])).toBe(false);
  });
});
