import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from './../src/app.module';

describe('Ride Happy Path (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('should complete ride from request → accept → start → dropoff → complete', async () => {
    // Step 1: Set driver online
    const driverId = 'driver-123';
    await request(app.getHttpServer())
      .post(`/drivers/${driverId}/online`)
      .expect(201);

    // Step 2: Request a ride
    const riderId = 'rider-456';
    const rideRes = await request(app.getHttpServer())
      .post('/rides')
      .send({
        riderId: riderId,
        pickup: { lat: 1, lng: 1 },
        dropoff: { lat: 2, lng: 2 },
      })
      .expect(201);

    const rideId = rideRes.body.id;
    expect(rideRes.body.status).toBe('REQUESTED');

    // Step 3: Driver accepts the ride
    const accepted = await request(app.getHttpServer())
      .post(`/rides/${rideId}/accept`)
      .send({ driverId: driverId })
      .expect(201);
    expect(accepted.body.status).toBe('ASSIGNED');

    // Step 4: Start the ride
    const started = await request(app.getHttpServer())
      .post(`/rides/${rideId}/start`)
      .expect(201);
    expect(started.body.status).toBe('PICKUP');

    // Step 5: Drop off the passenger
    const droppedOff = await request(app.getHttpServer())
      .post(`/rides/${rideId}/dropoff`)
      .expect(201);
    expect(droppedOff.body.status).toBe('DROPOFF');

    // Step 6: Complete the ride
    const completed = await request(app.getHttpServer())
      .post(`/rides/${rideId}/complete`)
      .expect(201);
    expect(completed.body.status).toBe('COMPLETED');

    // Step 7: Set driver offline
    await request(app.getHttpServer())
      .post(`/drivers/${driverId}/offline`)
      .expect(201);
  });
});
