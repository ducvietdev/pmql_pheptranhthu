import { apiClient } from './axios';
import type { User, PaginatedResponse } from '@/types';

export interface CreateUserPayload {
  email: string;
  password: string;
  firstName?: string;
  lastName?: string;
  phoneNumber?: string;
  blocked?: boolean;
  unitId?: string;
  militaryIdNumber?: string;
  rankId?: string;
  residentialAddress?: string;
  distanceToUnit?: number;
}

export interface UpdateUserPayload {
  email?: string;
  password?: string;
  firstName?: string;
  lastName?: string;
  phoneNumber?: string;
  unitId?: string;
  militaryIdNumber?: string;
  rankId?: string;
  residentialAddress?: string;
  distanceToUnit?: number;
}

export interface ListUsersParams {
  page?: number;
  pageSize?: number;
  orderBy?: string;
  role?: string;
  scope?: 'ALL' | 'ACCOUNT' | 'SOLDIER';
}

const normalizeUserListResponse = (
  payload: User[] | PaginatedResponse<User>,
  params: ListUsersParams,
): PaginatedResponse<User> => {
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

export const usersApi = {
  listAll: (params: ListUsersParams) =>
    apiClient
      .get<User[] | PaginatedResponse<User>>('/users/list-all-user', { params })
      .then((res) => ({
        ...res,
        data: normalizeUserListResponse(res.data, params),
      })),

  createUser: (data: CreateUserPayload) =>
    apiClient.post<User>('/users/create-user', data),

  updateUser: (userId: string, data: UpdateUserPayload) =>
    apiClient.put<User>('/users/update-user', data, { params: { userId } }),

  deleteUser: (userId: string) =>
    apiClient.delete('/users/delete-user', { params: { userId } }),

  detailUser: (userId: string) =>
    apiClient.get<User>('/users/detail-user', { params: { userId } }),

  blockUser: (userId: string) =>
    apiClient.patch('/users/block-user', null, { params: { userId } }),

  assignRole: (data: { userId: string; roleId: string }) =>
    apiClient.post('/users/assign-role', data),

  uploadAvatar: (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return apiClient.post('/users/upload-avatar', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
};
