import React from 'react';
import {
  Modal,
  Form,
  Input,
  Button,
  App,
  Row,
  Col,
} from 'antd';
import { rolesApi } from '@/api/roles.api';
import type { Role } from '@/types';

interface Props {
  open: boolean;
  editRole: Role | null;
  onClose: () => void;
  onSuccess: () => void;
}

interface FormValues {
  name: string;
  description?: string;
}

const RoleFormModal: React.FC<Props> = ({ open, editRole, onClose, onSuccess }) => {
  const [form] = Form.useForm<FormValues>();
  const [loading, setLoading] = React.useState(false);
  const { message: msg } = App.useApp();

  React.useEffect(() => {
    if (open && editRole) {
      form.setFieldsValue({
        name: editRole.name,
        description: editRole.description ?? '',
      });
    } else if (open) {
      form.resetFields();
    }
  }, [open, editRole, form]);

  const handleOk = async () => {
    try {
      const values = await form.validateFields();
      setLoading(true);
      if (editRole) {
        await rolesApi.updateRole(editRole.id, values);
        msg.success('Cập nhật vai trò thành công');
      } else {
        await rolesApi.createRole(values);
        msg.success('Tạo vai trò thành công');
      }
      onSuccess();
      onClose();
    } catch (err: unknown) {
      const error = err as { response?: { data?: { message?: string } } };
      if (error?.response) {
        msg.error(error.response.data?.message || 'Thao tác thất bại');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      open={open}
      title={editRole ? 'Chỉnh sửa vai trò' : 'Tạo vai trò mới'}
      onCancel={onClose}
      width={640}
      footer={[
        <Button key="cancel" onClick={onClose}>Hủy</Button>,
        <Button key="ok" type="primary" loading={loading} onClick={handleOk}>
          {editRole ? 'Cập nhật' : 'Tạo mới'}
        </Button>,
      ]}
      destroyOnClose
    >
      <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
        <Row gutter={16}>
          <Col xs={24} md={12}>
            <Form.Item
              name="name"
              label="Tên vai trò"
              rules={[{ required: true, message: 'Vui lòng nhập tên vai trò' }]}
            >
              <Input placeholder="VD: ADMIN" />
            </Form.Item>
          </Col>
          <Col xs={24} md={12}>
            <Form.Item name="description" label="Mô tả">
              <Input placeholder="Mô tả vai trò" />
            </Form.Item>
          </Col>
        </Row>
      </Form>
    </Modal>
  );
};

export default RoleFormModal;
