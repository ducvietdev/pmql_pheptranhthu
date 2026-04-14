import { apiClient } from './axios';
import type { PaginatedResponse, Soldier } from '@/types';

export interface SoldierPayload {
  fullName: string;
  unitId: string;
  rankId?: string;
  militaryIdNumber?: string;
  residentialAddress?: string;
  distanceToUnit?: number;
  enlistmentDate?: string;
  yearsOfService?: number;
  totalLeaveDays?: number;
  usedLeaveDays?: number;
  notes?: string;
}

export const soldiersApi = {
  list: (params: { page?: number; pageSize?: number; unitId?: string }) =>
    apiClient.get<PaginatedResponse<Soldier>>('/soldiers', { params }),

  create: (data: SoldierPayload) => apiClient.post<Soldier>('/soldiers', data),

  update: (id: string, data: Partial<SoldierPayload>) =>
    apiClient.put<Soldier>(`/soldiers/${id}`, data),

  remove: (id: string) => apiClient.delete(`/soldiers/${id}`),
};