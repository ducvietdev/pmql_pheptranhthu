import { apiClient } from './axios';
import type { Role, PaginatedResponse } from '@/types';

export interface CreateRolePayload {
  name: string;
  description?: string;
  permissionIds?: string[];
}

type ListRolesParams = { page?: number; pageSize?: number };

const normalizeRoleListResponse = (
  payload: Role[] | PaginatedResponse<Role>,
  params: ListRolesParams,
): PaginatedResponse<Role> => {
  if (Array.isArray(payload)) {
    return {
      data: payload,
      total: payload.length,
      page: params.page ?? 1,
      pageSize: params.pageSize ?? payload.length,
      totalPages: 1,
    };
  }

  return payload;
};

export const rolesApi = {
  listAll: (params: ListRolesParams) =>
    apiClient
      .get<Role[] | PaginatedResponse<Role>>('/roles/list-all-role', { params })
      .then((res) => ({
        ...res,
        data: normalizeRoleListResponse(res.data, params),
      })),

  createRole: (data: CreateRolePayload) =>
    apiClient.post<Role>('/roles/create-role', data),

  updateRole: (roleId: string, data: Partial<CreateRolePayload>) =>
    apiClient.put<Role>(`/roles/update-role/${roleId}`, data),

  deleteRole: (roleId: string) =>
    apiClient.delete(`/roles/delete-role/${roleId}`),

  detailRole: (roleId: string) =>
    apiClient.get<Role>(`/roles/detail-role/${roleId}`),
};
