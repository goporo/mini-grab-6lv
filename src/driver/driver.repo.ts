import { Driver } from './driver.domain';

export interface DriverRepository {
  save(driver: Driver): Promise<Driver>;
  findById(id: string): Promise<Driver | undefined>;
  findOnlineDrivers(): Promise<Driver[]>;
}

export class InMemoryDriverRepository implements DriverRepository {
  private drivers: Map<string, Driver> = new Map();

  async save(driver: Driver): Promise<Driver> {
    this.drivers.set(driver.id, driver);
    return driver;
  }

  async findById(id: string): Promise<Driver | undefined> {
    return this.drivers.get(id);
  }

  async findOnlineDrivers(): Promise<Driver[]> {
    return Array.from(this.drivers.values()).filter((d) => d.isOnline);
  }
}
