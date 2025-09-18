import {
  Column,
  Entity,
  OneToOne,
  PrimaryColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Driver } from './driver.entity';

@Entity()
export class DriverLocation {
  @PrimaryColumn('uuid')
  driverId: string;

  @OneToOne(() => Driver, { onDelete: 'CASCADE' })
  driver: Driver;

  @Column('float')
  latitude: number;

  @Column('float')
  longitude: number;

  @UpdateDateColumn()
  updatedAt: Date;
}
