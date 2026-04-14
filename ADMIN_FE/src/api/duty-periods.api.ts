import { apiClient } from './axios';
import type { DutyAssignment, DutyPeriod, DutyPeriodStatus, DutyReport, DutySummary, Soldier } from '@/types';

export interface CreateDutyPeriodPayload {
  name: string;
  description?: string;
  startDate: string;
  endDate: string;
  status?: DutyPeriodStatus;
  notes?: string;
}

export interface SubmitDutyReportPayload {
  unitId: string;
  reportedStrength: number;
  totalStrength: number;
  notes?: string;
}

export interface CreateDutyAssignmentPayload {
  unitId: string;
  soldierId: string;
  date: string; // YYYY-MM-DD
  notes?: string;
}

export const dutyPeriodsApi = {
  // DutyPeriod CRUD
  findAll: () => apiClient.get<DutyPeriod[]>('/duty-periods'),

  findOne: (id: string) => apiClient.get<DutyPeriod>(`/duty-periods/${id}`),

  create: (data: CreateDutyPeriodPayload) =>
    apiClient.post<DutyPeriod>('/duty-periods', data),

  update: (id: string, data: Partial<CreateDutyPeriodPayload>) =>
    apiClient.put<DutyPeriod>(`/duty-periods/${id}`, data),

  remove: (id: string) => apiClient.delete(`/duty-periods/${id}`),

  // DutyReport
  getReports: (dutyPeriodId: string) =>
    apiClient.get<DutyReport[]>(`/duty-periods/${dutyPeriodId}/reports`),

  getSummary: (dutyPeriodId: string) =>
    apiClient.get<DutySummary>(`/duty-periods/${dutyPeriodId}/summary`),

  submitReport: (dutyPeriodId: string, data: SubmitDutyReportPayload) =>
    apiClient.post<DutyReport>(`/duty-periods/${dutyPeriodId}/reports`, data),

  updateReport: (reportId: string, data: Partial<SubmitDutyReportPayload>) =>
    apiClient.put<DutyReport>(`/duty-periods/reports/${reportId}`, data),

  approveReport: (reportId: string) =>
    apiClient.post<DutyReport>(`/duty-periods/reports/${reportId}/approve`, {}),

  deleteReport: (reportId: string) =>
    apiClient.delete(`/duty-periods/reports/${reportId}`),

  // DutyAssignment
  getAssignments: (dutyPeriodId: string, unitId?: string) =>
    apiClient.get<DutyAssignment[]>(`/duty-periods/${dutyPeriodId}/assignments`, {
      params: unitId ? { unitId } : undefined,
    }),

  getSoldiersForUnit: (dutyPeriodId: string, unitId: string) =>
    apiClient.get<(Soldier & { assignedDutyDays: number })[]>(
      `/duty-periods/${dutyPeriodId}/soldiers`,
      { params: { unitId } },
    ),

  createAssignment: (dutyPeriodId: string, data: CreateDutyAssignmentPayload) =>
    apiClient.post<DutyAssignment>(`/duty-periods/${dutyPeriodId}/assignments`, data),

  deleteAssignment: (assignmentId: string) =>
    apiClient.delete(`/duty-periods/assignments/${assignmentId}`),
};
