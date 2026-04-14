import { apiClient } from './axios';
import type { Permission, PaginatedResponse } from '@/types';

type ListPermissionsParams = {
  page?: number;
  pageSize?: number;
  orderBy?: string;
};

const normalizePermissionListResponse = (
  payload: Permission[] | PaginatedResponse<Permission>,
  params: ListPermissionsParams,
): PaginatedResponse<Permission> => {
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

export const permissionsApi = {
  listAll: (params: ListPermissionsParams) =>
    apiClient
      .get<Permission[] | PaginatedResponse<Permission>>(
        '/permissions/list-all-permission',
        { params },
      )
      .then((res) => ({
        ...res,
        data: normalizePermissionListResponse(res.data, params),
      })),
};
