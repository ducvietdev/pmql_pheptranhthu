import { apiClient } from './axios';
import type { RankGroup } from '@/types';

export interface CreateRankGroupPayload {
  code: string;
  name: string;
  description?: string;
  orderIndex?: number;
}

export const rankGroupsApi = {
  findAll: () => apiClient.get<RankGroup[]>('/rank-groups'),

  findOne: (id: string) => apiClient.get<RankGroup>(`/rank-groups/${id}`),

  create: (data: CreateRankGroupPayload) =>
    apiClient.post<RankGroup>('/rank-groups', data),

  update: (id: string, data: Partial<CreateRankGroupPayload>) =>
    apiClient.put<RankGroup>(`/rank-groups/${id}`, data),

  delete: (id: string) => apiClient.delete(`/rank-groups/${id}`),
};
