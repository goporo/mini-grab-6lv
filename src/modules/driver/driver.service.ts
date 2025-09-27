import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { DriverLocation } from './entities/driver-location.entity';
import { Driver } from './entities/driver.entity';
import { DriverStatus } from './driver-status.enum';

@Injectable()
export class DriverService {
  constructor(
    @InjectRepository(Driver) private readonly driverRepo: Repository<Driver>,
    @InjectRepository(DriverLocation)
    private readonly driverLocationRepo: Repository<DriverLocation>,
  ) {}

  async getByUser(userId: string) {
    const driver = await this.driverRepo.findOneBy({ user: { id: userId } });
    if (!driver) throw new NotFoundException('Driver not found');
    return driver;
  }

  async getProfile(userId: string) {
    return this.getByUser(userId);
  }

  async setOnline(userId: string) {
    const driver = await this.getByUser(userId);
    driver.status = DriverStatus.AVAILABLE;
    await this.driverRepo.save(driver);
    return {
      id: driver.id,
      status: driver.status,
      updatedAt: driver.updatedAt,
    };
  }

  async setOffline(userId: string) {
    const driver = await this.getByUser(userId);
    driver.status = DriverStatus.OFFLINE;
    await this.driverRepo.save(driver);
    return {
      id: driver.id,
      status: driver.status,
      updatedAt: driver.updatedAt,
    };
  }

  async updateLocation(userId: string, lat: number, lng: number) {
    const driver = await this.getByUser(userId);
    const existing = await this.driverLocationRepo.findOneBy({
      driverId: driver.id,
    });
    if (existing) {
      existing.latitude = lat;
      existing.longitude = lng;
      existing.updatedAt = new Date();
      await this.driverLocationRepo.save(existing);
      return existing;
    } else {
      const newLocation = this.driverLocationRepo.create({
        driverId: driver.id,
        latitude: lat,
        longitude: lng,
        updatedAt: new Date(),
      });
      await this.driverLocationRepo.save(newLocation);
      return newLocation;
    }
  }
}
