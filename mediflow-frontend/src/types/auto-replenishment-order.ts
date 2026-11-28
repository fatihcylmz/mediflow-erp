export interface AutoReplenishmentOrderDto {
  id: string;
  createdAt: string;
  approvedAt?: string;
  convertedAt?: string;
  initiatedByUserId: string;
  approvedByUserId?: string;
  status: 'PendingApproval' | 'Approved' | 'Rejected' | 'ConvertedToOrder';
  items: AutoReplenishmentOrderItemDto[];
}

export interface AutoReplenishmentOrderItemDto {
  id: string;
  autoReplenishmentOrderId: string;
  drugId: string;
  stockBatchId: string;
  recommendedQuantity: number;
  approvedQuantity: number;
  drug: {
    name: string;
  };
  stockBatch: {
    lotNumber: string;
  };
}