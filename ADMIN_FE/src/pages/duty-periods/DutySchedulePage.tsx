import React from 'react';
import { Alert, Button, Space, Tag, Typography, Tabs, Select } from 'antd';
import { ArrowLeftOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { useQuery } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { dutyPeriodsApi } from '@/api/duty-periods.api';
import { unitsApi } from '@/api/units.api';
import { useAuthStore } from '@/stores/auth.store';
import type { DutyPeriod, DutyPeriodStatus, Unit } from '@/types';
import AdminUnitScheduleView from './AdminUnitScheduleView';
import UserDutyScheduleView from './UserDutyScheduleView';

const { Title } = Typography;

const STATUS_COLOR: Record<DutyPeriodStatus, string> = {
  UPCOMING: 'blue',
  ACTIVE: 'green',
  COMPLETED: 'default',
  CANCELLED: 'red',
};

const DutySchedulePage: React.FC = () => {
  const { id: dutyPeriodId } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const user = useAuthStore(s => s.user);
  const roles: string[] = user?.roles ?? [];
  const isAdmin = roles.includes('SUPER_ADMIN') || roles.includes('SUPERADMIN') || roles.includes('ADMIN');
  const [viewUnitId, setViewUnitId] = React.useState<string | undefined>(user?.unitId || undefined);

  const { data: unitsData } = useQuery({
    queryKey: ['units', 'accessible'],
    queryFn: () => unitsApi.findAll(),
    enabled: !isAdmin && !!user?.unitId,
  });
  const accessibleUnits: Unit[] = unitsData?.data ?? [];

  React.useEffect(() => {
    if (!isAdmin && user?.unitId && !viewUnitId) {
      setViewUnitId(user.unitId || undefined);
    }
  }, [user?.unitId, isAdmin, viewUnitId]);

  const { data: periodData } = useQuery({
    queryKey: ['duty-period', dutyPeriodId],
    queryFn: () => dutyPeriodsApi.findOne(dutyPeriodId!),
    enabled: !!dutyPeriodId,
  });
  const period: DutyPeriod | undefined = periodData?.data;

  return (
    <div>
      <Space style={{ marginBottom: 16 }} wrap>
        <Button
          icon={<ArrowLeftOutlined />}
          onClick={() => navigate(`/duty-periods/${dutyPeriodId}/reports`)}
        >
          Quay lại
        </Button>
        <Title level={4} style={{ margin: 0 }}>
          Phân công trực
          {period && (
            <Tag
              color={STATUS_COLOR[period.status]}
              style={{ marginLeft: 10, fontWeight: 400, fontSize: 13 }}
            >
              {period.name}
            </Tag>
          )}
        </Title>
        {!isAdmin && accessibleUnits.length > 1 && (
          <Select
            style={{ width: 250 }}
            value={viewUnitId}
            onChange={setViewUnitId}
            placeholder="Chọn đơn vị xem lịch..."
            optionFilterProp="label"
            showSearch
          >
            {accessibleUnits.map(u => (
              <Select.Option key={u.id} value={u.id} label={u.name}>
                {u.name} {u.id === user?.unitId ? '(Đơn vị của bạn)' : ''}
              </Select.Option>
            ))}
          </Select>
        )}
      </Space>

      {period && (
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
          message={
            <span>
              Thời gian đợt trực:{' '}
              <strong>
                {dayjs(period.startDate).format('DD/MM/YYYY')} → {dayjs(period.endDate).format('DD/MM/YYYY')}
              </strong>
              {period.description && ` — ${period.description}`}
            </span>
          }
        />
      )}

      {isAdmin ? (
        // ADMIN/SUPER_ADMIN: phân công đơn vị theo ngày + % quân số
        <AdminUnitScheduleView dutyPeriodId={dutyPeriodId!} period={period} />
      ) : (
        // USER: phân công quân nhân cho đơn vị mình (có xem lịch ADMIN phân)
        !user?.unitId ? (
          <Alert type="error" showIcon message="Tài khoản của bạn chưa được gán đơn vị." />
        ) : (
          <UserDutyScheduleView
            dutyPeriodId={dutyPeriodId!}
            period={period}
            userUnitId={viewUnitId || user.unitId}
          />
        )
      )}
    </div>
  );
};

export default DutySchedulePage;
