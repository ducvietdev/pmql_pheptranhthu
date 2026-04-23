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
} from 'antd';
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
  width: 34,
  height: 34,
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

  const soldiers = data?.data?.data ?? [];
  const total = data?.data?.total ?? 0;
  const units: Unit[] = unitsData?.data ?? [];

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
      render: (_: unknown, record: Soldier) => <span style={{ fontWeight: 500 }}>{record.fullName}</span>,
    },
    {
      title: 'Số hiệu quân nhân / Cấp bậc',
      key: 'military',
      render: (_: unknown, record: Soldier) => (
        <Space direction="vertical" size={0}>
          <span>{record.militaryIdNumber || '—'}</span>
          <span style={{ color: '#888', fontSize: 12 }}>{record.rank?.name || 'Chưa có cấp bậc'}</span>
        </Space>
      ),
    },
    {
      title: 'Nơi thường trú',
      key: 'residentialAddress',
      render: (_: unknown, record: Soldier) => record.residentialAddress || '—',
    },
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
    {
      title: 'Ngày nhập ngũ',
      key: 'enlistmentDate',
      render: (_: unknown, record: Soldier) =>
        record.enlistmentDate ? dayjs(record.enlistmentDate).format('DD/MM/YYYY') : '—',
    },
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
            <Tag color="blue" bordered={false} style={{ width: 90 }}>
              <span style={{ color: '#8c8c8c' }}>Tổng:</span> <b style={{ float: 'right' }}>{totalDays}</b>
            </Tag>
            <Tag color="volcano" bordered={false} style={{ width: 90 }}>
              <span style={{ color: '#8c8c8c' }}>Đã nghỉ:</span> <b style={{ float: 'right' }}>{usedDays}</b>
            </Tag>
            <Tag color={remainingDays > 0 ? "success" : "error"} bordered={false} style={{ width: 90 }}>
              <span style={{ color: '#8c8c8c' }}>Còn:</span> <b style={{ float: 'right' }}>{remainingDays}</b>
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

      <Card>
        <Row gutter={[12, 12]} style={{ marginBottom: 16 }}>
          <Col flex="auto">
            <Select
              allowClear
              placeholder="Lọc theo đơn vị"
              style={{ width: 260 }}
              value={unitFilter}
              onChange={(value) => {
                setUnitFilter(value);
                setPage(1);
              }}
              options={units.map((unit) => ({
                value: unit.id,
                label: `${unit.code} - ${unit.name}`,
              }))}
            />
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
          scroll={{ x: 1280 }}
        />
      </Card>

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