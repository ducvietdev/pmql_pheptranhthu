import React from 'react';
import {
  App,
  Button,
  Card,
  Form,
  Input,
  Modal,
  Popconfirm,
  Select,
  Space,
  Switch,
  Table,
  Tooltip,
  Typography,
} from 'antd';
import { DeleteOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { leaveTypesApi } from '@/api/leave-types.api';
import { unitTypesApi } from '@/api/unit-types.api';
import type { LeaveType, LeaveTypeQuotaConfig, UnitType } from '@/types';

const { Title } = Typography;

const actionBtnStyle: React.CSSProperties = {
  width: 34,
  height: 34,
  borderRadius: 10,
};

interface LeaveTypeFormValues {
  code: LeaveType['code'];
  name: string;
  description?: string;
  requestMode: LeaveType['requestMode'];
  defaultDays?: number;
  fixedAnnualQuota?: boolean;
  requiresWeekNumber?: boolean;
  scheduleDescription?: string;
  orderIndex?: number;
  unitTypeQuotaConfig?: LeaveTypeQuotaConfig[];
}

const LeaveTypesPage: React.FC = () => {
  const { message } = App.useApp();
  const qc = useQueryClient();
  const [form] = Form.useForm<LeaveTypeFormValues>();
  const [open, setOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<LeaveType | null>(null);
  const [page, setPage] = React.useState(1);
  const [pageSize, setPageSize] = React.useState(10);

  const { data, isLoading } = useQuery({
    queryKey: ['leave-types'],
    queryFn: () => leaveTypesApi.findAll(),
  });
  const { data: unitTypesData } = useQuery({
    queryKey: ['unit-types', 'leave-type-form'],
    queryFn: () => unitTypesApi.findAll(),
  });

  const leaveTypes = data?.data ?? [];
  const unitTypes: UnitType[] = unitTypesData?.data ?? [];
  const requestMode = Form.useWatch('requestMode', form);

  const refresh = () => qc.invalidateQueries({ queryKey: ['leave-types'] });

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({ requestMode: 'DATE_RANGE', fixedAnnualQuota: false, requiresWeekNumber: false });
    setOpen(true);
  };

  const openEdit = (leaveType: LeaveType) => {
    setEditing(leaveType);
    form.setFieldsValue({
      ...leaveType,
      unitTypeQuotaConfig: leaveType.unitTypeQuotaConfig ?? [],
    });
    setOpen(true);
  };

  const handleSubmit = async () => {
    const values = await form.validateFields();
    if (editing) {
      await leaveTypesApi.update(editing.id, values);
      message.success('Đã cập nhật loại nghỉ');
    } else {
      await leaveTypesApi.create(values);
      message.success('Đã tạo loại nghỉ');
    }
    setOpen(false);
    refresh();
  };

  const handleDelete = async (id: string) => {
    await leaveTypesApi.delete(id);
    message.success('Đã xóa loại nghỉ');
    refresh();
  };

  return (
    <div>
      <Title level={4} style={{ marginBottom: 16 }}>Quản lý loại nghỉ</Title>
      <Card>
        <div style={{ marginBottom: 16, textAlign: 'right' }}>
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
            Thêm loại nghỉ
          </Button>
        </div>
        <Table
          rowKey="id"
          dataSource={leaveTypes}
          loading={isLoading}
          columns={[
            {
              title: 'STT',
              key: 'stt',
              width: 70,
              align: 'center' as const,
              render: (_: unknown, __: LeaveType, index: number) => (page - 1) * pageSize + index + 1,
            },
            { title: 'Mã', dataIndex: 'code', key: 'code' },
            { title: 'Tên loại nghỉ', dataIndex: 'name', key: 'name' },
            { title: 'Kiểu đăng ký', dataIndex: 'requestMode', key: 'requestMode' },
            { title: 'Ngày mặc định', dataIndex: 'defaultDays', key: 'defaultDays' },
            {
              title: 'Ràng buộc',
              key: 'flags',
              render: (_: unknown, record: LeaveType) => (
                <Space wrap>
                  {record.fixedAnnualQuota ? <span>Cố định năm</span> : null}
                  {record.requiresWeekNumber ? <span>Theo tuần</span> : null}
                </Space>
              ),
            },
            {
              title: 'Thao tác',
              key: 'actions',
              render: (_: unknown, record: LeaveType) => (
                <Space>
                  <Tooltip title="Chỉnh sửa">
                    <Button
                      shape="circle"
                      style={{ ...actionBtnStyle, borderColor: '#1677ff' }}
                      icon={<EditOutlined style={{ fontSize: 16, color: '#1677ff' }} />}
                      onClick={() => openEdit(record)}
                    />
                  </Tooltip>
                  <Popconfirm title="Xóa loại nghỉ này?" onConfirm={() => handleDelete(record.id)}>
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
        width={720}
        title={editing ? 'Cập nhật loại nghỉ' : 'Thêm loại nghỉ'}
        onCancel={() => setOpen(false)}
        onOk={handleSubmit}
        okText={editing ? 'Cập nhật' : 'Tạo mới'}
        cancelText="Hủy"
      >
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item name="code" label="Mã" rules={[{ required: true, message: 'Vui lòng chọn mã loại nghỉ' }]}>
            <Select
              options={[
                { value: 'TRANH_THU', label: 'TRANH_THU' },
                { value: 'PHEP_THUONG', label: 'PHEP_THUONG' },
                { value: 'PHEP_DAC_BIET', label: 'PHEP_DAC_BIET' },
              ]}
            />
          </Form.Item>
          <Form.Item name="name" label="Tên" rules={[{ required: true, message: 'Vui lòng nhập tên loại nghỉ' }]}>
            <Input placeholder="Ví dụ: Nghỉ phép đặc biệt" />
          </Form.Item>
          <Form.Item name="description" label="Mô tả">
            <Input.TextArea rows={2} />
          </Form.Item>
          <Form.Item name="requestMode" label="Kiểu đăng ký" rules={[{ required: true, message: 'Vui lòng chọn kiểu đăng ký' }]}>
            <Select
              options={[
                { value: 'DATE_RANGE', label: 'Theo khoảng thời gian' },
                { value: 'WEEKLY_PERCENTAGE', label: 'Theo tuần và phần trăm' },
              ]}
            />
          </Form.Item>
          <Form.Item name="defaultDays" label="Số ngày mặc định">
            <Input type="number" min={0} step={0.5} />
          </Form.Item>
          <Form.Item name="scheduleDescription" label="Mô tả khung thời gian">
            <Input.TextArea rows={2} />
          </Form.Item>
          <Form.Item name="fixedAnnualQuota" label="Định mức cố định theo năm" valuePropName="checked">
            <Switch />
          </Form.Item>
          <Form.Item name="requiresWeekNumber" label="Yêu cầu chọn tuần" valuePropName="checked">
            <Switch />
          </Form.Item>
          <Form.Item name="orderIndex" label="Thứ tự hiển thị">
            <Input type="number" min={0} />
          </Form.Item>

          {requestMode === 'WEEKLY_PERCENTAGE' ? (
            <Form.List name="unitTypeQuotaConfig">
              {(fields, { add, remove }) => (
                <div>
                  <div style={{ marginBottom: 8, fontWeight: 600 }}>Tỷ lệ theo loại đơn vị</div>
                  {fields.map((field) => (
                    <Space key={field.key} align="baseline" style={{ display: 'flex', marginBottom: 8 }}>
                      <Form.Item
                        {...field}
                        name={[field.name, 'unitTypeCode']}
                        rules={[{ required: true, message: 'Chọn loại đơn vị' }]}
                      >
                        <Select placeholder="Loại đơn vị" style={{ width: 220 }}>
                          {unitTypes.map((unitType) => (
                            <Select.Option key={unitType.id} value={unitType.code}>
                              {unitType.name}
                            </Select.Option>
                          ))}
                        </Select>
                      </Form.Item>
                      <Form.Item
                        {...field}
                        name={[field.name, 'percentage']}
                        rules={[{ required: true, message: 'Nhập phần trăm' }]}
                      >
                        <Input type="number" min={0} max={100} placeholder="%" style={{ width: 120 }} />
                      </Form.Item>
                      <Button danger onClick={() => remove(field.name)}>Xóa</Button>
                    </Space>
                  ))}
                  <Button onClick={() => add()} icon={<PlusOutlined />}>Thêm tỷ lệ</Button>
                </div>
              )}
            </Form.List>
          ) : null}
        </Form>
      </Modal>
    </div>
  );
};

export default LeaveTypesPage;