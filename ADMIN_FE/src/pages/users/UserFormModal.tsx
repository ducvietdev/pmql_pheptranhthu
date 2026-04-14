import React from 'react';
import {
  Modal,
  Form,
  Input,
  Switch,
  Button,
  App,
  Select,
  Tag,
} from 'antd';
import { usersApi } from '@/api/users.api';
import { unitsApi } from '@/api/units.api';
import { useQuery } from '@tanstack/react-query';
import type { User } from '@/types';
import type { Unit } from '@/types';

interface Props {
  open: boolean;
  editUser: User | null;
  onClose: () => void;
  onSuccess: () => void;
}

interface FormValues {
  email: string;
  password?: string;
  firstName?: string;
  lastName?: string;
  phoneNumber?: string;
  blocked?: boolean;
  unitId?: string;
}

const UserFormModal: React.FC<Props> = ({ open, editUser, onClose, onSuccess }) => {
  const [form] = Form.useForm<FormValues>();
  const [loading, setLoading] = React.useState(false);
  const { message: msg } = App.useApp();
  const isEdit = Boolean(editUser);
  const roleNames = React.useMemo(
    () => editUser?.userRoles?.map((ur) => ur.role?.name).filter((name): name is string => Boolean(name)) ?? [],
    [editUser],
  );
  const isSystemRoleUser = roleNames.includes('SUPER_ADMIN') || roleNames.includes('ADMIN');
  const { data: unitsData } = useQuery({
    queryKey: ['units', 'user-form'],
    queryFn: () => unitsApi.findAll(),
    enabled: open,
  });
  const units: Unit[] = unitsData?.data ?? [];

  React.useEffect(() => {
    if (open && editUser) {
      form.setFieldsValue({
        email: editUser.email,
        firstName: editUser.firstName ?? '',
        lastName: editUser.lastName ?? '',
        phoneNumber: editUser.phoneNumber ?? '',
        blocked: editUser.blocked,
        unitId: editUser.unitId ?? undefined,
      });
    } else if (open) {
      form.resetFields();
    }
  }, [open, editUser, form]);

  const handleOk = async () => {
    try {
      const values = await form.validateFields();
      setLoading(true);

      if (isEdit && editUser) {
        // Don't send password if empty on edit
        const payload = { ...values };
        if (!payload.password) delete payload.password;
        if (isSystemRoleUser) delete payload.unitId;
        await usersApi.updateUser(editUser.id, payload);
        msg.success('Cập nhật người dùng thành công');
      } else {
        await usersApi.createUser(values as Required<Pick<FormValues, 'email' | 'password'>> & Omit<FormValues, 'email' | 'password'>);
        msg.success('Tạo người dùng thành công');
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
      title={isEdit ? 'Chỉnh sửa tài khoản' : 'Tạo tài khoản mới'}
      onCancel={onClose}
      footer={[
        <Button key="cancel" onClick={onClose}>Hủy</Button>,
        <Button key="submit" type="primary" loading={loading} onClick={handleOk}>
          {isEdit ? 'Cập nhật' : 'Tạo mới'}
        </Button>,
      ]}
      destroyOnClose
    >
      <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
        <Form.Item
          name="email"
          label="Email"
          rules={[
            { required: true, message: 'Vui lòng nhập email' },
            { type: 'email', message: 'Email không hợp lệ' },
          ]}
        >
          <Input placeholder="example@email.com" disabled={isEdit} />
        </Form.Item>

        <Form.Item
          name="password"
          label={isEdit ? 'Mật khẩu mới (để trống nếu không đổi)' : 'Mật khẩu'}
          rules={
            isEdit
              ? [{ min: 6, message: 'Tối thiểu 6 ký tự' }]
              : [
                  { required: true, message: 'Vui lòng nhập mật khẩu' },
                  { min: 6, message: 'Tối thiểu 6 ký tự' },
                ]
          }
        >
          <Input.Password placeholder={isEdit ? 'Để trống nếu không thay đổi' : 'Mật khẩu'} />
        </Form.Item>

        <Form.Item name="firstName" label="Họ">
          <Input placeholder="Nguyễn" />
        </Form.Item>

        <Form.Item name="lastName" label="Tên">
          <Input placeholder="Văn A" />
        </Form.Item>

        <Form.Item name="phoneNumber" label="Số điện thoại">
          <Input placeholder="0912345678" />
        </Form.Item>

        {!isSystemRoleUser && (
          <Form.Item
            name="unitId"
            label="Đơn vị trực thuộc"
            rules={isEdit ? undefined : [{ required: true, message: 'Vui lòng chọn đơn vị' }]}
            extra="Không bắt buộc với tài khoản ADMIN/SUPER_ADMIN"
          >
            <Select
              placeholder="Chọn đơn vị (không bắt buộc)"
              allowClear
              showSearch
              optionFilterProp="label"
            >
              {units.map((u) => (
                <Select.Option key={u.id} value={u.id} label={`${u.code} ${u.name}`}>
                  <Tag color="blue">{u.code}</Tag> {u.name}
                </Select.Option>
              ))}
              {units.length === 0 && (
                <Select.Option value="__none" disabled>
                  (Chưa có đơn vị - tạo đơn vị trước)
                </Select.Option>
              )}
            </Select>
          </Form.Item>
        )}

        {isEdit && (
          <Form.Item name="blocked" label="Khóa tài khoản" valuePropName="checked">
            <Switch checkedChildren="Khóa" unCheckedChildren="Hoạt động" />
          </Form.Item>
        )}
      </Form>
    </Modal>
  );
};

export default UserFormModal;
