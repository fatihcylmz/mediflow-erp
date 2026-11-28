import type { AutoReplenishmentOrderDto, AutoReplenishmentOrderItemDto } from '@/types/auto-replenishment-order';
import { api } from '@/services/api';

export const AutoReplenishmentOrderAppService = {
  getPending: () => api.get<AutoReplenishmentOrderDto[]>('/api/app/auto-replenishment/pending').then(res => res.data),
  approve: (id: string) => api.post(`/api/app/auto-replenishment/${id}/approve`).then(res => res.data),
  reject: (id: string) => api.post(`/api/app/auto-replenishment/${id}/reject`).then(res => res.data),
  convertToOrder: (id: string) => api.post(`/api/app/auto-replenishment/${id}/convert`).then(res => res.data),
  getById: (id: string) => api.get<AutoReplenishmentOrderDto>(`/api/app/auto-replenishment/${id}`).then(res => res.data),
  getItems: (orderId: string) => api.get<AutoReplenishmentOrderItemDto[]>(`/api/app/auto-replenishment/${orderId}/items`).then(res => res.data),
};