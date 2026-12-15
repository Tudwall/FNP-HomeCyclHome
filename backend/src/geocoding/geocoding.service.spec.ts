import { Logger, ServiceUnavailableException } from '@nestjs/common';
import { GEOCODING_URL, GeocodingService } from './geocoding.service';

const QUERY = {
  number: '12',
  street: 'Rue Serviez',
  postalCode: '64000',
  locality: 'Pau',
};

const COORDINATES: [number, number] = [-0.3708, 43.2951];

const feature = (score = 0.9, postcode = '64000') => ({
  geometry: { coordinates: COORDINATES },
  properties: { score, postcode },
});

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status });

describe('GeocodingService', () => {
  let service: GeocodingService;
  let fetchSpy: jest.SpyInstance;
  let warnSpy: jest.SpyInstance;

  beforeEach(() => {
    service = new GeocodingService();
    fetchSpy = jest.spyOn(global, 'fetch');
    warnSpy = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("interroge l'API avec l'adresse complète et un seul résultat", async () => {
    fetchSpy.mockResolvedValue(jsonResponse({ features: [feature()] }));

    await service.geocode(QUERY);

    const url = new URL(fetchSpy.mock.calls[0][0] as string);
    expect(`${url.origin}${url.pathname}`).toBe(GEOCODING_URL);
    expect(url.searchParams.get('q')).toBe('12 Rue Serviez 64000 Pau');
    expect(url.searchParams.get('limit')).toBe('1');
  });

  it('omet le numéro quand il est absent', async () => {
    fetchSpy.mockResolvedValue(jsonResponse({ features: [feature()] }));

    await service.geocode({ ...QUERY, number: undefined });

    const url = new URL(fetchSpy.mock.calls[0][0] as string);
    expect(url.searchParams.get('q')).toBe('Rue Serviez 64000 Pau');
  });

  it('renvoie longitude et latitude dans le bon ordre', async () => {
    fetchSpy.mockResolvedValue(jsonResponse({ features: [feature()] }));

    await expect(service.geocode(QUERY)).resolves.toEqual({
      longitude: -0.3708,
      latitude: 43.2951,
    });
  });

  it.each([
    ['aucun résultat', []],
    ['un score trop faible', [feature(0.3)]],
    ['un autre code postal', [feature(0.9, '75001')]],
  ])('renvoie null pour %s', async (_, features) => {
    fetchSpy.mockResolvedValue(jsonResponse({ features }));

    await expect(service.geocode(QUERY)).resolves.toBeNull();
  });

  it("lève 503 quand l'API répond en erreur", async () => {
    fetchSpy.mockResolvedValue(jsonResponse({}, 500));

    await expect(service.geocode(QUERY)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    expect(warnSpy).toHaveBeenCalled();
  });

  it("lève 503 quand l'API est injoignable", async () => {
    fetchSpy.mockRejectedValue(new TypeError('fetch failed'));

    await expect(service.geocode(QUERY)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });
});
