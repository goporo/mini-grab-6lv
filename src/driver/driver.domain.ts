export interface Driver {
  id: string;
  name: string;
  isOnline: boolean;
  lastLat?: number;
  lastLng?: number;
  updatedAt: Date;
}
