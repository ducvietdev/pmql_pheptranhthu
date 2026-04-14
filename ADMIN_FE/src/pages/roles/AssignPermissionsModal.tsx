import React from 'react';
import { Modal, Form, Checkbox, Row, Col, Button, App } from 'antd';
import { useQuery } from '@tanstack/react-query';
import { permissionsApi } from '@/api/permissions.api';
import { rolesApi } from '@/api/roles.api';
import type { Role } from '@/types';

interface Props {
  open: boolean;
  role: Role | null;
  onClose: () => void;
  onSuccess: () => void;
}

interface FormValues {
  permissionIds: string[];
}

const AssignPermissionsModal: React.FC<Props> = ({
  open,
  role,
  onClose,
  onSuccess,
}) => {
  const [form] = Form.useForm<FormValues>();
  const [loading, setLoading] = React.useState(false);
  const { message: msg } = App.useApp();

  const { data: permsData, isLoading } = useQuery({
    queryKey: ['permissions', 'assign-modal'],
    queryFn: () => permissionsApi.listAll({ page: 1, pageSize: 300 }),
  });

  const { data: roleDetailData } = useQuery({
    queryKey: ['role-detail', role?.id, open],
    queryFn: () => rolesApi.detailRole(role!.id),
    enabled: !!role?.id && open,
  });

  const allPermissions = permsData?.data?.data ?? [];
  const roleDetail = roleDetailData?.data;
  const selectedIds = Form.useWatch('permissionIds', form) ?? [];

  React.useEffect(() => {
    if (open && roleDetail) {
      form.setFieldsValue({
        permissionIds:
          roleDetail.rolePermissions?.map((rp) => rp.permissionId) ?? [],
      });
    } else if (open) {
      form.resetFields();
    }
  }, [open, roleDetail, form]);

  const handleSelectAll = () => {
    form.setFieldValue(
      'permissionIds',
      allPermissions.map((permission) => permission.id),
    );
  };

  const handleClearAll = () => {
    form.setFieldValue('permissionIds', []);
  };

  const handleOk = async () => {
    if (!role) return;

    try {
      const values = await form.validateFields();
      setLoading(true);
      await rolesApi.updateRole(role.id, { permissionIds: values.permissionIds });
      msg.success('Cập nhật quyền cho vai trò thành công');
      onSuccess();
      onClose();
    } catch (err: unknown) {
      const error = err as { response?: { data?: { message?: string } } };
      if (error?.response) {
        msg.error(error.response.data?.message || 'Gán quyền thất bại');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      open={open}
      title={`Gán quyền - ${role?.name ?? ''}`}
      onCancel={onClose}
      width={760}
      footer={[
        <Button key="cancel" onClick={onClose}>
          Hủy
        </Button>,
        <Button key="ok" type="primary" loading={loading} onClick={handleOk}>
          Lưu quyền
        </Button>,
      ]}
      destroyOnClose
    >
      <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
        <div style={{ marginBottom: 12, display: 'flex', gap: 8 }}>
          <Button onClick={handleSelectAll} disabled={allPermissions.length === 0}>
            Chọn tất cả
          </Button>
          <Button onClick={handleClearAll} disabled={selectedIds.length === 0}>
            Bỏ chọn tất cả
          </Button>
        </div>

        <Form.Item name="permissionIds" label="Danh sách quyền" initialValue={[]}>
          <Checkbox.Group style={{ width: '100%' }}>
            <Row gutter={[8, 8]}>
              {allPermissions.map((permission) => (
                <Col span={12} key={permission.id}>
                  <Checkbox value={permission.id}>
                    <span style={{ fontWeight: 500 }}>{permission.name}</span>
                    {permission.description && (
                      <span style={{ color: '#888', fontSize: 11, marginLeft: 4 }}>
                        - {permission.description}
                      </span>
                    )}
                  </Checkbox>
                </Col>
              ))}
            </Row>
          </Checkbox.Group>
        </Form.Item>
      </Form>

      {!isLoading && allPermissions.length === 0 && (
        <div style={{ color: '#888', marginTop: 8 }}>Khong co quyen de gan.</div>
      )}
    </Modal>
  );
};

export default AssignPermissionsModal;
