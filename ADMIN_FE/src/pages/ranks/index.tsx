import React from 'react';
import { App, Button, Card, Form, Input, Modal, Popconfirm, Select, Space, Table, Typography } from 'antd';
import { DeleteOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ranksApi } from '@/api/ranks.api';
import { rankGroupsApi } from '@/api/rank-groups.api';
import type { Rank } from '@/types';

const { Title } = Typography;

const actionBtnStyle: React.CSSProperties = {
  width: 34,
  height: 34,
  borderRadius: 10,
};

interface RankFormValues {
  code: string;
  name: string;
  description?: string;
  orderIndex?: number;
  rankGroupId?: string;
}

const RanksPage: React.FC = () => {
  const { message } = App.useApp();
  const qc = useQueryClient();
  const [form] = Form.useForm<RankFormValues>();
  const [open, setOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Rank | null>(null);
  const [page, setPage] = React.useState(1);
  const [pageSize, setPageSize] = React.useState(10);

  const { data, isLoading } = useQuery({
    queryKey: ['ranks'],
    queryFn: () => ranksApi.findAll(),
  });

  const { data: rankGroupData, isLoading: isLoadingRankGroups } = useQuery({
    queryKey: ['rank-groups'],
    queryFn: () => rankGroupsApi.findAll(),
  });

  const ranks = data?.data ?? [];
  const rankGroups = rankGroupData?.data ?? [];

  const refresh = () => qc.invalidateQueries({ queryKey: ['ranks'] });

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    setOpen(true);
  };

  const openEdit = (rank: Rank) => {
    setEditing(rank);
    form.setFieldsValue({
      code: rank.code,
      name: rank.name,
      description: rank.description,
      orderIndex: rank.orderIndex,
      rankGroupId: rank.rankGroupId,
    });
    setOpen(true);
  };

  const handleSubmit = async () => {
    const values = await form.validateFields();
    if (editing) {
      await ranksApi.update(editing.id, values);
      message.success('Đã cập nhật cấp bậc');
    } else {
      await ranksApi.create(values);
      message.success('Đã tạo cấp bậc');
    }
    setOpen(false);
    refresh();
  };

  const handleDelete = async (id: string) => {
    await ranksApi.delete(id);
    message.success('Đã xóa cấp bậc');
    refresh();
  };

  return (
    <div>
      <Title level={4} style={{ marginBottom: 16 }}>Quản lý cấp bậc</Title>
      <Card>
        <div style={{ marginBottom: 16, textAlign: 'right' }}>
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
            Thêm cấp bậc
          </Button>
        </div>
        <Table
          rowKey="id"
          dataSource={ranks}
          loading={isLoading}
          columns={[
            {
              title: 'STT',
              key: 'stt',
              width: 70,
              align: 'center' as const,
              render: (_: unknown, __: Rank, index: number) => (page - 1) * pageSize + index + 1,
            },
            { title: 'Mã', dataIndex: 'code', key: 'code' },
            { title: 'Tên cấp bậc', dataIndex: 'name', key: 'name' },
            {
              title: 'Nhóm cấp bậc',
              key: 'rankGroup',
              render: (_: unknown, record: Rank) => record.rankGroup?.name || '—',
            },
            { title: 'Mô tả', dataIndex: 'description', key: 'description', render: (value: string) => value || '—' },
            {
              title: 'Thao tác',
              key: 'actions',
              render: (_: unknown, record: Rank) => (
                <Space>
                  <Button
                    shape="circle"
                    style={{ ...actionBtnStyle, borderColor: '#1677ff' }}
                    icon={<EditOutlined style={{ fontSize: 16, color: '#1677ff' }} />}
                    onClick={() => openEdit(record)}
                  />
                  <Popconfirm title="Xóa cấp bậc này?" onConfirm={() => handleDelete(record.id)}>
                    <Button
                      shape="circle"
                      style={{ ...actionBtnStyle, borderColor: '#ff4d4f' }}
                      icon={<DeleteOutlined style={{ fontSize: 16, color: '#ff4d4f' }} />}
                    />
                  </Popconfirm>
                </Space>
              ),
            },
          ]}
          pagination={{
            current: page,
            pageSize,
            showSizeChanger: true,
            onChange: (nextPage, nextPageSize) => {
              setPage(nextPage);
              setPageSize(nextPageSize);
            },
          }}
        />
      </Card>

      <Modal
        open={open}
        title={editing ? 'Cập nhật cấp bậc' : 'Thêm cấp bậc'}
        onCancel={() => setOpen(false)}
        onOk={handleSubmit}
        okText={editing ? 'Cập nhật' : 'Tạo mới'}
        cancelText="Hủy"
      >
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item name="code" label="Mã" rules={[{ required: true, message: 'Vui lòng nhập mã cấp bậc' }]}>
            <Input placeholder="Ví dụ: HA_SI" />
          </Form.Item>
          <Form.Item name="name" label="Tên" rules={[{ required: true, message: 'Vui lòng nhập tên cấp bậc' }]}>
            <Input placeholder="Ví dụ: Hạ sĩ" />
          </Form.Item>
          <Form.Item
            name="rankGroupId"
            label="Nhóm cấp bậc"
            rules={[{ required: true, message: 'Vui lòng chọn nhóm cấp bậc' }]}
          >
            <Select
              placeholder="Chọn nhóm cấp bậc"
              loading={isLoadingRankGroups}
              options={rankGroups.map((group) => ({
                value: group.id,
                label: group.name,
              }))}
            />
          </Form.Item>
          <Form.Item name="description" label="Mô tả">
            <Input.TextArea rows={2} />
          </Form.Item>
          <Form.Item name="orderIndex" label="Thứ tự">
            <Input type="number" min={0} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default RanksPage;