import React, { useState } from 'react';
import {
  Table,
  Button,
  Space,
  Tag,
  Select,
  Popconfirm,
  App,
  Typography,
  Card,
  Tooltip,
  Row,
  Col,
  Tree,
} from 'antd';
import type { DataNode } from 'antd/es/tree';
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
} from '@ant-design/icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { soldiersApi } from '@/api/soldiers.api';
import { unitsApi } from '@/api/units.api';
import type { Soldier, Unit } from '@/types';
import SoldierFormModal from './SoldierFormModal';

const { Title } = Typography;

const actionBtnStyle: React.CSSProperties = {
  width: 32,
  height: 32,
  borderRadius: 10,
};

const SoldiersPage: React.FC = () => {
  const qc = useQueryClient();
  const { message: msg } = App.useApp();

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [unitFilter, setUnitFilter] = useState<string | undefined>();
  const [formOpen, setFormOpen] = useState(false);
  const [editSoldier, setEditSoldier] = useState<Soldier | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['soldiers', page, pageSize, unitFilter],
    queryFn: () => soldiersApi.list({ page, pageSize, unitId: unitFilter }),
  });

  const { data: unitsData } = useQuery({
    queryKey: ['units', 'soldiers-page'],
    queryFn: () => unitsApi.findAll(),
  });

  const { data: unitsTreeRes } = useQuery({
    queryKey: ['units', 'tree'],
    queryFn: () => unitsApi.findTree(),
  });

  const soldiers = data?.data?.data ?? [];
  const total = data?.data?.total ?? 0;
  const units: Unit[] = unitsData?.data ?? [];
  const unitTreeNodes: Unit[] = unitsTreeRes?.data ?? [];

  const toTreeData = React.useCallback(
    (nodes: Unit[]): DataNode[] => {
      return nodes.map((node) => ({
        key: node.id,
        title: (
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Tag
              color={node.level === 1 ? 'blue' : node.level === 2 ? 'green' : node.level === 3 ? 'gold' : 'purple'}
              style={{ border: 'none', padding: '0 6px', fontSize: 11, lineHeight: '18px', margin: 0 }}
            >
              {node.code || `Cấp ${node.level}`}
            </Tag>
            <span style={{ fontWeight: node.level <= 2 ? 600 : 400, fontSize: 13 }}>{node.name}</span>
          </div>
        ),
        children: toTreeData((node as any).children ?? []),
      }));
    },
    [],
  );

  const treeData = React.useMemo(() => [
    { 
      key: 'all', 
      title: (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <Tag color="cyan" style={{ border: 'none', padding: '0 6px', fontSize: 11, lineHeight: '18px', margin: 0 }}>Tất cả</Tag>
          <span style={{ fontWeight: 700, color: '#1677ff', fontSize: 13 }}>Toàn bộ đơn vị</span>
        </div>
      )
    },
    ...toTreeData(unitTreeNodes)
  ], [unitTreeNodes, toTreeData]);



  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['soldiers'] });
  };

  const handleDelete = async (soldierId: string) => {
    try {
      await soldiersApi.remove(soldierId);
      msg.success('Đã xóa quân nhân');
      refresh();
    } catch {
      msg.error('Xóa thất bại');
    }
  };

  const getUnitDisplay = (soldier: Soldier) => {
    if (!soldier.unitId) {
      return <Tag>Chưa gắn đơn vị</Tag>;
    }
    return units.find((unit) => unit.id === soldier.unitId)?.name ?? <Tag>Không xác định</Tag>;
  };

  const columns = [
    {
      title: 'STT',
      key: 'stt',
      width: 70,
      align: 'center' as const,
      render: (_: unknown, __: Soldier, index: number) => (page - 1) * pageSize + index + 1,
    },
    {
      title: 'Quân nhân',
      key: 'name',
      width: 180,
      render: (_: unknown, record: Soldier) => <span style={{ fontWeight: 500 }}>{record.fullName}</span>,
    },
    {
      title: 'Số hiệu quân nhân / Cấp bậc',
      key: 'military',
      width: 160,
      render: (_: unknown, record: Soldier) => (
        <Space direction="vertical" size={0}>
          <span>{record.militaryIdNumber || '—'}</span>
          <span style={{ color: '#888', fontSize: 12 }}>{record.rank?.name || 'Chưa có cấp bậc'}</span>
        </Space>
      ),
    },
    // {
    //   title: 'Nơi thường trú',
    //   key: 'residentialAddress',
    //   render: (_: unknown, record: Soldier) => record.residentialAddress || '—',
    // },
    {
      title: 'Khoảng cách',
      key: 'distanceToUnit',
      align: 'center' as const,
      render: (_: unknown, record: Soldier) => {
        if (record.distanceToUnit == null) return <span style={{ color: '#bfbfbf' }}>—</span>;
        const d = record.distanceToUnit;
        let color = 'green';
        if (d > 500) color = 'purple';
        else if (d > 100) color = 'geekblue';
        return (
          <Tag color={color} style={{ fontWeight: 600, fontSize: 13, borderRadius: 4 }}>
            {d} km
          </Tag>
        );
      },
    },
    {
      title: 'Đơn vị',
      key: 'unit',
      render: (_: unknown, record: Soldier) => getUnitDisplay(record),
    },
    // {
    //   title: 'Ngày nhập ngũ',
    //   key: 'enlistmentDate',
    //   render: (_: unknown, record: Soldier) =>
    //     record.enlistmentDate ? dayjs(record.enlistmentDate).format('DD/MM/YYYY') : '—',
    // },
    {
      title: 'Số năm công tác',
      dataIndex: 'yearsOfService',
      key: 'yearsOfService',
      align: 'center' as const,
      render: (value: number) => (
        <Tag color="cyan" style={{ fontWeight: 600, fontSize: 13, borderRadius: 4 }}>
          {value ?? 0} năm
        </Tag>
      ),
    },
    {
      title: 'Quỹ ngày phép',
      key: 'leaveSummary',
      render: (_: unknown, record: Soldier) => {
        const totalDays = Number(record.totalLeaveDays ?? 0);
        const usedDays = Number(record.usedLeaveDays ?? 0);
        const remainingDays = totalDays - usedDays;
        return (
          <Space direction="vertical" size={2}>
            <Tag color="blue" bordered={false} style={{ width: 110, display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: '#8c8c8c' }}>Tổng:</span> <b>{totalDays}</b>
            </Tag>
            <Tag color="volcano" bordered={false} style={{ width: 110, display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: '#8c8c8c' }}>Đã nghỉ:</span> <b>{usedDays}</b>
            </Tag>
            <Tag color={remainingDays > 0 ? "success" : "error"} bordered={false} style={{ width: 110, display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: '#8c8c8c' }}>Còn:</span> <b>{remainingDays}</b>
            </Tag>
          </Space>
        );
      },
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 120,
      render: (_: unknown, record: Soldier) => (
        <Space>
          <Tooltip title="Chỉnh sửa">
            <Button
              shape="circle"
              style={{ ...actionBtnStyle, borderColor: '#1677ff' }}
              icon={<EditOutlined style={{ fontSize: 16, color: '#1677ff' }} />}
              onClick={() => {
                setEditSoldier(record);
                setFormOpen(true);
              }}
            />
          </Tooltip>
          <Popconfirm
            title="Xóa quân nhân này?"
            okText="Xóa"
            cancelText="Hủy"
            okButtonProps={{ danger: true }}
            onConfirm={() => handleDelete(record.id)}
          >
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
  ];

  return (
    <div>
      <Title level={4} style={{ marginBottom: 16 }}>Danh sách quân nhân</Title>

      <Row gutter={16}>
                    <Col xs={24} sm={8} md={6} lg={6}>
          <Card title="Cây đơn vị" styles={{ body: { padding: '12px 8px', overflowX: 'auto', maxHeight: 'calc(100vh - 200px)', overflowY: 'auto' } }}>
            <Tree
              treeData={treeData}
              defaultExpandAll
              blockNode
              showLine={{ showLeafIcon: false }}
              selectedKeys={unitFilter ? [unitFilter] : ['all']}
              onSelect={(selectedKeys) => {
                const key = selectedKeys[0] as string;
                if (key === 'all' || !key) {
                  setUnitFilter(undefined);
                } else {
                  setUnitFilter(key);
                }
                setPage(1);
              }}
            />
          </Card>
        </Col>
        
                    <Col xs={24} sm={16} md={18} lg={18}>
          <Card>
            <Row gutter={[12, 12]} style={{ marginBottom: 16 }}>
              <Col flex="auto">
                <div style={{ fontSize: 16, fontWeight: 500, lineHeight: '32px' }}>
                  {unitFilter ? `Danh sách quân nhân: ${units.find((u) => u.id === unitFilter)?.name || ''}` : 'Toàn bộ quân nhân'}
                </div>
              </Col>
              <Col>
                <Button
                  type="primary"
                  icon={<PlusOutlined />}
                  onClick={() => {
                    setEditSoldier(null);
                    setFormOpen(true);
                  }}
                >
                  Thêm quân nhân
                </Button>
              </Col>
            </Row>

            <Table
              dataSource={soldiers}
              columns={columns}
              rowKey="id"
              loading={isLoading}
              pagination={{
                current: page,
                pageSize,
                total,
                showSizeChanger: true,
                showTotal: (value) => `Tổng ${value} quân nhân`,
                onChange: (nextPage, nextPageSize) => {
                  setPage(nextPage);
                  setPageSize(nextPageSize);
                },
              }}
              scroll={{ x: 1000 }}
            />
          </Card>
        </Col>
      </Row>

      <SoldierFormModal
        open={formOpen}
        editSoldier={editSoldier}
        onClose={() => setFormOpen(false)}
        onSuccess={refresh}
      />
    </div>
  );
};

export default SoldiersPage;