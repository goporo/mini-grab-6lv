import { Injectable, NotFoundException } from '@nestjs/common';
import { InMemoryDriverRepository } from './driver.repo';
import { Driver } from './driver.domain';

@Injectable()
export class DriverService {
  constructor(private repo: InMemoryDriverRepository) {}

  async setOnline(id: string): Promise<Driver> {
    let driver = await this.repo.findById(id);
    if (!driver) {
      driver = {
        id,
        name: `Driver ${id}`,
        isOnline: false,
        updatedAt: new Date(),
      };
    }
    driver.isOnline = true;
    driver.updatedAt = new Date();
    return this.repo.save(driver);
  }

  async setOffline(id: string): Promise<Driver> {
    const driver = await this.repo.findById(id);
    if (!driver) {
      throw new NotFoundException(`Driver with id ${id} not found`);
    }

    driver.isOnline = false;
    driver.updatedAt = new Date();
    return this.repo.save(driver);
  }
}
