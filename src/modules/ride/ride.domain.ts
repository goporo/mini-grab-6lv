import { BadRequestException } from '@nestjs/common';
import { Ride } from './entities/ride.entity';
import { DriverStatus } from '../driver/driver-status.enum';

export enum RideStatus {
  REQUESTED = 'REQUESTED',
  ASSIGNED = 'ASSIGNED',
  PICKUP = 'PICKUP',
  DROPOFF = 'DROPOFF',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
}

export enum RideAction {
  accept = 'accept',
  start = 'start',
  dropoff = 'dropoff',
  complete = 'complete',
  cancel = 'cancel',
}

interface ActionRule {
  from: RideStatus[];
  to: RideStatus;
  metrics: string;
  timestamp?: keyof Pick<Ride, 'assignedAt' | 'completedAt' | 'cancelledAt'>;
  driverStatusChange?: DriverStatus;
}

const RULES: Record<RideAction, ActionRule> = {
  [RideAction.accept]: {
    from: [RideStatus.REQUESTED],
    to: RideStatus.ASSIGNED,
    metrics: 'ride_assigned_total',
    timestamp: 'assignedAt',
    driverStatusChange: DriverStatus.BUSY,
  },
  [RideAction.start]: {
    from: [RideStatus.ASSIGNED],
    to: RideStatus.PICKUP,
    metrics: 'ride_started_total',
    // Driver stays BUSY
  },
  [RideAction.dropoff]: {
    from: [RideStatus.PICKUP],
    to: RideStatus.DROPOFF,
    metrics: 'ride_droppedoff_total',
    // Driver stays BUSY
  },
  [RideAction.complete]: {
    from: [RideStatus.DROPOFF],
    to: RideStatus.COMPLETED,
    metrics: 'ride_completed_total',
    timestamp: 'completedAt',
    driverStatusChange: DriverStatus.AVAILABLE,
  },
  [RideAction.cancel]: {
    from: [RideStatus.REQUESTED, RideStatus.ASSIGNED, RideStatus.PICKUP],
    to: RideStatus.CANCELLED,
    metrics: 'ride_cancelled_total',
    timestamp: 'cancelledAt',
    driverStatusChange: DriverStatus.AVAILABLE,
  },
};

export function applyRideAction(
  ride: Ride,
  action: RideAction,
): { metrics: string; driverStatusChange?: DriverStatus } {
  const rule = RULES[action];
  if (!rule.from.includes(ride.status as RideStatus)) {
    throw new BadRequestException(
      `Cannot ${action} ride in ${ride.status} status`,
    );
  }
  ride.status = rule.to;
  if (rule.timestamp) {
    (ride as any)[rule.timestamp] = new Date();
  }
  return {
    metrics: rule.metrics,
    driverStatusChange: rule.driverStatusChange,
  };
}

export const RideStateRules = RULES;
