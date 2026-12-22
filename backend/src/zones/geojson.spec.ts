import { isPolygon } from './geojson';

const RING = [
  [-0.4, 43.28],
  [-0.33, 43.28],
  [-0.33, 43.32],
  [-0.4, 43.32],
  [-0.4, 43.28],
];

describe('isPolygon', () => {
  it('accepte un polygone fermé à un seul contour', () => {
    expect(isPolygon({ type: 'Polygon', coordinates: [RING] })).toBe(true);
  });

  it.each([
    ['null', null],
    ['une chaîne', 'Polygon'],
    ['un autre type', { type: 'Point', coordinates: [RING] }],
    ['sans coordonnées', { type: 'Polygon' }],
    ['avec un trou', { type: 'Polygon', coordinates: [RING, RING] }],
    [
      'un contour trop court',
      { type: 'Polygon', coordinates: [RING.slice(0, 3)] },
    ],
    [
      'un contour non fermé',
      { type: 'Polygon', coordinates: [RING.slice(0, 4)] },
    ],
    [
      'une position à 3 valeurs',
      { type: 'Polygon', coordinates: [[[0, 0, 0], ...RING]] },
    ],
    [
      'une longitude hors limites',
      { type: 'Polygon', coordinates: [[[181, 0], ...RING]] },
    ],
    [
      'une latitude hors limites',
      { type: 'Polygon', coordinates: [[[0, 91], ...RING]] },
    ],
    [
      'une valeur non numérique',
      { type: 'Polygon', coordinates: [[['0', 0], ...RING]] },
    ],
    ['NaN', { type: 'Polygon', coordinates: [[[Number.NaN, 0], ...RING]] }],
  ])('refuse %s', (_, value) => {
    expect(isPolygon(value)).toBe(false);
  });
});
