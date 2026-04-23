import React, { useMemo, useState } from 'react';
import {
  App, Alert, Button, Card, Col, Divider, Form, Input, Modal,
  Progress, Row, Select, Space, Statistic, Table, Tag, Typography,
  Tooltip,
} from 'antd';
import { EditOutlined, FileTextOutlined, PlusOutlined, TeamOutlined, UserOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { dutyPeriodsApi, type CreateDutyAssignmentPayload } from '@/api/duty-periods.api';
import type { DutyAssignment, DutyPeriod, DutyReport, Soldier, Unit, UnitDutySchedule } from '@/types';
import { apiClient } from '@/api/axios';

const { Text } = Typography;

interface Props {
  dutyPeriodId: string;
  period?: DutyPeriod;
  userUnitId: string;
}

const UserDutyScheduleView: React.FC<Props> = ({ dutyPeriodId, period, userUnitId }) => {
  const { message } = App.useApp();
  const qc = useQueryClient();
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [assignModal, setAssignModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form] = Form.useForm<{ soldierId: string; notes?: string }>();
  const [commanderForm] = Form.useForm();
  const [commanderModal, setCommanderModal] = useState(false);
  const [commanderLoading, setCommanderLoading] = useState(false);

  const { data: reportsData } = useQuery({
    queryKey: ['duty-reports', dutyPeriodId],
    queryFn: () => dutyPeriodsApi.getReports(dutyPeriodId),
    enabled: !!dutyPeriodId,
  });
  const allReports: DutyReport[] = reportsData?.data ?? [];
  const unitReport = allReports.find(r => r.unitId === userUnitId && r.status !== 'PENDING');
  const dailyQuota = Number(unitReport?.reportedStrength ?? 0);

  const { data: soldiersData, isLoading: soldiersLoading } = useQuery({
    queryKey: ['duty-soldiers', dutyPeriodId, userUnitId],
    queryFn: () => dutyPeriodsApi.getSoldiersForUnit(dutyPeriodId, userUnitId),
    enabled: !!dutyPeriodId && !!userUnitId,
  });
  const soldiers: (Soldier & { assignedDutyDays: number })[] = soldiersData?.data ?? [];

  const { data: assignmentsData, isLoading: assignmentsLoading } = useQuery({
    queryKey: ['duty-assignments', dutyPeriodId, userUnitId],
    queryFn: () => dutyPeriodsApi.getAssignments(dutyPeriodId, userUnitId),
    enabled: !!dutyPeriodId && !!userUnitId,
  });
  const assignments: DutyAssignment[] = assignmentsData?.data ?? [];

  const { data: unitSchedulesData } = useQuery({
    queryKey: ['unit-duty-schedules', dutyPeriodId],
    queryFn: () => dutyPeriodsApi.getUnitSchedules(dutyPeriodId),
    enabled: !!dutyPeriodId,
  });
  const unitSchedules: UnitDutySchedule[] = unitSchedulesData?.data ?? [];
  // Filter schedules for this unit
  const mySchedules = unitSchedules.filter(s => s.unitId === userUnitId);
  const generalSchedule = mySchedules.find(s => s.date === null || s.date === undefined);
  const dailySchedules = mySchedules.filter(s => s.date !== null && s.date !== undefined);
  const dailyScheduleMap = new Map(dailySchedules.map(s => [dayjs(s.date).format('YYYY-MM-DD'), s]));

  const periodDays = useMemo(() => {
    if (!period) return [];
    const days: string[] = [];
    let cur = dayjs(period.startDate);
    const end = dayjs(period.endDate);
    while (!cur.isAfter(end)) {
      days.push(cur.format('YYYY-MM-DD'));
      cur = cur.add(1, 'day');
    }
    return days;
  }, [period]);

  const assignmentsByDate = useMemo(() => {
    const map = new Map<string, DutyAssignment[]>();
    for (const a of assignments) {
      const key = dayjs(a.date).format('YYYY-MM-DD');
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(a);
    }
    return map;
  }, [assignments]);

  const assignedSoldierIdsForDate = useMemo(() => {
    if (!selectedDate) return new Set<string>();
    return new Set((assignmentsByDate.get(selectedDate) ?? []).map(a => a.soldierId));
  }, [assignmentsByDate, selectedDate]);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['duty-assignments', dutyPeriodId, userUnitId] });
    qc.invalidateQueries({ queryKey: ['duty-soldiers', dutyPeriodId, userUnitId] });
  };

  const openAssign = (date: string) => {
    if (!unitReport) { message.warning('Đơn vị cần nộp báo cáo quân số trực trước'); return; }
    const cnt = (assignmentsByDate.get(date) ?? []).length;
    if (dailyQuota > 0 && cnt >= dailyQuota) {
      message.warning(`Ngày này đã đủ quân số (${dailyQuota} người)`); return;
    }
    setSelectedDate(date);
    form.resetFields();
    setAssignModal(true);
  };

  const handleAssign = async () => {
    if (!selectedDate || !userUnitId) return;
    try {
      const vals = await form.validateFields();
      const payload: CreateDutyAssignmentPayload = {
        unitId: userUnitId,
        soldierId: vals.soldierId,
        date: selectedDate,
        notes: vals.notes,
      };
      setSubmitting(true);
      await dutyPeriodsApi.createAssignment(dutyPeriodId, payload);
      message.success('Đã phân công trực');
      setAssignModal(false);
      refresh();
    } catch (err: any) {
      if (err?.response) message.error(err.response.data?.message || 'Phân công thất bại');
    } finally { setSubmitting(false); }
  };

  const handleRemove = async (id: string) => {
    try {
      await dutyPeriodsApi.deleteAssignment(id);
      message.success('Đã xóa phân công');
      refresh();
    } catch (err: any) {
      message.error(err?.response?.data?.message || 'Xóa thất bại');
    }
  };

  const openCommanderModal = (date: string) => {
    setSelectedDate(date);
    const existing = dailyScheduleMap.get(date);
    commanderForm.setFieldsValue({
      commanderId: existing?.commanderId,
      commanderName: existing?.commanderName,
      notes: existing?.notes,
    });
    setCommanderModal(true);
  };

  const handleSaveCommander = async () => {
    if (!selectedDate || !userUnitId) return;
    try {
      const vals = await commanderForm.validateFields();
      const existing = dailyScheduleMap.get(selectedDate);
      
      setCommanderLoading(true);
      if (existing) {
        await dutyPeriodsApi.updateUnitSchedule(existing.id, {
          commanderId: vals.commanderId,
          commanderName: vals.commanderName,
          notes: vals.notes,
        });
      } else {
        await dutyPeriodsApi.createUnitSchedule(dutyPeriodId, {
          unitId: userUnitId,
          date: selectedDate,
          commanderId: vals.commanderId,
          commanderName: vals.commanderName,
          notes: vals.notes,
        });
      }
      message.success('Đã cập nhật chỉ huy trực');
      setCommanderModal(false);
      qc.invalidateQueries({ queryKey: ['unit-duty-schedules', dutyPeriodId] });
    } catch (err: any) {
      if (err?.response) message.error(err.response.data?.message || 'Thất bại');
    } finally { setCommanderLoading(false); }
  };

  const scheduleColumns = [
    {
      title: 'Ngày trực',
      dataIndex: 'date',
      key: 'date',
      width: 150,
      render: (d: string) => {
        const daily = dailyScheduleMap.get(d);
        const dow = ['CN','T2','T3','T4','T5','T6','T7'][dayjs(d).day()];
        const pct = daily?.dutyPercentage ?? generalSchedule?.dutyPercentage;
        
        return (
          <Space direction="vertical" size={0}>
            <Space>
              <Text strong>{dayjs(d).format('DD/MM/YYYY')}</Text>
              {(daily || generalSchedule) && (
                <Tooltip title={daily?.notes || generalSchedule?.notes}>
                  <Tag color="orange" style={{ fontSize: 10 }}>
                    {pct != null ? `${pct}%` : 'Lịch trực'}
                  </Tag>
                </Tooltip>
              )}
            </Space>
            {daily?.commanderId || daily?.commanderName ? (
              <Text type="warning" style={{ fontSize: 11, fontWeight: 500 }}>
                <TeamOutlined /> {daily.commander?.fullName || daily.commanderName}
              </Text>
            ) : (
              <Button size="small" type="link" style={{ padding: 0, height: 'auto', fontSize: 11 }} onClick={() => openCommanderModal(d)}>
                + Phân chỉ huy
              </Button>
            )}
            <Text type="secondary" style={{ fontSize: 12 }}>{dow}</Text>
          </Space>
        );
      },
    },
    {
      title: 'Quân nhân trực',
      key: 'soldiers',
      render: (_: unknown, rec: { date: string }) => {
        const items = assignmentsByDate.get(rec.date) ?? [];
        if (items.length === 0) return <Text type="secondary" style={{ fontSize: 12 }}>Chưa phân công</Text>;
        return (
          <Space wrap size={4}>
            {items.map(a => (
              <Tag
                key={a.id}
                closable
                onClose={e => { e.preventDefault(); handleRemove(a.id); }}
                style={{ marginBottom: 2 }}
              >
                <UserOutlined style={{ marginRight: 4 }} />
                {a.soldier?.fullName ?? a.soldierId}
                {a.soldier?.rank?.name && (
                  <Text type="secondary" style={{ fontSize: 11, marginLeft: 4 }}>({a.soldier.rank.name})</Text>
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
        const cnt = (assignmentsByDate.get(rec.date) ?? []).length;
        return <Tag color={cnt > 0 ? 'blue' : 'default'}>{cnt} người</Tag>;
      },
    },
    {
      title: '',
      key: 'actions',
      width: 80,
      render: (_: unknown, rec: { date: string }) => (
        <Space size={0}>
          <Button size="small" type="primary" icon={<PlusOutlined />} onClick={() => openAssign(rec.date)}>
            Thêm
          </Button>
          <Button size="small" type="text" icon={<EditOutlined style={{ fontSize: 12 }} />} onClick={() => openCommanderModal(rec.date)} title="Sửa chỉ huy" />
        </Space>
      ),
    },
  ];

  const soldierColumns = [
    {
      title: 'Quân nhân',
      key: 'name',
      render: (_: unknown, rec: Soldier & { assignedDutyDays: number }) => (
        <Space direction="vertical" size={0}>
          <Text strong>{rec.fullName}</Text>
          {rec.rank && <Text type="secondary" style={{ fontSize: 12 }}>{rec.rank.name}</Text>}
        </Space>
      ),
    },
    {
      title: 'Số ngày trực',
      dataIndex: 'assignedDutyDays',
      key: 'days',
      width: 120,
      render: (d: number) => <Tag color={d > 0 ? 'blue' : 'default'}>{d} ngày</Tag>,
    },
  ];

  return (
    <>
      {mySchedules.length > 0 && (
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
          message={
            <span>
              <strong>Lịch trực đơn vị:</strong>{' '}
              {generalSchedule && (
                <Tag color="purple">
                  % Trực chung: {generalSchedule.dutyPercentage}%
                </Tag>
              )}
              {dailySchedules.length > 0 && (
                <>
                  <Divider type="vertical" />
                  <strong>Các ngày đặc biệt:</strong>
                  {dailySchedules.map(s => (
                    <Tag key={s.id} color="orange" style={{ marginLeft: 4 }}>
                      {dayjs(s.date).format('DD/MM')}
                      {s.commanderName ? ` — ${s.commanderName}` : ''}
                      {s.dutyPercentage != null ? ` (${s.dutyPercentage}%)` : ''}
                    </Tag>
                  ))}
                </>
              )}
            </span>
          }
        />
      )}

      {unitReport && (
        <Card style={{ marginBottom: 16 }}>
          <Row gutter={16} align="middle">
            <Col xs={24} md={8}>
              <Statistic
                title="Quân số trực / Tổng"
                value={unitReport.reportedStrength}
                suffix={`/ ${unitReport.totalStrength}`}
                prefix={<UserOutlined />}
              />
            </Col>
            <Col xs={24} md={16}>
              <Text type="secondary" style={{ display: 'block', marginBottom: 4 }}>% Quân số trực</Text>
              <Progress
                percent={Number(unitReport.dutyPercentage)}
                status={Number(unitReport.dutyPercentage) >= 50 ? 'normal' : 'exception'}
                strokeColor={unitReport.status === 'APPROVED' ? '#722ed1' : undefined}
              />
              <Text type="secondary" style={{ fontSize: 12 }}>
                Định mức mỗi ngày: {dailyQuota} người
              </Text>
              {unitReport.status === 'APPROVED' && <Tag color="purple" style={{ marginLeft: 8 }}>Đã phê duyệt</Tag>}
            </Col>
          </Row>
        </Card>
      )}

      {!unitReport && (
        <Alert type="warning" showIcon style={{ marginBottom: 16 }}
          message="Đơn vị cần nộp báo cáo quân số trực trước khi phân công quân nhân." />
      )}

      <Row gutter={16}>
        <Col xs={24} lg={16}>
          <Card
            title={
              <Space>
                <FileTextOutlined />
                <span>Lịch phân công trực</span>
                <Tag color="blue">{assignments.length} lượt</Tag>
              </Space>
            }
          >
            <Table
              rowKey="date"
              dataSource={periodDays.map(d => ({ date: d, key: d }))}
              columns={scheduleColumns}
              loading={assignmentsLoading}
              pagination={false}
              size="small"
              rowClassName={rec => dailyScheduleMap.has(rec.date) || generalSchedule ? 'ant-table-row-selected' : ''}
            />
          </Card>
        </Col>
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

      <Modal
        open={assignModal}
        title={selectedDate ? `Phân công trực — ${dayjs(selectedDate).format('dddd, DD/MM/YYYY')}` : 'Phân công trực'}
        onCancel={() => setAssignModal(false)}
        destroyOnClose={true}
        footer={[
          <Button key="cancel" onClick={() => setAssignModal(false)}>Hủy</Button>,
          <Button key="ok" type="primary" loading={submitting} onClick={handleAssign}>Phân công</Button>,
        ]}
      >
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item name="soldierId" label="Chọn quân nhân trực"
            rules={[{ required: true, message: 'Vui lòng chọn quân nhân' }]}>
            <Select
              showSearch
              placeholder="Tìm tên quân nhân..."
              optionFilterProp="label"
              options={soldiers
                .filter(s => !assignedSoldierIdsForDate.has(s.id))
                .sort((a, b) => a.assignedDutyDays - b.assignedDutyDays)
                .map(s => ({
                  value: s.id,
                  label: `${s.fullName}${s.rank ? ` (${s.rank.name})` : ''}`,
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

      <Modal
        open={commanderModal}
        title={`Phân công chỉ huy/đặc biệt — ${selectedDate ? dayjs(selectedDate).format('DD/MM/YYYY') : ''}`}
        onCancel={() => setCommanderModal(false)}
        destroyOnClose={true}
        footer={[
          <Button key="cancel" onClick={() => setCommanderModal(false)}>Hủy</Button>,
          <Button key="ok" type="primary" loading={commanderLoading} onClick={handleSaveCommander}>Lưu thay đổi</Button>,
        ]}
      >
        <Form form={commanderForm} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item name="commanderId" label="Chọn quân nhân trực chỉ huy/đặc biệt">
            <Select 
              allowClear 
              showSearch 
              placeholder="Chọn quân nhân..." 
              optionFilterProp="label"
            >
              {soldiers.map(s => (
                <Select.Option key={s.id} value={s.id} label={`${s.fullName} (${s.rank?.name || ''})`}>
                  {s.fullName} <Text type="secondary" style={{ fontSize: 12 }}>({s.rank?.name || ''})</Text>
                </Select.Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item name="notes" label="Ghi chú / Lý do (VD: Trực chỉ huy)">
            <Input.TextArea rows={2} placeholder="Nhập lý do..." />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
};

export default UserDutyScheduleView;
