import React from 'react';
import {
  App,
  Button,
  Card,
  DatePicker,
  Input,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
  Tooltip,
  Typography,
} from 'antd';
import {
  CheckCircleOutlined,
  ClockCircleOutlined,
  CloseCircleOutlined,
  DeleteOutlined,
  EyeOutlined,
  ArrowUpOutlined,
} from '@ant-design/icons';
import dayjs, { type Dayjs } from 'dayjs';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { leaveRequestsApi } from '@/api/leaves.api';
import { leaveTypesApi } from '@/api/leave-types.api';
import { usersApi } from '@/api/users.api';
import { useAuthStore } from '@/stores/auth.store';
import type { LeaveRequest, LeaveRequestStatus, User, LeaveType, Unit } from '@/types';
import { unitsApi } from '@/api/units.api';

const { Title } = Typography;

const actionBtnStyle: React.CSSProperties = {
  width: 34,
  height: 34,
  borderRadius: 10,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
};

const STATUS_LABEL: Record<LeaveRequestStatus, string> = {
  DRAFT: 'Nháp',
  UNIT_PENDING: 'Chờ duyệt đơn vị',
  UNIT_APPROVED: 'Đã duyệt đơn vị',
  APPROVED: 'Đã duyệt ADMIN',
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

interface GroupedLeave {
  id: string; // Grouping key
  unitId: string;
  unitName: string;
  leaveTypeId: string;
  leaveTypeName: string;
  weekNumber?: number;
  startDate: string;
  endDate: string;
  totalCount: number;
  approvedCount: number;
  rejectedCount: number;
  pendingCount: number;
  items: LeaveRequest[];
}

const LeavesPage: React.FC = () => {
  const { message } = App.useApp();
  const qc = useQueryClient();
  const authUser = useAuthStore((s) => s.user);
  const [statusFilter, setStatusFilter] = React.useState<LeaveRequestStatus | undefined>();
  const [dateRange, setDateRange] = React.useState<[Dayjs, Dayjs] | null>(null);
  const [detailOpen, setDetailOpen] = React.useState(false);
  const [selectedGroup, setSelectedGroup] = React.useState<GroupedLeave | null>(null);
  const [selectedRowKeys, setSelectedRowKeys] = React.useState<React.Key[]>([]);
  const [rejectReason, setRejectReason] = React.useState<string>('');
  const [rejectId, setRejectId] = React.useState<string | null>(null);
  const [batchRejectIds, setBatchRejectIds] = React.useState<string[]>([]);

  const roles = authUser?.roles ?? [];
  const isAdmin = roles.includes('ADMIN') || roles.includes('SUPER_ADMIN');

  const { data: leavesRes, isLoading } = useQuery({
    queryKey: ['leave-requests', statusFilter, dateRange],
    queryFn: () => leaveRequestsApi.findAll({ 
      status: statusFilter,
      fromDate: dateRange?.[0]?.format('YYYY-MM-DD'),
      toDate: dateRange?.[1]?.format('YYYY-MM-DD'),
    }),
  });

  const { data: usersRes } = useQuery({
    queryKey: ['users', 'leave-form'],
    queryFn: () => usersApi.listAll({ page: 1, pageSize: 5000 }),
    enabled: isAdmin,
  });

  const { data: unitsRes } = useQuery({
    queryKey: ['units', 'all'],
    queryFn: () => unitsApi.findAll(),
  });

  const rawLeaves: LeaveRequest[] = leavesRes?.data ?? [];
  const users: User[] = usersRes?.data?.data ?? [];

  const usersById = React.useMemo(() => {
    const map = new Map<string, User>();
    for (const u of users) map.set(u.id, u);
    return map;
  }, [users]);

  const unitsMap = React.useMemo(() => {
    const map = new Map<string, Unit>();
    (unitsRes?.data ?? []).forEach((u) => map.set(u.id, u));
    return map;
  }, [unitsRes]);

  const getLevel2Ancestor = React.useCallback((unitId: string): Unit | null => {
    let current = unitsMap.get(unitId);
    while (current) {
      if (current.level === 2) return current;
      if (!current.parentId) break;
      current = unitsMap.get(current.parentId);
    }
    return null;
  }, [unitsMap]);

  // Logic nhóm đơn theo Đơn vị + Loại nghỉ + Thời gian
  const groupedLeaves = React.useMemo(() => {
    const groups: Record<string, GroupedLeave> = {};

    rawLeaves.forEach((item) => {
      const immediateUnitId = item.soldier?.unitId || item.user?.unitId || 'no-unit';
      const level2Unit = getLevel2Ancestor(immediateUnitId);
      
      const unitId = level2Unit?.id || immediateUnitId;
      const unitName = level2Unit?.name || item.soldier?.unit?.name || item.user?.unit?.name || 'Chưa rõ đơn vị';
      const typeId = item.leaveTypeId || 'no-type';
      const typeName = item.leaveType?.name || 'Chưa rõ loại';
      
      // Khóa nhóm: Unit + Type + (Week or StartDate)
      const timeKey = item.weekNumber ? `W${item.weekNumber}` : (item.startDate ? dayjs(item.startDate).format('YYYY-MM-DD') : 'no-date');
      const key = `${unitId}-${typeId}-${timeKey}`;

      if (!groups[key]) {
        groups[key] = {
          id: key,
          unitId,
          unitName,
          leaveTypeId: typeId,
          leaveTypeName: typeName,
          weekNumber: item.weekNumber,
          startDate: item.startDate,
          endDate: item.endDate,
          totalCount: 0,
          approvedCount: 0,
          rejectedCount: 0,
          pendingCount: 0,
          items: [],
        };
      }
      
      groups[key].totalCount++;
      if (item.status === 'APPROVED') groups[key].approvedCount++;
      else if (item.status === 'REJECTED') groups[key].rejectedCount++;
      else if (item.status === 'UNIT_PENDING' || item.status === 'UNIT_APPROVED') groups[key].pendingCount++;
      
      groups[key].items.push(item);
    });

    return Object.values(groups).sort((a, b) => dayjs(b.startDate).diff(dayjs(a.startDate)));
  }, [rawLeaves, getLevel2Ancestor]);

  const refresh = async () => {
    await qc.invalidateQueries({ queryKey: ['leave-requests'] });
  };

  const handleBatchApprove = async (ids: string[]) => {
    try {
      await leaveRequestsApi.batchApprove(ids);
      message.success(`Đã duyệt ${ids.length} đơn`);
      setDetailOpen(false);
      await refresh();
    } catch (error: any) {
      message.error(error?.response?.data?.message || 'Duyệt thất bại');
    }
  };

  const handleBatchForward = async (ids: string[]) => {
    try {
      await leaveRequestsApi.batchForward(ids);
      message.success(`Đã chuyển tiếp ${ids.length} đơn lên cấp trên`);
      setDetailOpen(false);
      await refresh();
    } catch (error: any) {
      message.error(error?.response?.data?.message || 'Chuyển tiếp thất bại');
    }
  };

  const handleBatchReject = async (ids: string[], reason?: string) => {
    try {
      await leaveRequestsApi.batchReject(ids, reason);
      message.success(`Đã từ chối ${ids.length} đơn`);
      setDetailOpen(false);
      setRejectId(null);
      setBatchRejectIds([]);
      await refresh();
    } catch (error: any) {
      message.error(error?.response?.data?.message || 'Từ chối thất bại');
    }
  };

  const groupColumns = [
    {
      title: 'STT',
      key: 'stt',
      width: 60,
      align: 'center' as const,
      render: (_: any, __: any, index: number) => index + 1,
    },
    {
      title: 'Đơn vị',
      dataIndex: 'unitName',
      key: 'unitName',
      render: (v: string) => <b>{v}</b>,
    },
    {
      title: 'Loại nghỉ',
      dataIndex: 'leaveTypeName',
      key: 'leaveTypeName',
    },

    {
      title: 'Số quân nhân',
      key: 'count',
      render: (_: any, rec: GroupedLeave) => <Tag color="blue">{rec.items.length} quân nhân</Tag>,
    },
    {
      title: 'Tình trạng',
      key: 'status_summary',
      render: (_: any, rec: GroupedLeave) => (
        <Space wrap>
          {rec.pendingCount > 0 && <Tag color="processing">Chờ duyệt: {rec.pendingCount}</Tag>}
          {rec.approvedCount > 0 && <Tag color="success">Đã duyệt: {rec.approvedCount}</Tag>}
          {rec.rejectedCount > 0 && <Tag color="error">Từ chối: {rec.rejectedCount}</Tag>}
        </Space>
      ),
    },
    {
      title: 'Hành động',
      key: 'actions',
      width: 150,
      render: (_: unknown, rec: GroupedLeave) => {
        const hasPending = rec.items.some(item => isAdmin && authUser?.unitId === item.currentApprovingUnitId && item.status === 'UNIT_PENDING');
        const hasApprovedToForward = rec.items.some(item => isAdmin && authUser?.unitId === item.currentApprovingUnitId && item.status === 'UNIT_APPROVED');
        return (
          <Space>
            <Tooltip title="Xem chi tiết">
              <Button
                shape="circle"
                style={{ ...actionBtnStyle, borderColor: '#1677ff' }}
                icon={<EyeOutlined style={{ fontSize: 16, color: '#1677ff' }} />}
                onClick={() => {
                  setSelectedGroup(rec);
                  setDetailOpen(true);
                  setSelectedRowKeys([]);
                }}
              />
            </Tooltip>
            {hasPending && (
              <>
                <Tooltip title="Phê duyệt toàn bộ">
                  <Popconfirm
                    title="Duyệt tất cả đơn trong nhóm này?"
                    onConfirm={() => handleBatchApprove(rec.items.map(i => i.id))}
                    okText="Duyệt"
                    cancelText="Hủy"
                  >
                    <Button
                      shape="circle"
                      style={{ ...actionBtnStyle, borderColor: '#52c41a' }}
                      icon={<CheckCircleOutlined style={{ fontSize: 16, color: '#52c41a' }} />}
                    />
                  </Popconfirm>
                </Tooltip>
                <Tooltip title="Từ chối toàn bộ">
                  <Popconfirm
                    title="Từ chối tất cả đơn trong nhóm này?"
                    onConfirm={() => handleBatchReject(rec.items.map(i => i.id))}
                    okText="Từ chối"
                    cancelText="Hủy"
                    okButtonProps={{ danger: true }}
                  >
                    <Button
                      shape="circle"
                      style={{ ...actionBtnStyle, borderColor: '#ff4d4f' }}
                      icon={<CloseCircleOutlined style={{ fontSize: 16, color: '#ff4d4f' }} />}
                    />
                  </Popconfirm>
                </Tooltip>
              </>
            )}
            {hasApprovedToForward && (
              <Tooltip title="Chuyển lên cấp trên toàn bộ">
                <Popconfirm
                  title="Chuyển tất cả đơn đã duyệt lên cấp trên?"
                  onConfirm={() => handleBatchForward(rec.items.filter(i => i.status === 'UNIT_APPROVED').map(i => i.id))}
                  okText="Chuyển"
                  cancelText="Hủy"
                >
                  <Button
                    shape="circle"
                    style={{ ...actionBtnStyle, borderColor: '#722ed1' }}
                    icon={<ArrowUpOutlined style={{ fontSize: 16, color: '#722ed1' }} />}
                  />
                </Popconfirm>
              </Tooltip>
            )}
          </Space>
        );
      },
    },
  ];

  return (
    <div>
      <Title level={4} style={{ marginBottom: 16 }}>
        Quản lý đơn nghỉ (Tổng hợp theo Đơn vị)
      </Title>

      <Card>
        <Space style={{ marginBottom: 16 }} wrap>
          <Select
            allowClear
            placeholder="Lọc trạng thái"
            style={{ width: 220 }}
            value={statusFilter}
            onChange={(v) => setStatusFilter(v)}
          >
            {(Object.keys(STATUS_LABEL) as LeaveRequestStatus[]).map((status) => (
              <Select.Option key={status} value={status}>
                {STATUS_LABEL[status]}
              </Select.Option>
            ))}
          </Select>

          <DatePicker.RangePicker
            placeholder={['Từ ngày', 'Đến ngày']}
            style={{ width: 300 }}
            value={dateRange}
            onChange={(dates) => setDateRange(dates as any)}
          />
        </Space>

        <Table
          rowKey="id"
          dataSource={groupedLeaves}
          columns={groupColumns}
          loading={isLoading}
          pagination={{ pageSize: 10 }}
          scroll={{ x: 1000 }}
        />
      </Card>

      <Modal
        title={`Chi tiết đơn nghỉ - ${selectedGroup?.unitName}`}
        open={detailOpen}
        onCancel={() => setDetailOpen(false)}
        width={900}
        footer={[
          <Button key="close" onClick={() => setDetailOpen(false)}>Đóng</Button>,
          isAdmin && (
            <React.Fragment key="actions">
              <Button 
                danger 
                disabled={selectedRowKeys.length === 0}
                onClick={() => {
                  setBatchRejectIds(selectedRowKeys.map(k => k.toString()));
                  setRejectReason('');
                }}
              >
                Từ chối {selectedRowKeys.length > 0 ? `(${selectedRowKeys.length})` : 'đã chọn'}
              </Button>
              <Button 
                type="primary" 
                disabled={selectedRowKeys.length === 0}
                onClick={() => handleBatchApprove(selectedRowKeys.map(k => k.toString()))}
              >
                Phê duyệt {selectedRowKeys.length > 0 ? `(${selectedRowKeys.length})` : 'đã chọn'}
              </Button>
              <Button 
                style={{ background: '#722ed1', borderColor: '#722ed1', color: 'white' }}
                disabled={selectedRowKeys.length === 0}
                onClick={() => handleBatchForward(selectedRowKeys.map(k => k.toString()))}
              >
                Chuyển lên cấp trên {selectedRowKeys.length > 0 ? `(${selectedRowKeys.length})` : 'đã chọn'}
              </Button>
            </React.Fragment>
          )
        ]}
      >
        <Table
          size="small"
          dataSource={selectedGroup?.items || []}
          rowKey="id"
          rowSelection={isAdmin ? {
            selectedRowKeys,
            onChange: (keys) => setSelectedRowKeys(keys),
            getCheckboxProps: (item: LeaveRequest) => {
              const canSelect = isAdmin && authUser?.unitId === item.currentApprovingUnitId && ['UNIT_PENDING', 'UNIT_APPROVED'].includes(item.status);
              return { disabled: !canSelect };
            },
          } : undefined}
          columns={[
            {
              title: 'STT',
              key: 'stt',
              width: 60,
              align: 'center' as const,
              render: (_: any, __: any, index: number) => index + 1,
            },
            {
              title: 'Quân nhân',
              key: 'soldier',
              render: (_: any, item: LeaveRequest) => {
                const s = item.soldier;
                const u = item.user || usersById.get(item.userId || '');
                const name = s?.fullName || [u?.firstName, u?.lastName].filter(Boolean).join(' ');
                return <b>{name}</b>;
              }
            },
            {
              title: 'Lý do xin',
              dataIndex: 'reason',
              key: 'reason',
            },
            {
              title: 'Thời gian',
              key: 'period',
              render: (_: any, item: LeaveRequest) => (
                <div style={{ fontSize: 12 }}>
                  {dayjs(item.startDate).format('HH:mm DD/MM/YYYY')} → {dayjs(item.endDate).format('HH:mm DD/MM/YYYY')}
                </div>
              )
            },

            {
              title: 'Trạng thái',
              dataIndex: 'status',
              key: 'status',
              render: (status: LeaveRequestStatus) => (
                <Tag color={STATUS_COLOR[status]}>{STATUS_LABEL[status]}</Tag>
              ),
            },
            {
              title: 'Thao tác',
              key: 'actions',
              width: 120,
              render: (_: any, item: LeaveRequest) => {
                const canApproveItem = isAdmin && authUser?.unitId === item.currentApprovingUnitId && item.status === 'UNIT_PENDING';
                const canForwardItem = isAdmin && authUser?.unitId === item.currentApprovingUnitId && item.status === 'UNIT_APPROVED';
                return (
                <Space>
                  {canApproveItem && (
                    <>
                      <Tooltip title="Từ chối với lý do">
                        <Button 
                          shape="circle"
                          style={{ ...actionBtnStyle, borderColor: '#ff4d4f' }}
                          icon={<CloseCircleOutlined style={{ fontSize: 16, color: '#ff4d4f' }} />} 
                          onClick={() => {
                            setRejectId(item.id);
                            setRejectReason('');
                          }}
                        />
                      </Tooltip>
                      <Tooltip title="Phê duyệt nhanh">
                        <Button 
                          shape="circle"
                          style={{ ...actionBtnStyle, borderColor: '#52c41a' }}
                          icon={<CheckCircleOutlined style={{ fontSize: 16, color: '#52c41a' }} />} 
                          onClick={() => handleBatchApprove([item.id])}
                        />
                      </Tooltip>
                    </>
                  )}
                  {canForwardItem && (
                    <Tooltip title="Chuyển lên cấp trên">
                      <Button 
                        shape="circle"
                        style={{ ...actionBtnStyle, borderColor: '#722ed1' }}
                        icon={<ArrowUpOutlined style={{ fontSize: 16, color: '#722ed1' }} />} 
                        onClick={() => handleBatchForward([item.id])}
                      />
                    </Tooltip>
                  )}
                </Space>
              )}
            }
          ]}
          pagination={false}
        />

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
      </Modal>
    </div>
  );
};

export default LeavesPage;
