import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';

export const GEOCODING_URL = 'https://data.geopf.fr/geocodage/search';
const MIN_SCORE = 0.5;
const TIMEOUT_MS = 5000;

export interface GeocodingQuery {
  number?: string;
  street: string;
  postalCode: string;
  locality: string;
}

export interface Coordinates {
  longitude: number;
  latitude: number;
}

interface GeocodingResponse {
  features: {
    geometry: { coordinates: [number, number] };
    properties: { score: number; postcode: string };
  }[];
}

@Injectable()
export class GeocodingService {
  private readonly logger = new Logger(GeocodingService.name);

  async geocode(query: GeocodingQuery): Promise<Coordinates | null> {
    const q = [query.number, query.street, query.postalCode, query.locality]
      .filter(Boolean)
      .join(' ');
    const params = new URLSearchParams({ q, limit: '1' });
    const url = `${GEOCODING_URL}?${params.toString()}`;

    let body: GeocodingResponse;
    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      body = (await response.json()) as GeocodingResponse;
    } catch (error) {
      this.logger.warn(`Géocodage impossible : ${String(error)}`);
      throw new ServiceUnavailableException(
        'Service de géolocalisation indisponible',
      );
    }

    const [match] = body.features;
    if (
      !match ||
      match.properties.score < MIN_SCORE ||
      match.properties.postcode !== query.postalCode
    ) {
      return null;
    }
    const [longitude, latitude] = match.geometry.coordinates;
    return { longitude, latitude };
  }
}
