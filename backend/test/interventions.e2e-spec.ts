import { INestApplication } from '@nestjs/common';
import { PrismaService } from 'prisma/prisma.service';
import { App } from 'supertest/types';
import request from 'supertest';
import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from 'src/app.module';
import { configureApp } from 'src/configure-app';
import { TIMEZONE } from 'src/interventions/slots';
import { MAX_UPCOMING_INTERVENTIONS } from 'src/interventions/interventions.service';

const DOMAIN = '@interventions-e2e.test';
const REF = 'E2E interventions';
const HOUR_MS = 60 * 60 * 1000;
const MECHANIC_ROLE_ID = 2;
const UNKNOWN_ID = 2147483647;
const SLOT_HOURS = [9, 10, 11, 14, 15, 16, 17];
const PERIODS = [1, 2, 3, 4, 5, 6].flatMap((dayOfWeek) => [
  { dayOfWeek, startMinute: 540, endMinute: 720 },
  { dayOfWeek, startMinute: 840, endMinute: 1080 },
]);

type Slot = { startsAt: string; endsAt: string };

type BookOptions = {
  cancelledOn?: Date | null;
  deletedOn?: Date | null;
  bike?: number;
  mechanic?: number;
};

describe('Interventions (e2e)', () => {
  let app: INestApplication;
  let server: App;
  let prisma: PrismaService;

  const email = `email${DOMAIN}`;
  const otherEmail = `other${DOMAIN}`;
  const password = 'password123';

  let mechanicId: number;
  let jobId: number;
  let bikeId: number;
  let otherBikeId: number;
  let addressId: number;
  let otherMechanicId: number;
  let templateId: number;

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
    await prisma.user_role.deleteMany({
      where: { appUser: { email: { endsWith: DOMAIN } } },
    });
    await prisma.appUser.deleteMany({ where: { email: { endsWith: DOMAIN } } });
    await prisma.bikeModel.deleteMany({ where: { name: { startsWith: REF } } });
    await prisma.bikeBrand.deleteMany({ where: { name: { startsWith: REF } } });
    await prisma.bikeType.deleteMany({ where: { name: { startsWith: REF } } });
    await prisma.job.deleteMany({ where: { name: { startsWith: REF } } });
    await prisma.planningTemplate.deleteMany({
      where: { label: { startsWith: REF } },
    });
  }

  async function signup(userEmail: string): Promise<number> {
    const res = await request(server)
      .post('/auth/signup')
      .send({ email: userEmail, password, firstName: 'A', lastName: 'B' })
      .expect(201);
    return (res.body as { id: number }).id;
  }

  async function loggedAgent(userEmail = email) {
    const agent = request.agent(server);
    await agent
      .post('/auth/login')
      .send({ email: userEmail, password })
      .expect(200);
    return agent;
  }

  async function createMechanic(
    prefix: string,
    planningTemplateId: number | null,
  ) {
    const { id } = await prisma.appUser.create({
      data: {
        email: `${prefix}${DOMAIN}`,
        password: 'unused',
        firstName: 'Méca',
        lastName: 'Nicien',
        planningTemplateId,
      },
    });
    await prisma.user_role.create({
      data: { userId: id, roleId: MECHANIC_ROLE_ID },
    });
    return id;
  }

  async function fetchSlots(): Promise<Slot[]> {
    const agent = await loggedAgent();
    const res = await agent.get('/interventions/slots').expect(200);
    return res.body as Slot[];
  }

  function book(
    slot: Slot,
    {
      cancelledOn = null,
      deletedOn = null,
      bike = bikeId,
      mechanic = mechanicId,
    }: BookOptions = {},
  ) {
    return prisma.intervention.create({
      data: {
        startsAt: new Date(slot.startsAt),
        endsAt: new Date(slot.endsAt),
        cancelledOn,
        deletedOn,
        jobId,
        mechanicId: mechanic,
        bikeId: bike,
        addressId,
        status: cancelledOn ? 'cancelled' : 'pending',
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

    const clientId = await signup(email);
    const otherId = await signup(otherEmail);

    await prisma.role.upsert({
      where: { id: MECHANIC_ROLE_ID },
      update: {},
      create: { id: MECHANIC_ROLE_ID, label: 'mechanic' },
    });
    templateId = (
      await prisma.planningTemplate.create({
        data: {
          label: `${REF} planning`,
          periods: { createMany: { data: PERIODS } },
        },
      })
    ).id;
    mechanicId = await createMechanic('mechanic', templateId);
    otherMechanicId = await createMechanic('other-mechanic', null);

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

    otherBikeId = (
      await prisma.bike.create({
        data: { bikeModelId, typeId, userId: otherId },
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

  it("un créneau réservé n'est plus disponible, ses voisins le restent", async () => {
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

    await book(target, { cancelledOn: new Date() });
    const after = await fetchSlots();

    expect(after).toContainEqual(target);
  });

  it('une intervention à cheval bloque les deux créneaux qu’elle chevauche', async () => {
    const before = await fetchSlots();
    const i = before.findIndex(
      (slot, j) => before[j + 1]?.startsAt === slot.endsAt,
    );
    const [target, next] = [before[i], before[i + 1]];
    const startsAt = Temporal.Instant.from(target.startsAt).add({
      minutes: 30,
    });

    await book({
      startsAt: startsAt.toString(),
      endsAt: startsAt.add({ hours: 1 }).toString(),
    });
    const after = await fetchSlots();

    expect(after).not.toContainEqual(target);
    expect(after).not.toContainEqual(next);
  });

  describe('plusieurs mécaniciens', () => {
    afterEach(async () => {
      await prisma.appUser.update({
        where: { id: otherMechanicId },
        data: { planningTemplateId: null },
      });
    });

    it("un créneau pris chez l'un reste proposé, la réservation va à l'autre", async () => {
      await prisma.appUser.update({
        where: { id: otherMechanicId },
        data: { planningTemplateId: templateId },
      });
      const target = (await fetchSlots())[10];
      await book(target);

      expect(await fetchSlots()).toContainEqual(target);

      const agent = await loggedAgent();
      const res = await agent
        .post('/interventions')
        .send({ bikeId, jobId, startsAt: target.startsAt })
        .expect(201);
      const created = await prisma.intervention.findUniqueOrThrow({
        where: { id: (res.body as { id: number }).id },
      });

      expect(created.mechanicId).toBe(otherMechanicId);
      expect(await fetchSlots()).not.toContainEqual(target);
    });
  });

  describe('POST /interventions', () => {
    it('sans cookie -> 401', async () => {
      await request(server).post('/interventions').send({}).expect(401);
    });

    it('201 -> intervention en attente, payment créé et créneau retiré', async () => {
      const target = (await fetchSlots())[10];
      const agent = await loggedAgent();

      const res = await agent
        .post('/interventions')
        .send({ bikeId, jobId, startsAt: target.startsAt })
        .expect(201);
      const body = res.body as {
        id: number;
        status: string;
        startsAt: string;
        endsAt: string;
      };

      expect(body).toMatchObject({
        status: 'pending',
        startsAt: target.startsAt,
        endsAt: target.endsAt,
      });
      const payment = await prisma.payment.findFirstOrThrow({
        where: { interventionId: body.id },
      });
      expect(payment.status).toBe('awaiting');
      expect(payment.type).toBeNull();
      expect(payment.amount.toFixed(2)).toBe('50.00');
      expect(await fetchSlots()).not.toContainEqual(target);
    });

    it('même créneau réservé deux fois -> 409', async () => {
      const target = (await fetchSlots())[10];
      const agent = await loggedAgent();
      const body = { bikeId, jobId, startsAt: target.startsAt };

      await agent.post('/interventions').send(body).expect(201);
      await agent.post('/interventions').send(body).expect(409);
    });

    it('créneau hors grille -> 400', async () => {
      const target = (await fetchSlots())[10];
      const startsAt = Temporal.Instant.from(target.startsAt)
        .add({ minutes: 30 })
        .toString();
      const agent = await loggedAgent();

      await agent
        .post('/interventions')
        .send({ bikeId, jobId, startsAt })
        .expect(400);
    });

    it("vélo d'un autre utilisateur -> 404", async () => {
      const target = (await fetchSlots())[10];
      const agent = await loggedAgent();

      await agent
        .post('/interventions')
        .send({ bikeId: otherBikeId, jobId, startsAt: target.startsAt })
        .expect(404);
    });

    it('prestation inexistante -> 404', async () => {
      const target = (await fetchSlots())[10];
      const agent = await loggedAgent();

      await agent
        .post('/interventions')
        .send({ bikeId, jobId: UNKNOWN_ID, startsAt: target.startsAt })
        .expect(404);
    });

    it('utilisateur sans adresse active -> 422', async () => {
      const target = (await fetchSlots())[10];
      const agent = await loggedAgent(otherEmail);

      await agent
        .post('/interventions')
        .send({ bikeId: otherBikeId, jobId, startsAt: target.startsAt })
        .expect(422);
    });
  });

  it('limite de réservations à venir atteinte -> 403', async () => {
    const slots = await fetchSlots();
    for (let i = 0; i < MAX_UPCOMING_INTERVENTIONS; i++) {
      await book(slots[10 + i]);
    }
    const agent = await loggedAgent();

    await agent
      .post('/interventions')
      .send({ bikeId, jobId, startsAt: slots[20].startsAt })
      .expect(403);
  });

  it('les interventions annulées ne comptent pas dans la limite', async () => {
    const slots = await fetchSlots();
    for (let i = 0; i < MAX_UPCOMING_INTERVENTIONS; i++) {
      await book(slots[10 + i], { cancelledOn: new Date() });
    }
    const agent = await loggedAgent();

    await agent
      .post('/interventions')
      .send({ bikeId, jobId, startsAt: slots[20].startsAt })
      .expect(201);
  });

  describe('GET /interventions', () => {
    it('sans cookie -> 401', async () => {
      await request(server).get('/interventions').expect(401);
    });

    it('ne renvoie que les interventions du client, de la plus récente à la plus ancienne', async () => {
      const slots = await fetchSlots();
      const earlier = await book(slots[10]);
      const later = await book(slots[11]);
      await book(slots[12], { bike: otherBikeId });
      const agent = await loggedAgent();

      const res = await agent.get('/interventions').expect(200);
      const ids = (res.body as { id: number }[]).map((i) => i.id);

      expect(ids).toEqual([later.id, earlier.id]);
    });

    it('garde les annulées, exclut les supprimées', async () => {
      const slots = await fetchSlots();
      const cancelled = await book(slots[10], { cancelledOn: new Date() });
      await book(slots[11], { deletedOn: new Date() });
      const agent = await loggedAgent();

      const res = await agent.get('/interventions').expect(200);
      const ids = (res.body as { id: number }[]).map((i) => i.id);

      expect(ids).toEqual([cancelled.id]);
    });

    it('une réservation créée apparaît avec sa prestation, son vélo et son paiement', async () => {
      const target = (await fetchSlots())[10];
      const agent = await loggedAgent();
      await agent
        .post('/interventions')
        .send({ bikeId, jobId, startsAt: target.startsAt })
        .expect(201);

      const res = await agent.get('/interventions').expect(200);
      const [intervention] = res.body as {
        startsAt: string;
        endsAt: string;
      }[];

      expect(intervention).toMatchObject({
        status: 'pending',
        job: { name: `${REF} job` },
        bike: {
          id: bikeId,
          bikeModel: {
            name: `${REF} model`,
            bikeBrand: { name: `${REF} brand` },
          },
        },
        payment: [{ amount: '50', status: 'awaiting' }],
      });
      expect(Date.parse(intervention.startsAt)).toBe(
        Date.parse(target.startsAt),
      );
      expect(Date.parse(intervention.endsAt)).toBe(Date.parse(target.endsAt));
    });
  });

  describe('POST /interventions/:id/cancel', () => {
    it('sans cookie -> 401', async () => {
      await request(server).post('/interventions/1/cancel').expect(401);
    });

    it('204 -> annulée, le créneau redevient disponible', async () => {
      const target = (await fetchSlots())[10];
      const intervention = await book(target);
      const agent = await loggedAgent();

      await agent.post(`/interventions/${intervention.id}/cancel`).expect(204);

      const cancelled = await prisma.intervention.findUniqueOrThrow({
        where: { id: intervention.id },
      });
      expect(cancelled.status).toBe('cancelled');
      expect(cancelled.cancelledOn).not.toBeNull();
      expect(await fetchSlots()).toContainEqual(target);
    });

    it('déjà annulée -> 409', async () => {
      const target = (await fetchSlots())[10];
      const intervention = await book(target, { cancelledOn: new Date() });
      const agent = await loggedAgent();

      await agent.post(`/interventions/${intervention.id}/cancel`).expect(409);
    });

    it('moins de 60 minutes avant le début -> 409', async () => {
      const startsAt = new Date(Date.now() + 30 * 60 * 1000);
      const intervention = await book({
        startsAt: startsAt.toISOString(),
        endsAt: new Date(startsAt.getTime() + HOUR_MS).toISOString(),
      });
      const agent = await loggedAgent();

      await agent.post(`/interventions/${intervention.id}/cancel`).expect(409);
    });

    it("intervention d'un autre user -> 404 et pas annulée", async () => {
      const target = (await fetchSlots())[10];
      const intervention = await book(target, { bike: otherBikeId });
      const agent = await loggedAgent();

      await agent.post(`/interventions/${intervention.id}/cancel`).expect(404);
      const untouched = await prisma.intervention.findUniqueOrThrow({
        where: { id: intervention.id },
      });
      expect(untouched.status).toBe('pending');
    });

    it('intervention inexistante -> 404', async () => {
      const agent = await loggedAgent();

      await agent.post(`/interventions/${UNKNOWN_ID}/cancel`).expect(404);
    });

    it('id non numérique -> 400', async () => {
      const agent = await loggedAgent();

      await agent.post('/interventions/abc/cancel').expect(400);
    });
  });
});
