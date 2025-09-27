import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from './../src/app.module';
import { DataSource } from 'typeorm';
import Redis from 'ioredis';

describe('Ride Happy Path (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let redis: Redis;
  let riderToken: string;
  let driverToken: string;

  // Set test timeout to 30 seconds
  jest.setTimeout(30000);

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    dataSource = app.get(DataSource);
    redis = app.get('REDIS_CLIENT');
  });

  beforeEach(async () => {
    try {
      // Clean database tables before each test
      await dataSource.query('TRUNCATE TABLE "ride" RESTART IDENTITY CASCADE');
      await dataSource.query(
        'TRUNCATE TABLE "driver_location" RESTART IDENTITY CASCADE',
      );
      await dataSource.query(
        'TRUNCATE TABLE "driver" RESTART IDENTITY CASCADE',
      );
      await dataSource.query('TRUNCATE TABLE "user" RESTART IDENTITY CASCADE');

      // Clean Redis cache
      await redis.del('drivers:online');
      const keys = await redis.keys('idempotency:*');
      if (keys.length > 0) {
        await redis.del(...keys);
      }
    } catch (error) {
      console.error('Error in beforeEach cleanup:', error);
      throw error;
    }

    // Register rider
    await request(app.getHttpServer())
      .post('/auth/register')
      .send({ phone: '012345678', password: 'pass', role: 'RIDER' })
      .expect(201);

    const riderLogin = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ phone: '012345678', password: 'pass' })
      .expect(201);
    riderToken = riderLogin.body.access_token;

    // Register driver
    await request(app.getHttpServer())
      .post('/auth/register')
      .send({ phone: '0123456789', password: 'pass', role: 'DRIVER' })
      .expect(201);

    const driverLogin = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ phone: '0123456789', password: 'pass' })
      .expect(201);
    driverToken = driverLogin.body.access_token;
  });

  afterAll(async () => {
    try {
      // Properly close all async resources in correct order
      console.log('Closing test resources...');

      if (redis) {
        console.log('Closing Redis connection...');
        await redis.quit();
      }

      if (dataSource && dataSource.isInitialized) {
        console.log('Closing database connection...');
        await dataSource.destroy();
      }

      if (app) {
        console.log('Closing NestJS application...');
        await app.close();
      }

      console.log('All resources closed successfully');
    } catch (error) {
      console.error('Error closing resources:', error);
    }
  });

  it('should complete ride from request → auto-assign → start → dropoff → complete', async () => {
    // Step 1: Set driver online
    const onlineRes = await request(app.getHttpServer())
      .post('/me/driver/online')
      .set('Authorization', `Bearer ${driverToken}`)
      .expect(201);

    expect(onlineRes.body.status).toBe('available');

    // Step 2: Update driver location (crucial for auto-assignment)
    await request(app.getHttpServer())
      .post('/me/driver/location')
      .set('Authorization', `Bearer ${driverToken}`)
      .send({
        latitude: 1.001, // Close to pickup location
        longitude: 1.001,
      })
      .expect(201);

    // Step 3: Request a ride (should auto-assign to nearby driver)
    const rideRes = await request(app.getHttpServer())
      .post('/rides')
      .set('Authorization', `Bearer ${riderToken}`)
      .send({
        pickup: { lat: 1, lng: 1 },
        dropoff: { lat: 2, lng: 2 },
      })
      .expect(201);

    const rideId = rideRes.body.id;

    // Should be auto-assigned due to nearby driver
    expect(rideRes.body.status).toBe('ASSIGNED');
    expect(rideRes.body.driver).toBeDefined();
    expect(rideRes.body.assignedAt).toBeDefined();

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
    expect(completed.body.completedAt).toBeDefined();
  });
});
