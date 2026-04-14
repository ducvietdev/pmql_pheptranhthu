import React from 'react';
import { App, Button, Card, Form, Input, Modal, Popconfirm, Space, Table, Typography } from 'antd';
import { DeleteOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { rankGroupsApi } from '@/api/rank-groups.api';
import type { RankGroup } from '@/types';

const { Title } = Typography;

const actionBtnStyle: React.CSSProperties = {
  width: 34,
  height: 34,
  borderRadius: 10,
};

interface RankGroupFormValues {
  code: string;
  name: string;
  description?: string;
  orderIndex?: number;
}

const RankGroupsPage: React.FC = () => {
  const { message } = App.useApp();
  const qc = useQueryClient();
  const [form] = Form.useForm<RankGroupFormValues>();
  const [open, setOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<RankGroup | null>(null);
  const [page, setPage] = React.useState(1);
  const [pageSize, setPageSize] = React.useState(10);

  const { data, isLoading } = useQuery({
    queryKey: ['rank-groups'],
    queryFn: () => rankGroupsApi.findAll(),
  });

  const rankGroups = data?.data ?? [];

  const refresh = () => qc.invalidateQueries({ queryKey: ['rank-groups'] });

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    setOpen(true);
  };

  const openEdit = (item: RankGroup) => {
    setEditing(item);
    form.setFieldsValue(item);
    setOpen(true);
  };

  const handleSubmit = async () => {
    const values = await form.validateFields();
    if (editing) {
      await rankGroupsApi.update(editing.id, values);
      message.success('Đã cập nhật nhóm cấp bậc');
    } else {
      await rankGroupsApi.create(values);
      message.success('Đã tạo nhóm cấp bậc');
    }
    setOpen(false);
    refresh();
  };

  const handleDelete = async (id: string) => {
    await rankGroupsApi.delete(id);
    message.success('Đã xóa nhóm cấp bậc');
    refresh();
  };

  return (
    <div>
      <Title level={4} style={{ marginBottom: 16 }}>Quản lý nhóm cấp bậc</Title>
      <Card>
        <div style={{ marginBottom: 16, textAlign: 'right' }}>
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
            Thêm nhóm cấp bậc
          </Button>
        </div>
        <Table
          rowKey="id"
          dataSource={rankGroups}
          loading={isLoading}
          columns={[
            {
              title: 'STT',
              key: 'stt',
              width: 70,
              align: 'center' as const,
              render: (_: unknown, __: RankGroup, index: number) => (page - 1) * pageSize + index + 1,
            },
            { title: 'Mã nhóm', dataIndex: 'code', key: 'code' },
            { title: 'Tên nhóm', dataIndex: 'name', key: 'name' },
            {
              title: 'Mô tả điều kiện',
              dataIndex: 'description',
              key: 'description',
              render: (value: string) => value || '-',
            },
            {
              title: 'Thao tác',
              key: 'actions',
              render: (_: unknown, record: RankGroup) => (
                <Space>
                  <Button
                    shape="circle"
                    style={{ ...actionBtnStyle, borderColor: '#1677ff' }}
                    icon={<EditOutlined style={{ fontSize: 16, color: '#1677ff' }} />}
                    onClick={() => openEdit(record)}
                  />
                  <Popconfirm title="Xóa nhóm cấp bậc này?" onConfirm={() => handleDelete(record.id)}>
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
        title={editing ? 'Cập nhật nhóm cấp bậc' : 'Thêm nhóm cấp bậc'}
        onCancel={() => setOpen(false)}
        onOk={handleSubmit}
        okText={editing ? 'Cập nhật' : 'Tạo mới'}
        cancelText="Hủy"
      >
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item name="code" label="Mã" rules={[{ required: true, message: 'Vui lòng nhập mã nhóm cấp bậc' }]}>
            <Input placeholder="Ví dụ: N1_HSQ_BS" />
          </Form.Item>
          <Form.Item name="name" label="Tên" rules={[{ required: true, message: 'Vui lòng nhập tên nhóm cấp bậc' }]}>
            <Input placeholder="Ví dụ: Nhóm HSQ/BS" />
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

export default RankGroupsPage;
