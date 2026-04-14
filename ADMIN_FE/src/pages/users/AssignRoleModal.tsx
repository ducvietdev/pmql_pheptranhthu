import React from 'react';
import { Modal, Select, Form, Button, App } from 'antd';
import { useQuery } from '@tanstack/react-query';
import { rolesApi } from '@/api/roles.api';
import { usersApi } from '@/api/users.api';
import type { User } from '@/types';

interface Props {
  open: boolean;
  user: User | null;
  onClose: () => void;
  onSuccess: () => void;
}

const AssignRoleModal: React.FC<Props> = ({ open, user, onClose, onSuccess }) => {
  const [form] = Form.useForm();
  const [loading, setLoading] = React.useState(false);
  const { message: msg } = App.useApp();

  const { data: rolesData } = useQuery({
    queryKey: ['roles', 'all'],
    queryFn: () => rolesApi.listAll({ page: 1, pageSize: 100 }),
  });

  const roles = rolesData?.data?.data ?? [];

  React.useEffect(() => {
    if (open && user) {
      const currentRoleId = user.userRoles?.[0]?.roleId;
      form.setFieldsValue({ roleId: currentRoleId });
    }
  }, [open, user, form]);

  const handleOk = async () => {
    if (!user) return;
    try {
      const { roleId } = await form.validateFields();
      setLoading(true);
      await usersApi.assignRole({ userId: user.id, roleId });
      msg.success('Gán vai trò thành công');
      onSuccess();
      onClose();
    } catch (err: unknown) {
      const error = err as { response?: { data?: { message?: string } } };
      if (error?.response) {
        msg.error(error.response.data?.message || 'Gán vai trò thất bại');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      open={open}
      title={`Gán vai trò — ${user?.email ?? ''}`}
      onCancel={onClose}
      footer={[
        <Button key="cancel" onClick={onClose}>Hủy</Button>,
        <Button key="ok" type="primary" loading={loading} onClick={handleOk}>Gán vai trò</Button>,
      ]}
      destroyOnClose
    >
      <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
        <Form.Item name="roleId" label="Chọn vai trò" rules={[{ required: true, message: 'Vui lòng chọn vai trò' }]}>
          <Select placeholder="Chọn vai trò" showSearch optionFilterProp="label">
            {roles.map((r) => (
              <Select.Option key={r.id} value={r.id} label={r.name}>
                {r.name}
                {r.description && <span style={{ color: '#888', marginLeft: 8 }}>— {r.description}</span>}
              </Select.Option>
            ))}
          </Select>
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default AssignRoleModal;
