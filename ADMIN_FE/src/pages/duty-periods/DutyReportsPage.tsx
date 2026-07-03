import React, { useState } from 'react';
import {
  App,
  Button,
  Card,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Progress,
  Select,
  Space,
  Statistic,
  Table,
  Tag,
  Tooltip,
  Typography,
  Row,
  Col,
  Alert,
  Drawer,
  Timeline,
} from 'antd';
import {
  ArrowLeftOutlined,
  CalendarOutlined,
  CheckCircleOutlined,
  CheckOutlined,
  ClockCircleOutlined,
  EditOutlined,
  SendOutlined,
  EyeOutlined,
  FileWordOutlined,
  FileExcelOutlined,
  UserAddOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { dutyPeriodsApi, type SubmitDutyReportPayload } from '@/api/duty-periods.api';
import { soldiersApi } from '@/api/soldiers.api';
import { useAuthStore } from '@/stores/auth.store';
import type { DutyAssignment, DutyPeriod, DutyPeriodStatus, DutyReport, Soldier } from '@/types';

const { Title, Text } = Typography;
const actionBtnStyle: React.CSSProperties = {
  width: 34,
  height: 34,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  borderRadius: 10,
};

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

  const [detailVisible, setDetailVisible] = useState(false);
  const [selectedReport, setSelectedReport] = useState<DutyReport | null>(null);

  // Admin: phân công quân nhân theo ngày
  const [adminAssignModal, setAdminAssignModal] = useState(false);
  const [adminAssignForm] = Form.useForm();
  const [adminAssignLoading, setAdminAssignLoading] = useState(false);
  const selectedAdminUnitId: string | undefined = Form.useWatch('unitId', adminAssignForm);
  const selectedAdminDate: any = Form.useWatch('date', adminAssignForm);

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

  const { data: soldiersData } = useQuery({
    queryKey: ['duty-soldiers', dutyPeriodId, userUnitId],
    queryFn: () => dutyPeriodsApi.getSoldiersForUnit(dutyPeriodId!, userUnitId!),
    enabled: !!dutyPeriodId && !!userUnitId && !isAdmin,
  });
  const soldierCount = soldiersData?.data?.length ?? 0;

  const period: DutyPeriod | undefined = periodData?.data;
  const summary = summaryData?.data;
  const allReports: DutyReport[] = reportsData?.data ?? [];

  // Load all soldiers (for admin assignment)
  const { data: allSoldiersData } = useQuery({
    queryKey: ['all-soldiers', selectedAdminUnitId],
    queryFn: () => soldiersApi.list({ unitId: selectedAdminUnitId, pageSize: 500 }),
    enabled: adminAssignModal,
  });
  const allSoldiers: Soldier[] = allSoldiersData?.data?.data ?? [];

  // Load units from reports (to populate unit dropdown)
  const allUnits = allReports.map(r => r.unit).filter(Boolean);

  // Existing assignments for selected date (admin view)
  const { data: existingAssignData } = useQuery({
    queryKey: ['admin-duty-assignments', dutyPeriodId, selectedAdminDate?.format?.('YYYY-MM-DD'), selectedAdminUnitId],
    queryFn: () => dutyPeriodsApi.getAssignments(dutyPeriodId!, selectedAdminUnitId),
    enabled: adminAssignModal && !!dutyPeriodId && !!selectedAdminDate,
  });
  const existingAssignments: DutyAssignment[] = existingAssignData?.data ?? [];

  const openAdminAssign = (unitId?: string) => {
    adminAssignForm.resetFields();
    if (unitId) {
      adminAssignForm.setFieldsValue({ unitId });
    }
    setAdminAssignModal(true);
  };

  const handleSaveAdminAssign = async () => {
    try {
      const values = await adminAssignForm.validateFields();
      const date: string = values.date.format('YYYY-MM-DD');
      const soldierIds: string[] = values.soldierIds ?? [];
      const unitId: string = values.unitId;

      const currentForDate = existingAssignments.filter(
        a => a.date?.startsWith(date) || a.date === date
      );
      const currentIds = currentForDate.map(a => a.soldierId);

      const toAdd = soldierIds.filter(id => !currentIds.includes(id));
      const toRemove = currentForDate.filter(a => !soldierIds.includes(a.soldierId));

      setAdminAssignLoading(true);
      await Promise.all([
        ...toAdd.map(sid =>
          dutyPeriodsApi.createAssignment(dutyPeriodId!, {
            unitId,
            soldierId: sid,
            date,
            notes: values.notes || undefined,
          })
        ),
        ...toRemove.map(a => dutyPeriodsApi.deleteAssignment(a.id)),
      ]);

      message.success(`Đã cập nhật phân công ngày ${values.date.format('DD/MM/YYYY')}`);
      setAdminAssignModal(false);
      qc.invalidateQueries({ queryKey: ['duty-assignments', dutyPeriodId] });
    } catch (err: any) {
      message.error(err?.response?.data?.message || 'Lưu phân công thất bại');
    } finally {
      setAdminAssignLoading(false);
    }
  };

  const scopedReports = isAdmin
    ? allReports
    : allReports.filter((r) => {
        if (!userUnitId) return false;
        // Hiển thị báo cáo của đơn vị mình và các đơn vị cấp dưới trực thuộc
        return r.unitId === userUnitId || r.unit?.parentId === userUnitId;
      });

  const isBattalionView = !isAdmin && scopedReports.some(r => r.unit?.parentId === userUnitId);

  const displaySummary = (isAdmin || !summary) ? summary : {
    ...summary,
    totalUnits: scopedReports.length,
    submitted: scopedReports.filter(r => r.status !== 'PENDING').length,
    approved: scopedReports.filter(r => r.status === 'APPROVED').length,
    pending: scopedReports.filter(r => r.status === 'PENDING').length,
  };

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
    const actualTotal = soldierCount;
    // Get general percentage for this unit if available, otherwise default to 50
    const percent = 50; // We can improve this by fetching the unit's general duty schedule
    const required = Math.ceil(actualTotal * (percent / 100));

    form.setFieldsValue({
      reportedStrength: report.reportedStrength || required,
      totalStrength: report.totalStrength || actualTotal,
      notes: report.notes ?? '',
    });
  };

  const handleAggregateSubordinates = () => {
    if (!userUnitId) return;
    const subordinates = allReports.filter(r => r.unit?.parentId === userUnitId && r.status === 'APPROVED');
    if (subordinates.length === 0) {
      message.info('Không có đơn vị cấp dưới nào đã được phê duyệt để tổng hợp.');
      return;
    }
    const totalS = subordinates.reduce((acc, curr) => acc + (curr.totalStrength || 0), 0);
    const reportedS = subordinates.reduce((acc, curr) => acc + (curr.reportedStrength || 0), 0);
    
    form.setFieldsValue({
      totalStrength: totalS,
      reportedStrength: reportedS,
    });
    message.success(`Đã tổng hợp dữ liệu từ ${subordinates.length} đơn vị cấp dưới đã phê duyệt.`);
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
      message.success('Đã gửi phê duyệt lịch trực thành công');
      setReportModal({ open: false, report: null });
      form.resetFields();
      refresh();
    } catch (err: any) {
      message.error(err?.response?.data?.message || 'Gửi phê duyệt thất bại');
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
      return <Tag icon={<CheckCircleOutlined />} color="success">Đang chờ duyệt</Tag>;
    }
    return <Tag icon={<ClockCircleOutlined />} color="warning">Chưa nộp phê duyệt</Tag>;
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
      width: 220,
      render: (_: unknown, rec: DutyReport) => {
        const canApprove = (isAdmin || userUnitId === rec.currentApprovingUnitId) && rec.status === 'SUBMITTED';

        return (
          <Space size={8}>
            {rec.id && (
              <Tooltip title="Xem chi tiết">
                <Button
                  shape="circle"
                  style={{ ...actionBtnStyle, borderColor: '#1677ff' }}
                  icon={<EyeOutlined style={{ fontSize: 16, color: '#1677ff' }} />}
                  onClick={() => {
                    setSelectedReport(rec);
                    setDetailVisible(true);
                  }}
                />
              </Tooltip>
            )}
            {/* Bỏ chức năng nộp tại đây theo yêu cầu của USER */}
            {canApprove && rec.id && (
              <Popconfirm
                title="Xác nhận phê duyệt báo cáo này?"
                onConfirm={() => handleApprove(rec.id!)}
              >
                <Tooltip title="Phê duyệt">
                  <Button
                    shape="circle"
                    style={{ ...actionBtnStyle, borderColor: '#52c41a' }}
                    icon={<CheckCircleOutlined style={{ fontSize: 16, color: '#52c41a' }} />}
                    loading={approving === rec.id}
                  />
                </Tooltip>
              </Popconfirm>
            )}
            {rec.id && (
              <Tooltip title="Xuất Word">
                <Button
                  shape="circle"
                  style={{ ...actionBtnStyle, borderColor: '#108ee9' }}
                  icon={<FileWordOutlined style={{ fontSize: 16, color: '#108ee9' }} />}
                  onClick={() => dutyPeriodsApi.exportReportWord(rec.id!)}
                />
              </Tooltip>
            )}
            {rec.id && (
              <Tooltip title="Xuất Excel">
                <Button
                  shape="circle"
                  style={{ ...actionBtnStyle, borderColor: '#00a854' }}
                  icon={<FileExcelOutlined style={{ fontSize: 16, color: '#00a854' }} />}
                  onClick={() => dutyPeriodsApi.exportReportExcel(rec.id!)}
                />
              </Tooltip>
            )}
          </Space>
        );
      },
    },
  ];

  return (
    <div>
      <Space style={{ marginBottom: 16 }} wrap>
        <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/duty-periods')}>
          Quay lại
        </Button>
        <Title level={4} style={{ margin: 0 }}>
          Theo dõi & Phê duyệt lịch trực đơn vị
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
        <Button
          type="primary"
          icon={<FileWordOutlined />}
          onClick={() => dutyPeriodsApi.exportBatchAssignmentsWord(dutyPeriodId!)}
        >
          In danh sách trực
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

      {displaySummary && (
        <Row gutter={16} style={{ marginBottom: 16 }}>
          <Col xs={24} sm={12} md={6}>
            <Card size="small">
              <Statistic title={isAdmin ? 'Tổng số đơn vị' : isBattalionView ? 'Đơn vị quản lý' : 'Đơn vị của bạn'} value={displaySummary.totalUnits} />
            </Card>
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Card size="small">
              <Statistic
                title="Đã nộp báo cáo"
                value={displaySummary.submitted}
                valueStyle={{ color: '#52c41a' }}
                suffix={<CheckCircleOutlined />}
              />
            </Card>
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Card size="small">
              <Statistic
                title="Đã phê duyệt"
                value={displaySummary.approved ?? 0}
                valueStyle={{ color: '#722ed1' }}
                suffix={<CheckOutlined />}
              />
            </Card>
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Card size="small">
              <Statistic
                title="Chưa nộp"
                value={displaySummary.pending}
                valueStyle={{ color: displaySummary.pending > 0 ? '#faad14' : '#52c41a' }}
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
        ) : isBattalionView ? (
          <Alert
            type="info"
            showIcon
            style={{ marginBottom: 12 }}
            message="Tài khoản TIỂU ĐOÀN theo dõi, phê duyệt báo cáo của các đơn vị cấp dưới trực thuộc và nộp báo cáo tổng hợp của Tiểu đoàn."
          />
        ) : (
          <Alert
            type="info"
            showIcon
            style={{ marginBottom: 12 }}
            message="Tài khoản ĐƠN VỊ chỉ nộp và cập nhật báo cáo của đơn vị mình."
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
              {f === 'ALL' ? 'Tất cả' : f === 'SUBMITTED' ? 'Chờ duyệt' : f === 'APPROVED' ? 'Đã duyệt' : 'Chưa nộp'}
              {f !== 'ALL' && (
                <Tag
                  style={{ marginLeft: 4 }}
                  color={f === 'SUBMITTED' ? 'success' : f === 'APPROVED' ? 'purple' : 'warning'}
                >
                  {f === 'SUBMITTED'
                    ? displaySummary?.submitted ?? 0
                    : f === 'APPROVED'
                    ? displaySummary?.approved ?? 0
                    : displaySummary?.pending ?? 0}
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
        title={`Nộp phê duyệt lịch trực — ${reportModal.report?.unit?.name ?? ''}`}
        onCancel={() => setReportModal({ open: false, report: null })}
        destroyOnClose
        footer={[
          <Button key="cancel" onClick={() => setReportModal({ open: false, report: null })}>
            Hủy
          </Button>,
          <Button key="ok" type="primary" loading={submitting} onClick={handleSubmitReport}>
            Xác nhận nộp phê duyệt
          </Button>,
        ]}
      >
        <Alert 
          message="Hệ thống tự động tính toán"
          description="Quân số trực được tính dựa trên % quy định của ADMIN và tổng quân số hiện tại của đơn vị."
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
          action={
            isBattalionView && reportModal.report?.unitId === userUnitId && (
              <Button size="small" type="primary" onClick={handleAggregateSubordinates}>
                Tổng hợp từ cấp dưới
              </Button>
            )
          }
        />
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          <Row gutter={16}>
            <Col xs={24} md={12}>
              <Form.Item
                name="reportedStrength"
                label="Định mức trực (người)"
                rules={[{ required: true, message: 'Nhập quân số trực' }]}
              >
                <InputNumber style={{ width: '100%' }} min={0} />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item
                name="totalStrength"
                label="Tổng quân số đơn vị"
                rules={[{ required: true, message: 'Nhập tổng quân số' }]}
              >
                <InputNumber style={{ width: '100%' }} min={0} />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item name="notes" label="Ghi chú bổ sung (nếu có)">
            <Input.TextArea rows={2} />
          </Form.Item>
        </Form>
      </Modal>

      <Drawer
        title="Chi tiết & Phê duyệt BC trực"
        open={detailVisible}
        onClose={() => setDetailVisible(false)}
        width={450}
      >
        {selectedReport && (
          <Space direction="vertical" style={{ width: '100%' }} size="large">
            <div>
              <Text type="secondary">Trạng thái hiện tại:</Text><br/>
              {renderStatus(selectedReport)}
            </div>
            
             <Card size="small" title="Tiến trình phê duyệt" bordered={false} style={{ background: '#fafafa' }}>
               <Timeline
                  items={
                    (selectedReport.approvalHistory || []).map((step, idx) => ({
                      color: step.action === 'APPROVED' ? 'green' : 'red',
                      children: (
                        <>
                          <div style={{ fontWeight: 600 }}>{step.unitName} - {step.action === 'APPROVED' ? 'Đã duyệt' : 'Từ chối'}</div>
                          <div style={{ fontSize: 12, color: 'gray' }}>{dayjs(step.approvedAt).format('HH:mm DD/MM/YYYY')}</div>
                          {step.notes && <div>Ghi chú: {step.notes}</div>}
                        </>
                      )
                    }))
                  }
               />
               {(!selectedReport.approvalHistory || selectedReport.approvalHistory.length === 0) && (
                 <Text type="secondary">Chưa có lịch sử phê duyệt</Text>
               )}
            </Card>

            {(isAdmin || userUnitId === selectedReport.currentApprovingUnitId) && selectedReport.status === 'SUBMITTED' && (
              <Space>
                <Button type="primary" loading={approving === selectedReport.id} onClick={async () => {
                  if (selectedReport.id) {
                    await handleApprove(selectedReport.id);
                    setDetailVisible(false);
                  }
                }}>Phê duyệt</Button>
              </Space>
            )}
          </Space>
        )}
      </Drawer>

      {/* Admin: Phân công quân nhân theo ngày */}
      <Modal
        open={adminAssignModal}
        title="Phân công quân nhân trực theo ngày (ADMIN)"
        onCancel={() => setAdminAssignModal(false)}
        destroyOnClose
        width={560}
        footer={[
          <Button key="cancel" onClick={() => setAdminAssignModal(false)}>Hủy</Button>,
          <Button key="ok" type="primary" loading={adminAssignLoading} onClick={handleSaveAdminAssign}>
            Lưu phân công
          </Button>,
        ]}
      >
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
          message="Chức năng này cho phép cố định quân nhân / chỉ huy phải trực vào một ngày cụ thể."
        />
        <Form form={adminAssignForm} layout="vertical">
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item
                name="date"
                label="Ngày trực"
                rules={[{ required: true, message: 'Chọn ngày' }]}
              >
                <DatePicker
                  format="DD/MM/YYYY"
                  style={{ width: '100%' }}
                  disabledDate={(current) => {
                    if (!period) return false;
                    return current < dayjs(period.startDate).startOf('day') ||
                           current > dayjs(period.endDate).endOf('day');
                  }}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="unitId"
                label="Đơn vị"
                rules={[{ required: true, message: 'Chọn đơn vị' }]}
              >
                <Select placeholder="Chọn đơn vị..." showSearch optionFilterProp="label">
                  {allUnits.map(u => u && (
                    <Select.Option key={u.id} value={u.id} label={u.name}>
                      {u.name}
                    </Select.Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
          </Row>

          <Form.Item
            name="soldierIds"
            label="Chọn quân nhân trực"
            extra={allSoldiers.length === 0 && selectedAdminUnitId ? 'Chọn đơn vị trước để tải danh sách' : `${allSoldiers.length} quân nhân trong đơn vị`}
          >
            <Select
              mode="multiple"
              placeholder="Chọn quân nhân..."
              style={{ width: '100%' }}
              optionFilterProp="label"
              allowClear
              disabled={!selectedAdminUnitId}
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

          <Form.Item name="notes" label="Ghi chú (tùy chọn)">
            <Input.TextArea rows={2} placeholder="VD: Chỉ huy trực cố định, đi công tác..." />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default DutyReportsPage;
