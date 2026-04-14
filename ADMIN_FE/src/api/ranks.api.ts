import { apiClient } from './axios';
import type { Rank } from '@/types';

export interface CreateRankPayload {
  code: string;
  name: string;
  description?: string;
  orderIndex?: number;
  rankGroupId?: string;
}

export const ranksApi = {
  findAll: () => apiClient.get<Rank[]>('/ranks'),

  findOne: (id: string) => apiClient.get<Rank>(`/ranks/${id}`),

  create: (data: CreateRankPayload) => apiClient.post<Rank>('/ranks', data),

  update: (id: string, data: Partial<CreateRankPayload>) =>
    apiClient.put<Rank>(`/ranks/${id}`, data),

  delete: (id: string) => apiClient.delete(`/ranks/${id}`),
};
