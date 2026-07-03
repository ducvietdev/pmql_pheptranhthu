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
  Select,
  Space,
  Table,
  Tag,
  Tabs,
  Typography,
  Divider,
  Drawer,
  Timeline,
  Alert,
  Tooltip,
  Row,
  Col,
} from 'antd';
import {
  CheckCircleOutlined,
  ClockCircleOutlined,
  CloseCircleOutlined,
  SendOutlined,
  EyeOutlined,
  FileWordOutlined,
  FileExcelOutlined,
  DeleteOutlined,
  ArrowUpOutlined,
  EditOutlined,
} from '@ant-design/icons';
import dayjs, { type Dayjs } from 'dayjs';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as XLSX from 'xlsx';
import { leaveRequestsApi, type SoldierLeaveRequestItem } from '@/api/leaves.api';
import { leaveTypesApi } from '@/api/leave-types.api';
import { soldiersApi } from '@/api/soldiers.api';
import { unitsApi } from '@/api/units.api';
import type { LeaveRequest, LeaveRequestStatus, LeaveType, Soldier, Unit } from '@/types';
import { useAuthStore } from '@/stores/auth.store';

const { Title, Text } = Typography;
const { RangePicker } = DatePicker;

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
  PENDING_ADMIN_APPROVAL: 'Chờ ADMIN duyệt',
  APPROVED: 'Đã duyệt (chờ ký)',
  SIGNED: 'Đã ký hoàn tất',
  REJECTED: 'Từ chối',
  CANCELLED: 'Đã hủy',
};

const STATUS_COLOR: Record<LeaveRequestStatus, string> = {
  DRAFT: 'default',
  UNIT_PENDING: 'processing',
  UNIT_APPROVED: 'cyan',
  PENDING_ADMIN_APPROVAL: 'gold',
  APPROVED: 'success',
  SIGNED: 'blue',
  REJECTED: 'error',
  CANCELLED: 'default',
};

const canPrintLeaveRequest = (rec: LeaveRequest) => rec.status === 'APPROVED' || rec.status === 'SIGNED';

const LEAVE_TYPE_CODES = ['PHEP_THUONG', 'PHEP_DAC_BIET'];

interface SoldierRow {
  soldier: Soldier;
  period?: [Dayjs, Dayjs];
  leaveDays?: number;
  reason?: string;
}

