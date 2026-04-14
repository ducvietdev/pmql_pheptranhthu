import { apiClient } from './axios';
import type { LeaveRequest, LeaveBalance, LeaveRequestStatus } from '@/types';

// ─────── Leave Request DTOs ────────
export interface CreateLeaveRequestPayload {
  userId?: string;
  leaveTypeId: string;
  startDate: string;
  endDate: string;
  leaveDays: number;
  reason?: string;
  notes?: string;
  weekNumber?: number;
  utilizationPercentage?: number;
}

export interface BatchCreateSoldierLeavePayload {
  soldierIds: string[];
  leaveTypeId: string;
  startDate: string;
  endDate: string;
  leaveDays: number;
  reason?: string;
  notes?: string;
  weekNumber?: number;
  utilizationPercentage?: number;
}

export interface ApproveLeaveRequestPayload {
  approvedBy?: string;
  approvalNotes?: string;
}

export interface RejectLeaveRequestPayload {
  approvedBy?: string;
  approvalNotes?: string;
}

export interface UnitApproveLeaveRequestPayload {
  approvedBy?: string;
  approvalNotes?: string;
}

// ─────── Leave Balance DTOs ────────
export interface CreateLeaveBalancePayload {
  userId: string;
  leaveTypeId: string;
  totalDays: number;
  usedDays?: number;
  year: number;
  notes?: string;
}

// ─────── Leave Request APIs ────────
export const leaveRequestsApi = {
  findAll: (filters?: { userId?: string; status?: LeaveRequestStatus; soldierId?: string; unitId?: string }) =>
    apiClient.get<LeaveRequest[]>('/leaves/requests', { params: filters }),

  findOne: (id: string) => apiClient.get<LeaveRequest>(`/leaves/requests/${id}`),

  create: (data: CreateLeaveRequestPayload) =>
    apiClient.post<LeaveRequest>('/leaves/requests', data),

  batchCreateForSoldiers: (data: BatchCreateSoldierLeavePayload) =>
    apiClient.post<LeaveRequest[]>('/leaves/requests/batch-soldier', data),

  update: (id: string, data: Partial<CreateLeaveRequestPayload>) =>
    apiClient.put<LeaveRequest>(`/leaves/requests/${id}`, data),

  unitApprove: (id: string, data: UnitApproveLeaveRequestPayload = {}) =>
    apiClient.post<LeaveRequest>(`/leaves/requests/${id}/unit-approve`, data),

  approve: (id: string, data: ApproveLeaveRequestPayload) =>
    apiClient.post<LeaveRequest>(`/leaves/requests/${id}/approve`, data),

  reject: (id: string, data: RejectLeaveRequestPayload) =>
    apiClient.post<LeaveRequest>(`/leaves/requests/${id}/reject`, data),

  delete: (id: string) => apiClient.delete(`/leaves/requests/${id}`),
};

// ─────── Leave Balance APIs ────────
export const leaveBalancesApi = {
  findAll: (filters?: { userId?: string; year?: number }) =>
    apiClient.get<LeaveBalance[]>('/leaves/balances', { params: filters }),

  findOne: (id: string) => apiClient.get<LeaveBalance>(`/leaves/balances/${id}`),

  create: (data: CreateLeaveBalancePayload) =>
    apiClient.post<LeaveBalance>('/leaves/balances', data),

  update: (id: string, data: Partial<CreateLeaveBalancePayload>) =>
    apiClient.put<LeaveBalance>(`/leaves/balances/${id}`, data),

  delete: (id: string) => apiClient.delete(`/leaves/balances/${id}`),

  getRemainingDays: (userId: string, leaveTypeId: string, year: number) =>
    apiClient.get<number>(
      `/leaves/balances/user/${userId}/remaining`,
      { params: { leaveTypeId, year } },
    ),
};

// ─────── Combined Leave APIs ────────
export const leavesApi = {
  requests: leaveRequestsApi,
  balances: leaveBalancesApi,
};
