import { api } from '@/services/api';

export const ColdChainAlertService = {
  getActive: (shipmentId: string) => api.get(`/api/app/shipment/${shipmentId}/cold-chain-alerts`).then(res => res.data),
  resolve: (id: string, note: string) => api.post(`/api/app/cold-chain-alert/${id}/resolve`, { note }).then(res => res.data),
};