import React, { useState } from 'react';
import { Table, Tag, Typography, Card } from 'antd';
import { useQuery } from '@tanstack/react-query';
import { permissionsApi } from '@/api/permissions.api';
import type { Permission } from '@/types';
import { formatDate } from '@/utils';

const { Title } = Typography;

const PermissionsPage: React.FC = () => {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const { data, isLoading } = useQuery({
    queryKey: ['permissions', page, pageSize],
    queryFn: () => permissionsApi.listAll({ page, pageSize }),
  });

  const permissions = data?.data?.data ?? [];
  const total = data?.data?.total ?? 0;

  const columns = [
    {
      title: 'STT',
      key: 'stt',
      width: 70,
      align: 'center' as const,
      render: (_: unknown, __: Permission, index: number) =>
        (page - 1) * pageSize + index + 1,
    },
    {
      title: 'Tên quyền',
      dataIndex: 'name',
      key: 'name',
      render: (name: string) => <Tag color="geekblue">{name}</Tag>,
    },
    {
      title: 'Mô tả',
      dataIndex: 'description',
      key: 'description',
      render: (v: string | null) => v || '—',
    },
    {
      title: 'Ngày tạo',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (v: string) => formatDate(v),
    },
  ];

  return (
    <div>
      <Title level={4} style={{ marginBottom: 16 }}>Danh sách quyền hạn</Title>

      <Card>
        <Table
          dataSource={permissions}
          columns={columns}
          rowKey="id"
          loading={isLoading}
          pagination={{
            current: page,
            pageSize,
            total,
            showSizeChanger: true,
            showTotal: (t) => `Tổng ${t} quyền`,
            onChange: (p, ps) => { setPage(p); setPageSize(ps); },
          }}
        />
      </Card>
    </div>
  );
};

export default PermissionsPage;
