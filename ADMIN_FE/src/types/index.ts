// ─── Auth ─────────────────────────────────────────────────────────────────────
export interface LoginPayload {
  email: string;
  password: string;
}
export interface LoginResponse {
  accessToken: string;
}
export interface ProfileUser {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  phoneNumber: string | null;
  avatarUrl: string | null;
  blocked: boolean;
  lastLogin: string | null;
  createdAt: string;
  updatedAt: string;
  roles: string[];
  unitId?: string | null;
  // 🎖️ Thông tin quân nhân
  militaryIdNumber?: string;
  rankId?: string;
  residentialAddress?: string;
  distanceToUnit?: number;
  rank?: Rank;
}

// ─── User ──────────────────────────────────────────────────────────────────────
export interface User {
  id: string;
  firstName: string | null;
  lastName: string | null;
  email: string;
  phoneNumber: string | null;
  avatarUrl: string | null;
  blocked: boolean;
  lastLogin: string | null;
  createdAt: string;
  updatedAt: string;
  unitId?: string | null;
  // 🎖️ Thông tin quân nhân
  militaryIdNumber?: string;
  rankId?: string;
  residentialAddress?: string;
  distanceToUnit?: number;
  rank?: Rank;
  unit?: Unit;
  userRoles: UserRoleItem[];
  leaveBalances?: LeaveBalance[];
}
export interface UserRoleItem {
  id: string;
  userId: string;
  roleId: string;
  role?: Role;
}

// ─── Role ─────────────────────────────────────────────────────────────────────
export interface Role {
  id: string;
  name: string;
  description: string | null;
  createdAt: string;
  updatedAt: string;
  rolePermissions?: RolePermissionItem[];
}
export interface RolePermissionItem {
  id: string;
  roleId: string;
  permissionId: string;
  permission?: Permission;
}

// ─── Permission ───────────────────────────────────────────────────────────────
export interface Permission {
  id: string;
  name: string;
  description: string | null;
  createdAt: string;
  updatedAt: string;
}

// ─── DocumentType ─────────────────────────────────────────────────────────────
export interface DocumentType {
  id: number;
  name: string;
  description: string | null;
  createdAt: string;
  updatedAt: string;
}

// ─── Document ─────────────────────────────────────────────────────────────────
export interface Document {
  id: string;
  title: string | null;
  author: string | null;
  documentType: string | null;
  documentTypeId: number | null;
  documentTypeName: string | null;
  filename: string;
  originalName: string;
  path: string;
  size: number;
  mimetype: string;
  description: string | null;
  uploadDate: string;
  updatedAt: string;
}

// ─── Pagination ───────────────────────────────────────────────────────────────
export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages?: number;
}

// ─── Unit (localStorage) ──────────────────────────────────────────────────────
export interface Unit {
  id: string;
  code: string;
  name: string;
  parentId: string | null;
  level: number;
  unitTypeId?: string;
  unitType?: UnitType;
  commander?: string;
  notes?: string;
  createdAt: string;
  updatedAt?: string;
  children?: Unit[];
}

// ─── Rank ──────────────────────────────────────────────────────────────────────
export interface Rank {
  id: string;
  code: string;
  name: string;
  description?: string;
  orderIndex: number;
  rankGroupId?: string;
  rankGroup?: RankGroup;
  createdAt: string;
  updatedAt: string;
}

export interface RankGroup {
  id: string;
  code: string;
  name: string;
  description?: string;
  orderIndex: number;
  createdAt: string;
  updatedAt: string;
}

// ─── LeaveType ────────────────────────────────────────────────────────────────
export type LeaveTypeEnum = 'TRANH_THU' | 'PHEP_THUONG' | 'PHEP_DAC_BIET';
export type LeaveRequestMode = 'WEEKLY_PERCENTAGE' | 'DATE_RANGE';
export interface LeaveTypeQuotaConfig {
  unitTypeCode: string;
  percentage: number;
}
export interface LeaveType {
  id: string;
  code: LeaveTypeEnum;
  name: string;
  description?: string;
  requestMode: LeaveRequestMode;
  defaultDays?: number;
  fixedAnnualQuota?: boolean;
  requiresWeekNumber?: boolean;
  scheduleDescription?: string;
  unitTypeQuotaConfig?: LeaveTypeQuotaConfig[];
  orderIndex: number;
  createdAt: string;
  updatedAt: string;
}

// ─── UnitType ──────────────────────────────────────────────────────────────────
export interface UnitType {
  id: string;
  code: string;
  name: string;
  description?: string;
  orderIndex: number;
  createdAt: string;
  updatedAt: string;
}

