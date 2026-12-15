export type Position = [number, number];

export interface Polygon {
  type: 'Polygon';
  coordinates: Position[][];
}

const MIN_RING_POSITIONS = 4;
const MAX_RING_POSITIONS = 1000;

const isPosition = (value: unknown): value is Position =>
  Array.isArray(value) &&
  value.length === 2 &&
  typeof value[0] === 'number' &&
  typeof value[1] === 'number' &&
  Math.abs(value[0]) <= 180 &&
  Math.abs(value[1]) <= 90;

const isClosedRing = (ring: unknown): ring is Position[] => {
  if (
    !Array.isArray(ring) ||
    ring.length < MIN_RING_POSITIONS ||
    ring.length > MAX_RING_POSITIONS ||
    !ring.every(isPosition)
  ) {
    return false;
  }
  const [firstLon, firstLat] = ring[0];
  const [lastLon, lastLat] = ring[ring.length - 1];
  return firstLon === lastLon && firstLat === lastLat;
};

export const isPolygon = (value: unknown): value is Polygon => {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const { type, coordinates } = value as Record<string, unknown>;
  return (
    type === 'Polygon' &&
    Array.isArray(coordinates) &&
    coordinates.length === 1 &&
    isClosedRing(coordinates[0])
  );
};
