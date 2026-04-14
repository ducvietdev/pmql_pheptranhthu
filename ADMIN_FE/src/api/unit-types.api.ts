import { apiClient } from './axios';
import type { UnitType } from '@/types';

export interface CreateUnitTypePayload {
  code: string;
  name: string;
  description?: string;
  orderIndex?: number;
}

export const unitTypesApi = {
  findAll: () => apiClient.get<UnitType[]>('/unit-types'),

  findOne: (id: string) => apiClient.get<UnitType>(`/unit-types/${id}`),

  create: (data: CreateUnitTypePayload) =>
    apiClient.post<UnitType>('/unit-types', data),

  update: (id: string, data: Partial<CreateUnitTypePayload>) =>
    apiClient.put<UnitType>(`/unit-types/${id}`, data),

  delete: (id: string) => apiClient.delete(`/unit-types/${id}`),
};
