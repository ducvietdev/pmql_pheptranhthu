import React from 'react';
import {
  App,
  Button,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
  Tag,
  Typography,
  Row,
  Col,
} from 'antd';
import dayjs from 'dayjs';
import { useQuery } from '@tanstack/react-query';
import { ranksApi } from '@/api/ranks.api';
import { unitsApi } from '@/api/units.api';
import { soldiersApi } from '@/api/soldiers.api';
import type { Rank, Soldier, Unit } from '@/types';

const { Text } = Typography;

function calcLeaveDays(
  rankGroupCode: string | null | undefined,
  yos: number,
  dist: number | null | undefined,
): number | null {
  if (!rankGroupCode) return null;
  if (rankGroupCode === 'N1_HSQ_BS') return 12;
  if (rankGroupCode === 'N2_HUONG_LUONG') {
    const base = yos < 15 ? 20 : yos < 25 ? 25 : 30;
    const d = dist ?? 0;
    const travel = d >= 500 ? 10 : d >= 300 ? 5 : 0;
    return base + travel;
  }
  return null;
}

function leaveDaysLabel(
  rankGroupCode: string | null | undefined,
  yos: number,
  dist: number | null | undefined,
): string | null {
  if (!rankGroupCode) return null;
  if (rankGroupCode === 'N1_HSQ_BS') return 'Nhóm HSQ/BS — cố định 12 ngày';
  if (rankGroupCode === 'N2_HUONG_LUONG') {
    const base = yos < 15 ? 20 : yos < 25 ? 25 : 30;
    const baseLabel = yos < 15 ? '<15 năm → 20 ngày' : yos < 25 ? '15–25 năm → 25 ngày' : '≥25 năm → 30 ngày';
    const d = dist ?? 0;
    const travel = d >= 500 ? 10 : d >= 300 ? 5 : 0;
    const travelLabel = d >= 500 ? '≥500 km → +10 ngày' : d >= 300 ? '300–500 km → +5 ngày' : '<300 km → +0 ngày';
    return `CB hưởng lương — ${baseLabel}, ${travelLabel} = ${base + travel} ngày`;
  }
  return null;
}

interface Props {
  open: boolean;
  editSoldier: Soldier | null;
  onClose: () => void;
  onSuccess: () => void;
}

interface FormValues {
  fullName: string;
  unitId?: string;
  militaryIdNumber?: string;
  rankId?: string;
  residentialAddress?: string;
  distanceToUnit?: number;
  enlistmentDate?: dayjs.Dayjs;
  yearsOfService?: number;
  totalLeaveDays?: number;
  usedLeaveDays?: number;
  notes?: string;
}

