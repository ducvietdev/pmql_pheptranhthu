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
  Tabs,
  Tag,
  Tree,
  Typography,
} from 'antd';
import type { DataNode } from 'antd/es/tree';
import { Tree as OrgTree, TreeNode } from 'react-organizational-chart';
import styled from 'styled-components';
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

const LEVEL_COLORS: Record<number, { border: string; bg: string; text: string }> = {
  1: { border: '#1677ff', bg: '#e6f4ff', text: '#1677ff' }, // Root (Trung đoàn)
  2: { border: '#52c41a', bg: '#f6ffed', text: '#389e0d' }, // Level 2 (Tiểu đoàn)
  3: { border: '#faad14', bg: '#fffbe6', text: '#d48806' }, // Level 3 (Đại đội)
  4: { border: '#722ed1', bg: '#f9f0ff', text: '#531dab' }, // Level 4 (Trung đội)
  5: { border: '#eb2f96', bg: '#fff0f6', text: '#c41d7f' }, // Level 5 (Tiểu đội)
};

const StyledNode = styled.div<{ $level: number }>`
  padding: 8px 12px;
  border-radius: 8px;
  display: inline-block;
  border: 2px solid ${(props) => (LEVEL_COLORS[props.$level] || { border: '#d9d9d9' }).border};
  background-color: ${(props) => (LEVEL_COLORS[props.$level] || { bg: '#ffffff' }).bg};
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.05);
  min-width: 150px;
  text-align: center;
  transition: transform 0.2s, box-shadow 0.2s;

  &:hover {
    transform: translateY(-2px);
    box-shadow: 0 4px 8px rgba(0, 0, 0, 0.1);
  }
`;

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

  const units: Unit[] = unitsRes?.data ?? [];

  const targetLevel = React.useMemo(() => {
    if (editUnit) return editUnit.level;
    if (parentId) {
      const find = (nodes: Unit[]): Unit | undefined => {
        for (const n of nodes) {
          if (n.id === parentId) return n;
          const child = find((n as any).children || []);
          if (child) return child;
        }
      };
      const p = find(units);
      return p ? p.level + 1 : 2;
    }
    return 1;
  }, [editUnit, parentId, units]);

  const { data: usersRes } = useQuery({
    queryKey: ['users', 'unit-counts'],
    queryFn: () => usersApi.listAll({ page: 1, pageSize: 5000 }),
  });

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
        <Tag color={unit.level === 1 ? 'blue' : unit.level === 2 ? 'green' : 'orange'}>
          Cấp {unit.level} - {unit.code}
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

  const renderOrgTree = (node: Unit) => {
    const accountCount = userCountByUnit.get(node.id) ?? 0;
    const colors = LEVEL_COLORS[node.level] || { text: '#595959' };
    return (
      <TreeNode
        key={node.id}
        label={
          <StyledNode $level={node.level}>
            <div style={{ fontWeight: 700, fontSize: 15, color: colors.text }}>{node.name}</div>
            <div style={{ fontSize: 12, color: '#555', marginTop: 2 }}>Cấp {node.level} - {node.code}</div>
            <div style={{ fontSize: 12, marginTop: 4, fontWeight: 500, color: '#595959' }}>
              <TeamOutlined /> {accountCount} tài khoản
            </div>
            {node.commander && <div style={{ fontSize: 12, color: '#888', marginTop: 2 }}>CH: {node.commander}</div>}
          </StyledNode>
        }
      >
        {(node as any).children?.map((child: Unit) => renderOrgTree(child))}
      </TreeNode>
    );
  };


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

        <Tabs
          defaultActiveKey="tree"
          items={[
            {
              key: 'tree',
              label: 'Danh sách dạng cây',
              children: (
                <Tree
                  treeData={treeData}
                  blockNode
                  defaultExpandAll
                  showLine={{ showLeafIcon: false }}
                />
              ),
            },
            {
              key: 'chart',
              label: 'Sơ đồ tổ chức',
              children: (
                <div style={{ overflowX: 'auto', padding: '20px 0', textAlign: 'center' }}>
                  {units.map((rootNode) => {
                    const colors = LEVEL_COLORS[rootNode.level] || { text: '#595959' };
                    return (
                    <OrgTree
                      key={rootNode.id}
                      lineWidth="2px"
                      lineColor="#1677ff"
                      lineBorderRadius="4px"
                      label={
                        <StyledNode $level={rootNode.level} style={{ padding: '12px 24px' }}>
                          <div style={{ fontWeight: 700, fontSize: 16, color: colors.text }}>{rootNode.name}</div>
                          <div style={{ fontSize: 12, color: '#555', marginTop: 2 }}>Cấp {rootNode.level} - {rootNode.code}</div>
                          <div style={{ fontSize: 13, marginTop: 4, fontWeight: 500, color: '#595959' }}>
                            <TeamOutlined /> {userCountByUnit.get(rootNode.id) ?? 0} tài khoản
                          </div>
                          {rootNode.commander && <div style={{ fontSize: 12, color: '#888', marginTop: 2 }}>CH: {rootNode.commander}</div>}
                        </StyledNode>
                      }
                    >
                      {(rootNode as any).children?.map((child: Unit) => renderOrgTree(child))}
                    </OrgTree>
                  )})}
                </div>
              ),
            },
          ]}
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
          <Form.Item label="Cấp đơn vị">
            <Tag color={targetLevel === 1 ? 'blue' : targetLevel === 2 ? 'green' : 'orange'} style={{ fontSize: 14, padding: '4px 12px' }}>
              Cấp {targetLevel}
            </Tag>
          </Form.Item>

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
