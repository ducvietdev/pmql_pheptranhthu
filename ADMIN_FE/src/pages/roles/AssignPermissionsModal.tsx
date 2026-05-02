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
          roleDetail.rolePermissions?.map((rp: any) => rp.permission?.id || rp.permissionId).filter(Boolean) ?? [],
      });
    } else if (open) {
      form.resetFields();
    }
  }, [open, roleDetail, form]);

  const getGroupName = (permName: string) => {
    if (permName.includes('USER') || permName.includes('AVATAR')) return 'Quản lý Người dùng';
    if (permName.includes('ROLE') || permName.includes('PERMISSION')) return 'Phân quyền';
    if (permName.includes('UNIT')) return 'Quản lý Đơn vị';
    if (permName.includes('RANK')) return 'Quản lý Cấp bậc';
    if (permName.includes('LEAVE_TYPE') || permName.includes('LEAVE_BALANCE')) return 'Cấu hình Nghỉ phép';
    if (permName.includes('LEAVE_REQUEST')) return 'Quản lý Đơn nghỉ';
    return 'Khác';
  };

  const groupedPermissions = React.useMemo(() => {
    const groups: Record<string, typeof allPermissions> = {};
    allPermissions.forEach((perm) => {
      const g = getGroupName(perm.name);
      if (!groups[g]) groups[g] = [];
      groups[g].push(perm);
    });
    return groups;
  }, [allPermissions]);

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
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {Object.entries(groupedPermissions).map(([groupName, perms]) => (
                <div key={groupName} style={{ border: '1px solid #f0f0f0', borderRadius: 8, padding: 12 }}>
                  <div style={{ fontWeight: 600, marginBottom: 8, color: '#1677ff' }}>{groupName}</div>
                  <Row gutter={[8, 8]}>
                    {perms.map((permission) => (
                      <Col xs={24} sm={12} key={permission.id}>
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
                </div>
              ))}
            </div>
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
