import { apiClient } from './axios';
import type { LoginPayload, LoginResponse, ProfileUser } from '@/types';

export const authApi = {
  login: (data: LoginPayload) =>
    apiClient.post<LoginResponse>('/auth/login', data),

  logout: () =>
    apiClient.post('/auth/logout'),

  getProfile: () =>
    apiClient.get<ProfileUser>('/auth/profile'),

  changePassword: (data: { oldPassword: string; newPassword: string }) =>
    apiClient.put('/auth/change-password', data),

  forgotPassword: (email: string) =>
    apiClient.post('/auth/forgot-password', { email }),

  resetPassword: (token: string, newPassword: string) =>
    apiClient.post('/auth/reset-password', { token, newPassword }),
};
