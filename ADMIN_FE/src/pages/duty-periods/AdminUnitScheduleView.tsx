import React, { useMemo, useState } from 'react';
import {
  App, Alert, Button, Card, Col, DatePicker, Divider, Form, Input,
  InputNumber, Modal, Popconfirm, Row, Select, Space, Table, Tag, Typography,
} from 'antd';
import { DeleteOutlined, PlusOutlined, TeamOutlined, UserOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { dutyPeriodsApi, type BatchUnitDutySchedulePayload, type GeneralUnitDutySchedulePayload } from '@/api/duty-periods.api';
import type { DutyPeriod, Unit, UnitDutySchedule, Soldier } from '@/types';
import { apiClient } from '@/api/axios';

const { Text } = Typography;

interface Props {
  dutyPeriodId: string;
  period?: DutyPeriod;
}

interface FormValues {
  [key: string]: any;
}

const AdminUnitScheduleView: React.FC<Props> = ({ dutyPeriodId, period }) => {
  const { message } = App.useApp();
  const qc = useQueryClient();
  const [submitting, setSubmitting] = useState(false);
  const [detailUnit, setDetailUnit] = useState<Unit | null>(null);
  const [detailModal, setDetailModal] = useState(false);
  const [generalForm] = Form.useForm<FormValues>();
  const [detailForm] = Form.useForm();

  const { data: detailUnitSoldiersData, isLoading: loadingSoldiers } = useQuery({
    queryKey: ['duty-soldiers', dutyPeriodId, detailUnit?.id],
    queryFn: () => dutyPeriodsApi.getSoldiersForUnit(dutyPeriodId, detailUnit!.id),
    enabled: !!detailUnit?.id && detailModal,
  });
  const detailUnitSoldiers = detailUnitSoldiersData?.data ?? [];

  const { data: unitsData } = useQuery({
    queryKey: ['units-flat'],
    queryFn: () => apiClient.get<Unit[]>('/units'),
  });
  const units: Unit[] = (unitsData?.data ?? []).filter(u => u.level === 2);

  const { data: schedulesData, isLoading } = useQuery({
    queryKey: ['unit-duty-schedules', dutyPeriodId],
    queryFn: () => dutyPeriodsApi.getUnitSchedules(dutyPeriodId),
    enabled: !!dutyPeriodId,
  });
  const schedules: UnitDutySchedule[] = schedulesData?.data ?? [];

  const refresh = () => qc.invalidateQueries({ queryKey: ['unit-duty-schedules', dutyPeriodId] });

  // Group schedules by unit
  const byUnit = useMemo(() => {
    const map = new Map<string, { general?: UnitDutySchedule; daily: UnitDutySchedule[] }>();
    for (const s of schedules) {
      if (!map.has(s.unitId)) map.set(s.unitId, { daily: [] });
      const entry = map.get(s.unitId)!;
      if (s.date === null || s.date === undefined) {
        entry.general = s;
      } else {
        entry.daily.push(s);
      }
    }
    return map;
  }, [schedules]);

  // Initial values for general form
  React.useEffect(() => {
    const vals: any = {};
    units.forEach(u => {
      const g = byUnit.get(u.id)?.general;
      if (g) vals[`pct_${u.id}`] = g.dutyPercentage;
    });
    generalForm.setFieldsValue(vals);
  }, [units, byUnit, generalForm]);

  const handleSaveGeneral = async () => {
    try {
      const vals = await generalForm.validateFields();
      const payload: GeneralUnitDutySchedulePayload = {
        items: units.map(u => ({
          unitId: u.id,
          dutyPercentage: vals[`pct_${u.id}`],
        })).filter(item => item.dutyPercentage != null),
      };

      setSubmitting(true);
      await dutyPeriodsApi.saveGeneralUnitSchedules(dutyPeriodId, payload);
      message.success('Đã lưu % trực chung cho các đơn vị');
      refresh();
    } catch (err: any) {
      if (err?.response) message.error(err.response.data?.message || 'Thất bại');
    } finally {
      setSubmitting(false);
    }
  };

  const openDetail = (unit: Unit) => {
    setDetailUnit(unit);
    detailForm.resetFields();
    setDetailModal(true);
  };

  const handleAddDaily = async () => {
    if (!detailUnit) return;
    try {
      const vals = await detailForm.validateFields();
      const payload: BatchUnitDutySchedulePayload = {
        date: vals.date.format('YYYY-MM-DD'),
        items: [{
          unitId: detailUnit.id,
          dutyPercentage: vals.dutyPercentage,
          commanderName: vals.commanderName,
          commanderId: vals.commanderId,
          notes: vals.notes,
        }],
      };
      setSubmitting(true);
      await dutyPeriodsApi.batchUnitSchedules(dutyPeriodId, payload);
      message.success('Đã thêm phân công đặc biệt');
      detailForm.resetFields();
      refresh();
    } catch (err: any) {
      if (err?.response) message.error(err.response.data?.message || 'Thất bại');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await dutyPeriodsApi.deleteUnitSchedule(id);
      message.success('Đã xóa phân công');
      refresh();
    } catch (err: any) {
      message.error(err?.response?.data?.message || 'Xóa thất bại');
    }
  };

  const disabledDate = (d: dayjs.Dayjs) => {
    if (!period) return false;
    return d.isBefore(dayjs(period.startDate), 'day') || d.isAfter(dayjs(period.endDate), 'day');
  };

  const columns = [
    {
      title: 'Đơn vị',
      key: 'unit',
      render: (_: any, u: Unit) => (
        <Space direction="vertical" size={0}>
          <Text strong>{u.name}</Text>
          <Text type="secondary" style={{ fontSize: 12 }}>{u.code}</Text>
        </Space>
      )
    },
    {
      title: '% Trực (Chung)',
      key: 'pct',
      width: 150,
      render: (_: any, u: Unit) => (
        <Form.Item name={`pct_${u.id}`} noStyle>
          <InputNumber min={0} max={100} style={{ width: '100%' }} placeholder="%" />
        </Form.Item>
      )
    },
    {
      title: 'Phân công đặc biệt (theo ngày)',
      key: 'special',
      render: (_: any, u: Unit) => {
        const daily = byUnit.get(u.id)?.daily || [];
        if (daily.length === 0) return <Text type="secondary" style={{ fontSize: 12 }}>Không có</Text>;
        return (
          <Space wrap size={4}>
            {daily.map(s => (
              <Tag 
                key={s.id} 
                color="blue" 
                closable 
                onClose={(e) => { e.preventDefault(); handleDelete(s.id); }}
                style={{ cursor: 'default' }}
              >
                {dayjs(s.date).format('DD/MM')}: {s.commander?.fullName || s.commanderName || `${s.dutyPercentage}%`}
              </Tag>
            ))}
          </Space>
        );
      }
    },
    {
      title: 'Thao tác',
      key: 'action',
      width: 120,
      render: (_: any, u: Unit) => (
        <Button size="small" type="link" icon={<PlusOutlined />} onClick={() => openDetail(u)}>
          Chi tiết
        </Button>
      )
    }
  ];

  return (
    <>
      <Alert
        type="info"
        showIcon
        style={{ marginBottom: 16 }}
        message="ADMIN thiết lập % trực chung cho cả đợt của mỗi đơn vị. Chỉ thêm phân công theo ngày cho các trường hợp đặc biệt (trực chỉ huy, quân nhân cụ thể)."
      />

      <Card
        title={
          <Space>
            <TeamOutlined />
            <span>Phân công trực theo đơn vị</span>
            <Tag color="blue">{units.length} đơn vị</Tag>
          </Space>
        }
        extra={
          <Button type="primary" loading={submitting} onClick={handleSaveGeneral}>
            Lưu % trực chung
          </Button>
        }
      >
        <Form form={generalForm} layout="vertical">
          <Table
            rowKey="id"
            dataSource={units}
            columns={columns}
            loading={isLoading}
            pagination={{ pageSize: 10 }}
            size="small"
          />
        </Form>
      </Card>

      <Modal
        open={detailModal}
        title={`Chi tiết phân công đặc biệt: ${detailUnit?.name}`}
        onCancel={() => setDetailModal(false)}
        destroyOnClose={true}
        width={650}
        footer={[
          <Button key="close" onClick={() => setDetailModal(false)}>Đóng</Button>,
          <Button key="add" type="primary" loading={submitting} onClick={handleAddDaily}>Thêm phân công</Button>,
        ]}
      >
        <Form form={detailForm} layout="vertical">
          <Form.Item name="date" label="Ngày trực" rules={[{ required: true, message: 'Chọn ngày' }]}>
            <DatePicker style={{ width: '100%' }} format="DD/MM/YYYY" disabledDate={disabledDate} />
          </Form.Item>
          <Form.Item name="commanderId" label="Chọn quân nhân trực cụ thể (nếu có)">
            <Select 
              allowClear 
              showSearch 
              placeholder="Chọn quân nhân..." 
              optionFilterProp="label"
              loading={loadingSoldiers}
            >
              {detailUnitSoldiers.map(s => (
                <Select.Option key={s.id} value={s.id} label={`${s.fullName} (${s.rank?.name || ''})`}>
                  {s.fullName} <Text type="secondary" style={{ fontSize: 12 }}>({s.rank?.name || ''})</Text>
                </Select.Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item name="notes" label="Ghi chú">
            <Input.TextArea rows={2} placeholder="Thông tin bổ sung" />
          </Form.Item>
        </Form>

        <Divider orientation="left" style={{ fontSize: 13, marginTop: 24 }}>Danh sách phân công đặc biệt đã có</Divider>
        <Table
          size="small"
          pagination={false}
          dataSource={detailUnit ? (byUnit.get(detailUnit.id)?.daily || []) : []}
          rowKey="id"
          columns={[
            { 
              title: 'Ngày', 
              dataIndex: 'date', 
              width: 120,
              render: d => dayjs(d).format('DD/MM/YYYY') 
            },
            { 
              title: 'Nội dung', 
              render: (_, s) => (
                <Space wrap>
                  {(s.commander || s.commanderName) && (
                    <Tag color="orange" icon={<UserOutlined />}>
                      {s.commander?.fullName || s.commanderName}
                      {s.commander?.rank?.name && ` (${s.commander.rank.name})`}
                    </Tag>
                  )}

                  {s.notes && <Text type="secondary" style={{ fontSize: 12 }}>({s.notes})</Text>}
                </Space>
              ) 
            },
            { 
              title: '', 
              key: 'del', 
              width: 50,
              render: (_, s) => (
                <Popconfirm title="Xóa phân công này?" onConfirm={() => handleDelete(s.id)}>
                  <Button 
                    size="small" 
                    type="text" 
                    danger 
                    icon={<DeleteOutlined />} 
                  />
                </Popconfirm>
              ) 
            }
          ]}
        />
      </Modal>
    </>
  );
};

export default AdminUnitScheduleView;
