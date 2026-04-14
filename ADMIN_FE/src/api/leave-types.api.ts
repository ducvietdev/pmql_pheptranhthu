import { apiClient } from './axios';
import type {
  LeaveType,
  LeaveTypeEnum,
  LeaveRequestMode,
  LeaveTypeQuotaConfig,
} from '@/types';

export interface CreateLeaveTypePayload {
  code: LeaveTypeEnum;
  name: string;
  description?: string;
  requestMode?: LeaveRequestMode;
  defaultDays?: number;
  fixedAnnualQuota?: boolean;
  requiresWeekNumber?: boolean;
  scheduleDescription?: string;
  unitTypeQuotaConfig?: LeaveTypeQuotaConfig[];
  orderIndex?: number;
}

export const leaveTypesApi = {
  findAll: () => apiClient.get<LeaveType[]>('/leave-types'),

  findOne: (id: string) => apiClient.get<LeaveType>(`/leave-types/${id}`),

  create: (data: CreateLeaveTypePayload) =>
    apiClient.post<LeaveType>('/leave-types', data),

  update: (id: string, data: Partial<CreateLeaveTypePayload>) =>
    apiClient.put<LeaveType>(`/leave-types/${id}`, data),

  delete: (id: string) => apiClient.delete(`/leave-types/${id}`),
};
