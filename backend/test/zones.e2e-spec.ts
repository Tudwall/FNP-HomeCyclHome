import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { PrismaService } from 'prisma/prisma.service';
import { AppModule } from 'src/app.module';
import { configureApp } from 'src/configure-app';

const DOMAIN = '@zones-e2e.test';
const REF = 'E2E zones';
const ADMIN_ROLE_ID = 1;
const UNKNOWN_ID = 2147483647;
const MECHANIC_ROLE_ID = 2;

const ring = (west: number, south: number, east: number, north: number) => [
  [west, south],
  [east, south],
  [east, north],
  [west, north],
  [west, south],
];

const PAU = { type: 'Polygon', coordinates: [ring(-0.4, 43.28, -0.33, 43.32)] };
const LESCAR = {
  type: 'Polygon',
  coordinates: [ring(-0.45, 43.31, -0.41, 43.34)],
};
const BOWTIE = {
  type: 'Polygon',
  coordinates: [
    [
      [-0.4, 43.28],
      [-0.33, 43.32],
      [-0.33, 43.28],
      [-0.4, 43.32],
      [-0.4, 43.28],
    ],
  ],
};

describe('Zones (e2e)', () => {
  let app: INestApplication;
  let server: App;
  let prisma: PrismaService;

  const clientEmail = `client${DOMAIN}`;
  const adminEmail = `admin${DOMAIN}`;
  const password = 'password123';
  let mechanicId: number;

  async function deleteZones() {
    await prisma.zone.deleteMany({ where: { label: { startsWith: REF } } });
  }

  async function cleanUp() {
    await deleteZones();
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

  async function createZone(label: string, boundary = PAU) {
    const agent = await loggedAgent(adminEmail);
    const res = await agent
      .post('/zones')
      .send({ label, boundary })
      .expect(201);
    return res.body as { id: number; label: string; boundary: unknown };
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

    await signup(clientEmail);
    const adminId = await signup(adminEmail);
    await prisma.user_role.create({
      data: { userId: adminId, roleId: ADMIN_ROLE_ID },
    });
    mechanicId = await signup(`mechanic${DOMAIN}`);
    await prisma.user_role.create({
      data: { userId: mechanicId, roleId: MECHANIC_ROLE_ID },
    });
  });

  afterEach(async () => {
    await deleteZones();
  });

  afterAll(async () => {
    await cleanUp();
    await app.close();
  });

  describe("contrôle d'accès", () => {
    it('sans cookie -> 401', async () => {
      await request(server).get('/zones').expect(401);
    });

    it('client sans rôle admin -> 403', async () => {
      const agent = await loggedAgent(clientEmail);

      await agent.get('/zones').expect(403);
    });
  });

  describe('POST /zones', () => {
    it('crée une zone et renvoie son contour en GeoJSON', async () => {
      const zone = await createZone(`${REF} Pau`);

      expect(zone).toEqual({
        id: expect.any(Number),
        label: `${REF} Pau`,
        boundary: PAU,
      });
    });

    it('contour non fermé -> 400', async () => {
      const agent = await loggedAgent(adminEmail);

      await agent
        .post('/zones')
        .send({
          label: `${REF} ouverte`,
          boundary: {
            type: 'Polygon',
            coordinates: [PAU.coordinates[0].slice(0, 4)],
          },
        })
        .expect(400);
    });

    it('contour qui se croise -> 400', async () => {
      const agent = await loggedAgent(adminEmail);

      await agent
        .post('/zones')
        .send({ label: `${REF} papillon`, boundary: BOWTIE })
        .expect(400);
    });

    it('nom déjà pris -> 409', async () => {
      await createZone(`${REF} Pau`);
      const agent = await loggedAgent(adminEmail);

      await agent
        .post('/zones')
        .send({ label: `${REF} Pau`, boundary: LESCAR })
        .expect(409);
    });
  });

  it('GET /zones liste les zones triées par nom', async () => {
    await createZone(`${REF} Pau`);
    await createZone(`${REF} Lescar`, LESCAR);
    const agent = await loggedAgent(adminEmail);

    const res = await agent.get('/zones').expect(200);

    const labels = (res.body as { label: string }[])
      .map((zone) => zone.label)
      .filter((label) => label.startsWith(REF));
    expect(labels).toEqual([`${REF} Lescar`, `${REF} Pau`]);
  });

  describe('PUT /zones/:id', () => {
    it('remplace le nom et le contour, et date la modification', async () => {
      const { id } = await createZone(`${REF} Pau`);
      const agent = await loggedAgent(adminEmail);

      const res = await agent
        .put(`/zones/${id}`)
        .send({ label: `${REF} Lescar`, boundary: LESCAR })
        .expect(200);

      expect(res.body).toEqual({
        id,
        label: `${REF} Lescar`,
        boundary: LESCAR,
      });
      const stored = await prisma.zone.findUnique({
        where: { id },
        select: { updatedOn: true },
      });
      expect(stored?.updatedOn).toBeInstanceOf(Date);
    });

    it('garder son propre nom est accepté', async () => {
      const { id } = await createZone(`${REF} Pau`);
      const agent = await loggedAgent(adminEmail);

      await agent
        .put(`/zones/${id}`)
        .send({ label: `${REF} Pau`, boundary: LESCAR })
        .expect(200);
    });

    it("prendre le nom d'une autre zone -> 409", async () => {
      await createZone(`${REF} Pau`);
      const { id } = await createZone(`${REF} Lescar`, LESCAR);
      const agent = await loggedAgent(adminEmail);

      await agent
        .put(`/zones/${id}`)
        .send({ label: `${REF} Pau`, boundary: LESCAR })
        .expect(409);
    });

    it('zone inexistante -> 404', async () => {
      const agent = await loggedAgent(adminEmail);

      await agent
        .put(`/zones/${UNKNOWN_ID}`)
        .send({ label: `${REF} fantôme`, boundary: PAU })
        .expect(404);
    });
  });

  describe('DELETE /zones/:id', () => {
    it('supprime la zone -> 204', async () => {
      const { id } = await createZone(`${REF} Pau`);
      const agent = await loggedAgent(adminEmail);

      await agent.delete(`/zones/${id}`).expect(204);

      await expect(
        prisma.zone.findUnique({ where: { id } }),
      ).resolves.toBeNull();
    });

    it('zone inexistante -> 404', async () => {
      const agent = await loggedAgent(adminEmail);

      await agent.delete(`/zones/${UNKNOWN_ID}`).expect(404);
    });

    it('id non numérique -> 400', async () => {
      const agent = await loggedAgent(adminEmail);

      await agent.delete('/zones/abc').expect(400);
    });
  });

  describe('affectation aux techniciens', () => {
    afterEach(async () => {
      await prisma.appUser.update({
        where: { id: mechanicId },
        data: { zoneId: null },
      });
    });

    it('affecte puis retire une zone, visible dans la liste des techniciens', async () => {
      const { id } = await createZone(`${REF} Pau`);
      const agent = await loggedAgent(adminEmail);

      await agent
        .put(`/mechanics/${mechanicId}/zone`)
        .send({ zoneId: id })
        .expect(204);
      const list = await agent.get('/mechanics').expect(200);
      expect(list.body).toContainEqual(
        expect.objectContaining({
          id: mechanicId,
          zone: { id, label: `${REF} Pau` },
        }),
      );

      await agent
        .put(`/mechanics/${mechanicId}/zone`)
        .send({ zoneId: null })
        .expect(204);
      const mechanic = await prisma.appUser.findUniqueOrThrow({
        where: { id: mechanicId },
        select: { zoneId: true },
      });
      expect(mechanic.zoneId).toBeNull();
    });

    it('zone inexistante -> 400', async () => {
      const agent = await loggedAgent(adminEmail);

      await agent
        .put(`/mechanics/${mechanicId}/zone`)
        .send({ zoneId: UNKNOWN_ID })
        .expect(400);
    });
    it('refuse de supprimer une zone affectée, avec un message explicite', async () => {
      const { id } = await createZone(`${REF} Pau`);
      const agent = await loggedAgent(adminEmail);
      await agent
        .put(`/mechanics/${mechanicId}/zone`)
        .send({ zoneId: id })
        .expect(204);

      const res = await agent.delete(`/zones/${id}`).expect(409);

      expect((res.body as { message: string }).message).toBe(
        'Cette zone est affectée à des techniciens: retirez-la-leur avant de la supprimer',
      );
      await expect(
        prisma.zone.findUnique({ where: { id } }),
      ).resolves.not.toBeNull();
    });
  });

  it('la base refuse un contour invalide même sans passer par l’API', async () => {
    await expect(
      prisma.$executeRaw`
          INSERT INTO zone (label, boundary)
          VALUES (${`${REF} brut`}, ST_SetSRID(ST_GeomFromGeoJSON(${JSON.stringify(BOWTIE)}::text), 4326))`,
    ).rejects.toThrow();
  });
});
