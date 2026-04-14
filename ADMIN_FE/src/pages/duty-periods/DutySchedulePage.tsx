import React, { useMemo, useState } from 'react';
import {
  App,
  Alert,
  Button,
  Card,
  Col,
  Divider,
  Form,
  Input,
  Modal,
  Progress,
  Row,
  Select,
  Space,
  Statistic,
  Table,
  Tag,
  Tooltip,
  Typography,
} from 'antd';
import {
  ArrowLeftOutlined,
  FileTextOutlined,
  PlusOutlined,
  UserOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { dutyPeriodsApi, type CreateDutyAssignmentPayload } from '@/api/duty-periods.api';
import { useAuthStore } from '@/stores/auth.store';
import type { DutyAssignment, DutyPeriod, DutyPeriodStatus, DutyReport, Soldier, Unit } from '@/types';
import { apiClient } from '@/api/axios';

const { Title, Text } = Typography;

const STATUS_COLOR: Record<DutyPeriodStatus, string> = {
  UPCOMING: 'blue',
  ACTIVE: 'green',
  COMPLETED: 'default',
  CANCELLED: 'red',
};

interface AssignFormValues {
  soldierId: string;
  notes?: string;
}

const DutySchedulePage: React.FC = () => {
  const { id: dutyPeriodId } = useParams<{ id: string }>();
  const { message } = App.useApp();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const roles: string[] = user?.roles ?? [];
  const isAdmin = roles.includes('SUPER_ADMIN') || roles.includes('SUPERADMIN') || roles.includes('ADMIN');

  const [selectedUnitId, setSelectedUnitId] = useState<string>(user?.unitId ?? '');
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [assignModal, setAssignModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form] = Form.useForm<AssignFormValues>();

  // Fetch all units for selection
  const { data: unitsData } = useQuery({
    queryKey: ['units-flat'],
    queryFn: () => apiClient.get<Unit[]>('/units'),
  });
  const units: Unit[] = unitsData?.data ?? [];

  // Fetch duty period info
  const { data: periodData } = useQuery({
    queryKey: ['duty-period', dutyPeriodId],
    queryFn: () => dutyPeriodsApi.findOne(dutyPeriodId!),
    enabled: !!dutyPeriodId,
  });
  const period: DutyPeriod | undefined = periodData?.data;

  // Fetch the unit's duty report (to show % trực context)
  const { data: reportsData } = useQuery({
    queryKey: ['duty-reports', dutyPeriodId],
    queryFn: () => dutyPeriodsApi.getReports(dutyPeriodId!),
    enabled: !!dutyPeriodId,
  });
  const allReports: DutyReport[] = reportsData?.data ?? [];
  const unitReport = useMemo(
    () => allReports.find((r) => r.unitId === selectedUnitId && r.status !== 'PENDING'),
    [allReports, selectedUnitId],
  );
  const dailyQuota = Number(unitReport?.reportedStrength ?? 0);

  // Fetch soldiers for selected unit
  const { data: soldiersData, isLoading: soldiersLoading } = useQuery({
    queryKey: ['duty-soldiers', dutyPeriodId, selectedUnitId],
    queryFn: () => dutyPeriodsApi.getSoldiersForUnit(dutyPeriodId!, selectedUnitId),
    enabled: !!dutyPeriodId && !!selectedUnitId,
  });
  const soldiers: (Soldier & { assignedDutyDays: number })[] = soldiersData?.data ?? [];

  // Fetch existing assignments for selected unit
  const { data: assignmentsData, isLoading: assignmentsLoading } = useQuery({
    queryKey: ['duty-assignments', dutyPeriodId, selectedUnitId],
    queryFn: () => dutyPeriodsApi.getAssignments(dutyPeriodId!, selectedUnitId || undefined),
    enabled: !!dutyPeriodId && !!selectedUnitId,
  });
  const assignments: DutyAssignment[] = assignmentsData?.data ?? [];

  // Build list of days in the period
  const periodDays = useMemo(() => {
    if (!period) return [];
    const days: string[] = [];
    let cur = dayjs(period.startDate);
    const end = dayjs(period.endDate);
    while (cur <= end) {
      days.push(cur.format('YYYY-MM-DD'));
      cur = cur.add(1, 'day');
    }
    return days;
  }, [period]);

  // Group assignments by date
  const assignmentsByDate = useMemo(() => {
    const map = new Map<string, DutyAssignment[]>();
    for (const a of assignments) {
      const dateKey = dayjs(a.date).format('YYYY-MM-DD');
      if (!map.has(dateKey)) map.set(dateKey, []);
      map.get(dateKey)!.push(a);
    }
    return map;
  }, [assignments]);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['duty-assignments', dutyPeriodId, selectedUnitId] });
    qc.invalidateQueries({ queryKey: ['duty-soldiers', dutyPeriodId, selectedUnitId] });
  };

  const openAssignModal = (date: string) => {
    if (isAdmin) {
      message.info('ADMIN/SUPERADMIN chỉ theo dõi tiến độ, không trực tiếp phân công');
      return;
    }
    if (!unitReport) {
      message.warning('Đơn vị cần nộp báo cáo quân số trực trước khi phân công');
      return;
    }
    const assignedOnDate = (assignmentsByDate.get(date) ?? []).length;
    if (dailyQuota > 0 && assignedOnDate >= dailyQuota) {
      message.warning(`Ngày này đã đủ quân số trực theo báo cáo (${dailyQuota} người)`);
      return;
    }
    setSelectedDate(date);
    form.resetFields();
    setAssignModal(true);
  };

  const handleAssign = async () => {
    if (!selectedDate || !dutyPeriodId || !selectedUnitId) return;
    try {
      const values = await form.validateFields();
      const payload: CreateDutyAssignmentPayload = {
        unitId: selectedUnitId,
        soldierId: values.soldierId,
        date: selectedDate,
        notes: values.notes,
      };
      setSubmitting(true);
      await dutyPeriodsApi.createAssignment(dutyPeriodId, payload);
      message.success('Đã phân công trực');
      setAssignModal(false);
      refresh();
    } catch (err: any) {
      message.error(err?.response?.data?.message || 'Phân công thất bại');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRemoveAssignment = async (assignmentId: string) => {
    if (isAdmin) {
      message.info('ADMIN/SUPERADMIN chỉ theo dõi tiến độ, không trực tiếp phân công');
      return;
    }
    try {
      await dutyPeriodsApi.deleteAssignment(assignmentId);
      message.success('Đã xóa phân công');
      refresh();
    } catch (err: any) {
      message.error(err?.response?.data?.message || 'Xóa phân công thất bại');
    }
  };

  // Soldiers already assigned to the selected date (to exclude from dropdown)
  const assignedSoldierIdsForDate = useMemo(() => {
    if (!selectedDate) return new Set<string>();
    return new Set((assignmentsByDate.get(selectedDate) ?? []).map((a) => a.soldierId));
  }, [assignmentsByDate, selectedDate]);

  // Daily schedule table
  const scheduleColumns = [
    {
      title: 'Ngày trực',
      dataIndex: 'date',
      key: 'date',
      width: 160,
      render: (date: string) => {
        const d = dayjs(date);
        const dow = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'][d.day()];
        return (
          <Space direction="vertical" size={0}>
            <span style={{ fontWeight: 600 }}>{d.format('DD/MM/YYYY')}</span>
            <Text type="secondary" style={{ fontSize: 12 }}>{dow}</Text>
          </Space>
        );
      },
    },
    {
      title: 'Quân nhân trực',
      key: 'soldiers',
      render: (_: unknown, rec: { date: string }) => {
        const dayAssignments = assignmentsByDate.get(rec.date) ?? [];
        if (dayAssignments.length === 0) {
          return <Text type="secondary" style={{ fontSize: 12 }}>Chưa phân công</Text>;
        }
        return (
          <Space wrap size={4}>
            {dayAssignments.map((a) => (
              <Tag
                key={a.id}
                closable={!isAdmin}
                onClose={
                  isAdmin
                    ? undefined
                    : (e) => {
                        e.preventDefault();
                        handleRemoveAssignment(a.id);
                      }
                }
                style={{ marginBottom: 2 }}
              >
                <UserOutlined style={{ marginRight: 4 }} />
                {a.soldier?.fullName ?? a.soldierId}
                {a.soldier?.rank?.name && (
                  <Text type="secondary" style={{ fontSize: 11, marginLeft: 4 }}>
                    ({a.soldier.rank.name})
                  </Text>
                )}
              </Tag>
            ))}
          </Space>
        );
      },
    },
    {
      title: 'Số người',
      key: 'count',
      width: 90,
      render: (_: unknown, rec: { date: string }) => {
        const count = (assignmentsByDate.get(rec.date) ?? []).length;
        return (
          <Tag color={count > 0 ? 'blue' : 'default'}>{count} người</Tag>
        );
      },
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 120,
      render: (_: unknown, rec: { date: string }) => (
        <Button
          size="small"
          type="primary"
          icon={<PlusOutlined />}
          disabled={isAdmin}
          onClick={() => openAssignModal(rec.date)}
        >
          Thêm
        </Button>
      ),
    },
  ];

  // Soldier duty summary table
  const soldierColumns = [
    {
      title: 'Quân nhân',
      key: 'soldier',
      render: (_: unknown, rec: Soldier & { assignedDutyDays: number }) => (
        <Space direction="vertical" size={0}>
          <span style={{ fontWeight: 600 }}>{rec.fullName}</span>
          {rec.rank && (
            <Text type="secondary" style={{ fontSize: 12 }}>{rec.rank.name}</Text>
          )}
        </Space>
      ),
    },
    {
      title: 'Số ngày trực (đợt này)',
      dataIndex: 'assignedDutyDays',
      key: 'assignedDutyDays',
      width: 180,
      render: (days: number) => (
        <Tag color={days > 0 ? 'blue' : 'default'}>{days} ngày</Tag>
      ),
    },
  ];

  const tableData = periodDays.map((d) => ({ date: d, key: d }));

  return (
    <div>
      <Space style={{ marginBottom: 16 }} wrap>
        <Button
          icon={<ArrowLeftOutlined />}
          onClick={() => navigate(`/duty-periods/${dutyPeriodId}/reports`)}
        >
          Quay lại
        </Button>
        <Title level={4} style={{ margin: 0 }}>
          Phân công trực
          {period && (
            <Tag
              color={STATUS_COLOR[period.status]}
              style={{ marginLeft: 10, fontWeight: 400, fontSize: 13 }}
            >
              {period.name}
            </Tag>
          )}
        </Title>
      </Space>

      {period && (
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
          message={
            <span>
              Thời gian đợt trực:{' '}
              <strong>
                {dayjs(period.startDate).format('DD/MM/YYYY')} → {dayjs(period.endDate).format('DD/MM/YYYY')}
              </strong>
              {' '}({periodDays.length} ngày)
              {period.description && ` — ${period.description}`}
            </span>
          }
        />
      )}

      {/* Unit selector + duty report context */}
      <Card style={{ marginBottom: 16 }}>
        <Row gutter={16} align="middle">
          <Col xs={24} md={10}>
            <Space direction="vertical" style={{ width: '100%' }}>
              <Text strong>Chọn đơn vị:</Text>
              <Select
                style={{ width: '100%' }}
                placeholder="Chọn đơn vị..."
                value={selectedUnitId || undefined}
                showSearch
                disabled={!isAdmin}
                optionFilterProp="label"
                onChange={(val) => setSelectedUnitId(val)}
                options={units.map((u) => ({
                  value: u.id,
                  label: `${u.name} (${u.code})`,
                }))}
              />
              {!isAdmin && (
                <Text type="secondary" style={{ fontSize: 12 }}>
                  USER chỉ được phân công lịch trực cho đơn vị của mình.
                </Text>
              )}
              {isAdmin && (
                <Text type="secondary" style={{ fontSize: 12 }}>
                  ADMIN/SUPERADMIN xem lịch và mức đáp ứng theo báo cáo, không trực tiếp phân công.
                </Text>
              )}
            </Space>
          </Col>
          {unitReport && (
            <>
              <Col xs={24} md={7}>
                <Statistic
                  title="Quân số trực / Tổng"
                  value={unitReport.reportedStrength}
                  suffix={`/ ${unitReport.totalStrength}`}
                  prefix={<UserOutlined />}
                />
              </Col>
              <Col xs={24} md={7}>
                <div>
                  <Text type="secondary" style={{ display: 'block', marginBottom: 4 }}>
                    % Quân số trực
                  </Text>
                  <Progress
                    percent={Number(unitReport.dutyPercentage)}
                    status={Number(unitReport.dutyPercentage) >= 50 ? 'normal' : 'exception'}
                    strokeColor={unitReport.status === 'APPROVED' ? '#722ed1' : undefined}
                  />
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    Định mức mỗi ngày theo báo cáo: {dailyQuota} người
                  </Text>
                  {unitReport.status === 'APPROVED' && (
                    <Tag color="purple" style={{ marginTop: 4 }}>Đã phê duyệt</Tag>
                  )}
                </div>
              </Col>
            </>
          )}
          {selectedUnitId && !unitReport && (
            <Col xs={24} md={14}>
              <Alert
                type="warning"
                showIcon
                message="Đơn vị này chưa nộp báo cáo quân số trực"
                style={{ marginTop: 8 }}
              />
            </Col>
          )}
        </Row>
      </Card>

      {selectedUnitId && !unitReport && (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 16 }}
          message="Cần nộp báo cáo quân số trực trước khi chọn người trực theo ngày."
        />
      )}

      {selectedUnitId ? (
        <Row gutter={16}>
          {/* Schedule table */}
          <Col xs={24} lg={16}>
            <Card
              title={
                <Space>
                  <FileTextOutlined />
                  <span>Lịch phân công trực</span>
                  <Tag color="blue">{assignments.length} lượt phân công</Tag>
                </Space>
              }
            >
              <Table
                rowKey="date"
                dataSource={tableData}
                columns={scheduleColumns}
                loading={assignmentsLoading}
                pagination={false}
                size="small"
              />
            </Card>
          </Col>

          {/* Soldier duty summary */}
          <Col xs={24} lg={8}>
            <Card
              title={
                <Space>
                  <UserOutlined />
                  <span>Danh sách quân nhân</span>
                  <Tag>{soldiers.length} người</Tag>
                </Space>
              }
            >
              <Table
                rowKey="id"
                dataSource={soldiers}
                columns={soldierColumns}
                loading={soldiersLoading}
                pagination={{ pageSize: 10, size: 'small' }}
                size="small"
              />
            </Card>
          </Col>
        </Row>
      ) : (
        <Alert type="info" showIcon message="Vui lòng chọn đơn vị để xem và phân công lịch trực" />
      )}

      {/* Add assignment modal */}
      <Modal
        open={assignModal}
        title={
          selectedDate
            ? `Phân công trực — ${dayjs(selectedDate).format('dddd, DD/MM/YYYY')}`
            : 'Phân công trực'
        }
        onCancel={() => setAssignModal(false)}
        destroyOnClose
        footer={[
          <Button key="cancel" onClick={() => setAssignModal(false)}>Hủy</Button>,
          <Button key="ok" type="primary" loading={submitting} onClick={handleAssign}>
            Phân công
          </Button>,
        ]}
      >
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item
            name="soldierId"
            label="Chọn quân nhân trực"
            rules={[{ required: true, message: 'Vui lòng chọn quân nhân' }]}
          >
            <Select
              showSearch
              placeholder="Tìm tên quân nhân..."
              optionFilterProp="label"
              options={soldiers
                .filter((s) => !assignedSoldierIdsForDate.has(s.id))
                .sort((a, b) => a.assignedDutyDays - b.assignedDutyDays)
                .map((s) => ({
                  value: s.id,
                  label: `${s.fullName}${s.rank ? ` (${s.rank.name})` : ''}`,
                  disabled: false,
                }))}
            />
          </Form.Item>
          <Form.Item name="notes" label="Ghi chú">
            <Input.TextArea rows={2} placeholder="Ghi chú (không bắt buộc)..." />
          </Form.Item>
        </Form>
        {selectedDate && (
          <>
            <Divider style={{ margin: '8px 0' }} />
            <Text type="secondary" style={{ fontSize: 12 }}>
              Đã phân công: {(assignmentsByDate.get(selectedDate) ?? []).length} quân nhân
              {dailyQuota > 0 ? ` / ${dailyQuota} theo định mức` : ''}
            </Text>
          </>
        )}
      </Modal>
    </div>
  );
};

export default DutySchedulePage;
