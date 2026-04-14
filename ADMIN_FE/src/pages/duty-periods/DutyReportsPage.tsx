import React, { useState } from 'react';
import {
  App,
  Button,
  Card,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Progress,
  Space,
  Statistic,
  Table,
  Tag,
  Tooltip,
  Typography,
  Row,
  Col,
  Alert,
} from 'antd';
import {
  ArrowLeftOutlined,
  CalendarOutlined,
  CheckCircleOutlined,
  CheckOutlined,
  ClockCircleOutlined,
  EditOutlined,
  SendOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { dutyPeriodsApi, type SubmitDutyReportPayload } from '@/api/duty-periods.api';
import { useAuthStore } from '@/stores/auth.store';
import type { DutyPeriod, DutyPeriodStatus, DutyReport } from '@/types';

const { Title, Text } = Typography;

const STATUS_LABEL: Record<DutyPeriodStatus, string> = {
  UPCOMING: 'Sắp diễn ra',
  ACTIVE: 'Đang diễn ra',
  COMPLETED: 'Đã kết thúc',
  CANCELLED: 'Đã hủy',
};
const STATUS_COLOR: Record<DutyPeriodStatus, string> = {
  UPCOMING: 'blue',
  ACTIVE: 'green',
  COMPLETED: 'default',
  CANCELLED: 'red',
};

interface ReportFormValues {
  reportedStrength: number;
  totalStrength: number;
  notes?: string;
}

const DutyReportsPage: React.FC = () => {
  const { id: dutyPeriodId } = useParams<{ id: string }>();
  const { message } = App.useApp();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const roles: string[] = user?.roles ?? [];
  const isAdmin = roles.includes('SUPER_ADMIN') || roles.includes('SUPERADMIN') || roles.includes('ADMIN');
  const userUnitId = user?.unitId ?? undefined;

  const [form] = Form.useForm<ReportFormValues>();
  const [reportModal, setReportModal] = useState<{ open: boolean; report: DutyReport | null }>({
    open: false,
    report: null,
  });
  const [submitting, setSubmitting] = useState(false);
  const [approving, setApproving] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<'ALL' | 'SUBMITTED' | 'PENDING' | 'APPROVED'>('ALL');

  const { data: periodData } = useQuery({
    queryKey: ['duty-period', dutyPeriodId],
    queryFn: () => dutyPeriodsApi.findOne(dutyPeriodId!),
    enabled: !!dutyPeriodId,
  });

  const { data: summaryData } = useQuery({
    queryKey: ['duty-summary', dutyPeriodId],
    queryFn: () => dutyPeriodsApi.getSummary(dutyPeriodId!),
    enabled: !!dutyPeriodId,
  });

  const { data: reportsData, isLoading } = useQuery({
    queryKey: ['duty-reports', dutyPeriodId],
    queryFn: () => dutyPeriodsApi.getReports(dutyPeriodId!),
    enabled: !!dutyPeriodId,
  });

  const period: DutyPeriod | undefined = periodData?.data;
  const summary = summaryData?.data;
  const allReports: DutyReport[] = reportsData?.data ?? [];

  const scopedReports = isAdmin
    ? allReports
    : allReports.filter((r) => (userUnitId ? r.unitId === userUnitId : false));

  const reports = scopedReports.filter((r) => {
    if (filterStatus === 'ALL') return true;
    return r.status === filterStatus;
  });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['duty-reports', dutyPeriodId] });
    qc.invalidateQueries({ queryKey: ['duty-summary', dutyPeriodId] });
  };

  const openSubmitModal = (report: DutyReport) => {
    setReportModal({ open: true, report });
    form.setFieldsValue({
      reportedStrength: report.reportedStrength || undefined,
      totalStrength: report.totalStrength || undefined,
      notes: report.notes ?? '',
    });
  };

  const handleSubmitReport = async () => {
    if (!reportModal.report || !dutyPeriodId) return;
    try {
      const values = await form.validateFields();
      const payload: SubmitDutyReportPayload = {
        unitId: reportModal.report.unitId,
        reportedStrength: values.reportedStrength,
        totalStrength: values.totalStrength,
        notes: values.notes,
      };
      setSubmitting(true);
      if (reportModal.report.id) {
        await dutyPeriodsApi.updateReport(reportModal.report.id, payload);
      } else {
        await dutyPeriodsApi.submitReport(dutyPeriodId, payload);
      }
      message.success('Đã nộp báo cáo quân số trực');
      setReportModal({ open: false, report: null });
      form.resetFields();
      refresh();
    } catch (err: any) {
      message.error(err?.response?.data?.message || 'Nộp báo cáo thất bại');
    } finally {
      setSubmitting(false);
    }
  };

  const handleApprove = async (reportId: string) => {
    try {
      setApproving(reportId);
      await dutyPeriodsApi.approveReport(reportId);
      message.success('Đã phê duyệt báo cáo');
      refresh();
    } catch (err: any) {
      message.error(err?.response?.data?.message || 'Phê duyệt thất bại');
    } finally {
      setApproving(null);
    }
  };

  const renderStatus = (rec: DutyReport) => {
    if (rec.status === 'APPROVED') {
      return (
        <Tooltip title={rec.approvedAt ? `Phê duyệt lúc: ${dayjs(rec.approvedAt).format('DD/MM/YYYY HH:mm')}` : undefined}>
          <Tag icon={<CheckCircleOutlined />} color="purple">Đã duyệt</Tag>
        </Tooltip>
      );
    }
    if (rec.status === 'SUBMITTED') {
      return <Tag icon={<CheckCircleOutlined />} color="success">Đã nộp</Tag>;
    }
    return <Tag icon={<ClockCircleOutlined />} color="warning">Chưa nộp</Tag>;
  };

  const columns = [
    {
      title: 'Đơn vị',
      key: 'unit',
      render: (_: unknown, rec: DutyReport) => (
        <Space direction="vertical" size={0}>
          <span style={{ fontWeight: 600 }}>{rec.unit?.name ?? rec.unitId}</span>
          <Text type="secondary" style={{ fontSize: 12 }}>
            {rec.unit?.code} {rec.unit?.unitType ? `· ${rec.unit.unitType.name}` : ''}
          </Text>
        </Space>
      ),
    },
    {
      title: 'Trạng thái',
      key: 'status',
      width: 140,
      render: (_: unknown, rec: DutyReport) => renderStatus(rec),
    },
    {
      title: 'QS trực / Tổng',
      key: 'strength',
      width: 140,
      render: (_: unknown, rec: DutyReport) =>
        rec.status !== 'PENDING' ? (
          <span>
            {rec.reportedStrength} / {rec.totalStrength}
          </span>
        ) : (
          <Text type="secondary">—</Text>
        ),
    },
    {
      title: '% Trực',
      key: 'percentage',
      width: 120,
      render: (_: unknown, rec: DutyReport) =>
        rec.status !== 'PENDING' ? (
          <Progress
            percent={Number(rec.dutyPercentage)}
            size="small"
            status={Number(rec.dutyPercentage) >= 50 ? 'normal' : 'exception'}
            strokeColor={rec.status === 'APPROVED' ? '#722ed1' : undefined}
          />
        ) : (
          <Text type="secondary">—</Text>
        ),
    },
    {
      title: 'Thời gian nộp',
      key: 'submittedAt',
      width: 160,
      render: (_: unknown, rec: DutyReport) =>
        rec.submittedAt
          ? dayjs(rec.submittedAt).format('DD/MM/YYYY HH:mm')
          : <Text type="secondary">—</Text>,
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: isAdmin ? 180 : 110,
      render: (_: unknown, rec: DutyReport) => (
        <Space size={4}>
          {!isAdmin && rec.status !== 'APPROVED' && (
            <Tooltip title={rec.status === 'SUBMITTED' ? 'Cập nhật báo cáo' : 'Nộp báo cáo'}>
              <Button
                type={rec.status === 'SUBMITTED' ? 'default' : 'primary'}
                size="small"
                icon={rec.status === 'SUBMITTED' ? <EditOutlined /> : <SendOutlined />}
                onClick={() => openSubmitModal(rec)}
              >
                {rec.status === 'SUBMITTED' ? 'Cập nhật' : 'Nộp BC'}
              </Button>
            </Tooltip>
          )}
          {isAdmin && rec.status === 'SUBMITTED' && rec.id && (
            <Popconfirm
              title="Xác nhận phê duyệt?"
              description="Phê duyệt báo cáo quân số của đơn vị này?"
              onConfirm={() => handleApprove(rec.id!)}
              okText="Phê duyệt"
              cancelText="Hủy"
            >
              <Button
                size="small"
                type="primary"
                icon={<CheckOutlined />}
                loading={approving === rec.id}
                style={{ background: '#722ed1', borderColor: '#722ed1' }}
              >
                Duyệt
              </Button>
            </Popconfirm>
          )}
          {rec.status === 'APPROVED' && (
            <Text type="secondary" style={{ fontSize: 12 }}>
              <CheckCircleOutlined style={{ color: '#722ed1', marginRight: 4 }} />
              Đã duyệt
            </Text>
          )}
        </Space>
      ),
    },
  ];

  return (
    <div>
      <Space style={{ marginBottom: 16 }} wrap>
        <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/duty-periods')}>
          Quay lại
        </Button>
        <Title level={4} style={{ margin: 0 }}>
          Theo dõi báo cáo quân số trực
          {period && (
            <Tag
              color={STATUS_COLOR[period.status]}
              style={{ marginLeft: 10, fontWeight: 400, fontSize: 13 }}
            >
              {period.name}
            </Tag>
          )}
        </Title>
        <Button
          icon={<CalendarOutlined />}
          onClick={() => navigate(`/duty-periods/${dutyPeriodId}/schedule`)}
        >
          Phân công trực
        </Button>
      </Space>

      {period && (
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
          message={
            <span>
              Đợt trực:{' '}
              <strong>
                {dayjs(period.startDate).format('DD/MM/YYYY')} → {dayjs(period.endDate).format('DD/MM/YYYY')}
              </strong>
              {period.description && ` — ${period.description}`}
            </span>
          }
        />
      )}

      {summary && (
        <Row gutter={16} style={{ marginBottom: 16 }}>
          <Col span={6}>
            <Card size="small">
              <Statistic title={isAdmin ? 'Tổng số đơn vị' : 'Đơn vị của bạn'} value={summary.totalUnits} />
            </Card>
          </Col>
          <Col span={6}>
            <Card size="small">
              <Statistic
                title="Đã nộp báo cáo"
                value={summary.submitted}
                valueStyle={{ color: '#52c41a' }}
                suffix={<CheckCircleOutlined />}
              />
            </Card>
          </Col>
          <Col span={6}>
            <Card size="small">
              <Statistic
                title="Đã phê duyệt"
                value={summary.approved ?? 0}
                valueStyle={{ color: '#722ed1' }}
                suffix={<CheckOutlined />}
              />
            </Card>
          </Col>
          <Col span={6}>
            <Card size="small">
              <Statistic
                title="Chưa nộp"
                value={summary.pending}
                valueStyle={{ color: summary.pending > 0 ? '#faad14' : '#52c41a' }}
                suffix={<ClockCircleOutlined />}
              />
            </Card>
          </Col>
        </Row>
      )}

      <Card>
        {isAdmin ? (
          <Alert
            type="info"
            showIcon
            style={{ marginBottom: 12 }}
            message="Tài khoản ADMIN/SUPERADMIN theo dõi tiến độ và phê duyệt báo cáo của các đơn vị."
          />
        ) : (
          <Alert
            type="info"
            showIcon
            style={{ marginBottom: 12 }}
            message="Tài khoản USER chỉ nộp và cập nhật báo cáo của đơn vị mình."
          />
        )}

        <Space style={{ marginBottom: 12 }} wrap>
          {(['ALL', 'SUBMITTED', 'APPROVED', 'PENDING'] as const).map((f) => (
            <Button
              key={f}
              size="small"
              type={filterStatus === f ? 'primary' : 'default'}
              onClick={() => setFilterStatus(f)}
            >
              {f === 'ALL' ? 'Tất cả' : f === 'SUBMITTED' ? 'Đã nộp' : f === 'APPROVED' ? 'Đã duyệt' : 'Chưa nộp'}
              {f !== 'ALL' && (
                <Tag
                  style={{ marginLeft: 4 }}
                  color={f === 'SUBMITTED' ? 'success' : f === 'APPROVED' ? 'purple' : 'warning'}
                >
                  {f === 'SUBMITTED'
                    ? summary?.submitted ?? 0
                    : f === 'APPROVED'
                    ? summary?.approved ?? 0
                    : summary?.pending ?? 0}
                </Tag>
              )}
            </Button>
          ))}
        </Space>

        <Table
          rowKey={(r) => r.unitId}
          dataSource={reports}
          columns={columns}
          loading={isLoading}
          pagination={{ pageSize: 15 }}
          rowClassName={(rec) =>
            rec.status === 'PENDING'
              ? 'ant-table-row-pending'
              : rec.status === 'APPROVED'
              ? 'ant-table-row-approved'
              : ''
          }
        />
      </Card>

      <Modal
        open={reportModal.open}
        title={`Nộp báo cáo quân số — ${reportModal.report?.unit?.name ?? ''}`}
        onCancel={() => setReportModal({ open: false, report: null })}
        destroyOnClose
        footer={[
          <Button key="cancel" onClick={() => setReportModal({ open: false, report: null })}>
            Hủy
          </Button>,
          <Button key="ok" type="primary" loading={submitting} onClick={handleSubmitReport}>
            Nộp báo cáo
          </Button>,
        ]}
      >
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="reportedStrength"
                label="Quân số trực"
                rules={[{ required: true, message: 'Nhập quân số trực' }]}
              >
                <InputNumber style={{ width: '100%' }} min={0} placeholder="VD: 45" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="totalStrength"
                label="Tổng quân số đơn vị"
                rules={[{ required: true, message: 'Nhập tổng quân số' }]}
              >
                <InputNumber style={{ width: '100%' }} min={0} placeholder="VD: 100" />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item name="notes" label="Ghi chú">
            <Input.TextArea rows={2} placeholder="Ghi chú bổ sung..." />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default DutyReportsPage;
