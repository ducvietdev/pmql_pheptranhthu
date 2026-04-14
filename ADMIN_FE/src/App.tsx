import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { Spin } from 'antd';
import MainLayout from '@/layouts/MainLayout';
import AuthLayout from '@/layouts/AuthLayout';

// Lazy-loaded pages
const LoginPage = lazy(() => import('@/pages/auth/LoginPage'));
const ChangePasswordPage = lazy(() => import('@/pages/auth/ChangePasswordPage'));
const DashboardPage = lazy(() => import('@/pages/dashboard/DashboardPage'));
const UsersPage = lazy(() => import('@/pages/users'));
const SoldiersPage = lazy(() => import('@/pages/soldiers'));
const RolesPage = lazy(() => import('@/pages/roles'));
const PermissionsPage = lazy(() => import('@/pages/permissions'));
const UnitsPage = lazy(() => import('@/pages/units'));
const LeavesPage = lazy(() => import('@/pages/leaves'));
const NghiPhepPage = lazy(() => import('@/pages/leaves/NghiPhepPage'));
const TranhThuPage = lazy(() => import('@/pages/leaves/TranhThuPage'));
const RanksPage = lazy(() => import('@/pages/ranks'));
const RankGroupsPage = lazy(() => import('@/pages/rank-groups'));
const LeaveTypesPage = lazy(() => import('@/pages/leave-types'));
const UnitTypesPage = lazy(() => import('@/pages/unit-types'));
const YearCalendarPage = lazy(() => import('@/pages/calendar'));
const SystemDataPage = lazy(() => import('@/pages/system-data'));
const DutyPeriodsPage = lazy(() => import('@/pages/duty-periods/DutyPeriodsPage'));
const DutyReportsPage = lazy(() => import('@/pages/duty-periods/DutyReportsPage'));
const DutySchedulePage = lazy(() => import('@/pages/duty-periods/DutySchedulePage'));

const Loader = (
  <div style={{ display: 'flex', justifyContent: 'center', padding: 80 }}>
    <Spin size="large" />
  </div>
);

const App: React.FC = () => (
  <Suspense fallback={Loader}>
    <Routes>
      {/* Public routes */}
      <Route element={<AuthLayout />}>
        <Route path="/login" element={<LoginPage />} />
      </Route>

      {/* Protected routes */}
      <Route element={<MainLayout />}>
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/users" element={<UsersPage />} />
          <Route path="/soldiers" element={<SoldiersPage />} />
        <Route path="/roles" element={<RolesPage />} />
        <Route path="/permissions" element={<PermissionsPage />} />
        <Route path="/units" element={<UnitsPage />} />
        <Route path="/ranks" element={<RanksPage />} />
        <Route path="/rank-groups" element={<RankGroupsPage />} />
        <Route path="/leave-types" element={<LeaveTypesPage />} />
        <Route path="/unit-types" element={<UnitTypesPage />} />
        <Route path="/leaves" element={<LeavesPage />} />
        <Route path="/leaves/nghi-phep" element={<NghiPhepPage />} />
        <Route path="/leaves/tranh-thu" element={<TranhThuPage />} />
        <Route path="/calendar" element={<YearCalendarPage />} />
        <Route path="/system-data" element={<SystemDataPage />} />
        <Route path="/duty-periods" element={<DutyPeriodsPage />} />
        <Route path="/duty-periods/:id/reports" element={<DutyReportsPage />} />
        <Route path="/duty-periods/:id/schedule" element={<DutySchedulePage />} />
        <Route path="/change-password" element={<ChangePasswordPage />} />
      </Route>

      {/* Catch-all */}
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  </Suspense>
);

export default App;
