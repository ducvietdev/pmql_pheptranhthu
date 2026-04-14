import React from 'react';
import { App, Button, Card, Form, Input, Modal, Popconfirm, Space, Table, Typography } from 'antd';
import { DeleteOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { unitTypesApi } from '@/api/unit-types.api';
import type { UnitType } from '@/types';

const { Title } = Typography;

const actionBtnStyle: React.CSSProperties = {
  width: 34,
  height: 34,
  borderRadius: 10,
};

interface UnitTypeFormValues {
  code: string;
  name: string;
  description?: string;
  orderIndex?: number;
}

const UnitTypesPage: React.FC = () => {
  const { message } = App.useApp();
  const qc = useQueryClient();
  const [form] = Form.useForm<UnitTypeFormValues>();
  const [open, setOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<UnitType | null>(null);
  const [page, setPage] = React.useState(1);
  const [pageSize, setPageSize] = React.useState(10);

  const { data, isLoading } = useQuery({
    queryKey: ['unit-types'],
    queryFn: () => unitTypesApi.findAll(),
  });

  const unitTypes = data?.data ?? [];

  const refresh = () => qc.invalidateQueries({ queryKey: ['unit-types'] });

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    setOpen(true);
  };

  const openEdit = (unitType: UnitType) => {
    setEditing(unitType);
    form.setFieldsValue(unitType);
    setOpen(true);
  };

  const handleSubmit = async () => {
    const values = await form.validateFields();
    if (editing) {
      await unitTypesApi.update(editing.id, values);
      message.success('Đã cập nhật loại đơn vị');
    } else {
      await unitTypesApi.create(values);
      message.success('Đã tạo loại đơn vị');
    }
    setOpen(false);
    refresh();
  };

  const handleDelete = async (id: string) => {
    await unitTypesApi.delete(id);
    message.success('Đã xóa loại đơn vị');
    refresh();
  };

  return (
    <div>
      <Title level={4} style={{ marginBottom: 16 }}>Quản lý loại đơn vị</Title>
      <Card>
        <div style={{ marginBottom: 16, textAlign: 'right' }}>
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
            Thêm loại đơn vị
          </Button>
        </div>
        <Table
          rowKey="id"
          dataSource={unitTypes}
          loading={isLoading}
          columns={[
            {
              title: 'STT',
              key: 'stt',
              width: 70,
              align: 'center' as const,
              render: (_: unknown, __: UnitType, index: number) => (page - 1) * pageSize + index + 1,
            },
            { title: 'Mã', dataIndex: 'code', key: 'code' },
            { title: 'Tên loại đơn vị', dataIndex: 'name', key: 'name' },
            { title: 'Mô tả', dataIndex: 'description', key: 'description', render: (value: string) => value || '—' },
            {
              title: 'Thao tác',
              key: 'actions',
              render: (_: unknown, record: UnitType) => (
                <Space>
                  <Button
                    shape="circle"
                    style={{ ...actionBtnStyle, borderColor: '#1677ff' }}
                    icon={<EditOutlined style={{ fontSize: 16, color: '#1677ff' }} />}
                    onClick={() => openEdit(record)}
                  />
                  <Popconfirm title="Xóa loại đơn vị này?" onConfirm={() => handleDelete(record.id)}>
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
        title={editing ? 'Cập nhật loại đơn vị' : 'Thêm loại đơn vị'}
        onCancel={() => setOpen(false)}
        onOk={handleSubmit}
        okText={editing ? 'Cập nhật' : 'Tạo mới'}
        cancelText="Hủy"
      >
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item name="code" label="Mã" rules={[{ required: true, message: 'Vui lòng nhập mã loại đơn vị' }]}>
            <Input placeholder="Ví dụ: DAI_DOI" />
          </Form.Item>
          <Form.Item name="name" label="Tên" rules={[{ required: true, message: 'Vui lòng nhập tên loại đơn vị' }]}>
            <Input placeholder="Ví dụ: Đại đội" />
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

export default UnitTypesPage;