// ─── Soldier ───────────────────────────────────────────────────────────────────
export interface Soldier {
  id: string;
  fullName: string;
  unitId: string;
  unit?: Unit;
  rankId?: string;
  rank?: Rank;
  militaryIdNumber?: string;
  residentialAddress?: string;
  distanceToUnit?: number;
  enlistmentDate?: string;
  yearsOfService: number;
  totalLeaveDays: number;
  usedLeaveDays: number;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

// ─── LeaveBalance ──────────────────────────────────────────────────────────────
export interface LeaveBalance {
  id: string;
  userId: string;
  leaveTypeId: string;
  totalDays: number;
  usedDays: number;
  year: number;
  notes?: string;
  leaveType?: LeaveType;
  createdAt: string;
  updatedAt: string;
}

// ─── Approval History ────────────────────────────────────────────────────────
export interface ApprovalHistoryItem {
  unitId: string | null;
  unitName: string;
  approvedBy: string;
  approvedAt: string;
  notes: string;
  action: 'UNIT_APPROVED' | 'APPROVED' | 'REJECTED' | 'FORWARDED';
}

// ─── LeaveRequest ──────────────────────────────────────────────────────────────
export type LeaveRequestStatus =
  | 'DRAFT'
  | 'UNIT_PENDING'
  | 'UNIT_APPROVED'
  | 'PENDING_ADMIN_APPROVAL'
  | 'APPROVED'
  | 'SIGNED'
  | 'REJECTED'
  | 'CANCELLED';
export interface LeaveRequest {
  id: string;
  userId?: string;
  soldierId?: string;
  leaveTypeId?: string;
  startDate: string;
  endDate: string;
  leaveDays: number;
  status: LeaveRequestStatus;
  submittedUnitId?: string;
  submittedUnitLevel?: number;
  reason?: string;
  notes?: string;
  unitApprovedBy?: string;
  unitApprovedDate?: string;
  unitApprovalNotes?: string;
  approvedBy?: string;
  approvedDate?: string;
  approvalNotes?: string;
  signedBy?: string;
  signedDate?: string;
  weekNumber?: number;
  utilizationPercentage?: number;
  user?: User;
  soldier?: Soldier;
  leaveType?: LeaveType;
  currentApprovingUnitId?: string | null;
  approvalHistory?: ApprovalHistoryItem[];
  createdAt: string;
  updatedAt: string;
}

// ─── DutyPeriod ────────────────────────────────────────────────────────────────
export type DutyPeriodStatus = 'UPCOMING' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED';
export interface DutyPeriod {
  id: string;
  name: string;
  description?: string;
  startDate: string;
  endDate: string;
  status: DutyPeriodStatus;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

// ─── DutyReport ────────────────────────────────────────────────────────────────
export type DutyReportStatus = 'PENDING' | 'SUBMITTED' | 'APPROVED';
export interface DutyReport {
  id: string | null;
  dutyPeriodId: string;
  unitId: string;
  unit?: Unit;
  reportedStrength: number;
  totalStrength: number;
  dutyPercentage: number;
  status: DutyReportStatus;
  submittedAt?: string | null;
  approvedAt?: string | null;
  approvedBy?: string | null;
  notes?: string | null;
  currentApprovingUnitId?: string | null;
  approvalHistory?: ApprovalHistoryItem[];
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface DutySummary {
  period: DutyPeriod;
  totalUnits: number;
  submitted: number;
  approved: number;
  pending: number;
  submittedRate: number;
}

// ─── DutyAssignment ────────────────────────────────────────────────────────────
export interface DutyAssignment {
  id: string;
  dutyPeriodId: string;
  unitId: string;
  unit?: Unit;
  soldierId: string;
  soldier?: Soldier;
  date: string; // YYYY-MM-DD
  notes?: string | null;
  createdAt: string;
  updatedAt: string;
}

// ─── UnitDutySchedule (ADMIN-level) ──────────────────────────────────────────
/** Lịch phân công đơn vị trực theo ngày do ADMIN/SUPER_ADMIN tạo */
export interface UnitDutySchedule {
  id: string;
  dutyPeriodId: string;
  unitId: string;
  unit?: Unit;
  date: string; // YYYY-MM-DD
  /** % quân số ADMIN yêu cầu; null = dùng % chung của đợt */
  dutyPercentage?: number | null;
  /** Tên chỉ huy/người phụ trách của đơn vị trong ngày trực */
  commanderName?: string | null;
  commanderId?: string | null;
  commander?: Soldier | null;
  notes?: string | null;
  createdAt: string;
  updatedAt: string;
}
