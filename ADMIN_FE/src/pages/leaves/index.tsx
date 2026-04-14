import React from 'react';
import {
  App,
  Button,
  Card,
  DatePicker,
  Form,
  Input,
  Modal,
  Select,
  Space,
  Table,
  Tag,
  Tooltip,
  Typography,
} from 'antd';
import {
  CheckCircleOutlined,
  ClockCircleOutlined,
  CloseCircleOutlined,
  PlusOutlined,
  SafetyCertificateOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { leaveRequestsApi } from '@/api/leaves.api';
import { leaveTypesApi } from '@/api/leave-types.api';
import { usersApi } from '@/api/users.api';
import { useAuthStore } from '@/stores/auth.store';
import type { LeaveRequest, LeaveRequestStatus, User, LeaveType } from '@/types';

const { Title } = Typography;
const { RangePicker } = DatePicker;

const actionBtnStyle: React.CSSProperties = {
  width: 34,
  height: 34,
  borderRadius: 10,
};

const STATUS_LABEL: Record<LeaveRequestStatus, string> = {
  DRAFT: 'Nháp',
  UNIT_PENDING: 'Chờ duyệt đơn vị',
  UNIT_APPROVED: 'Đã duyệt đơn vị',
  APPROVED: 'Đã duyệt ADMIN',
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

interface LeaveRequestFormValues {
  userId?: string;
  leaveTypeId: string;
  period: [dayjs.Dayjs, dayjs.Dayjs];
  leaveDays: number;
  reason?: string;
  notes?: string;
  weekNumber?: number;
  utilizationPercentage?: number;
}

const LeavesPage: React.FC = () => {
  const { message } = App.useApp();
  const qc = useQueryClient();
  const authUser = useAuthStore((s) => s.user);
  const [form] = Form.useForm<LeaveRequestFormValues>();
  const [open, setOpen] = React.useState(false);
  const [statusFilter, setStatusFilter] = React.useState<LeaveRequestStatus | undefined>();

  const roles = authUser?.roles ?? [];
  const isAdmin = roles.includes('ADMIN') || roles.includes('SUPER_ADMIN');

  const { data: leavesRes, isLoading } = useQuery({
    queryKey: ['leave-requests', statusFilter],
    queryFn: () => leaveRequestsApi.findAll({ status: statusFilter }),
  });

  const { data: leaveTypesRes } = useQuery({
    queryKey: ['leave-types', 'all'],
    queryFn: () => leaveTypesApi.findAll(),
  });

  const { data: usersRes } = useQuery({
    queryKey: ['users', 'leave-form'],
    queryFn: () => usersApi.listAll({ page: 1, pageSize: 5000 }),
    enabled: isAdmin,
  });

  const leaves: LeaveRequest[] = leavesRes?.data ?? [];
  const leaveTypes = leaveTypesRes?.data ?? [];
  const users: User[] = usersRes?.data?.data ?? [];
  const selectedLeaveType = Form.useWatch('leaveTypeId', form);
  const selectedLeaveTypeMeta = React.useMemo<LeaveType | undefined>(
    () => leaveTypes.find((leaveType) => leaveType.id === selectedLeaveType),
    [leaveTypes, selectedLeaveType],
  );

  const usersById = React.useMemo(() => {
    const map = new Map<string, User>();
    for (const u of users) map.set(u.id, u);
    return map;
  }, [users]);

  const refresh = async () => {
    await qc.invalidateQueries({ queryKey: ['leave-requests'] });
  };

  const handleCreate = async () => {
    try {
      const values = await form.validateFields();
      const [startDate, endDate] = values.period;
      await leaveRequestsApi.create({
        userId: isAdmin ? values.userId : authUser?.id,
        leaveTypeId: values.leaveTypeId,
        startDate: startDate.format('YYYY-MM-DD'),
        endDate: endDate.format('YYYY-MM-DD'),
        leaveDays: values.leaveDays,
        reason: values.reason,
        notes: values.notes,
        weekNumber: values.weekNumber,
        utilizationPercentage: values.utilizationPercentage,
      });
      message.success('Đã tạo đơn nghỉ, chờ duyệt cấp đơn vị');
      setOpen(false);
      form.resetFields();
      await refresh();
    } catch (error: any) {
      if (error?.response?.data?.message) {
        message.error(error.response.data.message);
      }
    }
  };

  const handleUnitApprove = async (id: string) => {
    try {
      await leaveRequestsApi.unitApprove(id, {});
      message.success('Đã duyệt cấp đơn vị');
      await refresh();
    } catch (error: any) {
      message.error(error?.response?.data?.message || 'Duyệt cấp đơn vị thất bại');
    }
  };

  const handleAdminApprove = async (id: string) => {
    try {
      await leaveRequestsApi.approve(id, {});
      message.success('ADMIN đã duyệt đơn thành công');
      await refresh();
    } catch (error: any) {
      message.error(error?.response?.data?.message || 'Duyệt ADMIN thất bại');
    }
  };

  const handleReject = async (id: string) => {
    try {
      await leaveRequestsApi.reject(id, {});
      message.success('Đã từ chối đơn nghỉ');
      await refresh();
    } catch (error: any) {
      message.error(error?.response?.data?.message || 'Từ chối thất bại');
    }
  };

  const columns = [
    {
      title: 'Quân nhân',
      key: 'user',
      render: (_: unknown, record: LeaveRequest) => {
        const user = record.user || usersById.get(record.userId || '');
        const fullName = [user?.firstName, user?.lastName].filter(Boolean).join(' ');
        return (
          <Space direction="vertical" size={0}>
            <span style={{ fontWeight: 600 }}>{fullName || user?.email || record.userId}</span>
            <span style={{ color: '#888', fontSize: 12 }}>{user?.email || ''}</span>
          </Space>
        );
      },
    },
    {
      title: 'Loại nghỉ',
      key: 'leaveType',
      render: (_: unknown, record: LeaveRequest) => record.leaveType?.name || '—',
    },
    {
      title: 'Thời gian',
      key: 'period',
      render: (_: unknown, record: LeaveRequest) => `${record.startDate} → ${record.endDate}`,
    },
    {
      title: 'Số ngày',
      dataIndex: 'leaveDays',
      key: 'leaveDays',
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      render: (status: LeaveRequestStatus) => (
        <Tag color={STATUS_COLOR[status]} icon={status === 'UNIT_PENDING' ? <ClockCircleOutlined /> : undefined}>
          {STATUS_LABEL[status]}
        </Tag>
      ),
    },
    {
      title: 'Hành động',
      key: 'actions',
      width: 180,
      render: (_: unknown, record: LeaveRequest) => {
        if (!isAdmin) return null;
        return (
          <Space>
            {record.status === 'UNIT_PENDING' ? (
              <Tooltip title="Duyệt cấp đơn vị">
                <Button
                  shape="circle"
                  style={{ ...actionBtnStyle, borderColor: '#1677ff' }}
                  icon={<CheckCircleOutlined style={{ fontSize: 16, color: '#1677ff' }} />}
                  onClick={() => handleUnitApprove(record.id)}
                />
              </Tooltip>
            ) : null}

            {record.status === 'UNIT_APPROVED' ? (
              <Tooltip title="Duyệt ADMIN">
                <Button
                  shape="circle"
                  style={{ ...actionBtnStyle, borderColor: '#52c41a' }}
                  icon={<SafetyCertificateOutlined style={{ fontSize: 16, color: '#52c41a' }} />}
                  onClick={() => handleAdminApprove(record.id)}
                />
              </Tooltip>
            ) : null}

            {(record.status === 'UNIT_PENDING' || record.status === 'UNIT_APPROVED') ? (
              <Tooltip title="Từ chối">
                <Button
                  shape="circle"
                  style={{ ...actionBtnStyle, borderColor: '#ff4d4f' }}
                  icon={<CloseCircleOutlined style={{ fontSize: 16, color: '#ff4d4f' }} />}
                  onClick={() => handleReject(record.id)}
                />
              </Tooltip>
            ) : null}
          </Space>
        );
      },
    },
  ];

  return (
    <div>
      <Title level={4} style={{ marginBottom: 16 }}>
        Quản lý đơn nghỉ phép
      </Title>

      <Card>
        <Space style={{ marginBottom: 16 }} wrap>
          <Select
            allowClear
            placeholder="Lọc trạng thái"
            style={{ width: 220 }}
            value={statusFilter}
            onChange={(v) => setStatusFilter(v)}
          >
            {(Object.keys(STATUS_LABEL) as LeaveRequestStatus[]).map((status) => (
              <Select.Option key={status} value={status}>
                {STATUS_LABEL[status]}
              </Select.Option>
            ))}
          </Select>

          <Button type="primary" icon={<PlusOutlined />} onClick={() => setOpen(true)}>
            Tạo đơn nghỉ
          </Button>
        </Space>

        <Table
          rowKey="id"
          dataSource={leaves}
          columns={columns}
          loading={isLoading}
          pagination={{ pageSize: 10 }}
          scroll={{ x: 1000 }}
        />
      </Card>

      <Modal
        open={open}
        title="Tạo đơn nghỉ"
        onCancel={() => setOpen(false)}
        onOk={handleCreate}
        okText="Gửi đơn"
        cancelText="Hủy"
        destroyOnClose
      >
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          {isAdmin ? (
            <Form.Item
              name="userId"
              label="Quân nhân"
              rules={[{ required: true, message: 'Vui lòng chọn quân nhân' }]}
            >
              <Select showSearch optionFilterProp="label" placeholder="Chọn quân nhân">
                {users.map((user) => {
                  const fullName = [user.firstName, user.lastName].filter(Boolean).join(' ');
                  return (
                    <Select.Option
                      key={user.id}
                      value={user.id}
                      label={`${fullName || user.email} - ${user.email}`}
                    >
                      {fullName || user.email} - {user.email}
                    </Select.Option>
                  );
                })}
              </Select>
            </Form.Item>
          ) : null}

          <Form.Item
            name="leaveTypeId"
            label="Loại nghỉ"
            rules={[{ required: true, message: 'Vui lòng chọn loại nghỉ' }]}
          >
            <Select placeholder="Chọn loại nghỉ">
              {leaveTypes.map((leaveType) => (
                <Select.Option key={leaveType.id} value={leaveType.id}>
                  {leaveType.name}
                </Select.Option>
              ))}
            </Select>
          </Form.Item>

          {selectedLeaveTypeMeta?.scheduleDescription ? (
            <div style={{ marginBottom: 12, color: '#666' }}>
              {selectedLeaveTypeMeta.scheduleDescription}
            </div>
          ) : null}

          <Form.Item
            name="period"
            label="Thời gian nghỉ"
            rules={[{ required: true, message: 'Vui lòng chọn khoảng thời gian' }]}
          >
            <RangePicker format="YYYY-MM-DD" style={{ width: '100%' }} />
          </Form.Item>

          <Form.Item
            name="leaveDays"
            label="Số ngày nghỉ"
            rules={[{ required: true, message: 'Vui lòng nhập số ngày nghỉ' }]}
          >
            <Input type="number" min={0.5} step={0.5} placeholder="Ví dụ: 2" />
          </Form.Item>

          {selectedLeaveTypeMeta?.requestMode === 'WEEKLY_PERCENTAGE' ? (
            <>
              <Form.Item
                name="weekNumber"
                label="Tuần đăng ký"
                rules={[{ required: true, message: 'Vui lòng nhập tuần đăng ký' }]}
              >
                <Input type="number" min={1} max={53} placeholder="Ví dụ: 12" />
              </Form.Item>

              <Form.Item
                name="utilizationPercentage"
                label="Tỷ lệ tranh thủ (%)"
                rules={[{ required: true, message: 'Vui lòng nhập tỷ lệ tranh thủ' }]}
              >
                <Input type="number" min={0} max={100} step={1} placeholder="Ví dụ: 15" />
              </Form.Item>
            </>
          ) : null}

          <Form.Item name="reason" label="Lý do nghỉ">
            <Input.TextArea rows={3} placeholder="Nhập lý do" />
          </Form.Item>

          <Form.Item name="notes" label="Ghi chú">
            <Input.TextArea rows={2} placeholder="Ghi chú thêm" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default LeavesPage;
