import { apiClient } from './axios';
import type { DutyAssignment, DutyPeriod, DutyPeriodStatus, DutyReport, DutyReportStatus, DutySummary, Soldier, UnitDutySchedule } from '@/types';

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
  status?: DutyReportStatus;
  notes?: string;
}

export interface CreateDutyAssignmentPayload {
  unitId: string;
  soldierId: string;
  date: string; // YYYY-MM-DD
  notes?: string;
}

export interface CreateUnitDutySchedulePayload {
  unitId: string;
  date: string; // YYYY-MM-DD
  dutyPercentage?: number;
  commanderName?: string;
  commanderId?: string;
  notes?: string;
}

export interface UpdateUnitDutySchedulePayload {
  dutyPercentage?: number;
  commanderName?: string;
  commanderId?: string;
  notes?: string;
}

export interface BatchUnitDutyScheduleItemPayload {
  unitId: string;
  dutyPercentage?: number;
  commanderName?: string;
  commanderId?: string;
  notes?: string;
}

export interface BatchUnitDutySchedulePayload {
  date: string; // YYYY-MM-DD
  items: BatchUnitDutyScheduleItemPayload[];
}

export interface GeneralUnitDutyScheduleItemPayload {
  unitId: string;
  dutyPercentage?: number;
  notes?: string;
}

export interface GeneralUnitDutySchedulePayload {
  items: GeneralUnitDutyScheduleItemPayload[];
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

  exportReportWord: async (reportId: string) => {
    const res = await apiClient.get(`/duty-periods/reports/${reportId}/export/word`, { responseType: 'blob' });
    const url = window.URL.createObjectURL(new Blob([res.data]));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `BaoCaoTruc_${reportId}.docx`);
    document.body.appendChild(link);
    link.click();
    link.remove();
  },

  exportReportExcel: async (reportId: string) => {
    const res = await apiClient.get(`/duty-periods/reports/${reportId}/export/excel`, { responseType: 'blob' });
    const url = window.URL.createObjectURL(new Blob([res.data]));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `BaoCaoTruc_${reportId}.xlsx`);
    document.body.appendChild(link);
    link.click();
    link.remove();
  },

  exportBatchAssignmentsWord: async (dutyPeriodId: string) => {
    const res = await apiClient.get(`/duty-periods/${dutyPeriodId}/assignments/export/word`, { responseType: 'blob' });
    const url = window.URL.createObjectURL(new Blob([res.data]));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `DanhSachTruc_${dutyPeriodId}.docx`);
    document.body.appendChild(link);
    link.click();
    link.remove();
  },

  // DutyAssignment (USER-level: phân công quân nhân)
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

  // UnitDutySchedule (ADMIN-level: phân công đơn vị theo ngày)
  getUnitSchedules: (dutyPeriodId: string) =>
    apiClient.get<UnitDutySchedule[]>(`/duty-periods/${dutyPeriodId}/unit-schedules`),

  createUnitSchedule: (dutyPeriodId: string, data: CreateUnitDutySchedulePayload) =>
    apiClient.post<UnitDutySchedule>(`/duty-periods/${dutyPeriodId}/unit-schedules`, data),

  updateUnitSchedule: (scheduleId: string, data: UpdateUnitDutySchedulePayload) =>
    apiClient.put<UnitDutySchedule>(`/duty-periods/unit-schedules/${scheduleId}`, data),

  deleteUnitSchedule: (scheduleId: string) =>
    apiClient.delete(`/duty-periods/unit-schedules/${scheduleId}`),

  batchUnitSchedules: (dutyPeriodId: string, data: BatchUnitDutySchedulePayload) =>
    apiClient.post(`/duty-periods/${dutyPeriodId}/unit-schedules/batch`, data),

  saveGeneralUnitSchedules: (dutyPeriodId: string, data: GeneralUnitDutySchedulePayload) =>
    apiClient.post(`/duty-periods/${dutyPeriodId}/unit-schedules/general`, data),
};
