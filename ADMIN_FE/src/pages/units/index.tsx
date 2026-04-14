import React from 'react';
import {
  App,
  Button,
  Card,
  Col,
  Form,
  Input,
  Modal,
  Popconfirm,
  Row,
  Space,
  Select,
  Tag,
  Tree,
  Typography,
} from 'antd';
import type { DataNode } from 'antd/es/tree';
import {
  BankOutlined,
  DeleteOutlined,
  EditOutlined,
  PlusOutlined,
  TeamOutlined,
} from '@ant-design/icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { unitsApi } from '@/api/units.api';
import { usersApi } from '@/api/users.api';
import { unitTypesApi } from '@/api/unit-types.api';
import { useAuthStore } from '@/stores/auth.store';
import type { Unit, User, UnitType } from '@/types';

const { Title } = Typography;

const actionBtnStyle: React.CSSProperties = {
  width: 30,
  height: 30,
  borderRadius: 8,
};

interface UnitFormValues {
  name: string;
  commander?: string;
  notes?: string;
  unitTypeId?: string;
}

const UnitsPage: React.FC = () => {
  const { message } = App.useApp();
  const qc = useQueryClient();
  const authUser = useAuthStore((s) => s.user);

  const [form] = Form.useForm<UnitFormValues>();
  const [open, setOpen] = React.useState(false);
  const [editUnit, setEditUnit] = React.useState<Unit | null>(null);
  const [parentId, setParentId] = React.useState<string | undefined>();
  const [saving, setSaving] = React.useState(false);

  const roles = authUser?.roles ?? [];
  const isSuperAdmin = roles.includes('SUPER_ADMIN');
  const isAdmin = isSuperAdmin || roles.includes('ADMIN');

  const { data: unitsRes } = useQuery({
    queryKey: ['units', 'tree'],
    queryFn: () => unitsApi.findTree(),
  });

  const { data: usersRes } = useQuery({
    queryKey: ['users', 'unit-counts'],
    queryFn: () => usersApi.listAll({ page: 1, pageSize: 5000 }),
  });

  const units: Unit[] = unitsRes?.data ?? [];
  const users: User[] = usersRes?.data?.data ?? [];
  const { data: unitTypesRes } = useQuery({
    queryKey: ['unit-types', 'units-page'],
    queryFn: () => unitTypesApi.findAll(),
  });
  const unitTypes: UnitType[] = unitTypesRes?.data ?? [];

  const totalUnits = React.useMemo(() => {
    const walk = (nodes: Unit[]): number =>
      nodes.reduce((sum, node) => sum + 1 + walk(((node as any).children ?? []) as Unit[]), 0);
    return walk(units);
  }, [units]);

  const userCountByUnit = React.useMemo(() => {
    const map = new Map<string, number>();
    for (const user of users) {
      if (!user.unitId) continue;
      map.set(user.unitId, (map.get(user.unitId) ?? 0) + 1);
    }
    return map;
  }, [users]);

  const openCreateRoot = () => {
    form.resetFields();
    setEditUnit(null);
    setParentId(undefined);
    setOpen(true);
  };

  const openCreateChild = (unit: Unit) => {
    form.resetFields();
    setEditUnit(null);
    setParentId(unit.id);
    setOpen(true);
  };

  const openEdit = (unit: Unit) => {
    setEditUnit(unit);
    setParentId(undefined);
    form.setFieldsValue({
      name: unit.name,
      commander: unit.commander,
      notes: unit.notes,
      unitTypeId: unit.unitTypeId,
    });
    setOpen(true);
  };

  const refresh = async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ['units'] }),
      qc.invalidateQueries({ queryKey: ['users', 'unit-counts'] }),
    ]);
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      setSaving(true);
      if (editUnit) {
        await unitsApi.update(editUnit.id, values);
        message.success('Cập nhật đơn vị thành công');
      } else {
        await unitsApi.create({ ...values, parentId });
        message.success('Tạo đơn vị thành công');
      }
      setOpen(false);
      await refresh();
    } catch (error: any) {
      if (error?.response?.data?.message) {
        message.error(error.response.data.message);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (unit: Unit) => {
    try {
      await unitsApi.remove(unit.id);
      message.success(`Đã xóa đơn vị ${unit.name}`);
      await refresh();
    } catch (error: any) {
      message.error(error?.response?.data?.message || 'Xóa đơn vị thất bại');
    }
  };

  const renderNodeTitle = (unit: Unit) => {
    const accountCount = userCountByUnit.get(unit.id) ?? 0;
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%' }}>
        <Tag color={unit.level === 0 ? 'blue' : unit.level === 1 ? 'green' : 'orange'}>
          {unit.code}
        </Tag>
        <strong>{unit.name}</strong>
        <Tag icon={<TeamOutlined />} color="default">{accountCount} tài khoản</Tag>
        {unit.commander ? <span style={{ color: '#888' }}>Chỉ huy: {unit.commander}</span> : null}
        {unit.unitType?.name ? <Tag color="purple">{unit.unitType.name}</Tag> : null}
        {isAdmin ? (
          <Space style={{ marginLeft: 'auto' }}>
            <Button
              size="small"
              shape="circle"
              style={{ ...actionBtnStyle, borderColor: '#1677ff' }}
              icon={<PlusOutlined style={{ color: '#1677ff' }} />}
              onClick={(e) => {
                e.stopPropagation();
                openCreateChild(unit);
              }}
            />
            <Button
              size="small"
              shape="circle"
              style={{ ...actionBtnStyle, borderColor: '#faad14' }}
              icon={<EditOutlined style={{ color: '#faad14' }} />}
              onClick={(e) => {
                e.stopPropagation();
                openEdit(unit);
              }}
            />
            <Popconfirm
              title="Xóa đơn vị này?"
              okText="Xóa"
              cancelText="Hủy"
              okButtonProps={{ danger: true }}
              onConfirm={(e) => {
                e?.stopPropagation();
                handleDelete(unit);
              }}
            >
              <Button
                size="small"
                shape="circle"
                style={{ ...actionBtnStyle, borderColor: '#ff4d4f' }}
                icon={<DeleteOutlined style={{ color: '#ff4d4f' }} />}
                onClick={(e) => e.stopPropagation()}
              />
            </Popconfirm>
          </Space>
        ) : null}
      </div>
    );
  };

  const toTreeData = React.useCallback(
    (nodes: Unit[]): DataNode[] => {
      return nodes.map((node) => ({
        key: node.id,
        title: renderNodeTitle(node),
        children: toTreeData((node as any).children ?? []),
      }));
    },
    [userCountByUnit, isAdmin],
  );

  const treeData = React.useMemo(() => toTreeData(units), [units, toTreeData]);

  return (
    <div>
      <Title level={4} style={{ marginBottom: 16 }}>
        Quản lý cây đơn vị
      </Title>

      <Card>
        <Row gutter={[12, 12]} style={{ marginBottom: 16 }}>
          <Col flex="auto">
            <Space>
              <BankOutlined />
              <span>
                Tổng số đơn vị: <strong>{totalUnits}</strong>
              </span>
            </Space>
          </Col>
          {isAdmin ? (
            <Col>
              <Button type="primary" icon={<PlusOutlined />} onClick={openCreateRoot}>
                Thêm đơn vị gốc
              </Button>
            </Col>
          ) : null}
        </Row>

        <Tree
          treeData={treeData}
          blockNode
          defaultExpandAll
          showLine={{ showLeafIcon: false }}
        />
      </Card>

      <Modal
        open={open}
        title={editUnit ? 'Cập nhật đơn vị' : 'Thêm đơn vị'}
        onCancel={() => setOpen(false)}
        onOk={handleSubmit}
        confirmLoading={saving}
        okText={editUnit ? 'Cập nhật' : 'Tạo mới'}
        cancelText="Hủy"
      >
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item
            name="name"
            label="Tên đơn vị"
            rules={[{ required: true, message: 'Vui lòng nhập tên đơn vị' }]}
          >
            <Input placeholder="Ví dụ: Đại đội 1" />
          </Form.Item>

          <Form.Item name="commander" label="Chỉ huy đơn vị">
            <Input placeholder="Ví dụ: Nguyễn Văn A" />
          </Form.Item>

          <Form.Item name="unitTypeId" label="Loại đơn vị">
            <Select allowClear placeholder="Chọn loại đơn vị">
              {unitTypes.map((unitType) => (
                <Select.Option key={unitType.id} value={unitType.id}>
                  {unitType.name}
                </Select.Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item name="notes" label="Ghi chú">
            <Input.TextArea rows={3} placeholder="Ghi chú thêm" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default UnitsPage;
