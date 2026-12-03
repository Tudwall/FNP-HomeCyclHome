import { INestApplication } from '@nestjs/common';
import { PrismaService } from 'prisma/prisma.service';
import { App } from 'supertest/types';
import request from 'supertest';
import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from 'src/app.module';
import { configureApp } from 'src/configure-app';
import { SLOT_HOURS, TIMEZONE } from 'src/interventions/slots';

const DOMAIN = '@interventions-e2e.test';
const REF = 'E2E interventions';
const HOUR_MS = 60 * 60 * 1000;

type Slot = { startsAt: string; endsAt: string };

describe('Interventions (e2e)', () => {
  let app: INestApplication;
  let server: App;
  let prisma: PrismaService;

  const email = `email${DOMAIN}`;
  const password = 'password123';

  let mechanicId: number;
  let jobId: number;
  let bikeId: number;
  let addressId: number;

  const ownedByFixture = { bike: { appUser: { email: { endsWith: DOMAIN } } } };

  async function deleteInterventions() {
    await prisma.payment.deleteMany({
      where: { intervention: ownedByFixture },
    });
    await prisma.intervention.deleteMany({ where: ownedByFixture });
  }

  async function cleanUp() {
    await deleteInterventions();
    await prisma.bike.deleteMany({
      where: { appUser: { email: { endsWith: DOMAIN } } },
    });
    await prisma.address.deleteMany({
      where: { appUser: { email: { endsWith: DOMAIN } } },
    });
    await prisma.appUser.deleteMany({ where: { email: { endsWith: DOMAIN } } });
    await prisma.bikeModel.deleteMany({ where: { name: { startsWith: REF } } });
    await prisma.bikeBrand.deleteMany({ where: { name: { startsWith: REF } } });
    await prisma.bikeType.deleteMany({ where: { name: { startsWith: REF } } });
    await prisma.job.deleteMany({ where: { name: { startsWith: REF } } });
  }

  async function fetchSlots(): Promise<Slot[]> {
    const agent = request.agent(server);
    await agent.post('/auth/login').send({ email, password }).expect(200);
    const res = await agent.get('/interventions/slots').expect(200);
    return res.body as Slot[];
  }

  function book(slot: Slot, cancelledOn: Date | null = null) {
    return prisma.intervention.create({
      data: {
        startsAt: new Date(slot.startsAt),
        endsAt: new Date(slot.endsAt),
        cancelledOn,
        jobId,
        mechanicId,
        bikeId,
        addressId,
      },
    });
  }

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();
    server = app.getHttpServer();

    prisma = app.get(PrismaService);
    await cleanUp();

    const signup = await request(server)
      .post('/auth/signup')
      .send({ email, password, firstName: 'A', lastName: 'B' })
      .expect(201);
    const clientId = (signup.body as { id: number }).id;

    mechanicId = (
      await prisma.appUser.create({
        data: {
          email: `mechanic${DOMAIN}`,
          password: 'unused',
          firstName: 'Méca',
          lastName: 'Nicien',
        },
      })
    ).id;

    const typeId = (
      await prisma.bikeType.create({ data: { name: `${REF} type` } })
    ).id;
    const brandId = (
      await prisma.bikeBrand.create({ data: { name: `${REF} brand` } })
    ).id;
    const bikeModelId = (
      await prisma.bikeModel.create({
        data: { name: `${REF} model`, brandId },
      })
    ).id;

    bikeId = (
      await prisma.bike.create({
        data: { bikeModelId, typeId, userId: clientId },
      })
    ).id;
    addressId = (
      await prisma.address.create({
        data: {
          street: 'rue du Test',
          postalCode: '75001',
          locality: 'Paris',
          userId: clientId,
        },
      })
    ).id;
    jobId = (
      await prisma.job.create({
        data: { name: `${REF} job`, price: '50', durationMinutes: 60 },
      })
    ).id;
  });

  afterEach(async () => {
    await deleteInterventions();
  });

  afterAll(async () => {
    await cleanUp();
    await app.close();
  });

  it('GET /interventions/slots sans cookie -> 401', async () => {
    await request(server).get('/interventions/slots').expect(401);
  });

  it("créneaux futurs d'une heure, triés, heure de paris, sans dimanche -> 200", async () => {
    const slots = await fetchSlots();

    expect(slots.length).toBeGreaterThan(0);
    expect(Date.parse(slots[0].startsAt)).toBeGreaterThan(Date.now());

    slots.forEach((slot, i) => {
      const start = Temporal.Instant.from(slot.startsAt);
      const paris = start.toZonedDateTimeISO(TIMEZONE);

      expect(Date.parse(slot.endsAt) - Date.parse(slot.startsAt)).toBe(HOUR_MS);
      expect(paris.dayOfWeek).not.toBe(7);
      expect(SLOT_HOURS).toContain(paris.hour);
      expect(paris.minute).toBe(0);
      if (i > 0) {
        expect(Date.parse(slot.startsAt)).toBeGreaterThan(
          Date.parse(slots[i - 1].startsAt),
        );
      }
    });
  });

  it("un créneau réservé n'est plus disponible mais les précédents et suivant si", async () => {
    const before = await fetchSlots();
    const previous = before[9];
    const target = before[10];
    const next = before[11];

    await book(target);
    const after = await fetchSlots();

    expect(after).not.toContainEqual(target);
    expect(after).toContainEqual(previous);
    expect(after).toContainEqual(next);
  });

  it('une intervention annulée ne bloque pas le créneau', async () => {
    const before = await fetchSlots();
    const target = before[10];

    await book(target, new Date());
    const after = await fetchSlots();

    expect(after).toContainEqual(target);
  });
});
