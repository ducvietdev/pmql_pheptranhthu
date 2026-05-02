import React, { useState } from 'react';
import {
  App,
  Button,
  Card,
  Input,
  Modal,
  Select,
  Space,
  Table,
  Tag,
  Typography,
  DatePicker,
  Divider,
  Drawer,
  Timeline,
  Alert,
  Tooltip,
  Popconfirm,
  Row,
  Col,
} from 'antd';
import {
  CheckCircleOutlined,
  ClockCircleOutlined,
  SendOutlined,
  EyeOutlined,
  FileWordOutlined,
  FileExcelOutlined,
  DeleteOutlined,
  CloseCircleOutlined,
  ArrowUpOutlined,
} from '@ant-design/icons';
import dayjs, { type Dayjs } from 'dayjs';
import weekOfYear from 'dayjs/plugin/weekOfYear';
import isoWeek from 'dayjs/plugin/isoWeek';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import './TranhThuPage.css';
import * as XLSX from 'xlsx';
import { leaveRequestsApi, type SoldierLeaveRequestItem } from '@/api/leaves.api';
import { leaveTypesApi } from '@/api/leave-types.api';
import { soldiersApi } from '@/api/soldiers.api';
import { unitsApi } from '@/api/units.api';
import type { LeaveRequest, LeaveRequestStatus, LeaveType, Soldier, Unit } from '@/types';
import { useAuthStore } from '@/stores/auth.store';

dayjs.extend(weekOfYear);
dayjs.extend(isoWeek);

const { Title, Text } = Typography;

const actionBtnStyle: React.CSSProperties = {
  width: 34,
  height: 34,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  borderRadius: 10,
};

const STATUS_LABEL: Record<LeaveRequestStatus, string> = {
  DRAFT: 'Nháp',
  UNIT_PENDING: 'Chờ duyệt',
  UNIT_APPROVED: 'Đã duyệt ĐV',
  APPROVED: 'Đã duyệt',
  REJECTED: 'Từ chối',
  CANCELLED: 'Đã hủy',
};

const STATUS_COLOR: Record<LeaveRequestStatus, string> = {
  DRAFT: 'default',
  UNIT_PENDING: 'processing',
  UNIT_APPROVED: 'cyan',
  APPROVED: 'success',
  REJECTED: 'error',
  CANCELLED: 'default',
};

interface SoldierTranhThuRow {
  soldier: Soldier;
  period?: [Dayjs, Dayjs];
  reason?: string;
  destination?: string;
}

