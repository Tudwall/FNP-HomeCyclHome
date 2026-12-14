import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { PrismaService } from 'prisma/prisma.service';
import { AppModule } from 'src/app.module';
import { configureApp } from 'src/configure-app';
import { Role } from 'src/auth/roles';

const DOMAIN = '@plannings-e2e.test';
const REF = 'E2E plannings';
const ADMIN_ROLE_ID = 1;
const MECHANIC_ROLE_ID = 2;
const UNKNOWN_ID = 2147483647;
const MORNING = { dayOfWeek: 1, startMinute: 540, endMinute: 720 };
const AFTERNOON = { dayOfWeek: 1, startMinute: 840, endMinute: 1080 };

describe('Plannings (e2e)', () => {
  let app: INestApplication;
  let server: App;
  let prisma: PrismaService;
  let clientId: number;
  let mechanicId: number;

  const clientEmail = `client${DOMAIN}`;
  const adminEmail = `admin${DOMAIN}`;
  const password = 'password123';

  async function deleteTemplates() {
    await prisma.planningTemplate.deleteMany({
      where: { label: { startsWith: REF } },
    });
  }

  async function cleanUp() {
    await deleteTemplates();
    await prisma.user_role.deleteMany({
      where: { appUser: { email: { endsWith: DOMAIN } } },
    });
    await prisma.appUser.deleteMany({ where: { email: { endsWith: DOMAIN } } });
  }

  async function signup(email: string): Promise<number> {
    const res = await request(server)
      .post('/auth/signup')
      .send({ email, password, firstName: 'A', lastName: 'B' })
      .expect(201);
    return (res.body as { id: number }).id;
  }

  async function loggedAgent(email: string) {
    const agent = request.agent(server);
    await agent.post('/auth/login').send({ email, password }).expect(200);
    return agent;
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

    clientId = await signup(clientEmail);
    const adminId = await signup(adminEmail);
    await prisma.role.upsert({
      where: { id: ADMIN_ROLE_ID },
      update: {},
      create: { id: ADMIN_ROLE_ID, label: Role.Admin },
    });
    await prisma.user_role.create({
      data: { userId: adminId, roleId: ADMIN_ROLE_ID },
    });

    mechanicId = await signup(`mechanic${DOMAIN}`);
    await prisma.role.upsert({
      where: { id: MECHANIC_ROLE_ID },
      update: {},
      create: { id: MECHANIC_ROLE_ID, label: Role.Mechanic },
    });
    await prisma.user_role.create({
      data: { userId: mechanicId, roleId: MECHANIC_ROLE_ID },
    });
  });

  afterEach(async () => {
    await deleteTemplates();
  });

  afterAll(async () => {
    await cleanUp();
    await app.close();
  });

  describe("contrôle d'accès", () => {
    it('sans cookie -> 401', async () => {
      await request(server).get('/planning-templates').expect(401);
    });

    it('client sans rôle admin -> 403', async () => {
      const agent = await loggedAgent(clientEmail);

      await agent.get('/planning-templates').expect(403);
    });

    it('GET /auth/me expose le rôle admin', async () => {
      const agent = await loggedAgent(adminEmail);

      const res = await agent.get('/auth/me').expect(200);

      expect((res.body as { roles: string[] }).roles).toEqual([Role.Admin]);
    });
  });

  describe('POST /planning-templates', () => {
    it('crée un modèle et renvoie ses plages triées', async () => {
      const agent = await loggedAgent(adminEmail);

      const res = await agent
        .post('/planning-templates')
        .send({ label: `${REF} semaine`, periods: [AFTERNOON, MORNING] })
        .expect(201);

      expect(res.body).toEqual({
        id: expect.any(Number),
        label: `${REF} semaine`,
        periods: [MORNING, AFTERNOON],
      });
    });

    it('plages qui se chevauchent -> 400', async () => {
      const agent = await loggedAgent(adminEmail);

      await agent
        .post('/planning-templates')
        .send({
          label: `${REF} chevauchement`,
          periods: [MORNING, { ...MORNING, startMinute: 600 }],
        })
        .expect(400);
    });

    it('jour invalide -> 400', async () => {
      const agent = await loggedAgent(adminEmail);

      await agent
        .post('/planning-templates')
        .send({ label: `${REF} jour`, periods: [{ ...MORNING, dayOfWeek: 8 }] })
        .expect(400);
    });

    it('libellé déjà pris -> 409', async () => {
      const agent = await loggedAgent(adminEmail);
      const body = { label: `${REF} doublon`, periods: [MORNING] };

      await agent.post('/planning-templates').send(body).expect(201);
      await agent.post('/planning-templates').send(body).expect(409);
    });
  });

  describe('GET /planning-templates', () => {
    it('liste les modèles avec leurs plages', async () => {
      const agent = await loggedAgent(adminEmail);
      await agent
        .post('/planning-templates')
        .send({ label: `${REF} liste`, periods: [MORNING] })
        .expect(201);

      const res = await agent.get('/planning-templates').expect(200);

      expect(res.body).toContainEqual({
        id: expect.any(Number),
        label: `${REF} liste`,
        periods: [MORNING],
      });
    });
  });

  describe('PUT /planning-templates/:id', () => {
    it('remplace le libellé et toutes les plages', async () => {
      const agent = await loggedAgent(adminEmail);
      const created = await agent
        .post('/planning-templates')
        .send({ label: `${REF} avant`, periods: [MORNING, AFTERNOON] })
        .expect(201);
      const { id } = created.body as { id: number };

      const res = await agent
        .put(`/planning-templates/${id}`)
        .send({ label: `${REF} après`, periods: [AFTERNOON] })
        .expect(200);

      expect(res.body).toEqual({
        id,
        label: `${REF} après`,
        periods: [AFTERNOON],
      });
      expect(
        await prisma.planningPeriod.count({ where: { templateId: id } }),
      ).toBe(1);
    });

    it('modèle inexistant -> 404', async () => {
      const agent = await loggedAgent(adminEmail);

      await agent
        .put(`/planning-templates/${UNKNOWN_ID}`)
        .send({ label: `${REF} fantôme`, periods: [MORNING] })
        .expect(404);
    });

    it('id non numérique -> 400', async () => {
      const agent = await loggedAgent(adminEmail);

      await agent
        .put('/planning-templates/abc')
        .send({ label: `${REF} abc`, periods: [MORNING] })
        .expect(400);
    });
  });

  describe('mécaniciens', () => {
    it('client -> 403 sur la liste', async () => {
      const agent = await loggedAgent(clientEmail);

      await agent.get('/mechanics').expect(403);
    });

    it('affecte puis retire un modèle, visible dans la liste', async () => {
      const agent = await loggedAgent(adminEmail);
      const created = await agent
        .post('/planning-templates')
        .send({ label: `${REF} méca`, periods: [MORNING] })
        .expect(201);
      const { id: templateId } = created.body as { id: number };

      await agent
        .put(`/mechanics/${mechanicId}/planning-template`)
        .send({ templateId })
        .expect(204);

      const list = await agent.get('/mechanics').expect(200);
      expect(list.body).toContainEqual(
        expect.objectContaining({
          id: mechanicId,
          planningTemplate: { id: templateId, label: `${REF} méca` },
        }),
      );

      await agent
        .put(`/mechanics/${mechanicId}/planning-template`)
        .send({ templateId: null })
        .expect(204);
      const mechanic = await prisma.appUser.findUniqueOrThrow({
        where: { id: mechanicId },
      });
      expect(mechanic.planningTemplateId).toBeNull();
    });

    it("un client n'est pas un mécanicien -> 404", async () => {
      const agent = await loggedAgent(adminEmail);
      const created = await agent
        .post('/planning-templates')
        .send({ label: `${REF} client`, periods: [MORNING] })
        .expect(201);

      await agent
        .put(`/mechanics/${clientId}/planning-template`)
        .send({ templateId: (created.body as { id: number }).id })
        .expect(404);
    });

    it('modèle inexistant -> 400', async () => {
      const agent = await loggedAgent(adminEmail);

      await agent
        .put(`/mechanics/${mechanicId}/planning-template`)
        .send({ templateId: UNKNOWN_ID })
        .expect(400);
    });

    it('corps sans templateId -> 400', async () => {
      const agent = await loggedAgent(adminEmail);

      await agent
        .put(`/mechanics/${mechanicId}/planning-template`)
        .send({})
        .expect(400);
    });
  });
});