const NghiPhepPage: React.FC = () => {
  const { message } = App.useApp();
  const qc = useQueryClient();
  const authUser = useAuthStore((s) => s.user);
  const roles = authUser?.roles ?? [];
  const isAdmin = roles.includes('ADMIN') || roles.includes('SUPER_ADMIN');
  const isUser = roles.includes('USER');
  const isGlobalAdmin = roles.includes('SUPER_ADMIN') || (roles.includes('ADMIN') && !authUser?.unitId);

  // Cấp trên trực tiếp duyệt khi đơn ở cấp đơn vị; ADMIN chỉ duyệt khi đã qua hết các cấp đơn vị
  const canApproveLeave = (rec: LeaveRequest) =>
    (isGlobalAdmin && rec.status === 'PENDING_ADMIN_APPROVAL') ||
    (!!authUser?.unitId && authUser.unitId === rec.currentApprovingUnitId && ['UNIT_PENDING', 'UNIT_APPROVED'].includes(rec.status));

  const [activeTab, setActiveTab] = useState<string>('PHEP_THUONG');
  const [selectedUnit, setSelectedUnit] = useState<string | undefined>();
  const [selectedSoldierIds, setSelectedSoldierIds] = useState<string[]>([]);
  const [soldierRows, setSoldierRows] = useState<Record<string, SoldierRow>>({});
  const [submitting, setSubmitting] = useState(false);

  const [detailVisible, setDetailVisible] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState<LeaveRequest | null>(null);
  const [statusFilter, setStatusFilter] = useState<LeaveRequestStatus | undefined>();
  const [dateRange, setDateRange] = useState<[Dayjs, Dayjs] | null>(null);
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);
  const [rejectReason, setRejectReason] = useState<string>('');
  const [rejectId, setRejectId] = useState<string | null>(null);
  const [batchRejectIds, setBatchRejectIds] = useState<string[]>([]);
  const [editingRequest, setEditingRequest] = useState<LeaveRequest | null>(null);
  const [editForm] = Form.useForm();

  // Load units
  const { data: unitsData } = useQuery({
    queryKey: ['units', 'nghi-phep'],
    queryFn: () => unitsApi.findAll(),
  });

  // Load leave types (only PHEP_THUONG + PHEP_DAC_BIET)
  const { data: leaveTypesData } = useQuery({
    queryKey: ['leave-types', 'nghi-phep'],
    queryFn: () => leaveTypesApi.findAll(),
  });

  // Load soldiers by unit
  const { data: soldiersData, isLoading: isLoadingSoldiers } = useQuery({
    queryKey: ['soldiers', 'nghi-phep', selectedUnit],
    queryFn: () => soldiersApi.list({ page: 1, pageSize: 500, unitId: selectedUnit }),
    enabled: isUser && !!selectedUnit,
  });

  // Load existing leave requests
  const { data: leavesData, isLoading: isLoadingLeaves } = useQuery({
    queryKey: ['leave-requests', 'nghi-phep', selectedUnit, activeTab, statusFilter, dateRange],
    queryFn: () => leaveRequestsApi.findAll({ 
      unitId: selectedUnit, 
      status: statusFilter,
      fromDate: dateRange?.[0]?.format('YYYY-MM-DD'),
      toDate: dateRange?.[1]?.format('YYYY-MM-DD'),
    }),
    enabled: isAdmin || isUser || !!selectedUnit,
  });

  const units: Unit[] = (unitsData?.data ?? []).filter(u => {
    // Show units level 2 (Battalion) and 3 (Company)
    return u.level === 2 || u.level === 3;
  });
  const allLeaveTypes: LeaveType[] = leaveTypesData?.data ?? [];
  const leaveTypes = allLeaveTypes.filter((lt) => LEAVE_TYPE_CODES.includes(lt.code));
  const soldiers: Soldier[] = soldiersData?.data?.data ?? [];
  const leaveRequests: LeaveRequest[] = (leavesData?.data ?? []).filter(
    (lr) => lr.leaveType?.code === activeTab,
  );

  const activeLeaveType = leaveTypes.find((lt) => lt.code === activeTab);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['leave-requests', 'nghi-phep'] });
  };

  const updateSoldierRow = (soldierId: string, field: keyof Omit<SoldierRow, 'soldier'>, value: any) => {
    setSoldierRows((prev) => ({
      ...prev,
      [soldierId]: { ...prev[soldierId], [field]: value },
    }));
  };

  const handleSoldierSelect = (keys: string[]) => {
    setSelectedSoldierIds(keys);
    // Khởi tạo soldierRows cho quân nhân mới chọn
    keys.forEach((id) => {
      if (!soldierRows[id]) {
        const soldier = soldiers.find((s) => s.id === id);
        if (soldier) {
          setSoldierRows((prev) => ({
            ...prev,
            [id]: { soldier },
          }));
        }
      }
    });
    // Xóa các quân nhân đã bỏ chọn
    setSoldierRows((prev) => {
      const newRows: Record<string, SoldierRow> = {};
      keys.forEach((id) => {
        if (prev[id]) newRows[id] = prev[id];
        else {
          const soldier = soldiers.find((s) => s.id === id);
          if (soldier) newRows[id] = { soldier };
        }
      });
      return newRows;
    });
  };

  const handleSubmit = async () => {
    if (!isUser) {
      message.warning('Chỉ USER được lập danh sách đăng ký nghỉ phép');
      return;
    }
    if (selectedSoldierIds.length === 0) {
      message.warning('Vui lòng chọn ít nhất một quân nhân');
      return;
    }
    if (!activeLeaveType) {
      message.error('Không tìm thấy loại phép');
      return;
    }

    // Kiểm tra từng quân nhân phải có đầy đủ thông tin
    for (const id of selectedSoldierIds) {
      const row = soldierRows[id];
      if (!row?.period?.[0] || !row?.period?.[1]) {
        message.warning(`Quân nhân "${row?.soldier?.fullName}" chưa nhập thời gian nghỉ`);
        return;
      }
    }

    const requests: SoldierLeaveRequestItem[] = selectedSoldierIds.map((id) => {
      const row = soldierRows[id];
      const [start, end] = row.period!;
      const leaveDays = row.leaveDays ?? (end.diff(start, 'day') + 1);
      return {
        soldierId: id,
        startDate: start.format('YYYY-MM-DD HH:mm:ss'),
        endDate: end.format('YYYY-MM-DD HH:mm:ss'),
        leaveDays,
        reason: row.reason,
      };
    });

    try {
      setSubmitting(true);
      const res = await leaveRequestsApi.batchCreateForSoldiers({
        requests,
        leaveTypeId: activeLeaveType.id,
      });
      const count = Array.isArray(res.data) ? res.data.length : 0;
      message.success(`Đã đăng ký phép cho ${count} quân nhân`);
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
      'Loại nghỉ': rec.leaveType?.name ?? activeLeaveType?.name ?? 'N/A',
      'Quân nhân': rec.soldier?.fullName ?? ([rec.user?.firstName, rec.user?.lastName].filter(Boolean).join(' ') || 'N/A'),
      'Mã quân nhân': rec.soldier?.militaryIdNumber ?? rec.user?.militaryIdNumber ?? '',
      'Cấp bậc': rec.soldier?.rank?.name ?? rec.user?.rank?.name ?? '',
      'Từ ngày': dayjs(rec.startDate).format('HH:mm DD/MM/YYYY'),
      'Đến ngày': dayjs(rec.endDate).format('HH:mm DD/MM/YYYY'),
      'Trạng thái': STATUS_LABEL[rec.status],
      'Lý do': rec.reason ?? '',
      'Ghi chú': rec.notes ?? '',
    }));
    const ws = XLSX.utils.json_to_sheet(exportRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'TongHopNghiPhep');
    XLSX.writeFile(wb, `tong-hop-nghi-phep-${activeTab.toLowerCase()}-${dayjs().format('YYYYMMDD')}.xlsx`);
    message.success('Đã xuất file Excel tổng hợp');
  };

  const handleApproveAdmin = async (id: string) => {
    try {
      await leaveRequestsApi.approve(id, {});
      message.success('Đã duyệt');
      setDetailVisible(false);
      refresh();
    } catch (err: any) {
      message.error(err?.response?.data?.message || 'Duyệt thất bại');
    }
  };

  const handleSign = async (id: string) => {
    try {
      await leaveRequestsApi.sign(id, {});
      message.success('Đã xác nhận thủ trưởng ký');
      setDetailVisible(false);
      refresh();
    } catch (err: any) {
      message.error(err?.response?.data?.message || 'Xác nhận ký thất bại');
    }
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

  const handleEditClick = (rec: LeaveRequest) => {
    setEditingRequest(rec);
    editForm.setFieldsValue({
      period: [dayjs(rec.startDate), dayjs(rec.endDate)],
      leaveDays: rec.leaveDays,
      reason: rec.reason,
      notes: rec.notes,
    });
  };

  const handleEditSubmit = async () => {
    if (!editingRequest) return;
    try {
      const values = await editForm.validateFields();
      const [start, end] = values.period;
      await leaveRequestsApi.update(editingRequest.id, {
        startDate: start.format('YYYY-MM-DD HH:mm:ss'),
        endDate: end.format('YYYY-MM-DD HH:mm:ss'),
        leaveDays: values.leaveDays,
        reason: values.reason,
        notes: values.notes,
      });
      message.success('Cập nhật thành công');
      setEditingRequest(null);
      refresh();
    } catch (err: any) {
      message.error(err?.response?.data?.message || 'Cập nhật thất bại');
    }
  };

  // Cột danh sách quân nhân để chọn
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
            <Text type="secondary" style={{ fontSize: 12 }}>
              {rec.militaryIdNumber}
            </Text>
          )}
        </Space>
      ),
    },
    {
      title: 'Cấp bậc',
      key: 'rank',
      width: 120,
      render: (_: unknown, rec: Soldier) => rec.rank?.name ?? '—',
    },
    {
      title: 'Ngày phép',
      key: 'leave',
      width: 160,
      render: (_: unknown, rec: Soldier) => {
        const remaining = Number(rec.totalLeaveDays) - Number(rec.usedLeaveDays);
        return (
          <Space size={4}>
            <Tag color="blue">{rec.totalLeaveDays} tổng</Tag>
            <Tag color={remaining > 0 ? 'green' : 'red'}>{remaining} còn</Tag>
          </Space>
        );
      },
    },
    {
      title: 'Thời gian nghỉ',
      key: 'period',
      width: 260,
      render: (_: unknown, rec: Soldier) => {
        if (!selectedSoldierIds.includes(rec.id)) return null;
        return (
          <RangePicker
            size="small"
            showTime={{ 
              format: 'HH:mm',
              defaultValue: [dayjs().hour(7).minute(30), dayjs().hour(17).minute(0)]
            }}
            format="HH:mm DD/MM/YYYY"
            value={soldierRows[rec.id]?.period}
            onChange={(dates) => {
              if (dates) {
                const days = (dates[1] as Dayjs).diff(dates[0] as Dayjs, 'day') + 1;
                updateSoldierRow(rec.id, 'period', dates as [Dayjs, Dayjs]);
                updateSoldierRow(rec.id, 'leaveDays', days);
              } else {
                updateSoldierRow(rec.id, 'period', undefined);
              }
            }}
          />
        );
      },
    },

    {
      title: 'Lý do',
      key: 'reason',
      render: (_: unknown, rec: Soldier) => {
        if (!selectedSoldierIds.includes(rec.id)) return null;
        return (
          <Input
            size="small"
            placeholder="Lý do nghỉ phép"
            value={soldierRows[rec.id]?.reason}
            onChange={(e) => updateSoldierRow(rec.id, 'reason', e.target.value)}
          />
        );
      },
    },
  ];

  // Cột danh sách đơn đã đăng ký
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
          rec.user ? [rec.user.firstName, rec.user.lastName].filter(Boolean).join(' ') : rec.userId ?? '—'
        );
      },
    },
    {
      title: 'Thời gian',
      key: 'period',
      render: (_: unknown, rec: LeaveRequest) =>
        `${dayjs(rec.startDate).format('HH:mm DD/MM/YYYY')} → ${dayjs(rec.endDate).format('HH:mm DD/MM/YYYY')}`,
    },

    {
      title: 'Lý do',
      dataIndex: 'reason',
      key: 'reason',
      ellipsis: true,
      render: (v?: string) => v || <Text type="secondary">—</Text>,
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
        const canApprove = canApproveLeave(rec);
        const canPrint = canPrintLeaveRequest(rec);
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
            {isAdmin && authUser?.unitId === rec.currentApprovingUnitId && rec.status !== 'APPROVED' && (
              <Tooltip title="Chỉnh sửa">
                <Button
                  size="small"
                  shape="circle"
                  style={{ ...actionBtnStyle, borderColor: '#faad14' }}
                  icon={<EditOutlined style={{ fontSize: 16, color: '#faad14' }} />}
                  onClick={() => handleEditClick(rec)}
                />
              </Tooltip>
            )}
            {canApprove && (
              <>
                <Tooltip title="Phê duyệt">
                  <Popconfirm
                    title="Xác nhận phê duyệt"
                    description="Bạn có chắc chắn muốn phê duyệt đơn nghỉ này?"
                    onConfirm={() => handleApproveAdmin(rec.id)}
                    okText="Duyệt"
                    cancelText="Hủy"
                  >
                    <Button
                      size="small"
                      shape="circle"
                      style={{ ...actionBtnStyle, borderColor: '#52c41a' }}
                      icon={<CheckCircleOutlined style={{ fontSize: 16, color: '#52c41a' }} />}
                    />
                  </Popconfirm>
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

            <Tooltip title={canPrint ? 'Xuất Word' : 'Chỉ in được sau khi ADMIN phê duyệt'}>
              <Button
                size="small"
                shape="circle"
                disabled={!canPrint}
                style={{ ...actionBtnStyle, borderColor: '#108ee9' }}
                icon={<FileWordOutlined style={{ fontSize: 16, color: '#108ee9' }} />}
                onClick={() => handleExportWord(rec.id)}
              />
            </Tooltip>
            <Tooltip title={canPrint ? 'Xuất Excel' : 'Chỉ in được sau khi ADMIN phê duyệt'}>
              <Button
                size="small"
                shape="circle"
                disabled={!canPrint}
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

  const tabItems = leaveTypes.map((lt) => ({
    key: lt.code,
    label: lt.name,
    children: null,
  }));

  return (
    <div>
      <Title level={4} style={{ marginBottom: 16 }}>
        Đăng ký nghỉ phép
      </Title>

      <Card style={{ marginBottom: 16 }}>
        <Space wrap style={{ marginBottom: 16 }}>
          <Select
            placeholder="Chọn đơn vị"
            style={{ width: 260 }}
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

          <Select
            placeholder="Trạng thái"
            style={{ width: 180 }}
            allowClear
            value={statusFilter}
            onChange={(v) => setStatusFilter(v)}
          >
            {Object.entries(STATUS_LABEL).map(([val, label]) => (
              <Select.Option key={val} value={val}>{label}</Select.Option>
            ))}
          </Select>

          <RangePicker
            placeholder={['Từ ngày', 'Đến ngày']}
            style={{ width: 280 }}
            value={dateRange}
            onChange={(dates) => setDateRange(dates as any)}
          />

          {isAdmin && (
            <Space>
              <Button onClick={handleExportExcel}>Xuất Excel tổng hợp</Button>
              {selectedRowKeys.length > 0 && (
                <>
                  <Popconfirm
                    title="Duyệt nhanh"
                    description={`Phê duyệt ${selectedRowKeys.length} đơn đã chọn?`}
                    onConfirm={() => handleBatchApprove(selectedRowKeys.map(k => k.toString()))}
                    okText="Duyệt"
                    cancelText="Hủy"
                  >
                    <Button 
                      type="primary" 
                      icon={<CheckCircleOutlined />}
                    >
                      Duyệt nhanh ({selectedRowKeys.length})
                    </Button>
                  </Popconfirm>



                  <Button 
                    style={{ background: '#108ee9', borderColor: '#108ee9', color: 'white' }}
                    icon={<FileWordOutlined />}
                    onClick={() => leaveRequestsApi.batchExportWord(selectedRowKeys.map(k => k.toString()))}
                  >
                    In danh sách ({selectedRowKeys.length})
                  </Button>

                  <Popconfirm
                    title="Từ chối hàng loạt"
                    description={`Từ chối ${selectedRowKeys.length} đơn đã chọn?`}
                    onConfirm={() => {
                      setBatchRejectIds(selectedRowKeys.map(k => k.toString()));
                      setRejectReason('');
                    }}
                    okText="Từ chối"
                    cancelText="Hủy"
                  >
                    <Button 
                      danger 
                      icon={<CloseCircleOutlined />}
                    >
                      Từ chối ({selectedRowKeys.length})
                    </Button>
                  </Popconfirm>
                </>
              )}
            </Space>
          )}
        </Space>

        {leaveTypes.length > 0 && (
          <Tabs
            activeKey={activeTab}
            onChange={(k) => {
              setActiveTab(k);
              setSelectedSoldierIds([]);
              setSoldierRows({});
            }}
            items={tabItems}
          />
        )}

        {(isAdmin || selectedUnit) && (
          <>
            {isUser && selectedUnit && (
              <>
                {selectedSoldierIds.length > 0 && (
                  <Alert
                    type="info"
                    showIcon
                    style={{ marginBottom: 12 }}
                    message={`Đã chọn ${selectedSoldierIds.length} quân nhân — nhập thời gian và lý do riêng cho từng người rồi bấm "Đăng ký"`}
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
                  scroll={{ x: 900 }}
                  style={{ marginBottom: 16 }}
                  rowClassName={(rec) => selectedSoldierIds.includes(rec.id) ? 'ant-table-row-selected-custom' : ''}
                />
              </>
            )}

            <Divider orientation="left" style={{ fontSize: 13 }}>
              Danh sách đơn nghỉ phép — {activeLeaveType?.name}
            </Divider>

            <Table
              rowKey="id"
              size="small"
              dataSource={leaveRequests}
              columns={requestColumns}
              loading={isLoadingLeaves}
              pagination={{ pageSize: 10 }}
              scroll={{ x: 800 }}
              rowSelection={isAdmin ? {
                selectedRowKeys,
                onChange: (keys) => setSelectedRowKeys(keys),
                getCheckboxProps: (rec: LeaveRequest) => {
                  return { disabled: !canApproveLeave(rec) };
                }
              } : undefined}
            />
          </>
        )}

        {!selectedUnit && !isAdmin && (
          <div style={{ textAlign: 'center', color: '#999', padding: '40px 0' }}>
            <ClockCircleOutlined style={{ fontSize: 32, marginBottom: 8, display: 'block' }} />
            Chọn đơn vị để xem danh sách quân nhân và đăng ký nghỉ phép
          </div>
        )}
      </Card>

      <Drawer
        title="Chi tiết & Phê duyệt đơn nghỉ"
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

            <Card size="small" title="Thông tin đơn" bordered={false} style={{ background: '#fafafa' }}>
              <Space direction="vertical" size={4}>
                <div><Text type="secondary">Quân nhân: </Text><b>{selectedRequest.soldier?.fullName || [selectedRequest.user?.firstName, selectedRequest.user?.lastName].filter(Boolean).join(' ')}</b></div>
                <div><Text type="secondary">Thời gian: </Text>{dayjs(selectedRequest.startDate).format('HH:mm DD/MM/YYYY')} → {dayjs(selectedRequest.endDate).format('HH:mm DD/MM/YYYY')}</div>
                <div><Text type="secondary">Lý do: </Text>{selectedRequest.reason || '—'}</div>
              </Space>
            </Card>

            <Card size="small" title="Tiến trình phê duyệt" bordered={false} style={{ background: '#fafafa' }}>
              <Timeline
                items={
                  (selectedRequest.approvalHistory || []).map((step) => {
                    const isApproved = step.action === 'APPROVED' || step.action === 'UNIT_APPROVED';
                    return {
                      color: isApproved ? 'green' : 'red',
                      children: (
                        <>
                          <div style={{ fontWeight: 600 }}>
                            {step.unitName || 'ADMIN'} - {isApproved ? 'Đã duyệt' : 'Từ chối'}
                          </div>
                          <div style={{ fontSize: 12, color: 'gray' }}>{dayjs(step.approvedAt).format('HH:mm DD/MM/YYYY')}</div>
                          {step.notes && <div>Ghi chú: {step.notes}</div>}
                        </>
                      ),
                    };
                  })
                }
              />
              {(!selectedRequest.approvalHistory || selectedRequest.approvalHistory.length === 0) && (
                <Text type="secondary">Chưa có lịch sử phê duyệt</Text>
              )}
            </Card>

            {(() => {
              const canApproveDetail = canApproveLeave(selectedRequest);
              return (
              <Space>
                {canApproveDetail && (
                  <>
                    <Button type="primary" onClick={() => handleApproveAdmin(selectedRequest.id)}>Phê duyệt</Button>
                    <Button danger onClick={() => handleReject(selectedRequest.id)}>Từ chối</Button>
                  </>
                )}
                {isAdmin && selectedRequest.status === 'APPROVED' && (
                  <Button onClick={() => handleSign(selectedRequest.id)}>Xác nhận thủ trưởng đã ký</Button>
                )}
              </Space>
              );
            })()}

            <Space>
              <Button icon={<FileWordOutlined />} disabled={!canPrintLeaveRequest(selectedRequest)} onClick={() => handleExportWord(selectedRequest.id)}>Xuất Word</Button>
              <Button icon={<FileExcelOutlined />} disabled={!canPrintLeaveRequest(selectedRequest)} onClick={() => handleExportExcelSingle(selectedRequest.id)}>Xuất Excel</Button>
            </Space>
          </Space>
        )}
      </Drawer>

      <Modal
        title="Chỉnh sửa thông tin đơn nghỉ"
        open={!!editingRequest}
        onCancel={() => setEditingRequest(null)}
        onOk={handleEditSubmit}
        destroyOnClose
      >
        <Form form={editForm} layout="vertical" initialValues={{ leaveDays: 1 }}>
          <Form.Item label="Quân nhân">
            <Input value={editingRequest?.soldier?.fullName || ''} disabled />
          </Form.Item>
          <Form.Item name="period" label="Thời gian nghỉ" rules={[{ required: true, message: 'Vui lòng chọn thời gian' }]}>
            <RangePicker 
              showTime={{ format: 'HH:mm' }} 
              format="HH:mm DD/MM/YYYY" 
              style={{ width: '100%' }}
              onChange={(dates) => {
                if (dates && dates[0] && dates[1]) {
                  const days = (dates[1] as Dayjs).diff(dates[0] as Dayjs, 'day') + 1;
                  editForm.setFieldValue('leaveDays', days);
                }
              }}
            />
          </Form.Item>
          <Form.Item name="leaveDays" label="Số ngày nghỉ">
            <InputNumber min={0.5} step={0.5} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="reason" label="Lý do">
            <Input.TextArea rows={2} />
          </Form.Item>
          <Form.Item name="notes" label="Ghi chú">
            <Input.TextArea rows={2} />
          </Form.Item>
        </Form>
      </Modal>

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

export default NghiPhepPage;
