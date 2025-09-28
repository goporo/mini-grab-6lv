import { Test, TestingModule } from '@nestjs/testing';
import { Repository, QueryRunner, EntityManager } from 'typeorm';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { PinoLogger } from 'nestjs-pino';
import { RideService } from './ride.service';
import { Ride } from './entities/ride.entity';
import { Driver } from '../driver/entities/driver.entity';
import { User } from '../auth/entities/user.entity';
import { DriverLocation } from '../driver/entities/driver-location.entity';
import { MetricsService } from 'src/common/metrics/metrics.service';
import { DriverLocationCache } from '../driver/driver-location-cache.service';
import { RideStatus } from './ride.domain';
import { DriverStatus } from '../driver/driver-status.enum';

describe('RideService', () => {
  let service: RideService;
  let rideRepository: jest.Mocked<Repository<Ride>>;
  let driverRepository: jest.Mocked<Repository<Driver>>;
  let userRepository: jest.Mocked<Repository<User>>;
  let driverLocationRepository: jest.Mocked<Repository<DriverLocation>>;
  let metricsService: jest.Mocked<MetricsService>;
  let driverLocationCache: jest.Mocked<DriverLocationCache>;
  let logger: jest.Mocked<PinoLogger>;
  let queryRunner: jest.Mocked<QueryRunner>;
  let entityManager: jest.Mocked<EntityManager>;
  let connection: any;

  beforeEach(async () => {
    // Create mocked QueryRunner and EntityManager
    queryRunner = {
      connect: jest.fn(),
      startTransaction: jest.fn(),
      commitTransaction: jest.fn(),
      rollbackTransaction: jest.fn(),
      release: jest.fn(),
      manager: {} as EntityManager,
    } as any;

    entityManager = {
      findOne: jest.fn(),
      save: jest.fn(),
    } as any;

    // Assign manager to queryRunner
    Object.defineProperty(queryRunner, 'manager', {
      value: entityManager,
      writable: true,
    });

    // Create mocked connection
    connection = {
      createQueryRunner: jest.fn(() => queryRunner),
    };

    // Create mocked repositories
    const createMockRepository = () => ({
      find: jest.fn(),
      findOne: jest.fn(),
      save: jest.fn(),
      manager: {
        connection,
      },
    });

    rideRepository = createMockRepository() as any;
    driverRepository = createMockRepository() as any;
    userRepository = createMockRepository() as any;
    driverLocationRepository = createMockRepository() as any;

    // Create mocked services
    metricsService = {
      increment: jest.fn(),
    } as any;

    driverLocationCache = {
      nearby: jest.fn(),
      setLocation: jest.fn(),
      remove: jest.fn(),
      distance: jest.fn(),
    } as any;

    logger = {
      info: jest.fn(),
      warn: jest.fn(),
      error: jest.fn(),
    } as any;

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RideService,
        {
          provide: getRepositoryToken(Ride),
          useValue: rideRepository,
        },
        {
          provide: getRepositoryToken(Driver),
          useValue: driverRepository,
        },
        {
          provide: getRepositoryToken(User),
          useValue: userRepository,
        },
        {
          provide: getRepositoryToken(DriverLocation),
          useValue: driverLocationRepository,
        },
        {
          provide: MetricsService,
          useValue: metricsService,
        },
        {
          provide: DriverLocationCache,
          useValue: driverLocationCache,
        },
        {
          provide: `PinoLogger:${RideService.name}`,
          useValue: logger,
        },
      ],
    }).compile();

    service = module.get<RideService>(RideService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('tryAssignNearest', () => {
    const mockRide: Ride = {
      id: 'ride-123',
      pickupLat: 1.0,
      pickupLng: 1.0,
      status: RideStatus.REQUESTED,
      rider: { id: 'rider-123' } as User,
      driver: null,
      dropoffLat: 2.0,
      dropoffLng: 2.0,
      price: 5.0,
      createdAt: new Date(),
      updatedAt: new Date(),
      requestedAt: new Date(),
      assignedAt: null,
      completedAt: null,
      cancelledAt: null,
    };

    const mockDriver: Driver = {
      id: 'driver-123',
      user: { id: 'user-123' } as User,
      status: DriverStatus.AVAILABLE,
      carModel: 'Toyota Camry',
      updatedAt: new Date(),
    };

    beforeEach(() => {
      // Reset mocks before each test
      jest.clearAllMocks();
    });

    it('should successfully assign nearest driver to ride', async () => {
      // Arrange
      const candidateDriverIds = ['driver-123'];
      driverLocationCache.nearby.mockResolvedValue(candidateDriverIds);
      entityManager.findOne
        .mockResolvedValueOnce({ ...mockRide }) // Fresh ride lookup
        .mockResolvedValueOnce({ ...mockDriver }); // Driver lookup
      entityManager.save.mockResolvedValue([mockRide, mockDriver]);

      // Act
      const result = await (service as any).tryAssignNearest(mockRide);

      // Assert
      expect(driverLocationCache.nearby).toHaveBeenCalledWith(
        1.0,
        1.0,
        5000,
        5,
      );
      expect(queryRunner.connect).toHaveBeenCalled();
      expect(queryRunner.startTransaction).toHaveBeenCalled();
      expect(entityManager.findOne).toHaveBeenCalledWith(Ride, {
        where: { id: 'ride-123' },
        lock: { mode: 'pessimistic_write' },
      });
      expect(entityManager.findOne).toHaveBeenCalledWith(Driver, {
        where: { id: 'driver-123', status: DriverStatus.AVAILABLE },
        lock: { mode: 'pessimistic_write' },
      });
      expect(entityManager.save).toHaveBeenCalled();
      expect(queryRunner.commitTransaction).toHaveBeenCalled();
      expect(logger.info).toHaveBeenCalledWith(
        { rideId: 'ride-123', driverId: 'driver-123' },
        'Assigned driver successfully',
      );
      expect(result.status).toBe(RideStatus.ASSIGNED);
      expect(result.driver).toEqual(
        expect.objectContaining({
          id: 'driver-123',
          status: DriverStatus.BUSY, // Driver status should be updated to BUSY
        }),
      );
      expect(result.assignedAt).toBeInstanceOf(Date);
    });

    it('should return unassigned ride when no candidates found', async () => {
      // Arrange
      driverLocationCache.nearby.mockResolvedValue([]);

      // Act
      const result = await (service as any).tryAssignNearest(mockRide);

      // Assert
      expect(driverLocationCache.nearby).toHaveBeenCalledWith(
        1.0,
        1.0,
        5000,
        5,
      );
      expect(logger.warn).toHaveBeenCalledWith(
        { rideId: 'ride-123' },
        'No available drivers found',
      );
      expect(result).toBe(mockRide);
      expect(queryRunner.connect).not.toHaveBeenCalled();
    });

    it('should return ride when ride is already assigned', async () => {
      // Arrange
      const candidateDriverIds = ['driver-123'];
      const assignedRide = { ...mockRide, status: RideStatus.ASSIGNED };
      driverLocationCache.nearby.mockResolvedValue(candidateDriverIds);
      entityManager.findOne.mockResolvedValueOnce(assignedRide);

      // Act
      const result = await (service as any).tryAssignNearest(mockRide);

      // Assert
      expect(queryRunner.rollbackTransaction).toHaveBeenCalled();
      expect(result).toBe(mockRide);
    });

    it.skip('should skip unavailable driver and continue to next candidate', async () => {
      // Arrange
      const candidateDriverIds = ['driver-123', 'driver-456'];
      const availableDriver = { ...mockDriver, id: 'driver-456' };

      driverLocationCache.nearby.mockResolvedValue(candidateDriverIds);
      entityManager.findOne
        .mockResolvedValueOnce({ ...mockRide }) // Fresh ride lookup (attempt 1)
        .mockResolvedValueOnce(null) // Driver-123 not available
        .mockResolvedValueOnce({ ...mockRide }) // Fresh ride lookup (attempt 2)
        .mockResolvedValueOnce(availableDriver); // Driver-456 available

      entityManager.save.mockResolvedValue([mockRide, availableDriver]);

      // Act
      const result = await (service as any).tryAssignNearest(mockRide);

      // Assert
      expect(entityManager.findOne).toHaveBeenCalledTimes(4);
      expect(queryRunner.rollbackTransaction).toHaveBeenCalledTimes(1); // For unavailable driver
      expect(queryRunner.commitTransaction).toHaveBeenCalledTimes(1); // For successful assignment
      expect(result.driver).toBe(availableDriver);
    });

    it('should retry on transaction conflict and eventually succeed', async () => {
      // Arrange
      const candidateDriverIds = ['driver-123'];
      const error = new Error('Deadlock detected');

      driverLocationCache.nearby.mockResolvedValue(candidateDriverIds);
      entityManager.findOne
        .mockResolvedValueOnce({ ...mockRide }) // First attempt - ride lookup
        .mockResolvedValueOnce({ ...mockDriver }) // First attempt - driver lookup
        .mockResolvedValueOnce({ ...mockRide }) // Second attempt - ride lookup
        .mockResolvedValueOnce({ ...mockDriver }); // Second attempt - driver lookup

      entityManager.save
        .mockRejectedValueOnce(error) // First attempt fails
        .mockResolvedValueOnce([mockRide, mockDriver]); // Second attempt succeeds

      // Act
      const result = await (service as any).tryAssignNearest(mockRide);

      // Assert
      expect(queryRunner.rollbackTransaction).toHaveBeenCalledTimes(1);
      expect(queryRunner.commitTransaction).toHaveBeenCalledTimes(1);
      expect(logger.warn).toHaveBeenCalledWith(
        { rideId: 'ride-123', attempt: 1, err: 'Deadlock detected' },
        'Assignment conflict, retrying...',
      );
      expect(result.status).toBe(RideStatus.ASSIGNED);
    });

    it('should throw error after max retries exceeded', async () => {
      // Arrange
      const candidateDriverIds = ['driver-123'];
      const error = new Error('Persistent deadlock');

      driverLocationCache.nearby.mockResolvedValue(candidateDriverIds);

      // Set up the mock to return ride and driver for each attempt
      entityManager.findOne
        .mockResolvedValueOnce({ ...mockRide }) // Attempt 1 - ride lookup
        .mockResolvedValueOnce({ ...mockDriver }) // Attempt 1 - driver lookup
        .mockResolvedValueOnce({ ...mockRide }) // Attempt 2 - ride lookup
        .mockResolvedValueOnce({ ...mockDriver }) // Attempt 2 - driver lookup
        .mockResolvedValueOnce({ ...mockRide }) // Attempt 3 - ride lookup
        .mockResolvedValueOnce({ ...mockDriver }); // Attempt 3 - driver lookup

      entityManager.save.mockRejectedValue(error); // Always fails

      // Act & Assert
      await expect((service as any).tryAssignNearest(mockRide)).rejects.toThrow(
        'Persistent deadlock',
      );

      expect(queryRunner.rollbackTransaction).toHaveBeenCalledTimes(3); // MAX_ASSIGN_RETRIES
      expect(queryRunner.commitTransaction).not.toHaveBeenCalled();
    });

    it('should return original ride when all drivers become unavailable during retries', async () => {
      // Arrange
      const candidateDriverIds = ['driver-123', 'driver-456'];

      driverLocationCache.nearby.mockResolvedValue(candidateDriverIds);
      entityManager.findOne
        .mockResolvedValue({ ...mockRide }) // Ride lookup always succeeds
        .mockResolvedValue(null); // All drivers become unavailable

      // Act
      const result = await (service as any).tryAssignNearest(mockRide);

      // Assert
      expect(result).toBe(mockRide);
      expect(result.status).toBe(RideStatus.REQUESTED);
      expect(queryRunner.rollbackTransaction).toHaveBeenCalled();
      expect(queryRunner.commitTransaction).not.toHaveBeenCalled();
    });

    it('should handle ride becoming unavailable during assignment', async () => {
      // Arrange
      const candidateDriverIds = ['driver-123'];

      driverLocationCache.nearby.mockResolvedValue(candidateDriverIds);
      entityManager.findOne.mockResolvedValueOnce(null); // Ride not found

      // Act
      const result = await (service as any).tryAssignNearest(mockRide);

      // Assert
      expect(result).toBe(mockRide);
      expect(queryRunner.rollbackTransaction).toHaveBeenCalled();
      expect(queryRunner.commitTransaction).not.toHaveBeenCalled();
    });

    it.skip('should handle mixed driver availability scenarios', async () => {
      // Arrange
      const candidateDriverIds = ['driver-123', 'driver-456', 'driver-789'];
      const availableDriver = { ...mockDriver, id: 'driver-789' };

      driverLocationCache.nearby.mockResolvedValue(candidateDriverIds);
      entityManager.findOne
        // First driver attempt
        .mockResolvedValueOnce({ ...mockRide }) // Ride lookup
        .mockResolvedValueOnce(null) // Driver-123 not available
        // Second driver attempt
        .mockResolvedValueOnce({ ...mockRide }) // Ride lookup
        .mockResolvedValueOnce(null) // Driver-456 not available
        // Third driver attempt
        .mockResolvedValueOnce({ ...mockRide }) // Ride lookup
        .mockResolvedValueOnce(availableDriver); // Driver-789 available

      entityManager.save.mockResolvedValue([mockRide, availableDriver]);

      // Act
      const result = await (service as any).tryAssignNearest(mockRide);

      // Assert
      expect(result.driver).toEqual(
        expect.objectContaining({
          id: 'driver-789',
          status: DriverStatus.BUSY,
        }),
      );
      expect(queryRunner.rollbackTransaction).toHaveBeenCalledTimes(2); // For unavailable drivers
      expect(queryRunner.commitTransaction).toHaveBeenCalledTimes(1); // For successful assignment
    });

    it('should handle connection errors during transaction', async () => {
      // Arrange
      const candidateDriverIds = ['driver-123'];
      const connectionError = new Error('Connection lost');

      driverLocationCache.nearby.mockResolvedValue(candidateDriverIds);
      queryRunner.connect.mockRejectedValueOnce(connectionError);

      // Act & Assert
      await expect((service as any).tryAssignNearest(mockRide)).rejects.toThrow(
        'Connection lost',
      );
    });

    it('should properly handle transaction rollbacks on save failures', async () => {
      // Arrange
      const candidateDriverIds = ['driver-123'];
      const error = new Error('Database constraint violation');

      driverLocationCache.nearby.mockResolvedValue(candidateDriverIds);

      // Mock findOne calls for all retry attempts
      entityManager.findOne
        .mockResolvedValueOnce({ ...mockRide }) // Attempt 1 - ride lookup
        .mockResolvedValueOnce({ ...mockDriver }) // Attempt 1 - driver lookup
        .mockResolvedValueOnce({ ...mockRide }) // Attempt 2 - ride lookup
        .mockResolvedValueOnce({ ...mockDriver }) // Attempt 2 - driver lookup
        .mockResolvedValueOnce({ ...mockRide }) // Attempt 3 - ride lookup
        .mockResolvedValueOnce({ ...mockDriver }); // Attempt 3 - driver lookup

      // All save attempts fail
      entityManager.save.mockRejectedValue(error);

      // Act & Assert
      await expect((service as any).tryAssignNearest(mockRide)).rejects.toThrow(
        'Database constraint violation',
      );

      // Verify rollback was called for each failed attempt
      expect(queryRunner.rollbackTransaction).toHaveBeenCalledTimes(3);
      expect(queryRunner.commitTransaction).not.toHaveBeenCalled();
    });
  });
});
