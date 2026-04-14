import React, { useState } from 'react';
import {
  App,
  Button,
  Card,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Select,
  Space,
  Table,
  Tag,
  Tabs,
  Typography,
  Divider,
} from 'antd';
import {
  CheckCircleOutlined,
  ClockCircleOutlined,
  CloseCircleOutlined,
  SendOutlined,
  SafetyCertificateOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as XLSX from 'xlsx';
import { leaveRequestsApi } from '@/api/leaves.api';
import { leaveTypesApi } from '@/api/leave-types.api';
import { soldiersApi } from '@/api/soldiers.api';
import { unitsApi } from '@/api/units.api';
import type { LeaveRequest, LeaveRequestStatus, LeaveType, Soldier, Unit } from '@/types';
import { useAuthStore } from '@/stores/auth.store';

const { Title, Text } = Typography;
const { RangePicker } = DatePicker;

const STATUS_LABEL: Record<LeaveRequestStatus, string> = {
  DRAFT: 'Nháp',
  UNIT_PENDING: 'Chờ duyệt',
  UNIT_APPROVED: 'Đã duyệt ĐV',
  APPROVED: 'Đã duyệt',
  REJECTED: 'Từ chối',
  CANCELLED: 'Đã hủy',
};

const STATUS_COLOR: Record<LeaveRequestStatus, string> = {
  DRAFT: 'default',
  UNIT_PENDING: 'processing',
  UNIT_APPROVED: 'cyan',
  APPROVED: 'success',
  REJECTED: 'error',
  CANCELLED: 'default',
};

const LEAVE_TYPE_CODES = ['PHEP_THUONG', 'PHEP_DAC_BIET'];

const NghiPhepPage: React.FC = () => {
  const { message } = App.useApp();
  const qc = useQueryClient();
  const authUser = useAuthStore((s) => s.user);
  const roles = authUser?.roles ?? [];
  const isAdmin = roles.includes('ADMIN') || roles.includes('SUPER_ADMIN');
  const isUser = roles.includes('USER');

  const [activeTab, setActiveTab] = useState<string>('PHEP_THUONG');
  const [selectedUnit, setSelectedUnit] = useState<string | undefined>();
  const [selectedSoldierIds, setSelectedSoldierIds] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const [form] = Form.useForm();

  // Load units
  const { data: unitsData } = useQuery({
    queryKey: ['units', 'nghi-phep'],
    queryFn: () => unitsApi.findAll(),
  });

  // Load leave types (only PHEP_THUONG + PHEP_DAC_BIET)
  const { data: leaveTypesData } = useQuery({
    queryKey: ['leave-types', 'nghi-phep'],
    queryFn: () => leaveTypesApi.findAll(),
  });

  // Load soldiers by unit
  const { data: soldiersData, isLoading: isLoadingSoldiers } = useQuery({
    queryKey: ['soldiers', 'nghi-phep', selectedUnit],
    queryFn: () => soldiersApi.list({ page: 1, pageSize: 500, unitId: selectedUnit }),
    enabled: isUser && !!selectedUnit,
  });

  // Load existing leave requests for selected unit
  const { data: leavesData, isLoading: isLoadingLeaves } = useQuery({
    queryKey: ['leave-requests', 'nghi-phep', selectedUnit, activeTab],
    queryFn: () => leaveRequestsApi.findAll({ unitId: selectedUnit }),
    enabled: isAdmin || !!selectedUnit,
  });

  const units: Unit[] = unitsData?.data ?? [];
  const allLeaveTypes: LeaveType[] = leaveTypesData?.data ?? [];
  const leaveTypes = allLeaveTypes.filter((lt) => LEAVE_TYPE_CODES.includes(lt.code));
  const soldiers: Soldier[] = soldiersData?.data?.data ?? [];
  const leaveRequests: LeaveRequest[] = (leavesData?.data ?? []).filter(
    (lr) => lr.leaveType?.code === activeTab,
  );

  const activeLeaveType = leaveTypes.find((lt) => lt.code === activeTab);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['leave-requests', 'nghi-phep'] });
  };

  const handleSubmit = async () => {
    if (!isUser) {
      message.warning('Chỉ USER được lập danh sách đăng ký nghỉ phép');
      return;
    }

    if (selectedSoldierIds.length === 0) {
      message.warning('Vui lòng chọn ít nhất một quân nhân');
      return;
    }
    if (!activeLeaveType) {
      message.error('Không tìm thấy loại phép');
      return;
    }

    try {
      const values = await form.validateFields();
      const [start, end] = values.period ?? [];
      if (!start || !end) {
        message.warning('Vui lòng chọn thời gian nghỉ phép');
        return;
      }

      const leaveDays =
        values.leaveDays ?? end.diff(start, 'day') + 1;

      setSubmitting(true);
      const res = await leaveRequestsApi.batchCreateForSoldiers({
        soldierIds: selectedSoldierIds,
        leaveTypeId: activeLeaveType.id,
        startDate: start.format('YYYY-MM-DD'),
        endDate: end.format('YYYY-MM-DD'),
        leaveDays,
        reason: values.reason,
        notes: values.notes,
      });

      const count = Array.isArray(res.data) ? res.data.length : 0;
      message.success(`Đã đăng ký phép cho ${count} quân nhân`);
      setSelectedSoldierIds([]);
      form.resetFields();
      refresh();
    } catch (err: any) {
      message.error(err?.response?.data?.message || 'Đăng ký thất bại');
    } finally {
      setSubmitting(false);
    }
  };

  const handleExportExcel = () => {
    if (!isAdmin) {
      message.warning('Chỉ ADMIN/SUPERADMIN được xuất tổng hợp Excel');
      return;
    }

    if (leaveRequests.length === 0) {
      message.info('Không có dữ liệu để xuất Excel');
      return;
    }

    const exportRows = leaveRequests.map((rec, index) => ({
      STT: index + 1,
      'Đơn vị': rec.soldier?.unit?.name ?? rec.user?.unit?.name ?? 'N/A',
      'Loại nghỉ': rec.leaveType?.name ?? activeLeaveType?.name ?? 'N/A',
      'Quân nhân': rec.soldier?.fullName ?? ([rec.user?.firstName, rec.user?.lastName].filter(Boolean).join(' ') || 'N/A'),
      'Mã quân nhân': rec.soldier?.militaryIdNumber ?? rec.user?.militaryIdNumber ?? '',
      'Cấp bậc': rec.soldier?.rank?.name ?? rec.user?.rank?.name ?? '',
      'Từ ngày': dayjs(rec.startDate).format('DD/MM/YYYY'),
      'Đến ngày': dayjs(rec.endDate).format('DD/MM/YYYY'),
      'Số ngày': rec.leaveDays,
      'Trạng thái': STATUS_LABEL[rec.status],
      'Lý do': rec.reason ?? '',
      'Ghi chú': rec.notes ?? '',
    }));

    const ws = XLSX.utils.json_to_sheet(exportRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'TongHopNghiPhep');

    const stamp = dayjs().format('YYYYMMDD_HHmmss');
    XLSX.writeFile(wb, `tong-hop-nghi-phep-${activeTab.toLowerCase()}-${stamp}.xlsx`);
    message.success('Đã xuất file Excel tổng hợp');
  };

  const handleApproveUnit = async (id: string) => {
    try {
      await leaveRequestsApi.unitApprove(id, {});
      message.success('Đã duyệt cấp đơn vị');
      refresh();
    } catch (err: any) {
      message.error(err?.response?.data?.message || 'Duyệt thất bại');
    }
  };

  const handleApproveAdmin = async (id: string) => {
    try {
      await leaveRequestsApi.approve(id, {});
      message.success('Đã duyệt');
      refresh();
    } catch (err: any) {
      message.error(err?.response?.data?.message || 'Duyệt thất bại');
    }
  };

  const handleReject = async (id: string) => {
    try {
      await leaveRequestsApi.reject(id, {});
      message.success('Đã từ chối');
      refresh();
    } catch (err: any) {
      message.error(err?.response?.data?.message || 'Thao tác thất bại');
    }
  };

  // Soldier selection columns
  const soldierColumns = [
    {
      title: 'Họ tên',
      dataIndex: 'fullName',
      key: 'fullName',
      render: (name: string, rec: Soldier) => (
        <Space direction="vertical" size={0}>
          <span style={{ fontWeight: 600 }}>{name}</span>
          {rec.militaryIdNumber && (
            <Text type="secondary" style={{ fontSize: 12 }}>
              {rec.militaryIdNumber}
            </Text>
          )}
        </Space>
      ),
    },
    {
      title: 'Cấp bậc',
      key: 'rank',
      render: (_: unknown, rec: Soldier) => rec.rank?.name ?? '—',
    },
    {
      title: 'Năm CT',
      dataIndex: 'yearsOfService',
      key: 'yearsOfService',
      width: 80,
      render: (v: number) => `${v} năm`,
    },
    {
      title: 'Ngày phép',
      key: 'leave',
      width: 160,
      render: (_: unknown, rec: Soldier) => {
        const remaining = Number(rec.totalLeaveDays) - Number(rec.usedLeaveDays);
        return (
          <Space size={4}>
            <Tag color="blue">{rec.totalLeaveDays} tổng</Tag>
            <Tag color={remaining > 0 ? 'green' : 'red'}>{remaining} còn</Tag>
          </Space>
        );
      },
    },
  ];

  // Leave request columns (history panel)
  const requestColumns = [
    {
      title: 'Quân nhân',
      key: 'soldier',
      render: (_: unknown, rec: LeaveRequest) => {
        const s = rec.soldier;
        return s ? (
          <Space direction="vertical" size={0}>
            <span style={{ fontWeight: 600 }}>{s.fullName}</span>
            <Text type="secondary" style={{ fontSize: 12 }}>{s.militaryIdNumber}</Text>
          </Space>
        ) : (
          rec.user
            ? [rec.user.firstName, rec.user.lastName].filter(Boolean).join(' ')
            : rec.userId ?? '—'
        );
      },
    },
    {
      title: 'Thời gian',
      key: 'period',
      render: (_: unknown, rec: LeaveRequest) =>
        `${dayjs(rec.startDate).format('DD/MM/YYYY')} → ${dayjs(rec.endDate).format('DD/MM/YYYY')}`,
    },
    {
      title: 'Số ngày',
      dataIndex: 'leaveDays',
      width: 80,
    },
    {
      title: 'Trạng thái',
      key: 'status',
      render: (_: unknown, rec: LeaveRequest) => (
        <Tag color={STATUS_COLOR[rec.status]}>{STATUS_LABEL[rec.status]}</Tag>
      ),
    },
    isAdmin
      ? {
          title: 'Thao tác',
          key: 'actions',
          width: 120,
          render: (_: unknown, rec: LeaveRequest) => (
            <Space>
              {rec.status === 'UNIT_PENDING' && (
                <Button
                  size="small"
                  type="link"
                  icon={<CheckCircleOutlined style={{ color: '#1677ff' }} />}
                  onClick={() => handleApproveUnit(rec.id)}
                />
              )}
              {rec.status === 'UNIT_APPROVED' && (
                <Button
                  size="small"
                  type="link"
                  icon={<SafetyCertificateOutlined style={{ color: '#52c41a' }} />}
                  onClick={() => handleApproveAdmin(rec.id)}
                />
              )}
              {(rec.status === 'UNIT_PENDING' || rec.status === 'UNIT_APPROVED') && (
                <Button
                  size="small"
                  type="link"
                  danger
                  icon={<CloseCircleOutlined />}
                  onClick={() => handleReject(rec.id)}
                />
              )}
            </Space>
          ),
        }
      : null,
  ].filter(Boolean) as any[];

  // Period watch for auto computing days
  const watchedPeriod = Form.useWatch('period', form);
  React.useEffect(() => {
    if (watchedPeriod?.[0] && watchedPeriod?.[1]) {
      const days = watchedPeriod[1].diff(watchedPeriod[0], 'day') + 1;
      form.setFieldValue('leaveDays', days);
    }
  }, [watchedPeriod, form]);

  const tabItems = leaveTypes.map((lt) => ({
    key: lt.code,
    label: lt.name,
    children: null,
  }));

  return (
    <div>
      <Title level={4} style={{ marginBottom: 16 }}>
        Đăng ký nghỉ phép
      </Title>

      <Card style={{ marginBottom: 16 }}>
        <Space wrap style={{ marginBottom: 16 }}>
          <Select
            placeholder="Chọn đơn vị"
            style={{ width: 260 }}
            showSearch
            optionFilterProp="label"
            allowClear
            value={selectedUnit}
            onChange={(v) => {
              setSelectedUnit(v);
              setSelectedSoldierIds([]);
            }}
          >
            {units.map((u) => (
              <Select.Option key={u.id} value={u.id} label={`${u.code} ${u.name}`}>
                <Tag color="blue">{u.code}</Tag> {u.name}
              </Select.Option>
            ))}
          </Select>

          {isAdmin && (
            <Button onClick={handleExportExcel}>Xuất Excel tổng hợp</Button>
          )}
        </Space>

        {leaveTypes.length > 0 && (
          <Tabs
            activeKey={activeTab}
            onChange={(k) => {
              setActiveTab(k);
              setSelectedSoldierIds([]);
            }}
            items={tabItems}
          />
        )}

        {(isAdmin || selectedUnit) && (
          <>
            {isUser && selectedUnit && (
              <Table
                rowKey="id"
                size="small"
                dataSource={soldiers}
                columns={soldierColumns}
                loading={isLoadingSoldiers}
                pagination={false}
                rowSelection={{
                  selectedRowKeys: selectedSoldierIds,
                  onChange: (keys) => setSelectedSoldierIds(keys as string[]),
                }}
                scroll={{ x: 600 }}
                style={{ marginBottom: 16 }}
              />
            )}

            {isUser && selectedSoldierIds.length > 0 && (
              <Card
                size="small"
                style={{ background: '#f6ffed', borderColor: '#b7eb8f', marginBottom: 16 }}
                title={
                  <Text strong style={{ color: '#52c41a' }}>
                    <SendOutlined /> Đăng ký phép cho {selectedSoldierIds.length} quân nhân đã chọn
                  </Text>
                }
              >
                <Form form={form} layout="inline" style={{ flexWrap: 'wrap', gap: 8 }}>
                  <Form.Item
                    name="period"
                    label="Thời gian nghỉ"
                    rules={[{ required: true, message: 'Chọn thời gian' }]}
                  >
                    <RangePicker format="DD/MM/YYYY" />
                  </Form.Item>

                  <Form.Item name="leaveDays" label="Số ngày">
                    <InputNumber min={0.5} step={0.5} style={{ width: 80 }} />
                  </Form.Item>

                  <Form.Item name="reason" label="Lý do">
                    <Input style={{ width: 200 }} placeholder="Lý do nghỉ phép" />
                  </Form.Item>

                  <Form.Item>
                    <Button
                      type="primary"
                      icon={<SendOutlined />}
                      loading={submitting}
                      onClick={handleSubmit}
                    >
                      Đăng ký
                    </Button>
                  </Form.Item>
                </Form>
              </Card>
            )}

            <Divider orientation="left" style={{ fontSize: 13 }}>
              Danh sách đơn nghỉ phép — {activeLeaveType?.name}
            </Divider>

            {/* Leave requests history */}
            <Table
              rowKey="id"
              size="small"
              dataSource={leaveRequests}
              columns={requestColumns}
              loading={isLoadingLeaves}
              pagination={{ pageSize: 10 }}
              scroll={{ x: 700 }}
            />
          </>
        )}

        {!selectedUnit && (
          <div style={{ textAlign: 'center', color: '#999', padding: '40px 0' }}>
            <ClockCircleOutlined style={{ fontSize: 32, marginBottom: 8, display: 'block' }} />
            {isAdmin
              ? 'Bạn đang xem danh sách tổng hợp đăng ký nghỉ phép các đơn vị trong phạm vi quản lý'
              : 'Chọn đơn vị để xem danh sách quân nhân và đăng ký nghỉ phép'}
          </div>
        )}
      </Card>
    </div>
  );
};

export default NghiPhepPage;
