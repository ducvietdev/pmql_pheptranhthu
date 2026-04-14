import React, { useState } from 'react';
import {
  App,
  Button,
  Card,
  Form,
  InputNumber,
  Select,
  Space,
  Table,
  Tag,
  Typography,
  DatePicker,
  Divider,
} from 'antd';
import {
  CheckCircleOutlined,
  ClockCircleOutlined,
  CloseCircleOutlined,
  SafetyCertificateOutlined,
  SendOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import weekOfYear from 'dayjs/plugin/weekOfYear';
import isoWeek from 'dayjs/plugin/isoWeek';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as XLSX from 'xlsx';
import { leaveRequestsApi } from '@/api/leaves.api';
import { leaveTypesApi } from '@/api/leave-types.api';
import { soldiersApi } from '@/api/soldiers.api';
import { unitsApi } from '@/api/units.api';
import type { LeaveRequest, LeaveRequestStatus, LeaveType, Soldier, Unit } from '@/types';
import { useAuthStore } from '@/stores/auth.store';

dayjs.extend(weekOfYear);
dayjs.extend(isoWeek);

const { Title, Text } = Typography;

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

const TranhThuPage: React.FC = () => {
  const { message } = App.useApp();
  const qc = useQueryClient();
  const authUser = useAuthStore((s) => s.user);
  const roles = authUser?.roles ?? [];
  const isAdmin = roles.includes('ADMIN') || roles.includes('SUPER_ADMIN');
  const isUser = roles.includes('USER');

  const [selectedUnit, setSelectedUnit] = useState<string | undefined>();
  const [selectedSoldierIds, setSelectedSoldierIds] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const [form] = Form.useForm();

  const { data: unitsData } = useQuery({
    queryKey: ['units', 'tranh-thu'],
    queryFn: () => unitsApi.findAll(),
  });

  const { data: leaveTypesData } = useQuery({
    queryKey: ['leave-types', 'tranh-thu'],
    queryFn: () => leaveTypesApi.findAll(),
  });

  const { data: soldiersData, isLoading: isLoadingSoldiers } = useQuery({
    queryKey: ['soldiers', 'tranh-thu', selectedUnit],
    queryFn: () => soldiersApi.list({ page: 1, pageSize: 500, unitId: selectedUnit }),
    enabled: isUser && !!selectedUnit,
  });

  const { data: leavesData, isLoading: isLoadingLeaves } = useQuery({
    queryKey: ['leave-requests', 'tranh-thu', selectedUnit],
    queryFn: () => leaveRequestsApi.findAll({ unitId: selectedUnit }),
    enabled: isAdmin || !!selectedUnit,
  });

  const units: Unit[] = unitsData?.data ?? [];
  const allLeaveTypes: LeaveType[] = leaveTypesData?.data ?? [];
  const tranhThuType = allLeaveTypes.find((lt) => lt.code === 'TRANH_THU');
  const soldiers: Soldier[] = soldiersData?.data?.data ?? [];
  const leaveRequests: LeaveRequest[] = (leavesData?.data ?? []).filter(
    (lr) => lr.leaveType?.code === 'TRANH_THU',
  );

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['leave-requests', 'tranh-thu'] });
  };

  const handleSubmit = async () => {
    if (!isUser) {
      message.warning('Chỉ USER được lập danh sách đăng ký tranh thủ');
      return;
    }

    if (selectedSoldierIds.length === 0) {
      message.warning('Vui lòng chọn ít nhất một quân nhân');
      return;
    }
    if (!tranhThuType) {
      message.error('Không tìm thấy loại đăng ký tranh thủ');
      return;
    }

    try {
      const values = await form.validateFields();
      const weekDate: dayjs.Dayjs = values.weekDate;
      const weekNumber = weekDate.isoWeek();
      // Start = thứ 2 của tuần, end = chủ nhật
      const startDate = weekDate.startOf('isoWeek');
      const endDate = weekDate.endOf('isoWeek');

      setSubmitting(true);
      const res = await leaveRequestsApi.batchCreateForSoldiers({
        soldierIds: selectedSoldierIds,
        leaveTypeId: tranhThuType.id,
        startDate: startDate.format('YYYY-MM-DD'),
        endDate: endDate.format('YYYY-MM-DD'),
        leaveDays: values.leaveDays ?? 1,
        weekNumber,
        utilizationPercentage: values.utilizationPercentage,
      });

      const count = Array.isArray(res.data) ? res.data.length : 0;
      message.success(`Đã đăng ký tranh thủ tuần ${weekNumber} cho ${count} quân nhân`);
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
      'Quân nhân': rec.soldier?.fullName ?? ([rec.user?.firstName, rec.user?.lastName].filter(Boolean).join(' ') || 'N/A'),
      'Mã quân nhân': rec.soldier?.militaryIdNumber ?? rec.user?.militaryIdNumber ?? '',
      'Cấp bậc': rec.soldier?.rank?.name ?? rec.user?.rank?.name ?? '',
      'Tuần': rec.weekNumber ?? '',
      'Từ ngày': dayjs(rec.startDate).format('DD/MM/YYYY'),
      'Đến ngày': dayjs(rec.endDate).format('DD/MM/YYYY'),
      'Số ngày': rec.leaveDays,
      'Tỷ lệ tranh thủ (%)': rec.utilizationPercentage ?? '',
      'Trạng thái': STATUS_LABEL[rec.status],
      'Lý do': rec.reason ?? '',
      'Ghi chú': rec.notes ?? '',
    }));

    const ws = XLSX.utils.json_to_sheet(exportRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'TongHopTranhThu');

    const stamp = dayjs().format('YYYYMMDD_HHmmss');
    XLSX.writeFile(wb, `tong-hop-tranh-thu-${stamp}.xlsx`);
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
      title: 'Đơn vị',
      key: 'unit',
      render: (_: unknown, rec: Soldier) => rec.unit?.name ?? '—',
    },
  ];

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
      title: 'Tuần',
      dataIndex: 'weekNumber',
      key: 'weekNumber',
      width: 80,
      render: (v?: number) => v ? `Tuần ${v}` : '—',
    },
    {
      title: 'Thời gian',
      key: 'period',
      render: (_: unknown, rec: LeaveRequest) =>
        `${dayjs(rec.startDate).format('DD/MM')} → ${dayjs(rec.endDate).format('DD/MM/YYYY')}`,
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

  return (
    <div>
      <Title level={4} style={{ marginBottom: 16 }}>
        Đăng ký tranh thủ tuần
      </Title>

      <Card>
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
                scroll={{ x: 500 }}
                style={{ marginBottom: 16 }}
              />
            )}

            {isUser && selectedSoldierIds.length > 0 && (
              <Card
                size="small"
                style={{ background: '#e6f7ff', borderColor: '#91caff', marginBottom: 16 }}
                title={
                  <Text strong style={{ color: '#1677ff' }}>
                    <SendOutlined /> Đăng ký tranh thủ cho {selectedSoldierIds.length} quân nhân
                  </Text>
                }
              >
                <Form form={form} layout="inline" style={{ flexWrap: 'wrap', gap: 8 }}>
                  <Form.Item
                    name="weekDate"
                    label="Chọn tuần"
                    rules={[{ required: true, message: 'Chọn tuần' }]}
                  >
                    <DatePicker
                      picker="week"
                      format={(value) => `Tuần ${value.isoWeek()} - ${value.year()}`}
                    />
                  </Form.Item>

                  <Form.Item name="leaveDays" label="Số ngày" initialValue={1}>
                    <InputNumber min={0.5} step={0.5} style={{ width: 80 }} />
                  </Form.Item>

                  <Form.Item name="utilizationPercentage" label="Tỷ lệ (%)">
                    <InputNumber min={0} max={100} step={5} style={{ width: 90 }} />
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
              Danh sách đăng ký tranh thủ
            </Divider>

            <Table
              rowKey="id"
              size="small"
              dataSource={leaveRequests}
              columns={requestColumns}
              loading={isLoadingLeaves}
              pagination={{ pageSize: 10 }}
              scroll={{ x: 600 }}
            />
          </>
        )}

        {!selectedUnit && (
          <div style={{ textAlign: 'center', color: '#999', padding: '40px 0' }}>
            <ClockCircleOutlined style={{ fontSize: 32, marginBottom: 8, display: 'block' }} />
            {isAdmin
              ? 'Bạn đang xem danh sách tổng hợp đăng ký tranh thủ của các đơn vị trong phạm vi quản lý'
              : 'Chọn đơn vị để xem danh sách quân nhân và đăng ký tranh thủ tuần'}
          </div>
        )}
      </Card>
    </div>
  );
};

export default TranhThuPage;
