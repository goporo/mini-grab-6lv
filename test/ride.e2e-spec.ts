import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from './../src/app.module';
import { DataSource } from 'typeorm';

describe('Ride Happy Path (e2e)', () => {
  let app: INestApplication;
  let riderToken: string;
  let driverToken: string;

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    // Clean database tables to ensure idempotent test runs
    const dataSource = app.get(DataSource);
    // Disable FK constraints for truncation (Postgres specific commands)
    await dataSource.query('TRUNCATE TABLE "ride" RESTART IDENTITY CASCADE');
    await dataSource.query(
      'TRUNCATE TABLE "driver_location" RESTART IDENTITY CASCADE',
    );
    await dataSource.query('TRUNCATE TABLE "driver" RESTART IDENTITY CASCADE');
    await dataSource.query('TRUNCATE TABLE "user" RESTART IDENTITY CASCADE');

    // Register rider
    await request(app.getHttpServer())
      .post('/auth/register')
      .send({ phone: '1111111111', password: 'pass', role: 'RIDER' })
      .expect(201);

    const riderLogin = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ phone: '1111111111', password: 'pass' })
      .expect(201);
    riderToken = riderLogin.body.access_token;

    // Register driver
    await request(app.getHttpServer())
      .post('/auth/register')
      .send({ phone: '2222222222', password: 'pass', role: 'DRIVER' })
      .expect(201);

    const driverLogin = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ phone: '2222222222', password: 'pass' })
      .expect(201);
    driverToken = driverLogin.body.access_token;
  });

  afterAll(async () => {
    await app.close();
  });

  it('should complete ride from request → accept → start → dropoff → complete', async () => {
    // Step 1: Set driver online
    await request(app.getHttpServer())
      .post('/me/driver/online')
      .set('Authorization', `Bearer ${driverToken}`)
      .expect(201);

    // Step 2: Request a ride (as rider)
    const rideRes = await request(app.getHttpServer())
      .post('/rides')
      .set('Authorization', `Bearer ${riderToken}`)
      .send({
        pickup: { lat: 1, lng: 1 },
        dropoff: { lat: 2, lng: 2 },
      })
      .expect(201);

    const rideId = rideRes.body.id;
    expect(rideRes.body.status).toBe('REQUESTED');

    // Step 3: Driver accepts
    const accepted = await request(app.getHttpServer())
      .post(`/rides/${rideId}/accept`)
      .set('Authorization', `Bearer ${driverToken}`)
      .expect(201);
    expect(accepted.body.status).toBe('ASSIGNED');

    // Step 4: Start ride
    const started = await request(app.getHttpServer())
      .post(`/rides/${rideId}/start`)
      .set('Authorization', `Bearer ${driverToken}`)
      .expect(201);
    expect(started.body.status).toBe('PICKUP');

    // Step 5: Dropoff
    const droppedOff = await request(app.getHttpServer())
      .post(`/rides/${rideId}/dropoff`)
      .set('Authorization', `Bearer ${driverToken}`)
      .expect(201);
    expect(droppedOff.body.status).toBe('DROPOFF');

    // Step 6: Complete ride
    const completed = await request(app.getHttpServer())
      .post(`/rides/${rideId}/complete`)
      .set('Authorization', `Bearer ${driverToken}`)
      .expect(201);
    expect(completed.body.status).toBe('COMPLETED');

    // Step 7: Driver goes offline
    await request(app.getHttpServer())
      .post('/me/driver/offline')
      .set('Authorization', `Bearer ${driverToken}`)
      .expect(201);
  });
});
