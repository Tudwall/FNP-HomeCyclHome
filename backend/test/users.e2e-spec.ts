import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { configureApp } from 'src/configure-app';
import { PrismaService } from 'prisma/prisma.service';
import { GeocodingService } from 'src/geocoding/geocoding.service';

const PAU = { longitude: -0.3708, latitude: 43.2951 };

describe('Users & Auth (e2e)', () => {
  let app: INestApplication;
  let server: App;
  let prisma: PrismaService;

  const password = 'password123';
  const loginEmail = 'e2e-login@test.fr';
  const otherEmail = 'e2e-other@test.fr';

  let loginId: number;
  let otherId: number;

  async function signup(email: string): Promise<number> {
    const res = await request(server)
      .post('/auth/signup')
      .send({ email, password, firstName: 'A', lastName: 'B' })
      .expect(201);
    return (res.body as { id: number }).id;
  }

  async function agentFor(email: string) {
    const agent = request.agent(server);
    await agent.post('/auth/login').send({ email, password }).expect(200);
    return agent;
  }

  async function locationsOf(userId: number) {
    const rows = await prisma.$queryRaw<{ location: unknown }[]>`
        SELECT location FROM full_address WHERE user_id = ${userId}`;
    return rows.map((row) => row.location);
  }

  async function cleanup() {
    const testUsers = {
      OR: [
        { email: { contains: 'e2e-' } },
        { email: { endsWith: '@invalid' } },
      ],
    };
    await prisma.address.deleteMany({ where: { appUser: testUsers } });
    await prisma.appUser.deleteMany({ where: testUsers });
  }

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(GeocodingService)
      .useValue({ geocode: jest.fn().mockResolvedValue(PAU) })
      .compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();
    server = app.getHttpServer();

    prisma = app.get(PrismaService);
    await cleanup();

    loginId = await signup(loginEmail);
    otherId = await signup(otherEmail);
  });

  afterAll(async () => {
    await cleanup();
    await app.close();
  });

  describe('POST /auth/signup', () => {
    it('201 + renvoie {id, email} sans pwd', async () => {
      const res = await request(server)
        .post('/auth/signup')
        .send({
          email: 'e2e-new@test.fr',
          password,
          firstName: 'A',
          lastName: 'B',
        })
        .expect(201);
      expect(res.body).toEqual({
        id: expect.any(Number),
        email: 'e2e-new@test.fr',
      });
      expect(res.body).not.toHaveProperty('password');
    });

    it('email déjà pris -> 409', async () => {
      await request(server)
        .post('/auth/signup')
        .send({ email: loginEmail, password, firstName: 'A', lastName: 'B' })
        .expect(409);
    });

    it('body invalide -> 400', async () => {
      await request(server)
        .post('/auth/signup')
        .send({ email: 'not-an-email', password: 'short' })
        .expect(400);
    });

    it('prénom vide -> 400', async () => {
      await request(server)
        .post('/auth/signup')
        .send({
          email: 'e2e-empty@test.fr',
          password,
          firstName: '',
          lastName: 'B',
        })
        .expect(400);
    });

    it("nom composé uniquement d'espaces -> 400 (trim)", async () => {
      await request(server)
        .post('/auth/signup')
        .send({
          email: 'e2e-empty@test.fr',
          password,
          firstName: 'A',
          lastName: '    ',
        })
        .expect(400);
    });
  });

  describe('POST /auth/login', () => {
    it('mauvais pwd -> 401', async () => {
      await request(server)
        .post('/auth/login')
        .send({ email: loginEmail, password: 'wrongpass' })
        .expect(401);
    });

    it('OK -> 200 + cookie httpOnly, ni token, ni pwd dans le body', async () => {
      const res = await request(server)
        .post('/auth/login')
        .send({ email: loginEmail, password })
        .expect(200);

      const cookies = res.headers['set-cookie'] as unknown as string[];
      expect(
        cookies.some((c) => /access_token/.test(c) && /HttpOnly/i.test(c)),
      ).toBe(true);
      expect(res.body).not.toHaveProperty('accessToken');
      expect(res.body).not.toHaveProperty('password');
      expect(res.body).toEqual({ id: expect.any(Number), email: loginEmail });
    });
  });

  describe('GET /auth/me', () => {
    it('sans cookie -> 401', async () => {
      await request(server).get('/auth/me').expect(401);
    });

    it('avec cookie -> 200 sans password', async () => {
      const agent = await agentFor(loginEmail);
      const res = await agent.get('/auth/me').expect(200);
      expect(res.body).toMatchObject({
        id: loginId,
        email: loginEmail,
        roles: [],
      });
      expect(res.body).not.toHaveProperty('password');
    });
  });

  describe("GET /users (annuaire retiré tant qu'il n'y a pas de RBAC)", () => {
    it("la route n'existe plus -> 404", async () => {
      const agent = await agentFor(loginEmail);
      await agent.get('/users').expect(404);
    });
  });

  describe('GET /users/:id', () => {
    it('sans cookie -> 401', async () => {
      await request(server).get(`/users/${loginId}`).expect(401);
    });

    it('son propre compte -> 200 sans password', async () => {
      const agent = await agentFor(loginEmail);
      const res = await agent.get(`/users/${loginId}`).expect(200);
      expect(res.body).not.toHaveProperty('password');
    });

    it("le compte d'autrui -> 403", async () => {
      const agent = await agentFor(loginEmail);
      await agent.get(`/users/${otherId}`).expect(403);
    });

    it('id non numérique -> 400 (ParseIntPipe)', async () => {
      const agent = await agentFor(loginEmail);
      await agent.get('/users/abc').expect(400);
    });
  });

  describe("PATCH sur le compte d'autrui", () => {
    it('PATCH -> 403', async () => {
      const agent = await agentFor(loginEmail);
      await agent
        .patch(`/users/${otherId}`)
        .send({ firstName: 'Pirate' })
        .expect(403);
    });

    it("DELETE /users/:id n'existe plus -> 404", async () => {
      const email = 'e2e-old-delete@test.fr';
      const id = await signup(email);
      const agent = await agentFor(email);
      await agent.delete(`/users/${id}`).expect(404);
    });
  });

  describe('PATCH /auth/password', () => {
    const pwdEmail = 'e2e-pwd@test.fr';
    const newPassword = 'newpassword456';

    beforeAll(async () => {
      await signup(pwdEmail);
    });

    it('sans cookie -> 401', async () => {
      await request(server)
        .patch('/auth/password')
        .send({ currentPassword: password, newPassword })
        .expect(401);
    });

    it('mot de passe actuel faux -> 403 et le mot de passe reste inchangé', async () => {
      const agent = await agentFor(pwdEmail);
      await agent
        .patch('/auth/password')
        .send({ currentPassword: 'wrongpwd', newPassword })
        .expect(403);

      await request(server)
        .post('/auth/login')
        .send({ email: pwdEmail, password })
        .expect(200);
    });

    it('nouveau mot de passe trop court -> 400', async () => {
      const agent = await agentFor(pwdEmail);
      await agent
        .patch('/auth/password')
        .send({ currentPassword: password, newPassword: 'short' })
        .expect(400);
    });

    it("OK -> 204, l'ancien mot de passe ne marche plus, le nouveau oui", async () => {
      const email = 'e2e-pwd-ok@test.fr';
      await signup(email);
      const agent = await agentFor(email);

      await agent
        .patch('/auth/password')
        .send({ currentPassword: password, newPassword })
        .expect(204);

      await request(server)
        .post('/auth/login')
        .send({ email, password })
        .expect(401);
      await request(server)
        .post('/auth/login')
        .send({ email, password: newPassword })
        .expect(200);
    });
  });

  describe('DELETE /auth/account', () => {
    it('sans cookie -> 401', async () => {
      await request(server)
        .delete('/auth/account')
        .send({ password })
        .expect(401);
    });

    it('mauvais mot de passe -> 403 et le compte existe toujours', async () => {
      const email = 'e2e-del-ko@test.fr';
      await signup(email);
      const agent = await agentFor(email);

      await agent
        .delete('/auth/account')
        .send({ password: 'wrongpwd' })
        .expect(403);

      await request(server)
        .post('/auth/login')
        .send({ email, password })
        .expect(200);
    });

    it('OK -> 204, plus de connexion, session invalide, re-suppression 403', async () => {
      const email = 'e2e-del-ok@test.fr';
      const id = await signup(email);
      const agent = await agentFor(email);

      await agent
        .put('/address')
        .send({
          street: 'rue des Lilas',
          postalCode: '35000',
          locality: 'Rennes',
        })
        .expect(200);

      expect(await locationsOf(id)).toEqual([expect.anything()]);

      await agent.delete('/auth/account').send({ password }).expect(204);

      const addresses = await prisma.address.findMany({
        where: { userId: id },
      });
      expect(addresses).toHaveLength(1);
      expect(addresses[0]).toMatchObject({
        street: 'Adresse supprimée',
        number: null,
        postalCode: '35000',
        deletedOn: expect.any(Date),
      });

      expect(await locationsOf(id)).toEqual([null]);

      await agent.get('/bikes').expect(401);

      await request(server)
        .post('/auth/login')
        .send({ email, password })
        .expect(401);
      await agent.get('/auth/me').expect(401);
      await agent.delete('/auth/account').send({ password }).expect(401);

      const old = await prisma.appUser.findFirst({
        where: { email: `deleted-${id}@invalid` },
      });
      expect(old).toMatchObject({
        firstName: 'Utilisateur',
        deletedOn: expect.any(Date),
      });

      await request(server)
        .post('/auth/signup')
        .send({ email, password, firstName: 'A', lastName: 'B' })
        .expect(201);
    });
  });

  describe('Cycle sur son propre compte (soft-delete)', () => {
    it('PATCH ok -> champs interdits 400 -> suppression -> PATCH 401', async () => {
      const email = 'e2e-cycle@test.fr';
      const id = await signup(email);
      const agent = await agentFor(email);

      await agent
        .patch(`/users/${id}`)
        .send({ firstName: 'Updated' })
        .expect(200);

      await agent
        .patch(`/users/${id}`)
        .send({ password: 'newpassword' })
        .expect(400);

      await agent
        .patch(`/users/${id}`)
        .send({ email: 'e2e-hijack@test.com' })
        .expect(400);

      await agent.delete('/auth/account').send({ password }).expect(204);
      await agent.patch(`/users/${id}`).send({ firstName: 'X' }).expect(401);
    });

    it('PATCH prénom vide -> 400 et le prénom reste inchangé', async () => {
      const agent = await agentFor(loginEmail);

      await agent
        .patch(`/users/${loginId}`)
        .send({ firstName: '' })
        .expect(400);

      const me = await agent.get('/auth/me').expect(200);
      expect(me.body).toMatchObject({ firstName: 'A' });
    });
  });
});
