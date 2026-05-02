import React, { useMemo, useState } from 'react';
import {
  App, Alert, Button, Card, Col, Divider, Form, Input, Modal,
  Progress, Row, Select, Space, Statistic, Table, Tag, Typography,
  Tooltip, Popconfirm, DatePicker,
} from 'antd';
import { EditOutlined, FileTextOutlined, PlusOutlined, TeamOutlined, UserOutlined, UserAddOutlined, SendOutlined, CheckCircleOutlined, ExportOutlined, SyncOutlined } from '@ant-design/icons';
import { utils, writeFile } from 'xlsx';
import dayjs from 'dayjs';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { dutyPeriodsApi, type CreateDutyAssignmentPayload } from '@/api/duty-periods.api';
import type { DutyAssignment, DutyPeriod, DutyReport, Soldier, Unit, UnitDutySchedule } from '@/types';
import { apiClient } from '@/api/axios';

const { Text } = Typography;

interface Props {
  dutyPeriodId: string;
  period?: DutyPeriod;
  userUnitId: string;
  isAdminView?: boolean;
  onlyQuickAssign?: boolean;
}

const UserDutyScheduleView: React.FC<Props> = ({ dutyPeriodId, period, userUnitId, isAdminView, onlyQuickAssign }) => {
  const { message } = App.useApp();
  const qc = useQueryClient();
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [assignModal, setAssignModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [draftMatrix, setDraftMatrix] = useState<Record<string, Record<string, boolean>>>({});
  const [toggling, setToggling] = useState<string | null>(null);
  const [form] = Form.useForm<{ soldierId: string; notes?: string }>();
  const [commanderForm] = Form.useForm();
  const [commanderModal, setCommanderModal] = useState(false);
  const [commanderLoading, setCommanderLoading] = useState(false);
  const [reportModal, setReportModal] = useState(false);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportForm] = Form.useForm();
  const [dailyModal, setDailyModal] = useState(false);
  const [dailyForm] = Form.useForm();

  const { data: reportsData } = useQuery({
    queryKey: ['duty-reports', dutyPeriodId],
    queryFn: () => dutyPeriodsApi.getReports(dutyPeriodId),
    enabled: !!dutyPeriodId,
  });
  const allReports: DutyReport[] = reportsData?.data ?? [];
  const unitReport = allReports.find(r => r.unitId === userUnitId && r.status !== 'PENDING');
  const dailyQuota = Number(unitReport?.reportedStrength ?? 0);

  const { data: soldiersData, isLoading: soldiersLoading } = useQuery({
    queryKey: ['duty-soldiers', dutyPeriodId, userUnitId],
    queryFn: () => dutyPeriodsApi.getSoldiersForUnit(dutyPeriodId, userUnitId),
    enabled: !!dutyPeriodId && !!userUnitId,
  });
  const soldiers: (Soldier & { assignedDutyDays: number })[] = soldiersData?.data ?? [];

  const { data: assignmentsData, isLoading: assignmentsLoading } = useQuery({
    queryKey: ['duty-assignments', dutyPeriodId, userUnitId],
    queryFn: () => dutyPeriodsApi.getAssignments(dutyPeriodId, userUnitId),
    enabled: !!dutyPeriodId && !!userUnitId,
  });
  const assignments: DutyAssignment[] = assignmentsData?.data ?? [];

  const { data: unitSchedulesData } = useQuery({
    queryKey: ['unit-duty-schedules', dutyPeriodId],
    queryFn: () => dutyPeriodsApi.getUnitSchedules(dutyPeriodId),
    enabled: !!dutyPeriodId,
  });
  const unitSchedules: UnitDutySchedule[] = unitSchedulesData?.data ?? [];
  // Filter schedules for this unit
  const mySchedules = unitSchedules.filter(s => s.unitId === userUnitId);
  const generalSchedule = mySchedules.find(s => s.date === null || s.date === undefined);
  const dailySchedules = mySchedules.filter(s => s.date !== null && s.date !== undefined);
  const dailyScheduleMap = new Map(dailySchedules.map(s => [dayjs(s.date).format('YYYY-MM-DD'), s]));

  const periodDays = useMemo(() => {
    if (!period) return [];
    const days: string[] = [];
    let cur = dayjs(period.startDate);
    const end = dayjs(period.endDate);
    while (!cur.isAfter(end)) {
      days.push(cur.format('YYYY-MM-DD'));
      cur = cur.add(1, 'day');
    }
    return days;
  }, [period]);

  const assignmentsByDate = useMemo(() => {
    const map = new Map<string, DutyAssignment[]>();
    for (const a of assignments) {
      const key = dayjs(a.date).format('YYYY-MM-DD');
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(a);
    }
    return map;
  }, [assignments]);

  const assignedSoldierIdsForDate = useMemo(() => {
    if (!selectedDate) return new Set<string>();
    return new Set((assignmentsByDate.get(selectedDate) ?? []).map(a => a.soldierId));
  }, [assignmentsByDate, selectedDate]);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['duty-assignments', dutyPeriodId, userUnitId] });
    qc.invalidateQueries({ queryKey: ['duty-soldiers', dutyPeriodId, userUnitId] });
    qc.invalidateQueries({ queryKey: ['duty-reports', dutyPeriodId] });
  };

  const scheduleColumns = [
    {
      title: 'Ngày trực',
      dataIndex: 'date',
      key: 'date',
      width: 150,
      render: (d: string) => {
        const daily = dailyScheduleMap.get(d);
        const dow = ['CN','T2','T3','T4','T5','T6','T7'][dayjs(d).day()];
        const pct = daily?.dutyPercentage ?? generalSchedule?.dutyPercentage;
        
        return (
          <Space direction="vertical" size={0}>
            <Space>
              <Text strong>{dayjs(d).format('DD/MM/YYYY')}</Text>
              {(daily || generalSchedule) && (
                <Tooltip title={daily?.notes || generalSchedule?.notes}>
                  <Tag color="orange" style={{ fontSize: 10 }}>
                    {pct != null ? `${pct}%` : 'Lịch trực'}
                  </Tag>
                </Tooltip>
              )}
            </Space>
            {daily?.commanderId || daily?.commanderName ? (
              <Text type="warning" style={{ fontSize: 11, fontWeight: 500 }}>
                <TeamOutlined /> {daily.commander?.fullName || daily.commanderName}
              </Text>
            ) : null}
            <Text type="secondary" style={{ fontSize: 12 }}>{dow}</Text>
          </Space>
        );
      },
    },
    {
      title: 'Quân nhân trực',
      key: 'soldiers',
      render: (_: unknown, rec: { date: string }) => {
        const items = assignmentsByDate.get(rec.date) ?? [];
        if (items.length === 0) return <Text type="secondary" style={{ fontSize: 12 }}>Chưa phân công</Text>;
        return (
          <Space wrap size={4}>
            {items.map(a => (
              <Tag
                key={a.id}
                closable={!isAdminView}
                onClose={e => { e.preventDefault(); handleToggleAssignment(a.soldierId, rec.date); }}
                style={{ marginBottom: 2 }}
              >
                <UserOutlined style={{ marginRight: 4 }} />
                {a.soldier?.fullName ?? a.soldierId}
                {a.soldier?.rank?.name && (
                  <Text type="secondary" style={{ fontSize: 11, marginLeft: 4 }}>({a.soldier.rank.name})</Text>
                )}
              </Tag>
            ))}
          </Space>
        );
      },
    },
    {
      title: 'Số người',
      key: 'count',
      width: 90,
      render: (_: unknown, rec: { date: string }) => {
        const cnt = (assignmentsByDate.get(rec.date) ?? []).length;
        return <Tag color={cnt > 0 ? 'blue' : 'default'}>{cnt} người</Tag>;
      },
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 100,
      render: (_: unknown, rec: { date: string }) => (
        <Space size={6}>
          {(isAdminView || !isAdminView) && (
            <Tooltip title="Chọn quân nhân trực ngày này">
              <Button size="small" type="primary" shape="circle" icon={<UserAddOutlined style={{ fontSize: 13 }} />} onClick={() => openDailyAssign(rec.date)} />
            </Tooltip>
          )}
          {!isAdminView && (
            <Tooltip title="Phân/Sửa chỉ huy đặc biệt">
              <Button size="small" type="default" shape="circle" style={{ borderColor: '#faad14' }} icon={<TeamOutlined style={{ fontSize: 13, color: '#faad14' }} />} onClick={() => openCommanderModal(rec.date)} />
            </Tooltip>
          )}
          {isAdminView && <Text type="secondary">—</Text>}
        </Space>
      ),
    },
  ];

  const handleToggleAssignment = async (soldierId: string, date: string) => {
    if (unitReport?.status === 'APPROVED' && !isAdminView) {
      message.warning('Lịch trực đã phê duyệt, không thể chỉnh sửa');
      return;
    }
    const existing = assignmentMatrix.get(soldierId)?.get(date);
    
    setToggling(`${soldierId}_${date}`);
    try {
      if (existing) {
        await dutyPeriodsApi.deleteAssignment(existing.id);
      } else {
        // Check quota
        const assignedCount = (assignmentsByDate.get(date) || []).length;
        if (dailyQuota > 0 && assignedCount >= dailyQuota) {
          message.warning(`Ngày ${dayjs(date).format('DD/MM')} đã đủ định mức (${dailyQuota} người)`);
          return;
        }
        await dutyPeriodsApi.createAssignment(dutyPeriodId, {
          unitId: userUnitId,
          soldierId,
          date
        });
      }
      refresh();
    } catch (err: any) {
      message.error(err?.response?.data?.message || 'Thao tác thất bại');
    } finally {
      setToggling(null);
    }
  };

  const assignmentMatrix = useMemo(() => {
    const map = new Map<string, Map<string, DutyAssignment>>();
    for (const a of assignments) {
      if (!map.has(a.soldierId)) map.set(a.soldierId, new Map());
      map.get(a.soldierId)!.set(dayjs(a.date).format('YYYY-MM-DD'), a);
    }
    return map;
  }, [assignments]);

  const openDailyAssign = (date: string) => {
    setSelectedDate(date);
    const assignedIds = (assignmentsByDate.get(date) || []).map(a => a.soldierId);
    dailyForm.setFieldsValue({ soldierIds: assignedIds });
    setDailyModal(true);
  };

  const handleToggleDraft = (soldierId: string, date: string) => {
    setDraftMatrix(prev => {
      const isCurrentlyAssigned = prev[soldierId]?.[date];
      
      if (!isCurrentlyAssigned) {
        let assignedCount = 0;
        for (const sId in prev) {
          if (prev[sId][date]) assignedCount++;
        }
        if (dailyQuota > 0 && assignedCount >= dailyQuota) {
          message.warning(`Ngày ${dayjs(date).format('DD/MM')} đã đủ định mức (${dailyQuota} người)`);
          return prev;
        }
      }

      return {
        ...prev,
        [soldierId]: {
          ...prev[soldierId],
          [date]: !isCurrentlyAssigned
        }
      };
    });
  };

  const handleSaveDraft = async () => {
    setSubmitting(true);
    try {
      const promises: Promise<any>[] = [];
      let changeCount = 0;
      
      for (const soldierId in draftMatrix) {
        for (const date in draftMatrix[soldierId]) {
          const isDraftAssigned = draftMatrix[soldierId][date];
          const existingAssignment = assignmentMatrix.get(soldierId)?.get(date);
          
          if (isDraftAssigned && !existingAssignment) {
            promises.push(dutyPeriodsApi.createAssignment(dutyPeriodId, {
              unitId: userUnitId,
              soldierId,
              date
            }));
            changeCount++;
          } else if (!isDraftAssigned && existingAssignment) {
            promises.push(dutyPeriodsApi.deleteAssignment(existingAssignment.id));
            changeCount++;
          }
        }
      }

      if (promises.length > 0) {
        await Promise.all(promises);
        message.success(`Đã lưu ${changeCount} thay đổi phân công`);
        refresh();
      } else {
        message.info('Không có thay đổi nào');
      }
      setAssignModal(false);
    } catch (err: any) {
      message.error(err?.response?.data?.message || 'Lưu thất bại');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRemove = async (id: string) => {
    try {
      await dutyPeriodsApi.deleteAssignment(id);
      message.success('Đã xóa phân công');
      refresh();
    } catch (err: any) {
      message.error(err?.response?.data?.message || 'Xóa thất bại');
    }
  };

  const openCommanderModal = (date: string) => {
    setSelectedDate(date);
    const existing = dailyScheduleMap.get(date);
    commanderForm.setFieldsValue({
      commanderId: existing?.commanderId,
      commanderName: existing?.commanderName,
      notes: existing?.notes,
    });
    setCommanderModal(true);
  };

  const handleSaveCommander = async () => {
    if (!selectedDate || !userUnitId) return;
    try {
      const vals = await commanderForm.validateFields();
      const existing = dailyScheduleMap.get(selectedDate);
      
      setCommanderLoading(true);
      if (existing) {
        await dutyPeriodsApi.updateUnitSchedule(existing.id, {
          commanderId: vals.commanderId,
          commanderName: vals.commanderName,
          notes: vals.notes,
        });
      } else {
        await dutyPeriodsApi.createUnitSchedule(dutyPeriodId, {
          unitId: userUnitId,
          date: selectedDate,
          commanderId: vals.commanderId,
          commanderName: vals.commanderName,
          notes: vals.notes,
        });
      }
      message.success('Đã cập nhật chỉ huy trực');
      setCommanderModal(false);
      qc.invalidateQueries({ queryKey: ['unit-duty-schedules', dutyPeriodId] });
    } catch (err: any) {
      if (err?.response) message.error(err.response.data?.message || 'Thất bại');
    } finally { setCommanderLoading(false); }
  };

  const openReportModal = () => {
    if (!unitReport) return;
    reportForm.setFieldsValue({
      reportedStrength: unitReport.reportedStrength,
      totalStrength: unitReport.totalStrength,
      notes: unitReport.notes,
    });
    setReportModal(true);
  };

  const handleSaveReport = async () => {
    if (!unitReport) return;
    try {
      const vals = await reportForm.validateFields();
      setReportLoading(true);
      await dutyPeriodsApi.updateReport(unitReport.id!, {
        unitId: userUnitId,
        reportedStrength: Number(vals.reportedStrength),
        totalStrength: Number(vals.totalStrength),
        notes: vals.notes || '',
      });
      message.success('Đã cập nhật quân số báo cáo');
      setReportModal(false);
      refresh();
    } catch (err: any) {
      message.error(err?.response?.data?.message || 'Cập nhật thất bại');
    } finally { setReportLoading(false); }
  };

  const handleSaveDaily = async () => {
    if (!selectedDate) return;
    try {
      const { soldierIds } = await dailyForm.validateFields();
      const currentAssignments = assignmentsByDate.get(selectedDate) || [];
      const currentIds = currentAssignments.map(a => a.soldierId);
      
      const toAdd = (soldierIds as string[]).filter(id => !currentIds.includes(id));
      const toRemove = currentAssignments.filter(a => !soldierIds.includes(a.soldierId));
      
      if (toAdd.length === 0 && toRemove.length === 0) {
        setDailyModal(false);
        return;
      }

      setSubmitting(true);
      const promises = [
        ...toAdd.map(sId => dutyPeriodsApi.createAssignment(dutyPeriodId, {
          unitId: userUnitId,
          soldierId: sId,
          date: selectedDate
        })),
        ...toRemove.map(a => dutyPeriodsApi.deleteAssignment(a.id))
      ];
      
      await Promise.all(promises);
      message.success(`Đã cập nhật phân công ngày ${dayjs(selectedDate).format('DD/MM')}`);
      setDailyModal(false);
      refresh();
    } catch (err: any) {
      message.error('Thao tác thất bại');
    } finally { setSubmitting(false); }
  };

  const syncWithActualStrength = async () => {
    if (!unitReport) return;
    const actualCount = soldiers.length;
    const defaultDutyPct = 50; // Default to 50% if possible
    const suggestedQuota = Math.ceil(actualCount * (defaultDutyPct / 100));

    try {
      setReportLoading(true);
      await dutyPeriodsApi.updateReport(unitReport.id!, {
        unitId: userUnitId,
        totalStrength: actualCount,
        reportedStrength: suggestedQuota,
        notes: unitReport.notes || '',
      });
      message.success(`Đã cập nhật quân số theo thực tế (${suggestedQuota}/${actualCount})`);
      refresh();
    } catch (err: any) {
      message.error('Không thể cập nhật quân số');
    } finally { setReportLoading(false); }
  };

  const handleExportExcel = () => {
    const wb = utils.book_new();
    
    // Prepare headers
    const dateHeaders = periodDays.map(d => dayjs(d).format('DD/MM'));
    const headers = ['Quân nhân', 'Cấp bậc', ...dateHeaders];
    
    // Prepare data
    const data = soldiers.map(s => {
      const row: any = {
        'Quân nhân': s.fullName,
        'Cấp bậc': s.rank?.name || '',
      };
      periodDays.forEach(d => {
        const isAssigned = assignmentMatrix.get(s.id)?.get(d);
        row[dayjs(d).format('DD/MM')] = isAssigned ? 'T' : 'N';
      });
      return row;
    });

    // Add a summary row for quota/counts
    const summaryRow: any = {
      'Quân nhân': 'Tổng số người trực',
      'Cấp bậc': '',
    };
    periodDays.forEach(d => {
      summaryRow[dayjs(d).format('DD/MM')] = `${(assignmentsByDate.get(d) || []).length} / ${dailyQuota || '?'}`;
    });
    
    const exportData = [...data, summaryRow];

    const ws = utils.json_to_sheet(exportData, { header: headers });
    
    // Set column widths
    const wscols = [
      { wch: 25 }, // Quân nhân
      { wch: 15 }, // Cấp bậc
      ...periodDays.map(() => ({ wch: 8 })) // Dates
    ];
    ws['!cols'] = wscols;

    utils.book_append_sheet(wb, ws, 'Lịch trực chi tiết');
    writeFile(wb, `Lich_truc_chi_tiet_${dayjs().format('YYYYMMDD_HHmmss')}.xlsx`);
  };

  if (onlyQuickAssign) {
    return (
      <Card
        size="small"
        title="Phân công trực theo ngày"
        style={{ marginBottom: 16 }}
        extra={
          isAdminView ? (
            <Tag color="blue">Chế độ ADMIN — có thể cố định quân nhân trực</Tag>
          ) : null
        }
      >
        <Form 
          layout="inline" 
          onFinish={async (values) => {
            const { date, soldierId } = values;
            if (!date || !soldierId) return;
            try {
              await dutyPeriodsApi.createAssignment(dutyPeriodId, {
                unitId: userUnitId,
                soldierId,
                date: date.format('YYYY-MM-DD')
              });
              message.success('Đã thêm phân công');
              refresh();
            } catch (err: any) {
              message.error(err?.response?.data?.message || 'Thất bại');
            }
          }}
        >
          <Form.Item name="date" label="Ngày trực" rules={[{ required: true, message: 'Chọn ngày' }]}>
            <DatePicker 
              format="DD/MM/YYYY" 
              style={{ width: 140 }}
              disabledDate={(current) => {
                if (!period) return false;
                return current < dayjs(period.startDate).startOf('day') || current > dayjs(period.endDate).endOf('day');
              }}
            />
          </Form.Item>
          <Form.Item name="soldierId" label="Quân nhân" rules={[{ required: true, message: 'Chọn quân nhân' }]}>
            <Select 
              showSearch 
              style={{ width: 220 }} 
              placeholder="Chọn quân nhân..."
              optionFilterProp="label"
            >
              {soldiers.map(s => (
                <Select.Option key={s.id} value={s.id} label={s.fullName}>
                  {s.fullName} ({s.rank?.name})
                </Select.Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item>
            <Button type="primary" htmlType="submit" icon={<PlusOutlined />}>Thêm nhanh</Button>
          </Form.Item>
        </Form>
        
        <div style={{ marginTop: 12 }}>
          <Space wrap>
            {assignments.map(a => (
              <Tag 
                key={a.id} 
                closable
                onClose={(e) => { e.preventDefault(); handleToggleAssignment(a.soldierId, dayjs(a.date).format('YYYY-MM-DD')); }}
                style={{ marginBottom: 4 }}
                color="blue"
              >
                {dayjs(a.date).format('DD/MM')}: {a.soldier?.fullName}
              </Tag>
            ))}
          </Space>
        </div>
      </Card>
    );
  }

  return (
    <>
      {mySchedules.length > 0 && (
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
          message={
            <span>
              <strong>Lịch trực đơn vị:</strong>{' '}
              {generalSchedule && (
                <Tag color="purple">
                  % Trực chung: {generalSchedule.dutyPercentage}%
                </Tag>
              )}
              {dailySchedules.length > 0 && (
                <>
                  <Divider type="vertical" />
                  <strong>Các ngày đặc biệt:</strong>
                  {dailySchedules.map(s => (
                    <Tag key={s.id} color="orange" style={{ marginLeft: 4 }}>
                      {dayjs(s.date).format('DD/MM')}
                      {s.commanderName ? ` — ${s.commanderName}` : ''}
                      {s.dutyPercentage != null ? ` (${s.dutyPercentage}%)` : ''}
                    </Tag>
                  ))}
                </>
              )}
            </span>
          }
        />
      )}

      {unitReport && (
        <Card style={{ marginBottom: 16 }}>
          <Row gutter={16} align="middle">
            <Col xs={24} md={8}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <Statistic
                  title="Quân số trực / Tổng"
                  value={unitReport.reportedStrength}
                  suffix={`/ ${unitReport.totalStrength}`}
                  prefix={<UserOutlined />}
                />
                {!isAdminView && unitReport.status !== 'APPROVED' && (
                  <Space direction="vertical" align="end" size={0}>
                    <Button 
                      size="small" 
                      icon={<EditOutlined />} 
                      onClick={openReportModal}
                      type="link"
                      style={{ padding: '0 4px' }}
                    >
                      Sửa thủ công
                    </Button>
                    <Tooltip title={`Cập nhật Tổng quân số thành ${soldiers.length} và Định mức trực thành ${Math.ceil(soldiers.length / 2)} (50%)`}>
                      <Button
                        size="small"
                        icon={<SyncOutlined spin={reportLoading} />}
                        onClick={syncWithActualStrength}
                        type="link"
                        style={{ padding: '0 4px', fontSize: 11 }}
                        disabled={reportLoading}
                      >
                        Lấy quân số thực tế
                      </Button>
                    </Tooltip>
                  </Space>
                )}
              </div>
              <div style={{ fontSize: 12, color: '#888', marginTop: 4 }}>
                Quân số thực tế: <Text strong color="blue">{soldiers.length}</Text> người
              </div>
            </Col>
            <Col xs={24} md={16}>
              <Text type="secondary" style={{ display: 'block', marginBottom: 4 }}>% Quân số trực</Text>
              <Progress
                percent={Number(unitReport.dutyPercentage)}
                status={Number(unitReport.dutyPercentage) >= 50 ? 'normal' : 'exception'}
                strokeColor={unitReport.status === 'APPROVED' ? '#722ed1' : undefined}
              />
              <Text type="secondary" style={{ fontSize: 12 }}>
                Định mức mỗi ngày: {dailyQuota} người
              </Text>
              {unitReport.status === 'APPROVED' && <Tag color="purple" style={{ marginLeft: 8 }}>Đã phê duyệt</Tag>}
            </Col>
          </Row>
        </Card>
      )}

      {!unitReport && (
        <Alert type="warning" showIcon style={{ marginBottom: 16 }}
          message="Đơn vị cần nộp báo cáo quân số trực trước khi phân công quân nhân." />
      )}

      {/* Hidden because it is moved to a separate Tab in DutySchedulePage */}
      {/* 
      <Card
        size="small"
        ... (logic moved above)
      </Card> 
      */}

      <Card
        title={
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
            <Space>
              <FileTextOutlined />
              <span>Bảng phân công chi tiết</span>
            </Space>

            <Space>
              <Button 
                icon={<ExportOutlined />} 
                onClick={handleExportExcel}
                style={{ backgroundColor: '#1d6f42', color: '#fff', borderColor: '#1d6f42' }}
              >
                Xuất Excel
              </Button>

              {!isAdminView && unitReport?.status !== 'APPROVED' && (
                <Button 
                  type="primary" 
                  icon={<UserAddOutlined />} 
                  onClick={() => openDailyAssign(periodDays[0])}
                >
                  Sửa phân công
                </Button>
              )}
              
              {unitReport && (unitReport.status === 'PENDING' || unitReport.status === 'SUBMITTED') && !isAdminView && (
                <Popconfirm
                  title="Chốt và gửi lịch lên cấp trên xét duyệt?"
                  description="Sau khi gửi, bạn cần cấp trên phê duyệt mới có thể in báo cáo chính thức."
                  onConfirm={async () => {
                    try {
                      await dutyPeriodsApi.updateReport(unitReport.id!, {
                          unitId: userUnitId,
                          reportedStrength: unitReport.reportedStrength,
                          totalStrength: unitReport.totalStrength,
                          notes: unitReport.notes || '',
                      });
                      message.success('Đã chốt và gửi lịch lên cấp trên xét duyệt');
                      refresh();
                    } catch (err: any) {
                      message.error(err?.response?.data?.message || 'Gửi thất bại');
                    }
                  }}
                >
                  <Button type="primary" icon={<SendOutlined />} color="cyan" variant="solid">
                    Chốt & Gửi lên ADMIN
                  </Button>
                </Popconfirm>
              )}
              {unitReport && unitReport.status === 'SUBMITTED' && isAdminView && (
                <Popconfirm
                  title="Xác nhận phê duyệt lịch trực này?"
                  onConfirm={async () => {
                    try {
                      await dutyPeriodsApi.approveReport(unitReport.id!);
                      message.success('Đã phê duyệt lịch trực đơn vị');
                      refresh();
                    } catch (err: any) {
                      message.error(err?.response?.data?.message || 'Phê duyệt thất bại');
                    }
                  }}
                >
                  <Button type="primary" color="purple" variant="solid" icon={<CheckCircleOutlined />}>
                    Phê duyệt lịch trực
                  </Button>
                </Popconfirm>
              )}
              {unitReport?.status === 'APPROVED' && (
                <Tag color="purple" icon={<CheckCircleOutlined />} style={{ fontSize: 14, padding: '4px 12px' }}>Đã phê duyệt</Tag>
              )}
            </Space>
          </div>
        }
        style={{ marginTop: 16 }}
      >
        <Table
          rowKey="id"
          size="small"
          pagination={false}
          dataSource={soldiers}
          scroll={{ x: 'max-content' }}
          bordered
          columns={[
            {
              title: 'Quân nhân',
              key: 'name',
              fixed: 'left',
              width: 180,
              render: (_: any, rec: Soldier) => (
                <Space direction="vertical" size={0}>
                  <Text strong>{rec.fullName}</Text>
                  {rec.rank && <Text type="secondary" style={{ fontSize: 12 }}>{rec.rank.name}</Text>}
                </Space>
              ),
            },
            ...periodDays.map(d => {
              const daily = dailyScheduleMap.get(d);
              return {
                title: (
                  <div style={{ textAlign: 'center' }}>
                    <div style={{ fontWeight: 600 }}>{dayjs(d).format('DD/MM')}</div>
                    <div style={{ fontSize: 11, fontWeight: 'normal', color: '#888' }}>
                      {(assignmentsByDate.get(d) || []).length} / {dailyQuota || '?'}
                    </div>
                    {daily?.commanderName || daily?.commander?.fullName ? (
                      <Tooltip title={`Chỉ huy: ${daily.commander?.fullName || daily.commanderName}${daily.notes ? ` - ${daily.notes}` : ''}`}>
                        <div style={{ fontSize: 10, color: '#faad14', marginTop: 2, cursor: 'help' }}>
                          <TeamOutlined /> {daily.commander?.fullName || daily.commanderName}
                        </div>
                      </Tooltip>
                    ) : (
                      !isAdminView && (
                        <Button 
                          type="text" 
                          size="small" 
                          icon={<TeamOutlined style={{ fontSize: 10, color: '#ccc' }} />} 
                          style={{ height: 16, padding: 0 }}
                          onClick={() => openCommanderModal(d)}
                        />
                      )
                    )}
                    {!isAdminView && (daily?.commanderName || daily?.commander?.fullName) && (
                      <Button 
                        type="text" 
                        size="small" 
                        icon={<EditOutlined style={{ fontSize: 9 }} />} 
                        style={{ height: 14, padding: 0 }}
                        onClick={() => openCommanderModal(d)}
                      />
                    )}
                  </div>
                ),
                key: d,
                align: 'center' as const,
                width: 80,
                render: (_: any, rec: Soldier) => {
                  const isAssigned = assignmentMatrix.get(rec.id)?.get(d);
                  const isToggling = toggling === `${rec.id}_${d}`;
                  const canEdit = !isAdminView && unitReport?.status !== 'APPROVED';

                  return (
                    <div 
                      style={{ 
                        cursor: canEdit ? 'pointer' : 'default',
                        display: 'flex',
                        justifyContent: 'center',
                        alignItems: 'center',
                        height: '100%',
                        opacity: isToggling ? 0.5 : 1
                      }}
                      onClick={() => handleToggleAssignment(rec.id, d)}
                    >
                      {isAssigned ? (
                        <Tag color="blue" style={{ margin: 0, width: 28, height: 28, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>T</Tag>
                      ) : (
                        <Text type="secondary" style={{ width: 28, height: 28, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>N</Text>
                      )}
                    </div>
                  );
                }
              };
            })
          ]}
        />
      </Card>

      <Modal
        open={assignModal}
        title="Phân công trực toàn đợt"
        onCancel={() => setAssignModal(false)}
        destroyOnClose={true}
        width="90%"
        style={{ maxWidth: 1200 }}
        footer={[
          <Button key="cancel" onClick={() => setAssignModal(false)}>Hủy</Button>,
          <Button key="save" type="primary" loading={submitting} onClick={handleSaveDraft}>Lưu phân công</Button>,
        ]}
      >
        <div style={{ marginBottom: 12 }}>
          <Text type="secondary">Bấm vào nút T/N để chuyển đổi trạng thái Trực/Nghỉ của quân nhân. Có thể cuộn ngang để xem tất cả các ngày. Nhớ bấm "Lưu phân công" khi hoàn tất.</Text>
        </div>
        <Table
          rowKey="id"
          size="small"
          pagination={{ pageSize: 10 }}
          dataSource={soldiers}
          scroll={{ x: 'max-content' }}
          bordered
          columns={[
            {
              title: 'Quân nhân',
              key: 'name',
              fixed: 'left',
              width: 180,
              render: (_: any, rec: Soldier) => (
                <Space direction="vertical" size={0}>
                  <Text strong>{rec.fullName}</Text>
                  {rec.rank && <Text type="secondary" style={{ fontSize: 12 }}>{rec.rank.name}</Text>}
                </Space>
              ),
            },
            {
              title: 'Số ngày',
              dataIndex: 'assignedDutyDays',
              key: 'days',
              fixed: 'left',
              width: 80,
              align: 'center',
              render: (d: number) => <Tag color={d > 0 ? 'blue' : 'default'}>{d}</Tag>,
            },
            ...periodDays.map(d => ({
              title: (
                <div style={{ textAlign: 'center' }}>
                  <div style={{ fontWeight: 600 }}>{dayjs(d).format('DD/MM')}</div>
                  <div style={{ fontSize: 11, fontWeight: 'normal', color: '#888' }}>
                    {Object.values(draftMatrix).filter(s => s[d]).length} / {dailyQuota || '?'}
                  </div>
                </div>
              ),
              key: d,
              align: 'center' as const,
              width: 80,
              render: (_: any, rec: Soldier) => {
                const isAssigned = draftMatrix[rec.id]?.[d] || false;

                return (
                  <Button
                    size="small"
                    type={isAssigned ? 'primary' : 'default'}
                    style={{
                      width: 32,
                      height: 32,
                      padding: 0,
                      background: isAssigned ? '#1677ff' : '#f5f5f5',
                      borderColor: isAssigned ? '#1677ff' : '#d9d9d9',
                      color: isAssigned ? '#fff' : '#888',
                      fontWeight: isAssigned ? 'bold' : 'normal',
                    }}
                    onClick={() => handleToggleDraft(rec.id, d)}
                  >
                    {isAssigned ? 'T' : 'N'}
                  </Button>
                );
              }
            }))
          ]}
          style={{ marginBottom: 16 }}
        />
      </Modal>

      <Modal
        open={commanderModal}
        title={`Phân công chỉ huy/đặc biệt — ${selectedDate ? dayjs(selectedDate).format('DD/MM/YYYY') : ''}`}
        onCancel={() => setCommanderModal(false)}
        destroyOnClose={true}
        footer={[
          <Button key="cancel" onClick={() => setCommanderModal(false)}>Hủy</Button>,
          <Button key="ok" type="primary" loading={commanderLoading} onClick={handleSaveCommander}>Lưu thay đổi</Button>,
        ]}
      >
        <Form form={commanderForm} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item name="commanderId" label="Chọn quân nhân trực chỉ huy/đặc biệt">
            <Select 
              allowClear 
              showSearch 
              placeholder="Chọn quân nhân..." 
              optionFilterProp="label"
            >
              {soldiers.map(s => (
                <Select.Option key={s.id} value={s.id} label={`${s.fullName} (${s.rank?.name || ''})`}>
                  {s.fullName} <Text type="secondary" style={{ fontSize: 12 }}>({s.rank?.name || ''})</Text>
                </Select.Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item name="notes" label="Ghi chú / Lý do (VD: Trực chỉ huy)">
            <Input.TextArea rows={2} placeholder="Nhập lý do..." />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        open={reportModal}
        title="Sửa báo cáo quân số trực"
        onCancel={() => setReportModal(false)}
        destroyOnClose={true}
        footer={[
          <Button key="cancel" onClick={() => setReportModal(false)}>Hủy</Button>,
          <Button key="ok" type="primary" loading={reportLoading} onClick={handleSaveReport}>Lưu thay đổi</Button>,
        ]}
      >
        <Form form={reportForm} layout="vertical" style={{ marginTop: 16 }}>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="reportedStrength" label="Quân số trực (Định mức)" rules={[{ required: true, message: 'Vui lòng nhập' }]}>
                <Input type="number" min={0} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="totalStrength" label="Tổng quân số đơn vị" rules={[{ required: true, message: 'Vui lòng nhập' }]}>
                <Input 
                  type="number" 
                  min={0} 
                  suffix={
                    <Button 
                      size="small" 
                      type="text" 
                      icon={<SyncOutlined />} 
                      onClick={() => {
                        const actual = soldiers.length;
                        reportForm.setFieldsValue({ 
                          totalStrength: actual,
                          reportedStrength: Math.ceil(actual / 2)
                        });
                      }}
                    >
                      Hệ thống ({soldiers.length})
                    </Button>
                  } 
                />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item name="notes" label="Ghi chú">
            <Input.TextArea rows={2} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        open={dailyModal}
        title={`Phân công trực ngày ${selectedDate ? dayjs(selectedDate).format('DD/MM/YYYY') : ''}`}
        onCancel={() => setDailyModal(false)}
        destroyOnClose={true}
        footer={[
          <Button key="cancel" onClick={() => setDailyModal(false)}>Hủy</Button>,
          <Button key="ok" type="primary" loading={submitting} onClick={handleSaveDaily}>Lưu thay đổi</Button>,
        ]}
      >
        <Form form={dailyForm} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item 
            name="soldierIds" 
            label="Chọn quân nhân trực" 
            rules={[{ required: true, message: 'Vui lòng chọn ít nhất 1 người' }]}
            extra={`Định mức ngày: ${dailyQuota} người. Đã chọn: ${Form.useWatch('soldierIds', dailyForm)?.length || 0} người.`}
          >
            <Select 
              mode="multiple" 
              placeholder="Chọn quân nhân..." 
              style={{ width: '100%' }}
              optionFilterProp="label"
            >
              {soldiers.map(s => (
                <Select.Option key={s.id} value={s.id} label={`${s.fullName} (${s.rank?.name || ''})`}>
                  {s.fullName} <Text type="secondary" style={{ fontSize: 12 }}>({s.rank?.name || ''})</Text>
                </Select.Option>
              ))}
            </Select>
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
};

export default UserDutyScheduleView;
