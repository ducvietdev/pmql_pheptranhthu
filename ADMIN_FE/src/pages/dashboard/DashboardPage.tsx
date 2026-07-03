import React from 'react';
import {
  Alert,
  Card,
  Col,
  Empty,
  List,
  Progress,
  Row,
  Space,
  Statistic,
  Table,
  Tag,
  Typography,
} from 'antd';
import {
  CalendarOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  UserOutlined,
  TeamOutlined,
  ApartmentOutlined,
  AuditOutlined,
} from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';
import { dutyPeriodsApi } from '@/api/duty-periods.api';
import { leavesApi } from '@/api/leaves.api';
import { soldiersApi } from '@/api/soldiers.api';
import { unitsApi } from '@/api/units.api';
import { usersApi } from '@/api/users.api';
import type {
  DutyPeriod,
  DutyReport,
  LeaveRequestStatus,
  User,
} from '@/types';
import { formatDate, getUserDisplayName, getUserRoleNames } from '@/utils';
import { useAuthStore } from '@/stores/auth.store';

const { Title, Text } = Typography;

const leaveStatusMeta: Record<LeaveRequestStatus, { label: string; color: string }> = {
  DRAFT: { label: 'Nháp', color: '#8c8c8c' },
  UNIT_PENDING: { label: 'Chờ đơn vị duyệt', color: '#faad14' },
  UNIT_APPROVED: { label: 'Đơn vị đã duyệt', color: '#2f54eb' },
  PENDING_ADMIN_APPROVAL: { label: 'Chờ ADMIN duyệt', color: '#d48806' },
  APPROVED: { label: 'Đã duyệt (chờ ký)', color: '#52c41a' },
  SIGNED: { label: 'Đã ký hoàn tất', color: '#1677ff' },
  REJECTED: { label: 'Từ chối', color: '#ff4d4f' },
  CANCELLED: { label: 'Đã hủy', color: '#bfbfbf' },
};

const dutyPeriodStatusMeta: Record<DutyPeriod['status'], { label: string; color: string }> = {
  UPCOMING: { label: 'Sắp diễn ra', color: '#1677ff' },
  ACTIVE: { label: 'Đang diễn ra', color: '#52c41a' },
  COMPLETED: { label: 'Hoàn thành', color: '#722ed1' },
  CANCELLED: { label: 'Đã hủy', color: '#ff4d4f' },
};

const dutyReportStatusMeta: Record<DutyReport['status'], { label: string; color: string }> = {
  PENDING: { label: 'Chưa nộp', color: '#faad14' },
  SUBMITTED: { label: 'Đã nộp', color: '#1677ff' },
  APPROVED: { label: 'Đã duyệt', color: '#52c41a' },
};

