import React, { useState } from 'react';
import {
  Table,
  Button,
  Space,
  Tag,
  Select,
  Popconfirm,
  App,
  Avatar,
  Typography,
  Card,
  Tooltip,
  Upload,
  Row,
  Col,
} from 'antd';
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  StopOutlined,
  CheckCircleOutlined,
  TeamOutlined,
  UploadOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { usersApi } from '@/api/users.api';
import { rolesApi } from '@/api/roles.api';
import { unitsApi } from '@/api/units.api';
import type { User } from '@/types';
import type { Unit } from '@/types';
import { getUserDisplayName, getUserRoleNames } from '@/utils';
import UserFormModal from './UserFormModal';
import AssignRoleModal from './AssignRoleModal';

const { Title } = Typography;
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080';

const actionBtnStyle: React.CSSProperties = {
  width: 34,
  height: 34,
  borderRadius: 10,
};

const UsersPage: React.FC = () => {
  const qc = useQueryClient();
  const { message: msg } = App.useApp();

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [roleFilter, setRoleFilter] = useState<string | undefined>();

  const [formOpen, setFormOpen] = useState(false);
  const [editUser, setEditUser] = useState<User | null>(null);
  const [assignOpen, setAssignOpen] = useState(false);
  const [assignUser, setAssignUser] = useState<User | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['users', page, pageSize, roleFilter],
    queryFn: () => usersApi.listAll({ page, pageSize, role: roleFilter, scope: 'ALL' }),
  });

  const { data: rolesData } = useQuery({
    queryKey: ['roles', 'filter-options'],
    queryFn: () => rolesApi.listAll({ page: 1, pageSize: 100 }),
  });

  const { data: unitsData } = useQuery({
    queryKey: ['units', 'users-page'],
    queryFn: () => unitsApi.findAll(),
  });

  const users = data?.data?.data ?? [];
  const total = data?.data?.total ?? 0;
  const units: Unit[] = unitsData?.data ?? [];
  const roleOptions = rolesData?.data?.data?.map((role) => role.name) ?? [
    'SUPER_ADMIN',
    'ADMIN',
    'USER',
  ];

  const getUnitDisplay = (user: User) => {
    const roleNames = getUserRoleNames(user.userRoles);
    if (roleNames.includes('SUPER_ADMIN')) {
      return <Tag color="gold">Toàn hệ thống</Tag>;
    }
    if (roleNames.includes('ADMIN')) {
      return <Tag color="geekblue">Cấp quản trị</Tag>;
    }
    if (!user.unitId) {
      return <Tag>Chưa gắn đơn vị</Tag>;
    }
    return units.find((u) => u.id === user.unitId)?.name ?? <Tag>Không xác định</Tag>;
  };

  const refresh = () => qc.invalidateQueries({ queryKey: ['users'] });

  const handleDelete = async (userId: string) => {
    try {
      await usersApi.deleteUser(userId);
      msg.success('Đã xóa người dùng');
      refresh();
    } catch {
      msg.error('Xóa thất bại');
    }
  };

  const handleBlock = async (userId: string) => {
    try {
      await usersApi.blockUser(userId);
      msg.success('Cập nhật trạng thái thành công');
      refresh();
    } catch {
      msg.error('Thao tác thất bại');
    }
  };

  const columns = [
    {
      title: 'STT',
      key: 'stt',
      width: 70,
      align: 'center' as const,
      render: (_: unknown, __: User, index: number) =>
        (page - 1) * pageSize + index + 1,
    },
    {
      title: 'Avatar',
      key: 'avatar',
      width: 64,
      render: (_: unknown, record: User) => (
        <Avatar
          src={record.avatarUrl ? `${API_URL}/${record.avatarUrl}` : undefined}
          icon={!record.avatarUrl ? <UserOutlined /> : undefined}
          style={{ background: '#1a3a6b' }}
        />
      ),
    },
    {
      title: 'Họ tên / Email',
      key: 'name',
      render: (_: unknown, record: User) => (
        <Space direction="vertical" size={0}>
          <span style={{ fontWeight: 500 }}>{getUserDisplayName(record)}</span>
          <span style={{ color: '#888', fontSize: 12 }}>{record.email}</span>
        </Space>
      ),
    },
    {
      title: 'Số điện thoại',
      dataIndex: 'phoneNumber',
      key: 'phone',
      render: (v: string | null) => v || '—',
    },
    {
      title: 'Đơn vị',
      key: 'unit',
      render: (_: unknown, record: User) => getUnitDisplay(record),
    },
    {
      title: 'Vai trò',
      key: 'roles',
      render: (_: unknown, record: User) => {
        const roleNames = getUserRoleNames(record.userRoles);
        return roleNames.length > 0
          ? roleNames.map((r) => <Tag key={r} color="blue">{r}</Tag>)
          : <Tag>Chưa có</Tag>;
      },
    },
    {
      title: 'Trạng thái',
      dataIndex: 'blocked',
      key: 'blocked',
      render: (blocked: boolean) =>
        blocked
          ? <Tag color="red" icon={<StopOutlined />}>Bị khóa</Tag>
          : <Tag color="green" icon={<CheckCircleOutlined />}>Hoạt động</Tag>,
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 220,
      render: (_: unknown, record: User) => (
        <Space>
          <Tooltip title="Chỉnh sửa">
            <Button
              shape="circle"
              style={{ ...actionBtnStyle, borderColor: '#1677ff' }}
              icon={<EditOutlined style={{ fontSize: 16, color: '#1677ff' }} />}
              onClick={() => { setEditUser(record); setFormOpen(true); }}
            />
          </Tooltip>
          <Tooltip title="Gán vai trò">
            <Button
              shape="circle"
              style={{ ...actionBtnStyle, borderColor: '#722ed1' }}
              icon={<TeamOutlined style={{ fontSize: 16, color: '#722ed1' }} />}
              onClick={() => { setAssignUser(record); setAssignOpen(true); }}
            />
          </Tooltip>
          <Tooltip title={record.blocked ? 'Mở khóa' : 'Khóa tài khoản'}>
            <Button
              shape="circle"
              style={{
                ...actionBtnStyle,
                borderColor: record.blocked ? '#52c41a' : '#faad14',
              }}
              icon={
                record.blocked ? (
                  <CheckCircleOutlined style={{ fontSize: 16, color: '#52c41a' }} />
                ) : (
                  <StopOutlined style={{ fontSize: 16, color: '#faad14' }} />
                )
              }
              onClick={() => handleBlock(record.id)}
            />
          </Tooltip>
          <Tooltip title="Tải ảnh đại diện">
            <Upload
              accept="image/jpeg,image/png,image/jpg"
              showUploadList={false}
              beforeUpload={async (file) => {
                try {
                  await usersApi.uploadAvatar(file);
                  msg.success('Tải ảnh thành công');
                  refresh();
                } catch {
                  msg.error('Tải ảnh thất bại');
                }
                return false;
              }}
            >
              <Button
                shape="circle"
                style={{ ...actionBtnStyle, borderColor: '#13c2c2' }}
                icon={<UploadOutlined style={{ fontSize: 16, color: '#13c2c2' }} />}
              />
            </Upload>
          </Tooltip>
          <Popconfirm
            title="Xóa người dùng này?"
            okText="Xóa"
            cancelText="Hủy"
            okButtonProps={{ danger: true }}
            onConfirm={() => handleDelete(record.id)}
          >
            <Tooltip title="Xóa">
              <Button
                shape="circle"
                style={{ ...actionBtnStyle, borderColor: '#ff4d4f' }}
                icon={<DeleteOutlined style={{ fontSize: 16, color: '#ff4d4f' }} />}
              />
            </Tooltip>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <Title level={4} style={{ marginBottom: 16 }}>Danh sách tài khoản</Title>

      <Card>
        <Row gutter={[12, 12]} style={{ marginBottom: 16 }}>
          <Col flex="auto">
            <Select
              placeholder="Lọc theo vai trò"
              allowClear
              style={{ width: 200 }}
              onChange={(v) => { setRoleFilter(v); setPage(1); }}
            >
              {roleOptions.map((r) => (
                <Select.Option key={r} value={r}>{r}</Select.Option>
              ))}
            </Select>
          </Col>
          <Col>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => { setEditUser(null); setFormOpen(true); }}
            >
              Tạo người dùng
            </Button>
          </Col>
        </Row>

        <Table
          dataSource={users}
          columns={columns}
          rowKey="id"
          loading={isLoading}
          pagination={{
            current: page,
            pageSize,
            total,
            showSizeChanger: true,
            showTotal: (t) => `Tổng ${t} người dùng`,
            onChange: (p, ps) => { setPage(p); setPageSize(ps); },
          }}
          scroll={{ x: 900 }}
        />
      </Card>

      <UserFormModal
        open={formOpen}
        editUser={editUser}
        onClose={() => setFormOpen(false)}
        onSuccess={refresh}
      />

      <AssignRoleModal
        open={assignOpen}
        user={assignUser}
        onClose={() => setAssignOpen(false)}
        onSuccess={refresh}
      />
    </div>
  );
};

export default UsersPage;
