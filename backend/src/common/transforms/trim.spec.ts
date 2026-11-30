import { trim } from './trim';

describe('trim', () => {
  it("retire les espaces autour d'une chaine", () => {
    expect(trim({ value: '   rue   ' })).toBe('rue');
  });

  it('laisse passer une valeur non-chaine telle quelle', () => {
    expect(trim({ value: 42 })).toBe(42);
  });
});