const SoldierFormModal: React.FC<Props> = ({ open, editSoldier, onClose, onSuccess }) => {
  const [form] = Form.useForm<FormValues>();
  const [loading, setLoading] = React.useState(false);
  const { message } = App.useApp();
  const isEdit = Boolean(editSoldier);

  const { data: unitsData } = useQuery({
    queryKey: ['units', 'soldier-form'],
    queryFn: () => unitsApi.findAll(),
    enabled: open,
  });

  const { data: ranksData } = useQuery({
    queryKey: ['ranks', 'soldier-form'],
    queryFn: () => ranksApi.findAll(),
    enabled: open,
  });

  const units: Unit[] = unitsData?.data ?? [];
  const ranks: Rank[] = ranksData?.data ?? [];

  // Watch fields for live calculation
  const watchedRankId = Form.useWatch('rankId', form);
  const watchedYears = Form.useWatch('yearsOfService', form);
  const watchedDistance = Form.useWatch('distanceToUnit', form);
  const watchedEnlistmentDate = Form.useWatch('enlistmentDate', form);

  const selectedRank = ranks.find((r) => r.id === watchedRankId);
  const rankGroupCode = selectedRank?.rankGroup?.code ?? null;
  const yos = watchedYears ?? 0;

  // Auto-compute yearsOfService from enlistmentDate
  React.useEffect(() => {
    if (watchedEnlistmentDate) {
      const years = dayjs().diff(watchedEnlistmentDate, 'year');
      form.setFieldValue('yearsOfService', years);
    }
  }, [watchedEnlistmentDate, form]);

  // Only show hint and auto-fill when both enlistmentDate and distanceToUnit are provided
  const canCompute =
    watchedEnlistmentDate != null && watchedDistance != null && rankGroupCode != null;
  const computedLeaveDays = canCompute ? calcLeaveDays(rankGroupCode, yos, watchedDistance) : null;
  const breakdownLabel = canCompute ? leaveDaysLabel(rankGroupCode, yos, watchedDistance) : null;

  // Auto-fill totalLeaveDays when computable
  React.useEffect(() => {
    if (computedLeaveDays !== null) {
      form.setFieldValue('totalLeaveDays', computedLeaveDays);
    }
  }, [computedLeaveDays, form]);

  React.useEffect(() => {
    if (open && editSoldier) {
      form.setFieldsValue({
        fullName: editSoldier.fullName,
        unitId: editSoldier.unitId ?? undefined,
        militaryIdNumber: editSoldier.militaryIdNumber ?? '',
        rankId: editSoldier.rankId ?? undefined,
        residentialAddress: editSoldier.residentialAddress ?? '',
        distanceToUnit: editSoldier.distanceToUnit ?? undefined,
        enlistmentDate: editSoldier.enlistmentDate ? dayjs(editSoldier.enlistmentDate) : undefined,
        yearsOfService: editSoldier.yearsOfService ?? 0,
        totalLeaveDays: editSoldier.totalLeaveDays ?? 0,
        usedLeaveDays: editSoldier.usedLeaveDays ?? 0,
        notes: editSoldier.notes ?? '',
      });
    } else if (open) {
      form.resetFields();
    }
  }, [editSoldier, form, open]);

  const handleOk = async () => {
    try {
      const values = await form.validateFields();
      setLoading(true);
      const payload = {
        ...values,
        enlistmentDate: values.enlistmentDate
          ? values.enlistmentDate.format('YYYY-MM-DD')
          : undefined,
      };

      if (isEdit && editSoldier) {
        await soldiersApi.update(editSoldier.id, payload);
        message.success('Cập nhật quân nhân thành công');
      } else {
        await soldiersApi.create(payload as any);
        message.success('Tạo quân nhân thành công');
      }

      onSuccess();
      onClose();
    } catch (err: unknown) {
      const error = err as { response?: { data?: { message?: string } } };
      if (error?.response) {
        message.error(error.response.data?.message || 'Thao tác thất bại');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      open={open}
      width={800}
      title={isEdit ? 'Chỉnh sửa quân nhân' : 'Thêm quân nhân'}
      onCancel={onClose}
      destroyOnClose
      footer={[
        <Button key="cancel" onClick={onClose}>Hủy</Button>,
        <Button key="submit" type="primary" loading={loading} onClick={handleOk}>
          {isEdit ? 'Cập nhật' : 'Tạo mới'}
        </Button>,
      ]}
    >
      <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
        <Row gutter={24}>
          <Col xs={24} md={12}>
            <Form.Item
              name="fullName"
              label="Họ tên quân nhân"
              rules={[{ required: true, message: 'Vui lòng nhập họ tên quân nhân' }]}
            >
              <Input placeholder="Ví dụ: Nguyễn Văn A" />
            </Form.Item>

            <Form.Item name="militaryIdNumber" label="Số hiệu quân nhân">
              <Input placeholder="QN-001" />
            </Form.Item>

            <Form.Item name="rankId" label="Cấp bậc">
              <Select placeholder="Chọn cấp bậc" allowClear showSearch optionFilterProp="label">
                {ranks.map((rank) => (
                  <Select.Option key={rank.id} value={rank.id} label={`${rank.code} ${rank.name}`}>
                    <Tag color="purple">{rank.code}</Tag> {rank.name}
                  </Select.Option>
                ))}
              </Select>
            </Form.Item>

            <Form.Item
              name="unitId"
              label="Đơn vị trực thuộc"
              rules={[{ required: true, message: 'Vui lòng chọn đơn vị' }]}
            >
              <Select placeholder="Chọn đơn vị" allowClear showSearch optionFilterProp="label">
                {units.map((unit) => (
                  <Select.Option key={unit.id} value={unit.id} label={`${unit.code} ${unit.name}`}>
                    <Tag color="blue">{unit.code}</Tag> {unit.name}
                  </Select.Option>
                ))}
              </Select>
            </Form.Item>

            <Form.Item name="residentialAddress" label="Nơi thường trú">
              <Input placeholder="Địa chỉ thường trú" />
            </Form.Item>
          </Col>

          <Col xs={24} md={12}>
            <Form.Item name="enlistmentDate" label="Ngày nhập ngũ">
              <DatePicker style={{ width: '100%' }} format="DD/MM/YYYY" />
            </Form.Item>

            <Form.Item name="yearsOfService" label="Số năm công tác">
              <InputNumber style={{ width: '100%' }} min={0} max={80} />
            </Form.Item>

            <Form.Item name="distanceToUnit" label="Khoảng cách đến đơn vị (km)">
              <InputNumber style={{ width: '100%' }} min={0} step={0.1} placeholder="Ví dụ: 120" />
            </Form.Item>

            <Form.Item
              name="totalLeaveDays"
              label="Tổng số ngày phép"
              extra={
                breakdownLabel ? (
                  <Text type="success" style={{ fontSize: 12 }}>
                    🧮 {breakdownLabel}
                  </Text>
                ) : undefined
              }
            >
              <InputNumber
                style={{ width: '100%' }}
                min={0}
                step={0.5}
                disabled={computedLeaveDays !== null}
              />
            </Form.Item>

            <Form.Item name="usedLeaveDays" label="Số ngày đã đi">
              <InputNumber style={{ width: '100%' }} min={0} step={0.5} />
            </Form.Item>
          </Col>
        </Row>

        <Form.Item name="notes" label="Ghi chú">
          <Input.TextArea rows={2} />
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default SoldierFormModal;