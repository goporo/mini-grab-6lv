export type RideStatus =
  | 'REQUESTED'
  | 'ASSIGNED'
  | 'PICKUP'
  | 'DROPOFF'
  | 'COMPLETED'
  | 'CANCELLED';

export interface Ride {
  id: string;
  riderId: string;
  driverId?: string;
  pickupLat: number;
  pickupLng: number;
  dropoffLat: number;
  dropoffLng: number;
  status: RideStatus;
  price: number;
  createdAt: Date;
  updatedAt: Date;
}

// state machine rule
export function nextStatus(
  current: RideStatus,
  action: 'accept' | 'start' | 'dropoff' | 'complete' | 'cancel',
): RideStatus {
  const transitions: Record<RideStatus, Partial<Record<string, RideStatus>>> = {
    REQUESTED: { accept: 'ASSIGNED', cancel: 'CANCELLED' },
    ASSIGNED: { start: 'PICKUP', cancel: 'CANCELLED' },
    PICKUP: { dropoff: 'DROPOFF', cancel: 'CANCELLED' },
    DROPOFF: { complete: 'COMPLETED' },
    COMPLETED: {},
    CANCELLED: {},
  };

  const next = transitions[current]?.[action];
  if (!next) {
    throw new Error(
      `Invalid transition from ${current} using action ${action}`,
    );
  }
  return next;
}
