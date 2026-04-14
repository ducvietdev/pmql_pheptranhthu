import React, { useState } from 'react';
import {
  Table,
  Button,
  Space,
  Tag,
  Popconfirm,
  App,
  Typography,
  Card,
  Tooltip,
} from 'antd';
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  SafetyCertificateOutlined,
} from '@ant-design/icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { rolesApi } from '@/api/roles.api';
import type { Role } from '@/types';
import { formatDate } from '@/utils';
import RoleFormModal from './RoleFormModal';
import AssignPermissionsModal from './AssignPermissionsModal';

const { Title } = Typography;

const actionBtnStyle: React.CSSProperties = {
  width: 34,
  height: 34,
  borderRadius: 10,
};

const RolesPage: React.FC = () => {
  const qc = useQueryClient();
  const { message: msg } = App.useApp();

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [formOpen, setFormOpen] = useState(false);
  const [editRole, setEditRole] = useState<Role | null>(null);
  const [assignOpen, setAssignOpen] = useState(false);
  const [assignRole, setAssignRole] = useState<Role | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['roles', page, pageSize],
    queryFn: () => rolesApi.listAll({ page, pageSize }),
  });

  const roles = data?.data?.data ?? [];
  const total = data?.data?.total ?? 0;

  const refresh = () => qc.invalidateQueries({ queryKey: ['roles'] });

  const handleDelete = async (roleId: string) => {
    try {
      await rolesApi.deleteRole(roleId);
      msg.success('Đã xóa vai trò');
      refresh();
    } catch {
      msg.error('Xóa thất bại');
    }
  };

  const columns = [
    {
      title: 'STT',
      key: 'stt',
      width: 70,
      align: 'center' as const,
      render: (_: unknown, __: Role, index: number) =>
        (page - 1) * pageSize + index + 1,
    },
    {
      title: 'Tên vai trò',
      dataIndex: 'name',
      key: 'name',
      render: (name: string) => <Tag color="blue" style={{ fontSize: 13 }}>{name}</Tag>,
    },
    {
      title: 'Mô tả',
      dataIndex: 'description',
      key: 'description',
      render: (v: string | null) => v || '—',
    },
    {
      title: 'Quyền hiện tại',
      key: 'permissions',
      render: (_: unknown, record: Role) => {
        const permissions = record.rolePermissions ?? [];

        if (permissions.length === 0) {
          return <Tag>Chưa có quyền</Tag>;
        }

        return (
          <Space wrap size={4}>
            {permissions.slice(0, 3).map((rp) => (
              <Tag key={rp.id} color="geekblue">
                {rp.permission?.name ?? rp.permissionId}
              </Tag>
            ))}
            {permissions.length > 3 && (
              <Tooltip
                title={permissions
                  .slice(3)
                  .map((rp) => rp.permission?.name ?? rp.permissionId)
                  .join(', ')}
              >
                <Tag>+{permissions.length - 3}</Tag>
              </Tooltip>
            )}
          </Space>
        );
      },
    },
    {
      title: 'Ngày tạo',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (v: string) => formatDate(v),
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 170,
      render: (_: unknown, record: Role) => (
        <Space>
          <Tooltip title="Gán quyền">
            <Button
              shape="circle"
              style={{ ...actionBtnStyle, borderColor: '#722ed1' }}
              icon={
                <SafetyCertificateOutlined style={{ fontSize: 16, color: '#722ed1' }} />
              }
              onClick={() => {
                setAssignRole(record);
                setAssignOpen(true);
              }}
            />
          </Tooltip>
          <Tooltip title="Chỉnh sửa">
            <Button
              shape="circle"
              style={{ ...actionBtnStyle, borderColor: '#1677ff' }}
              icon={<EditOutlined style={{ fontSize: 16, color: '#1677ff' }} />}
              onClick={() => { setEditRole(record); setFormOpen(true); }}
            />
          </Tooltip>
          <Popconfirm
            title="Xóa vai trò này?"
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
      <Title level={4} style={{ marginBottom: 16 }}>Quản lý vai trò</Title>

      <Card>
        <div style={{ marginBottom: 16, textAlign: 'right' }}>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => { setEditRole(null); setFormOpen(true); }}
          >
            Tạo vai trò mới
          </Button>
        </div>

        <Table
          dataSource={roles}
          columns={columns}
          rowKey="id"
          loading={isLoading}
          pagination={{
            current: page,
            pageSize,
            total,
            showSizeChanger: true,
            showTotal: (t) => `Tổng ${t} vai trò`,
            onChange: (p, ps) => { setPage(p); setPageSize(ps); },
          }}
        />
      </Card>

      <RoleFormModal
        open={formOpen}
        editRole={editRole}
        onClose={() => setFormOpen(false)}
        onSuccess={refresh}
      />

      <AssignPermissionsModal
        open={assignOpen}
        role={assignRole}
        onClose={() => setAssignOpen(false)}
        onSuccess={refresh}
      />
    </div>
  );
};

export default RolesPage;
