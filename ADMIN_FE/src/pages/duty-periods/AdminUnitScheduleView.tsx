import React, { useMemo, useState } from 'react';
import {
  App, Alert, Button, Card, Col, DatePicker, Divider, Form, Input,
  InputNumber, Modal, Popconfirm, Row, Select, Space, Table, Tag, Typography,
} from 'antd';
import { DeleteOutlined, PlusOutlined, TeamOutlined, UserOutlined, EyeOutlined, UserAddOutlined, SyncOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { dutyPeriodsApi, type BatchUnitDutySchedulePayload, type GeneralUnitDutySchedulePayload } from '@/api/duty-periods.api';
import { soldiersApi } from '@/api/soldiers.api';
import type { DutyPeriod, Unit, UnitDutySchedule, Soldier } from '@/types';
import { apiClient } from '@/api/axios';
import type { DutyAssignment } from '@/types';
import UserDutyScheduleView from './UserDutyScheduleView';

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

  // Admin Assignment Modal states
  const [adminAssignModal, setAdminAssignModal] = useState(false);
  const [adminAssignForm] = Form.useForm();
  const [adminAssignLoading, setAdminAssignLoading] = useState(false);
  const selectedUnitId: string | undefined = Form.useWatch('unitId', adminAssignForm);
  const selectedDate: any = Form.useWatch('date', adminAssignForm);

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

  const { data: allAssignmentsData } = useQuery({
    queryKey: ['admin-all-assignments', dutyPeriodId],
    queryFn: () => dutyPeriodsApi.getAssignments(dutyPeriodId!),
    enabled: !!dutyPeriodId,
  });
  const allAssignments: DutyAssignment[] = allAssignmentsData?.data ?? [];

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['unit-duty-schedules', dutyPeriodId] });
  };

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

  // Logic for Admin Assignment Modal (Commander/Directive)
  const { data: allSoldiersData } = useQuery({
    queryKey: ['all-soldiers', selectedUnitId],
    queryFn: () => soldiersApi.list({ unitId: selectedUnitId, pageSize: 500 }),
    enabled: adminAssignModal && !!selectedUnitId,
  });
  const allSoldiers: Soldier[] = allSoldiersData?.data?.data ?? [];

  const openAdminAssign = (unitId: string) => {
    const unitSchedules = byUnit.get(unitId)?.daily || [];
    adminAssignForm.resetFields();
    adminAssignForm.setFieldsValue({ 
      unitId, 
      date: dayjs(period?.startDate),
      dutyPercentage: byUnit.get(unitId)?.general?.dutyPercentage || 50
    });
    setAdminAssignModal(true);
  };

  const handleSaveAdminAssign = async () => {
    try {
      const values = await adminAssignForm.validateFields();
      const soldier = allSoldiers.find(s => s.id === values.commanderId);
      
      const payload: BatchUnitDutySchedulePayload = {
        date: values.date.format('YYYY-MM-DD'),
        items: [{
          unitId: values.unitId,
          dutyPercentage: byUnit.get(values.unitId)?.general?.dutyPercentage || 50,
          commanderId: values.commanderId,
          commanderName: soldier?.fullName || '',
          notes: values.notes || '',
        }],
      };

      setAdminAssignLoading(true);
      await dutyPeriodsApi.batchUnitSchedules(dutyPeriodId!, payload);

      message.success(`Đã lưu chỉ định trực ngày ${values.date.format('DD/MM/YYYY')}`);
      setAdminAssignModal(false);
      refresh();
    } catch (err: any) {
      message.error(err?.response?.data?.message || 'Lưu chỉ định thất bại');
    } finally {
      setAdminAssignLoading(false);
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
        const dailySchedules = byUnit.get(u.id)?.daily || [];
        
        if (dailySchedules.length === 0) 
          return <Text type="secondary" style={{ fontSize: 12 }}>Không có</Text>;
          
        return (
          <Space wrap size={4}>
            {dailySchedules.map(s => (
              <Tag 
                key={s.id} 
                color="orange" 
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
      width: 250,
      render: (_: any, u: Unit) => (
        <Space size={8}>
          <Button size="small" type="link" icon={<EyeOutlined />} onClick={() => openDetail(u)}>
            Xem lịch chi tiết
          </Button>
          <Button size="small" type="link" icon={<UserAddOutlined />} onClick={() => openAdminAssign(u.id)} style={{ color: '#722ed1' }}>
            Phân công người trực
          </Button>
        </Space>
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
        title={`Chi tiết lịch trực: ${detailUnit?.name}`}
        onCancel={() => setDetailModal(false)}
        destroyOnClose={true}
        width="95%"
        style={{ maxWidth: 1400, top: 20 }}
        footer={[
          <Button key="close" onClick={() => setDetailModal(false)}>Đóng</Button>,
        ]}
      >
        <div style={{ maxHeight: '80vh', overflowY: 'auto' }}>
          {detailUnit && (
            <UserDutyScheduleView 
              dutyPeriodId={dutyPeriodId} 
              period={period} 
              userUnitId={detailUnit.id} 
              isAdminView={true} 
            />
          )}
        </div>
      </Modal>

      {/* Admin: Phân công quân nhân theo ngày */}
      <Modal
        open={adminAssignModal}
        title={
          <Space>
            <UserAddOutlined style={{ color: '#fa8c16' }} />
            <span>Chỉ định Chỉ huy/Cán bộ trực: {units.find(u => u.id === selectedUnitId)?.name}</span>
          </Space>
        }
        onCancel={() => setAdminAssignModal(false)}
        destroyOnClose
        width={500}
        footer={[
          <Button key="cancel" onClick={() => setAdminAssignModal(false)}>Hủy</Button>,
          <Button key="ok" type="primary" loading={adminAssignLoading} onClick={handleSaveAdminAssign} style={{ backgroundColor: '#fa8c16', borderColor: '#fa8c16' }}>
            Lưu chỉ định
          </Button>,
        ]}
      >
        <Alert 
          message="Lưu ý cho đơn vị cấp dưới"
          description="Sử dụng chức năng này để chỉ định Cán bộ/Chỉ huy trực cho một ngày cụ thể."
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
        />
        <Form form={adminAssignForm} layout="vertical">
          <Form.Item name="unitId" hidden><Input /></Form.Item>
          
          <Row gutter={12}>
            <Col span={24}>
              <Form.Item
                name="date"
                label="Ngày trực"
                rules={[{ required: true, message: 'Chọn ngày' }]}
              >
                <DatePicker
                  format="DD/MM/YYYY"
                  style={{ width: '100%' }}
                  disabledDate={disabledDate}
                />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item
            name="commanderId"
            label="Chỉ định Chỉ huy trực / Cán bộ trực chính"
          >
            <Select
              placeholder="Chọn quân nhân..."
              style={{ width: '100%' }}
              optionFilterProp="label"
              allowClear
              showSearch
            >
              {allSoldiers.map(s => (
                <Select.Option key={s.id} value={s.id} label={`${s.fullName} ${s.rank?.name || ''}`}>
                  <Space>
                    <span style={{ fontWeight: 500 }}>{s.fullName}</span>
                    {s.rank?.name && (
                      <Tag style={{ fontSize: 11 }}>{s.rank.name}</Tag>
                    )}
                  </Space>
                </Select.Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item name="notes" label="Ghi chú / Lưu ý cho cấp dưới">
            <Input.TextArea rows={3} placeholder="VD: Ngày này yêu cầu đồng chí A trực chỉ huy, các đơn vị khác phối hợp..." />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
};

export default AdminUnitScheduleView;
