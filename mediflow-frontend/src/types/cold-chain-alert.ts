export interface ColdChainAlertDto {
  id: string;
  shipmentId: string;
  recordedTemp: number;
  severity: 'Warning' | 'Critical';
  isResolved: boolean;
  resolutionNote?: string;
  recordedAt: string;
}

export interface ShipmentDto {
  id: string;
  trackingNumber: string;
  shipmentDate: string;
  deliveryDate?: string;
  status: string;
}