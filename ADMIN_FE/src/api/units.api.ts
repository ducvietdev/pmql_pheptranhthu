import { apiClient } from './axios';
import type { Unit } from '@/types';

export interface CreateUnitPayload {
  name: string;
  parentId?: string;
  commander?: string;
  notes?: string;
  unitTypeId?: string;
}

export interface UpdateUnitPayload {
  name?: string;
  commander?: string;
  notes?: string;
  unitTypeId?: string;
}

export const unitsApi = {
  findAll: () => apiClient.get<Unit[]>('/units'),

  findTree: () => apiClient.get<Unit[]>('/units/tree'),

  findOne: (id: string) => apiClient.get<Unit>(`/units/${id}`),

  create: (data: CreateUnitPayload) => apiClient.post<Unit>('/units', data),

  update: (id: string, data: UpdateUnitPayload) =>
    apiClient.put<Unit>(`/units/${id}`, data),

  remove: (id: string) => apiClient.delete(`/units/${id}`),
};