function DashboardBars({
  items,
  emptyText,
}: {
  items: Array<{ label: string; value: number; color: string; extra?: string }>;
  emptyText: string;
}) {
  const maxValue = items.reduce((max, item) => Math.max(max, item.value), 0);

  if (!items.length) {
    return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={emptyText} />;
  }

  return (
    <Space direction="vertical" size={14} style={{ width: '100%' }}>
      {items.map((item) => {
        const widthPercent = maxValue > 0 ? Math.max((item.value / maxValue) * 100, item.value > 0 ? 8 : 0) : 0;

        return (
          <div key={item.label}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                gap: 12,
                marginBottom: 6,
                flexWrap: 'wrap',
              }}
            >
              <Text strong>{item.label}</Text>
              <Text type="secondary">
                {item.value}
                {item.extra ? ` · ${item.extra}` : ''}
              </Text>
            </div>
            <div
              style={{
                width: '100%',
                height: 10,
                borderRadius: 999,
                background: '#f0f2f5',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${widthPercent}%`,
                  height: '100%',
                  borderRadius: 999,
                  background: item.color,
                  transition: 'width 0.3s ease',
                }}
              />
            </div>
          </div>
        );
      })}
    </Space>
  );
}

const DashboardPage: React.FC = () => {
  const user = useAuthStore((s) => s.user);
  const roles = user?.roles ?? [];
  const isAdmin = roles.includes('ADMIN') || roles.includes('SUPER_ADMIN') || roles.includes('SUPERADMIN');

  const { data: adminData, isLoading: isAdminLoading } = useQuery({
    queryKey: ['dashboard', 'admin'],
    queryFn: async () => {
      const [usersRes, soldiersRes, unitsRes, leaveRes, dutyPeriodsRes] = await Promise.all([
        usersApi.listAll({ page: 1, pageSize: 200 }),
        soldiersApi.list({ page: 1, pageSize: 1000 }),
        unitsApi.findAll(),
        leavesApi.requests.findAll(),
        dutyPeriodsApi.findAll(),
      ]);

      const dutyPeriods = [...dutyPeriodsRes.data].sort(
        (left, right) => new Date(right.startDate).getTime() - new Date(left.startDate).getTime(),
      );

      const periodSummaries = await Promise.all(
        dutyPeriods.slice(0, 4).map(async (period) => ({
          period,
          summary: (await dutyPeriodsApi.getSummary(period.id)).data,
        })),
      );

      return {
        users: usersRes.data.data,
        totalUsers: usersRes.data.total,
        soldiers: soldiersRes.data.data,
        units: unitsRes.data,
        leaveRequests: leaveRes.data,
        dutyPeriods,
        periodSummaries,
      };
    },
    enabled: isAdmin,
  });

  const { data: userData, isLoading: isUserLoading } = useQuery({
    queryKey: ['dashboard', 'user', user?.unitId],
    queryFn: async () => {
      const dutyPeriodsRes = await dutyPeriodsApi.findAll();
      const dutyPeriods = [...dutyPeriodsRes.data].sort(
        (left, right) => new Date(right.startDate).getTime() - new Date(left.startDate).getTime(),
      );

      const recentPeriods = dutyPeriods.slice(0, 4);
      const recentReports = await Promise.all(
        recentPeriods.map(async (period) => {
          const [reportRes, summaryRes] = await Promise.all([
            dutyPeriodsApi.getReports(period.id),
            dutyPeriodsApi.getSummary(period.id),
          ]);

          return {
            period,
            report: reportRes.data[0] ?? null,
            summary: summaryRes.data,
          };
        }),
      );

      return {
        dutyPeriods,
        recentReports,
      };
    },
    enabled: !isAdmin,
  });

  const recentUsers: User[] = adminData?.users.slice(0, 5) ?? [];
  const totalUsers = adminData?.totalUsers ?? 0;
  const totalSoldiers = adminData?.soldiers.length ?? 0;
  const totalUnits = adminData?.units.length ?? 0;
  const totalLeaveRequests = adminData?.leaveRequests.length ?? 0;
  const activeDutyPeriods = adminData?.dutyPeriods.filter((period) => period.status === 'ACTIVE').length ?? 0;

  const roleBars = Object.entries(
    (adminData?.users ?? []).reduce<Record<string, number>>((accumulator, currentUser) => {
      for (const roleName of getUserRoleNames(currentUser.userRoles)) {
        accumulator[roleName] = (accumulator[roleName] ?? 0) + 1;
      }
      return accumulator;
    }, {}),
  )
    .sort((left, right) => right[1] - left[1])
    .map(([label, value]) => ({ label, value, color: '#1677ff' }));

  const soldiersByUnitBars = Object.entries(
    (adminData?.soldiers ?? []).reduce<Record<string, number>>((accumulator, soldier) => {
      if (soldier.unitId) {
        accumulator[soldier.unitId] = (accumulator[soldier.unitId] ?? 0) + 1;
      }
      return accumulator;
    }, {}),
  )
    .map(([unitId, value]) => {
      const unit = adminData?.units.find((item) => item.id === unitId);
      return {
        label: unit?.name ?? 'Chưa xác định đơn vị',
        value,
        color: '#52c41a',
      };
    })
    .sort((left, right) => right.value - left.value)
    .slice(0, 6);

  const leaveStatusBars = Object.entries(
    (adminData?.leaveRequests ?? []).reduce<Record<string, number>>((accumulator, leaveRequest) => {
      accumulator[leaveRequest.status] = (accumulator[leaveRequest.status] ?? 0) + 1;
      return accumulator;
    }, {}),
  )
    .map(([status, value]) => ({
      label: leaveStatusMeta[status as LeaveRequestStatus]?.label ?? status,
      value,
      color: leaveStatusMeta[status as LeaveRequestStatus]?.color ?? '#1677ff',
    }))
    .sort((left, right) => right.value - left.value);

  const dutyStatusBars = Object.entries(
    (adminData?.dutyPeriods ?? []).reduce<Record<string, number>>((accumulator, dutyPeriod) => {
      accumulator[dutyPeriod.status] = (accumulator[dutyPeriod.status] ?? 0) + 1;
      return accumulator;
    }, {}),
  )
    .map(([status, value]) => ({
      label: dutyPeriodStatusMeta[status as DutyPeriod['status']]?.label ?? status,
      value,
      color: dutyPeriodStatusMeta[status as DutyPeriod['status']]?.color ?? '#1677ff',
    }))
    .sort((left, right) => right.value - left.value);

  const averageSubmittedRate = adminData?.periodSummaries.length
    ? Math.round(
        adminData.periodSummaries.reduce(
          (total, item) => total + item.summary.submittedRate,
          0,
        ) / adminData.periodSummaries.length,
      )
    : 0;

  const approvedRecentReports = userData?.recentReports.filter((item) => item.report?.status === 'APPROVED').length ?? 0;
  const submittedRecentReports =
    userData?.recentReports.filter((item) => item.report && item.report.status !== 'PENDING').length ?? 0;
  const averageDutyPercentage = userData?.recentReports.length
    ? Math.round(
        userData.recentReports.reduce((total, item) => total + (item.report?.dutyPercentage ?? 0), 0) /
          userData.recentReports.length,
      )
    : 0;
  const userActiveDutyPeriods = userData?.dutyPeriods.filter((period) => period.status === 'ACTIVE').length ?? 0;

  const userColumns = [
    {
      title: 'Họ tên / Email',
      dataIndex: 'email',
      key: 'email',
      render: (_: string, record: User) => (
        <Space direction="vertical" size={0}>
          <span style={{ fontWeight: 500 }}>{getUserDisplayName(record)}</span>
          <span style={{ color: '#888', fontSize: 12 }}>{record.email}</span>
        </Space>
      ),
    },
    {
      title: 'Vai trò',
      key: 'roles',
      render: (_: unknown, record: User) =>
        getUserRoleNames(record.userRoles).map((r) => (
          <Tag key={r} color="blue">{r}</Tag>
        )),
    },
    {
      title: 'Trạng thái',
      dataIndex: 'blocked',
      key: 'blocked',
      render: (blocked: boolean) =>
        blocked
          ? <Tag color="red">Bị khóa</Tag>
          : <Tag color="green">Hoạt động</Tag>,
    },
    {
      title: 'Đăng nhập lần cuối',
      dataIndex: 'lastLogin',
      key: 'lastLogin',
      render: (v: string) => formatDate(v),
    },
  ];

  return (
    <div>
      <Title level={4} style={{ marginBottom: 24 }}>Tổng quan hệ thống</Title>

      {isAdmin ? (
        <>
          <Alert
            type="info"
            showIcon
            style={{ marginBottom: 16 }}
            message="Dashboard quản trị"
            description="Theo dõi nhanh quân số, tiến độ báo cáo đợt trực, trạng thái nghỉ phép và phân bổ tài khoản trong toàn hệ thống."
          />

          <Row gutter={[16, 16]}>
            <Col xs={24} sm={12} lg={6}>
              <Card hoverable loading={isAdminLoading}>
                <Statistic
                  title="Người dùng"
                  value={totalUsers}
                  prefix={<UserOutlined style={{ color: '#1a3a6b' }} />}
                />
              </Card>
            </Col>
            <Col xs={24} sm={12} lg={6}>
              <Card hoverable loading={isAdminLoading}>
                <Statistic
                  title="Quân nhân"
                  value={totalSoldiers}
                  prefix={<TeamOutlined style={{ color: '#52c41a' }} />}
                />
              </Card>
            </Col>
            <Col xs={24} sm={12} lg={6}>
              <Card hoverable loading={isAdminLoading}>
                <Statistic
                  title="Đơn vị"
                  value={totalUnits}
                  prefix={<ApartmentOutlined style={{ color: '#722ed1' }} />}
                />
              </Card>
            </Col>
            <Col xs={24} sm={12} lg={6}>
              <Card hoverable loading={isAdminLoading}>
                <Statistic
                  title="Đợt trực đang diễn ra"
                  value={activeDutyPeriods}
                  prefix={<CalendarOutlined style={{ color: '#fa8c16' }} />}
                />
              </Card>
            </Col>
          </Row>

          <Row gutter={[16, 16]} style={{ marginTop: 8 }}>
            <Col xs={24} lg={8}>
              <Card title="Tỷ lệ nộp báo cáo gần đây" loading={isAdminLoading}>
                <div style={{ display: 'flex', justifyContent: 'center' }}>
                  <Progress
                    type="dashboard"
                    percent={averageSubmittedRate}
                    strokeColor="#1677ff"
                    format={(percent) => `${percent ?? 0}%`}
                  />
                </div>
                <Text type="secondary">
                  Trung bình trên {adminData?.periodSummaries.length ?? 0} đợt trực gần nhất.
                </Text>
              </Card>
            </Col>
            <Col xs={24} lg={8}>
              <Card title="Trạng thái nghỉ phép" loading={isAdminLoading}>
                <DashboardBars
                  items={leaveStatusBars}
                  emptyText="Chưa có hồ sơ nghỉ phép để thống kê"
                />
              </Card>
            </Col>
            <Col xs={24} lg={8}>
              <Card title="Trạng thái đợt trực" loading={isAdminLoading}>
                <DashboardBars
                  items={dutyStatusBars}
                  emptyText="Chưa có đợt trực để thống kê"
                />
              </Card>
            </Col>
          </Row>

          <Row gutter={[16, 16]} style={{ marginTop: 8 }}>
            <Col xs={24} lg={12}>
              <Card title="Tiến độ báo cáo các đợt trực gần đây" loading={isAdminLoading}>
                {!adminData?.periodSummaries.length ? (
                  <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chưa có dữ liệu đợt trực" />
                ) : (
                  <Space direction="vertical" size={18} style={{ width: '100%' }}>
                    {adminData.periodSummaries.map(({ period, summary }) => (
                      <div key={period.id}>
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: 12,
                            marginBottom: 6,
                            flexWrap: 'wrap',
                          }}
                        >
                          <div>
                            <Text strong>{period.name}</Text>
                            <div>
                              <Text type="secondary">
                                {formatDate(period.startDate, 'DD/MM/YYYY')} - {formatDate(period.endDate, 'DD/MM/YYYY')}
                              </Text>
                            </div>
                          </div>
                          <Tag color={dutyPeriodStatusMeta[period.status].color}>{dutyPeriodStatusMeta[period.status].label}</Tag>
                        </div>
                        <Progress
                          percent={summary.submittedRate}
                          strokeColor="#1677ff"
                          format={(percent) => `${percent ?? 0}%`}
                        />
                        <Space size={16} wrap>
                          <Text type="secondary">Đã nộp: {summary.submitted}</Text>
                          <Text type="secondary">Đã duyệt: {summary.approved}</Text>
                          <Text type="secondary">Chưa nộp: {summary.pending}</Text>
                        </Space>
                      </div>
                    ))}
                  </Space>
                )}
              </Card>
            </Col>
            <Col xs={24} lg={12}>
              <Card title="Phân bổ quân nhân theo đơn vị" loading={isAdminLoading}>
                <DashboardBars
                  items={soldiersByUnitBars}
                  emptyText="Chưa có dữ liệu quân nhân theo đơn vị"
                />
              </Card>
            </Col>
          </Row>

          <Row gutter={[16, 16]} style={{ marginTop: 8 }}>
            <Col xs={24} lg={10}>
              <Card title="Cơ cấu tài khoản theo vai trò" loading={isAdminLoading}>
                <DashboardBars
                  items={roleBars}
                  emptyText="Chưa có dữ liệu vai trò"
                />
              </Card>
            </Col>
            <Col xs={24} lg={14}>
              <Card
                title="Người dùng gần đây"
                extra={<Text type="secondary">Tổng hồ sơ nghỉ phép: {totalLeaveRequests}</Text>}
                style={{ height: '100%' }}
                loading={isAdminLoading}
              >
                {recentUsers.length > 0 ? (
                  <Table
                    dataSource={recentUsers}
                    columns={userColumns}
                    rowKey="id"
                    pagination={false}
                    size="small"
                  />
                ) : (
                  <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chưa có người dùng" />
                )}
              </Card>
            </Col>
          </Row>
        </>
      ) : (
        <>
          <Alert
            type="success"
            showIcon
            style={{ marginBottom: 16 }}
            message="Dashboard đơn vị"
            description="Theo dõi nhanh tiến độ báo cáo quân số trực của đơn vị bạn trên các đợt trực gần đây."
          />

          <Row gutter={[16, 16]}>
            <Col xs={24} sm={12} lg={6}>
              <Card hoverable loading={isUserLoading}>
                <Statistic
                  title="Đợt trực đang diễn ra"
                  value={userActiveDutyPeriods}
                  prefix={<CalendarOutlined style={{ color: '#1677ff' }} />}
                />
              </Card>
            </Col>
            <Col xs={24} sm={12} lg={6}>
              <Card hoverable loading={isUserLoading}>
                <Statistic
                  title="Báo cáo đã nộp"
                  value={submittedRecentReports}
                  prefix={<ClockCircleOutlined style={{ color: '#faad14' }} />}
                />
              </Card>
            </Col>
            <Col xs={24} sm={12} lg={6}>
              <Card hoverable loading={isUserLoading}>
                <Statistic
                  title="Báo cáo đã duyệt"
                  value={approvedRecentReports}
                  prefix={<CheckCircleOutlined style={{ color: '#52c41a' }} />}
                />
              </Card>
            </Col>
            <Col xs={24} sm={12} lg={6}>
              <Card hoverable loading={isUserLoading}>
                <Statistic
                  title="Tỷ lệ quân số trực TB"
                  value={averageDutyPercentage}
                  suffix="%"
                  prefix={<AuditOutlined style={{ color: '#722ed1' }} />}
                />
              </Card>
            </Col>
          </Row>

          <Row gutter={[16, 16]} style={{ marginTop: 8 }}>
            <Col xs={24} lg={10}>
              <Card title="Tỷ lệ quân số trực gần đây" loading={isUserLoading}>
                <div style={{ display: 'flex', justifyContent: 'center' }}>
                  <Progress
                    type="dashboard"
                    percent={averageDutyPercentage}
                    strokeColor="#722ed1"
                    format={(percent) => `${percent ?? 0}%`}
                  />
                </div>
                <Text type="secondary">
                  Tính trung bình trên {userData?.recentReports.length ?? 0} đợt trực gần nhất của đơn vị bạn.
                </Text>
              </Card>
            </Col>
            <Col xs={24} lg={14}>
              <Card title="Tình trạng báo cáo theo đợt trực" loading={isUserLoading}>
                {!userData?.recentReports.length ? (
                  <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chưa có dữ liệu báo cáo đợt trực" />
                ) : (
                  <Space direction="vertical" size={18} style={{ width: '100%' }}>
                    {userData.recentReports.map(({ period, report, summary }) => (
                      <div key={period.id}>
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            gap: 12,
                            marginBottom: 6,
                            flexWrap: 'wrap',
                          }}
                        >
                          <div>
                            <Text strong>{period.name}</Text>
                            <div>
                              <Text type="secondary">
                                {formatDate(period.startDate, 'DD/MM/YYYY')} - {formatDate(period.endDate, 'DD/MM/YYYY')}
                              </Text>
                            </div>
                          </div>
                          <Tag color={dutyReportStatusMeta[report?.status ?? 'PENDING'].color}>
                            {dutyReportStatusMeta[report?.status ?? 'PENDING'].label}
                          </Tag>
                        </div>
                        <Progress
                          percent={Math.round(report?.dutyPercentage ?? 0)}
                          strokeColor={dutyReportStatusMeta[report?.status ?? 'PENDING'].color}
                          format={(percent) => `${percent ?? 0}% quân số trực`}
                        />
                        <Space size={16} wrap>
                          <Text type="secondary">Quân số trực: {report?.reportedStrength ?? 0}</Text>
                          <Text type="secondary">Tổng quân số: {report?.totalStrength ?? 0}</Text>
                          <Text type="secondary">Tiến độ nộp: {summary.submittedRate}%</Text>
                        </Space>
                      </div>
                    ))}
                  </Space>
                )}
              </Card>
            </Col>
          </Row>

          <Row gutter={[16, 16]} style={{ marginTop: 8 }}>
            <Col xs={24} lg={12}>
              <Card title="Lịch đợt trực gần nhất" loading={isUserLoading}>
                {!userData?.dutyPeriods.length ? (
                  <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chưa có đợt trực" />
                ) : (
                  <List
                    dataSource={userData.dutyPeriods.slice(0, 5)}
                    renderItem={(period) => (
                      <List.Item>
                        <List.Item.Meta
                          title={<Text strong>{period.name}</Text>}
                          description={`${formatDate(period.startDate, 'DD/MM/YYYY')} - ${formatDate(period.endDate, 'DD/MM/YYYY')}`}
                        />
                        <Tag color={dutyPeriodStatusMeta[period.status].color}>{dutyPeriodStatusMeta[period.status].label}</Tag>
                      </List.Item>
                    )}
                  />
                )}
              </Card>
            </Col>
            <Col xs={24} lg={12}>
              <Card title="Tiến độ theo dõi đơn vị" loading={isUserLoading}>
                <DashboardBars
                  items={(userData?.recentReports ?? []).map(({ period, report }) => ({
                    label: period.name,
                    value: Math.round(report?.dutyPercentage ?? 0),
                    color: dutyReportStatusMeta[report?.status ?? 'PENDING'].color,
                    extra: dutyReportStatusMeta[report?.status ?? 'PENDING'].label,
                  }))}
                  emptyText="Chưa có dữ liệu để vẽ biểu đồ"
                />
              </Card>
            </Col>
          </Row>
        </>
      )}
    </div>
  );
};

export default DashboardPage;
