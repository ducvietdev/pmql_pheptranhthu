import React, { useState } from 'react';
import {
  App,
  Badge,
  Button,
  Card,
  DatePicker,
  Form,
  Input,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
  Tooltip,
  Typography,
} from 'antd';
import {
  DeleteOutlined,
  EditOutlined,
  EyeOutlined,
  PlusOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { dutyPeriodsApi, type CreateDutyPeriodPayload } from '@/api/duty-periods.api';
import { useAuthStore } from '@/stores/auth.store';
import type { DutyPeriod, DutyPeriodStatus } from '@/types';

const { Title } = Typography;
const { RangePicker } = DatePicker;

const STATUS_LABEL: Record<DutyPeriodStatus, string> = {
  UPCOMING: 'Sắp diễn ra',
  ACTIVE: 'Đang diễn ra',
  COMPLETED: 'Đã kết thúc',
  CANCELLED: 'Đã hủy',
};
const STATUS_COLOR: Record<DutyPeriodStatus, string> = {
  UPCOMING: 'blue',
  ACTIVE: 'green',
  COMPLETED: 'default',
  CANCELLED: 'red',
};

interface FormValues {
  name: string;
  period: [dayjs.Dayjs, dayjs.Dayjs];
  status?: DutyPeriodStatus;
  description?: string;
  notes?: string;
}

const actionBtnStyle: React.CSSProperties = { width: 34, height: 34, borderRadius: 10 };

const DutyPeriodsPage: React.FC = () => {
  const { message } = App.useApp();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const roles: string[] = user?.roles ?? [];
  const isAdmin = roles.includes('SUPER_ADMIN') || roles.includes('SUPERADMIN') || roles.includes('ADMIN');
  const [form] = Form.useForm<FormValues>();
  const [open, setOpen] = useState(false);
  const [editItem, setEditItem] = useState<DutyPeriod | null>(null);
  const [loading, setLoading] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['duty-periods'],
    queryFn: () => dutyPeriodsApi.findAll(),
  });
  const periods: DutyPeriod[] = data?.data ?? [];

  const refresh = () => qc.invalidateQueries({ queryKey: ['duty-periods'] });

  const openCreate = () => {
    setEditItem(null);
    form.resetFields();
    setOpen(true);
  };

  const openEdit = (item: DutyPeriod) => {
    setEditItem(item);
    form.setFieldsValue({
      name: item.name,
      period: [dayjs(item.startDate), dayjs(item.endDate)],
      status: item.status,
      description: item.description ?? '',
      notes: item.notes ?? '',
    });
    setOpen(true);
  };

  const handleOk = async () => {
    try {
      const values = await form.validateFields();
      const [start, end] = values.period;
      const payload: CreateDutyPeriodPayload = {
        name: values.name,
        description: values.description,
        startDate: start.format('YYYY-MM-DD'),
        endDate: end.format('YYYY-MM-DD'),
        status: values.status,
        notes: values.notes,
      };
      setLoading(true);
      if (editItem) {
        await dutyPeriodsApi.update(editItem.id, payload);
        message.success('Cập nhật đợt trực thành công');
      } else {
        await dutyPeriodsApi.create(payload);
        message.success('Tạo đợt trực thành công');
      }
      setOpen(false);
      form.resetFields();
      refresh();
    } catch (err: any) {
      if (err?.response) {
        message.error(err.response.data?.message || 'Thao tác thất bại');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await dutyPeriodsApi.remove(id);
      message.success('Đã xóa đợt trực');
      refresh();
    } catch {
      message.error('Xóa thất bại');
    }
  };

  const columns = [
    {
      title: 'STT',
      key: 'stt',
      width: 60,
      align: 'center' as const,
      render: (_: any, __: any, index: number) => index + 1,
    },
    {
      title: 'Tên đợt trực',
      dataIndex: 'name',
      key: 'name',
      render: (name: string, rec: DutyPeriod) => (
        <Space direction="vertical" size={0}>
          <span style={{ fontWeight: 600 }}>{name}</span>
          {rec.description && (
            <span style={{ color: '#888', fontSize: 12 }}>{rec.description}</span>
          )}
        </Space>
      ),
    },
    {
      title: 'Thời gian',
      key: 'period',
      render: (_: unknown, rec: DutyPeriod) => {
        const days = dayjs(rec.endDate).diff(dayjs(rec.startDate), 'day') + 1;
        return (
          <Space direction="vertical" size={0}>
            <span>
              {dayjs(rec.startDate).format('DD/MM/YYYY')} → {dayjs(rec.endDate).format('DD/MM/YYYY')}
            </span>
            <span style={{ color: '#888', fontSize: 12 }}>{days} ngày</span>
          </Space>
        );
      },
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      render: (status: DutyPeriodStatus, rec: DutyPeriod) => {
        const isPast = dayjs(rec.endDate).endOf('day').isBefore(dayjs());
        const displayStatus = isPast && (status === 'UPCOMING' || status === 'ACTIVE') ? 'COMPLETED' : status;
        
        return (
          <Space>
            <Tag color={STATUS_COLOR[displayStatus]}>{STATUS_LABEL[displayStatus]}</Tag>
            {isPast && status !== 'COMPLETED' && status !== 'CANCELLED' && (
              <Tooltip title="Đợt trực đã quá ngày kết thúc">
                <Badge status="warning" text="Quá hạn" />
              </Tooltip>
            )}
          </Space>
        );
      },
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: isAdmin ? 140 : 56,
      render: (_: unknown, rec: DutyPeriod) => (
        <Space>
          <Tooltip title="Theo dõi báo cáo">
            <Button
              shape="circle"
              style={{ ...actionBtnStyle, borderColor: '#1677ff' }}
              icon={<EyeOutlined style={{ color: '#1677ff' }} />}
              onClick={() => navigate(`/duty-periods/${rec.id}/reports`)}
            />
          </Tooltip>
          {isAdmin && (
            <Tooltip title="Chỉnh sửa">
              <Button
                shape="circle"
                style={{ ...actionBtnStyle, borderColor: '#faad14' }}
                icon={<EditOutlined style={{ color: '#faad14' }} />}
                onClick={() => openEdit(rec)}
              />
            </Tooltip>
          )}
          {isAdmin && (
            <Popconfirm
              title="Xóa đợt trực này?"
              description="Tất cả báo cáo liên quan sẽ bị xóa theo."
              onConfirm={() => handleDelete(rec.id)}
              okText="Xóa"
              cancelText="Hủy"
              okButtonProps={{ danger: true }}
            >
              <Tooltip title="Xóa">
                <Button
                  shape="circle"
                  style={{ ...actionBtnStyle, borderColor: '#ff4d4f' }}
                  icon={<DeleteOutlined style={{ color: '#ff4d4f' }} />}
                />
              </Tooltip>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  return (
    <div>
      <Title level={4} style={{ marginBottom: 16 }}>
        Quản lý đợt trực
      </Title>

      <Card>
        {isAdmin && (
          <Space style={{ marginBottom: 16 }}>
            <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
              Tạo đợt trực mới
            </Button>
          </Space>
        )}

        <Table
          rowKey="id"
          dataSource={periods}
          columns={columns}
          loading={isLoading}
          pagination={{ pageSize: 10 }}
        />
      </Card>

      <Modal
        open={open}
        title={editItem ? 'Chỉnh sửa đợt trực' : 'Tạo đợt trực mới'}
        onCancel={() => setOpen(false)}
        destroyOnClose
        footer={[
          <Button key="cancel" onClick={() => setOpen(false)}>Hủy</Button>,
          <Button key="ok" type="primary" loading={loading} onClick={handleOk}>
            {editItem ? 'Cập nhật' : 'Tạo mới'}
          </Button>,
        ]}
      >
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item
            name="name"
            label="Tên đợt trực"
            rules={[{ required: true, message: 'Nhập tên đợt trực' }]}
          >
            <Input placeholder="VD: Trực lễ 30/4 – 1/5 năm 2026" />
          </Form.Item>

          <Form.Item
            name="period"
            label="Thời gian áp dụng"
            rules={[{ required: true, message: 'Chọn thời gian' }]}
          >
            <RangePicker style={{ width: '100%' }} format="DD/MM/YYYY" />
          </Form.Item>

          <Form.Item name="status" label="Trạng thái" initialValue="UPCOMING">
            <Select>
              {(Object.keys(STATUS_LABEL) as DutyPeriodStatus[]).map((s) => (
                <Select.Option key={s} value={s}>
                  <Badge color={STATUS_COLOR[s]} text={STATUS_LABEL[s]} />
                </Select.Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item name="description" label="Mô tả">
            <Input.TextArea rows={2} placeholder="Lý do / nhiệm vụ đặc biệt..." />
          </Form.Item>

          <Form.Item name="notes" label="Ghi chú">
            <Input.TextArea rows={2} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default DutyPeriodsPage;