const TranhThuPage: React.FC = () => {
  const { message } = App.useApp();
  const qc = useQueryClient();
  const authUser = useAuthStore((s) => s.user);
  const roles = authUser?.roles ?? [];
  const isAdmin = roles.includes('ADMIN') || roles.includes('SUPER_ADMIN');
  const isUser = roles.includes('USER');

  const [selectedUnit, setSelectedUnit] = useState<string | undefined>();
  const [selectedSoldierIds, setSelectedSoldierIds] = useState<string[]>([]);
  const [soldierRows, setSoldierRows] = useState<Record<string, SoldierTranhThuRow>>({});
  const [submitting, setSubmitting] = useState(false);

  const [detailVisible, setDetailVisible] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState<LeaveRequest | null>(null);
  const [statusFilter, setStatusFilter] = useState<LeaveRequestStatus | undefined>();
  const [dateRange, setDateRange] = useState<[Dayjs, Dayjs] | null>(null);
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);
  const [rejectReason, setRejectReason] = useState<string>('');
  const [rejectId, setRejectId] = useState<string | null>(null);
  const [batchRejectIds, setBatchRejectIds] = useState<string[]>([]);

  const { data: unitsData } = useQuery({
    queryKey: ['units', 'tranh-thu'],
    queryFn: () => unitsApi.findAll(),
  });

  const { data: leaveTypesData } = useQuery({
    queryKey: ['leave-types', 'tranh-thu'],
    queryFn: () => leaveTypesApi.findAll(),
  });

  const { data: soldiersData, isLoading: isLoadingSoldiers } = useQuery({
    queryKey: ['soldiers', 'tranh-thu', selectedUnit],
    queryFn: () => soldiersApi.list({ page: 1, pageSize: 500, unitId: selectedUnit }),
    enabled: isUser && !!selectedUnit,
  });

  const { data: leavesData, isLoading: isLoadingLeaves } = useQuery({
    queryKey: ['leave-requests', 'tranh-thu', selectedUnit, statusFilter, dateRange],
    queryFn: () => leaveRequestsApi.findAll({ 
      unitId: selectedUnit, 
      status: statusFilter,
      fromDate: dateRange?.[0]?.format('YYYY-MM-DD'),
      toDate: dateRange?.[1]?.format('YYYY-MM-DD'),
    }),
    enabled: isAdmin || !!selectedUnit,
  });

  const units: Unit[] = (unitsData?.data ?? []).filter(u => u.level === 2);
  const allLeaveTypes: LeaveType[] = leaveTypesData?.data ?? [];
  const tranhThuType = allLeaveTypes.find((lt) => lt.code === 'TRANH_THU');
  const soldiers: Soldier[] = soldiersData?.data?.data ?? [];
  const leaveRequests: LeaveRequest[] = (leavesData?.data ?? []).filter(
    (lr) => lr.leaveType?.code === 'TRANH_THU',
  );

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['leave-requests', 'tranh-thu'] });
  };


  const updateRow = (soldierId: string, field: keyof Omit<SoldierTranhThuRow, 'soldier'>, value: any) => {
    setSoldierRows((prev) => ({
      ...prev,
      [soldierId]: { ...prev[soldierId], [field]: value },
    }));
  };

  const handleSoldierSelect = (keys: string[]) => {
    setSelectedSoldierIds(keys);
    setSoldierRows((prev) => {
      const newRows: Record<string, SoldierTranhThuRow> = {};
      keys.forEach((id) => {
        if (prev[id]) {
          newRows[id] = prev[id];
        } else {
          const soldier = soldiers.find((s) => s.id === id);
          if (soldier) {
            // Mặc định thời gian: 16h Thứ 7 đến 18h Chủ Nhật tiếp theo
            let sat = dayjs().day(6).hour(16).minute(0).second(0);
            if (dayjs().isAfter(sat)) {
              sat = sat.add(1, 'week');
            }
            const sun = sat.add(1, 'day').hour(18).minute(0).second(0);
            newRows[id] = { 
              soldier, 
              period: [sat, sun],
              reason: 'Tranh thủ nghỉ cuối tuần',
              destination: soldier.residentialAddress || ''
            };
          }
        }
      });
      return newRows;
    });
  };

  const handleSubmit = async () => {
    if (!isUser) {
      message.warning('Chỉ USER được lập danh sách đăng ký tranh thủ');
      return;
    }
    if (selectedSoldierIds.length === 0) {
      message.warning('Vui lòng chọn ít nhất một quân nhân');
      return;
    }
    if (!tranhThuType) {
      message.error('Không tìm thấy loại đăng ký tranh thủ');
      return;
    }

    // Kiểm tra từng quân nhân
    for (const id of selectedSoldierIds) {
      const row = soldierRows[id];
      if (!row?.period?.[0] || !row?.period?.[1]) {
        message.warning(`Quân nhân "${row?.soldier?.fullName}" chưa chọn thời gian tranh thủ`);
        return;
      }
    }

    const requests: SoldierLeaveRequestItem[] = selectedSoldierIds.map((id) => {
      const row = soldierRows[id];
      const [start, end] = row.period!;
      const weekNumber = start.isoWeek();
      return {
        soldierId: id,
        startDate: start.format('YYYY-MM-DD HH:mm:ss'),
        endDate: end.format('YYYY-MM-DD HH:mm:ss'),
        leaveDays: 1, // Mặc định tranh thủ tính là 1 đơn vị
        weekNumber,
        reason: row.reason,
        notes: row.destination, // Lưu nơi tranh thủ vào ghi chú
      };
    });

    try {
      setSubmitting(true);
      const res = await leaveRequestsApi.batchCreateForSoldiers({
        requests,
        leaveTypeId: tranhThuType.id,
      });
      const count = Array.isArray(res.data) ? res.data.length : 0;
      message.success(`Đã đăng ký tranh thủ cho ${count} quân nhân`);
      setSelectedSoldierIds([]);
      setSoldierRows({});
      refresh();
    } catch (err: any) {
      message.error(err?.response?.data?.message || 'Đăng ký thất bại');
    } finally {
      setSubmitting(false);
    }
  };

  const handleExportExcel = () => {
    if (leaveRequests.length === 0) {
      message.info('Không có dữ liệu để xuất Excel');
      return;
    }
    const exportRows = leaveRequests.map((rec, index) => ({
      STT: index + 1,
      'Đơn vị': rec.soldier?.unit?.name ?? rec.user?.unit?.name ?? 'N/A',
      'Quân nhân': rec.soldier?.fullName ?? ([rec.user?.firstName, rec.user?.lastName].filter(Boolean).join(' ') || 'N/A'),
      'Tuần': rec.weekNumber ?? '',
      'Từ ngày': dayjs(rec.startDate).format('HH:mm DD/MM/YYYY'),
      'Đến ngày': dayjs(rec.endDate).format('HH:mm DD/MM/YYYY'),
      'Tỷ lệ (%)': rec.utilizationPercentage ?? '',
      'Trạng thái': STATUS_LABEL[rec.status],
    }));
    const ws = XLSX.utils.json_to_sheet(exportRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'TongHopTranhThu');
    XLSX.writeFile(wb, `tong-hop-tranh-thu-${dayjs().format('YYYYMMDD')}.xlsx`);
    message.success('Đã xuất file Excel tổng hợp');
  };

  const handleBatchApprove = async (ids: string[]) => {
    try {
      await leaveRequestsApi.batchApprove(ids);
      message.success(`Đã duyệt ${ids.length} đơn`);
      setSelectedRowKeys([]);
      refresh();
    } catch (err: any) {
      message.error(err?.response?.data?.message || 'Duyệt thất bại');
    }
  };

  const handleBatchForward = async (ids: string[]) => {
    try {
      await leaveRequestsApi.batchForward(ids);
      message.success(`Đã chuyển tiếp ${ids.length} đơn lên cấp trên`);
      setSelectedRowKeys([]);
      setDetailVisible(false);
      refresh();
    } catch (err: any) {
      message.error(err?.response?.data?.message || 'Chuyển tiếp thất bại');
    }
  };

  const handleBatchReject = async (ids: string[], reason?: string) => {
    try {
      await leaveRequestsApi.batchReject(ids, reason);
      message.success(`Đã từ chối ${ids.length} đơn`);
      setSelectedRowKeys([]);
      setRejectId(null);
      setBatchRejectIds([]);
      refresh();
    } catch (err: any) {
      message.error(err?.response?.data?.message || 'Từ chối thất bại');
    }
  };

  const handleApprove = async (id: string) => {
    try {
      await leaveRequestsApi.approve(id, {});
      message.success('Đã duyệt');
      refresh();
    } catch (err: any) {
      message.error(err?.response?.data?.message || 'Duyệt thất bại');
    }
  };

  const handleReject = async (id: string) => {
    setRejectId(id);
    setRejectReason('');
  };

  const handleExportWord = async (id: string) => {
    try {
      await leaveRequestsApi.exportWord(id);
    } catch {
      message.error('Lỗi khi xuất file Word');
    }
  };

  const handleExportExcelSingle = async (id: string) => {
    try {
      await leaveRequestsApi.exportExcel(id);
    } catch {
      message.error('Lỗi khi xuất file Excel');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await leaveRequestsApi.delete(id);
      message.success('Đã xóa đơn nghỉ');
      refresh();
    } catch (err: any) {
      message.error(err?.response?.data?.message || 'Xóa đơn thất bại');
    }
  };

  // Cột danh sách quân nhân (có form riêng cho từng người)
  const soldierColumns = [
    {
      title: 'STT',
      key: 'stt',
      width: 60,
      align: 'center' as const,
      render: (_: any, __: any, index: number) => index + 1,
    },
    {
      title: 'Họ tên',
      key: 'fullName',
      render: (_: unknown, rec: Soldier) => (
        <Space direction="vertical" size={0}>
          <span style={{ fontWeight: 600 }}>{rec.fullName}</span>
          {rec.militaryIdNumber && (
            <Text type="secondary" style={{ fontSize: 12 }}>{rec.militaryIdNumber}</Text>
          )}
        </Space>
      ),
    },
    {
      title: 'Cấp bậc',
      key: 'rank',
      width: 100,
      render: (_: unknown, rec: Soldier) => rec.rank?.name ?? '—',
    },
    {
      title: 'Thời gian tranh thủ',
      key: 'period',
      width: 320,
      render: (_: unknown, rec: Soldier) => {
        if (!selectedSoldierIds.includes(rec.id)) return null;
        return (
          <DatePicker.RangePicker
            size="small"
            showTime={{ 
              format: 'HH:mm',
              defaultValue: [dayjs().hour(16).minute(0), dayjs().hour(18).minute(0)]
            }}
            format="HH:mm DD/MM/YYYY"
            value={soldierRows[rec.id]?.period}
            onChange={(v) => updateRow(rec.id, 'period', v)}
            style={{ width: '100%' }}
          />
        );
      },
    },
    {
      title: 'Nơi tranh thủ',
      key: 'destination',
      width: 180,
      render: (_: unknown, rec: Soldier) => {
        if (!selectedSoldierIds.includes(rec.id)) return null;
        return (
          <Input
            size="small"
            placeholder="Nơi đăng ký"
            value={soldierRows[rec.id]?.destination}
            onChange={(e) => updateRow(rec.id, 'destination', e.target.value)}
          />
        );
      },
    },
    {
      title: 'Lý do',
      key: 'reason',
      width: 180,
      render: (_: unknown, rec: Soldier) => {
        if (!selectedSoldierIds.includes(rec.id)) return null;
        return (
          <Input
            size="small"
            placeholder="Lý do"
            value={soldierRows[rec.id]?.reason}
            onChange={(e) => updateRow(rec.id, 'reason', e.target.value)}
          />
        );
      },
    },
  ];

  const requestColumns = [
    {
      title: 'STT',
      key: 'stt',
      width: 60,
      align: 'center' as const,
      render: (_: any, __: any, index: number) => index + 1,
    },
    {
      title: 'Đơn vị',
      key: 'unit',
      hidden: !!selectedUnit,
      render: (_: any, rec: LeaveRequest) => rec.soldier?.unit?.name || rec.user?.unit?.name || '—',
    },
    {
      title: 'Quân nhân',
      key: 'soldier',
      render: (_: unknown, rec: LeaveRequest) => {
        const s = rec.soldier;
        return s ? (
          <Space direction="vertical" size={0}>
            <span style={{ fontWeight: 600 }}>{s.fullName}</span>
            <Text type="secondary" style={{ fontSize: 12 }}>{s.militaryIdNumber}</Text>
          </Space>
        ) : (
          rec.user ? [rec.user.firstName, rec.user.lastName].filter(Boolean).join(' ') : '—'
        );
      },
    },
    {
      title: 'Tuần',
      dataIndex: 'weekNumber',
      width: 80,
      render: (v?: number) => v ? `Tuần ${v}` : '—',
    },
    {
      title: 'Thời gian',
      key: 'period',
      render: (_: unknown, rec: LeaveRequest) =>
        `${dayjs(rec.startDate).format('HH:mm DD/MM/YYYY')} → ${dayjs(rec.endDate).format('HH:mm DD/MM/YYYY')}`,
    },
    {
      title: 'Nơi tranh thủ',
      dataIndex: 'notes',
      key: 'notes',
      render: (v?: string) => v || '—',
    },
    {
      title: 'Lý do',
      dataIndex: 'reason',
      key: 'reason',
      render: (v?: string) => v || '—',
    },
    {
      title: 'Trạng thái',
      key: 'status',
      width: 120,
      render: (_: unknown, rec: LeaveRequest) => (
        <Tag color={STATUS_COLOR[rec.status]}>{STATUS_LABEL[rec.status]}</Tag>
      ),
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 150,
      render: (_: unknown, rec: LeaveRequest) => {
        const canApprove = isAdmin && authUser?.unitId === rec.currentApprovingUnitId && rec.status === 'UNIT_PENDING';
        const canForward = isAdmin && authUser?.unitId === rec.currentApprovingUnitId && rec.status === 'UNIT_APPROVED';
        return (
          <Space>
            <Tooltip title="Xem chi tiết">
              <Button
                size="small"
                shape="circle"
                style={{ ...actionBtnStyle, borderColor: '#1677ff' }}
                icon={<EyeOutlined style={{ fontSize: 16, color: '#1677ff' }} />}
                onClick={() => { setSelectedRequest(rec); setDetailVisible(true); }}
              />
            </Tooltip>
            {canApprove && (
              <>
                <Tooltip title="Phê duyệt">
                  <Button
                    size="small"
                    shape="circle"
                    style={{ ...actionBtnStyle, borderColor: '#52c41a' }}
                    icon={<CheckCircleOutlined style={{ fontSize: 16, color: '#52c41a' }} />}
                    onClick={() => handleApprove(rec.id)}
                  />
                </Tooltip>
                <Tooltip title="Từ chối">
                  <Button
                    size="small"
                    shape="circle"
                    style={{ ...actionBtnStyle, borderColor: '#ff4d4f' }}
                    icon={<CloseCircleOutlined style={{ fontSize: 16, color: '#ff4d4f' }} />}
                    onClick={() => handleReject(rec.id)}
                  />
                </Tooltip>
              </>
            )}
            {canForward && (
              <Tooltip title="Chuyển lên cấp trên">
                <Button
                  size="small"
                  shape="circle"
                  style={{ ...actionBtnStyle, borderColor: '#722ed1' }}
                  icon={<ArrowUpOutlined style={{ fontSize: 16, color: '#722ed1' }} />}
                  onClick={() => handleBatchForward([rec.id])}
                />
              </Tooltip>
            )}
            <Tooltip title="Xuất Word">
              <Button
                size="small"
                shape="circle"
                style={{ ...actionBtnStyle, borderColor: '#108ee9' }}
                icon={<FileWordOutlined style={{ fontSize: 16, color: '#108ee9' }} />}
                onClick={() => handleExportWord(rec.id)}
              />
            </Tooltip>
            <Tooltip title="Xuất Excel">
              <Button
                size="small"
                shape="circle"
                style={{ ...actionBtnStyle, borderColor: '#00a854' }}
                icon={<FileExcelOutlined style={{ fontSize: 16, color: '#00a854' }} />}
                onClick={() => handleExportExcelSingle(rec.id)}
              />
            </Tooltip>
            {rec.status === 'REJECTED' && isUser && !isAdmin && (
              <Popconfirm
                title="Xóa đơn này?"
                description="Hành động này không thể hoàn tác"
                onConfirm={() => handleDelete(rec.id)}
                okText="Xóa"
                cancelText="Hủy"
                okButtonProps={{ danger: true }}
              >
                <Tooltip title="Xóa đơn">
                  <Button
                    size="small"
                    shape="circle"
                    style={{ ...actionBtnStyle, borderColor: '#ff4d4f' }}
                    icon={<DeleteOutlined style={{ fontSize: 16, color: '#ff4d4f' }} />}
                  />
                </Tooltip>
              </Popconfirm>
            )}
          </Space>
        );
      },
    },
  ];

  return (
    <div className="tranh-thu-page">
      <Title level={4} style={{ marginBottom: 16 }}>
        Đăng ký tranh thủ tuần
      </Title>

      <Card className="tranh-thu-card">
        <Row gutter={[12, 12]} style={{ marginBottom: 16 }}>
          <Col xs={24} sm={12} md={8} lg={6}>
            <Select
              placeholder="Chọn đơn vị"
              style={{ width: '100%' }}
              showSearch
              optionFilterProp="label"
              allowClear
              value={selectedUnit}
              onChange={(v) => {
                setSelectedUnit(v);
                setSelectedSoldierIds([]);
                setSoldierRows({});
              }}
            >
              {units.map((u) => (
                <Select.Option key={u.id} value={u.id} label={`${u.code} ${u.name}`}>
                  <Tag color="blue">{u.code}</Tag> {u.name}
                </Select.Option>
              ))}
            </Select>
          </Col>
          <Col xs={24} sm={12} md={8} lg={6}>
            <Select
              placeholder="Trạng thái"
              style={{ width: '100%' }}
              allowClear
              value={statusFilter}
              onChange={(v) => setStatusFilter(v)}
            >
              {Object.entries(STATUS_LABEL).map(([val, label]) => (
                <Select.Option key={val} value={val}>{label}</Select.Option>
              ))}
            </Select>
          </Col>
          <Col xs={24} sm={24} md={8} lg={6}>
            <DatePicker.RangePicker
              placeholder={['Từ ngày', 'Đến ngày']}
              style={{ width: '100%' }}
              value={dateRange}
              onChange={(dates) => setDateRange(dates as any)}
            />
          </Col>
          <Col xs={24} sm={24} md={24} lg={6}>
            {isAdmin && (
              <Space className="action-space">
                <Button onClick={handleExportExcel}>Xuất Excel tổng hợp</Button>
                {selectedRowKeys.length > 0 && (
                  <>
                    <Button type="primary" icon={<CheckCircleOutlined />} onClick={() => handleBatchApprove(selectedRowKeys.map(k => k.toString()))}>
                      Duyệt nhanh ({selectedRowKeys.length})
                    </Button>
                    <Button 
                      style={{ background: '#722ed1', borderColor: '#722ed1', color: 'white' }}
                      icon={<ArrowUpOutlined />}
                      onClick={() => handleBatchForward(selectedRowKeys.map(k => k.toString()))}
                    >
                      Chuyển lên cấp trên ({selectedRowKeys.length})
                    </Button>
                    <Button danger icon={<CloseCircleOutlined />} onClick={() => { setBatchRejectIds(selectedRowKeys.map(k => k.toString())); setRejectReason(''); }}>
                      Từ chối ({selectedRowKeys.length})
                    </Button>
                  </>
                )}
              </Space>
            )}
          </Col>
        </Row>

        {(isAdmin || selectedUnit) && (
          <>
            {isUser && selectedUnit && (
              <>
                {selectedSoldierIds.length > 0 && (
                  <Alert
                    type="info"
                    showIcon
                    style={{ marginBottom: 12 }}
                    message={`Đã chọn ${selectedSoldierIds.length} quân nhân — kiểm tra thời gian và nơi tranh thủ rồi bấm "Đăng ký"`}
                    action={
                      <Space>
                        <Button
                          type="primary"
                          icon={<SendOutlined />}
                          loading={submitting}
                          onClick={handleSubmit}
                          size="small"
                        >
                          Đăng ký
                        </Button>
                        <Button
                          size="small"
                          icon={<DeleteOutlined />}
                          onClick={() => { setSelectedSoldierIds([]); setSoldierRows({}); }}
                        >
                          Bỏ chọn tất cả
                        </Button>
                      </Space>
                    }
                  />
                )}

                <Table
                  rowKey="id"
                  size="small"
                  dataSource={soldiers}
                  columns={soldierColumns}
                  loading={isLoadingSoldiers}
                  pagination={false}
                  rowSelection={{
                    selectedRowKeys: selectedSoldierIds,
                    onChange: (keys) => handleSoldierSelect(keys as string[]),
                  }}
                  scroll={{ x: 'max-content' }}
                  style={{ marginBottom: 16 }}
                  className="responsive-table"
                />
              </>
            )}

            <Divider orientation="left" style={{ fontSize: 13 }}>
              Danh sách đăng ký tranh thủ
            </Divider>

            <Table
              rowKey="id"
              size="small"
              dataSource={leaveRequests}
              columns={requestColumns}
              loading={isLoadingLeaves}
              pagination={{ pageSize: 10 }}
              scroll={{ x: 'max-content' }}
              className="responsive-table"
              rowSelection={isAdmin ? {
                selectedRowKeys,
                onChange: (keys) => setSelectedRowKeys(keys),
                getCheckboxProps: (rec: LeaveRequest) => {
                  const canApprove = isAdmin && authUser?.unitId === rec.currentApprovingUnitId && ['UNIT_PENDING', 'UNIT_APPROVED'].includes(rec.status);
                  return { disabled: !canApprove };
                }
              } : undefined}
            />
          </>
        )}

        {!selectedUnit && !isAdmin && (
          <div style={{ textAlign: 'center', color: '#999', padding: '40px 0' }}>
            <ClockCircleOutlined style={{ fontSize: 32, marginBottom: 8, display: 'block' }} />
            Chọn đơn vị để xem danh sách quân nhân và đăng ký tranh thủ tuần
          </div>
        )}
      </Card>

      <Drawer
        title="Chi tiết & Phê duyệt tranh thủ"
        open={detailVisible}
        onClose={() => setDetailVisible(false)}
        width={450}
      >
        {selectedRequest && (
          <Space direction="vertical" style={{ width: '100%' }} size="large">
            <div>
              <Text type="secondary">Trạng thái hiện tại:</Text><br />
              <Tag color={STATUS_COLOR[selectedRequest.status]}>{STATUS_LABEL[selectedRequest.status]}</Tag>
            </div>

            <Card size="small" title="Thông tin đăng ký" bordered={false} style={{ background: '#fafafa' }}>
              <Space direction="vertical" size={4}>
                <div><Text type="secondary">Quân nhân: </Text><b>{selectedRequest.soldier?.fullName || [selectedRequest.user?.firstName, selectedRequest.user?.lastName].filter(Boolean).join(' ')}</b></div>
                <div><Text type="secondary">Tuần: </Text>Tuần {selectedRequest.weekNumber}</div>
                <div><Text type="secondary">Thời gian: </Text>{dayjs(selectedRequest.startDate).format('HH:mm DD/MM/YYYY')} → {dayjs(selectedRequest.endDate).format('HH:mm DD/MM/YYYY')}</div>
                {selectedRequest.utilizationPercentage != null && <div><Text type="secondary">Tỷ lệ tranh thủ: </Text>{selectedRequest.utilizationPercentage}%</div>}
              </Space>
            </Card>

            <Card size="small" title="Tiến trình phê duyệt" bordered={false} style={{ background: '#fafafa' }}>
              <Timeline
                items={(selectedRequest.approvalHistory || []).map((step) => ({
                  color: step.action === 'APPROVED' ? 'green' : 'red',
                  children: (
                    <>
                      <div style={{ fontWeight: 600 }}>{step.unitName} - {step.action === 'APPROVED' ? 'Đã duyệt' : 'Từ chối'}</div>
                      <div style={{ fontSize: 12, color: 'gray' }}>{dayjs(step.approvedAt).format('HH:mm DD/MM/YYYY')}</div>
                      {step.notes && <div>Ghi chú: {step.notes}</div>}
                    </>
                  )
                }))}
              />
              {(!selectedRequest.approvalHistory || selectedRequest.approvalHistory.length === 0) && (
                <Text type="secondary">Chưa có lịch sử phê duyệt</Text>
              )}
            </Card>

            {(() => {
              const canApproveDetail = isAdmin && authUser?.unitId === selectedRequest.currentApprovingUnitId && selectedRequest.status === 'UNIT_PENDING';
              const canForwardDetail = isAdmin && authUser?.unitId === selectedRequest.currentApprovingUnitId && selectedRequest.status === 'UNIT_APPROVED';
              return (
              <Space>
                {canApproveDetail && (
                  <>
                    <Button type="primary" onClick={() => handleApprove(selectedRequest.id)}>Phê duyệt</Button>
                    <Button danger onClick={() => handleReject(selectedRequest.id)}>Từ chối</Button>
                  </>
                )}
                {canForwardDetail && (
                  <Button style={{ background: '#722ed1', borderColor: '#722ed1', color: 'white' }} onClick={() => handleBatchForward([selectedRequest.id])}>Chuyển lên cấp trên</Button>
                )}
              </Space>
              );
            })()}

            <Space>
              <Button icon={<FileWordOutlined />} onClick={() => handleExportWord(selectedRequest.id)}>Xuất Word</Button>
              <Button icon={<FileExcelOutlined />} onClick={() => handleExportExcelSingle(selectedRequest.id)}>Xuất Excel</Button>
            </Space>
          </Space>
        )}
      </Drawer>

      <Modal
        title="Lý do từ chối"
        open={!!rejectId || batchRejectIds.length > 0}
        onCancel={() => {
          setRejectId(null);
          setBatchRejectIds([]);
        }}
        onOk={async () => {
          const ids = rejectId ? [rejectId] : batchRejectIds;
          if (ids.length === 0) return;
          await handleBatchReject(ids, rejectReason);
        }}
      >
        <div style={{ marginBottom: 8 }}>
          {rejectId ? "Từ chối 1 quân nhân" : `Từ chối ${batchRejectIds.length} quân nhân đã chọn`}
        </div>
        <Input.TextArea 
          rows={4} 
          placeholder="Nhập lý do không cho quân nhân này nghỉ..." 
          value={rejectReason}
          onChange={(e) => setRejectReason(e.target.value)}
        />
      </Modal>
    </div>
  );
};

export default TranhThuPage;
