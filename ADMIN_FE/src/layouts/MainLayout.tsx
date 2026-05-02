import React, { useState } from 'react';
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Layout,
  Menu,
  Avatar,
  Dropdown,
  Button,
  Typography,
  Space,
  App,
  theme,
} from 'antd';
import {
  DashboardOutlined,
  UserOutlined,
  TeamOutlined,
  SafetyOutlined,
  BankOutlined,
  CalendarOutlined,
  DatabaseOutlined,
  ApartmentOutlined,
  TagsOutlined,
  IdcardOutlined,
  LogoutOutlined,
  KeyOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  FileTextOutlined,
  ScheduleOutlined,
  AlertOutlined,
  BarChartOutlined,
} from '@ant-design/icons';
import { useAuthStore } from '@/stores/auth.store';
import { authApi } from '@/api/auth.api';
import { getUserDisplayName } from '@/utils';

const { Sider, Header, Content } = Layout;
const { Text } = Typography;

const SUPER_ADMIN = 'SUPER_ADMIN';
const ADMIN = 'ADMIN';

const MainLayout: React.FC = () => {
  const [collapsed, setCollapsed] = useState(false);
  const { isAuthenticated, user, clearAuth } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();
  const { message: msg } = App.useApp();
  const { token } = theme.useToken();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  const roles: string[] = user?.roles ?? [];
  const isSuperAdmin = roles.includes(SUPER_ADMIN);
  const isAdmin = roles.includes(ADMIN) || isSuperAdmin;

  const handleLogout = async () => {
    try {
      await authApi.logout();
    } catch {
      // ignore – token may already be expired
    }
    clearAuth();
    navigate('/login', { replace: true });
    msg.success('Đã đăng xuất');
  };

  const menuItems = [
    {
      key: '/dashboard',
      icon: <DashboardOutlined />,
      label: 'Dashboard',
    },
    isAdmin && {
      key: '/users',
      icon: <UserOutlined />,
      label: 'Quản lý người dùng',
    },
    {
      key: '/soldiers',
      icon: <TeamOutlined />,
      label: 'Danh sách quân nhân',
    },
    {
      key: 'leave-management',
      icon: <FileTextOutlined />,
      label: 'Quản lý phép / tranh thủ',
      children: [
        {
          key: '/leaves/nghi-phep',
          icon: <ScheduleOutlined />,
          label: 'Quản lý nghỉ phép',
        },
        {
          key: '/leaves/tranh-thu',
          icon: <CalendarOutlined />,
          label: 'Quản lý tranh thủ tuần',
        },
        isAdmin && {
          key: '/leaves',
          icon: <FileTextOutlined />,
          label: 'Tất cả đơn nghỉ',
        },
      ].filter(Boolean),
    },
    {
      key: 'duty-management',
      icon: <AlertOutlined />,
      label: 'Quản lý đợt trực',
      children: [
        {
          key: '/duty-periods',
          icon: <AlertOutlined />,
          label: 'Đợt trực',
        },
      ],
    },
    isSuperAdmin && {
      key: '/roles',
      icon: <TeamOutlined />,
      label: 'Quản lý vai trò',
    },
    isSuperAdmin && {
      key: '/permissions',
      icon: <SafetyOutlined />,
      label: 'Quyền hạn',
    },
    {
      key: 'catalog',
      icon: <BankOutlined />,
      label: 'Danh mục',
      children: [
        isAdmin && {
          key: '/units',
          icon: <BankOutlined />,
          label: 'Cây đơn vị',
        },
        isAdmin && {
          key: '/unit-types',
          icon: <ApartmentOutlined />,
          label: 'Loại đơn vị',
        },
        isAdmin && {
          key: '/ranks',
          icon: <IdcardOutlined />,
          label: 'Cấp bậc',
        },
        isAdmin && {
          key: '/rank-groups',
          icon: <TeamOutlined />,
          label: 'Nhóm cấp bậc',
        },
        isAdmin && {
          key: '/leave-types',
          icon: <TagsOutlined />,
          label: 'Loại nghỉ',
        },
        {
          key: '/calendar',
          icon: <CalendarOutlined />,
          label: 'Lịch năm',
        },
        isAdmin && {
          key: '/system-data',
          icon: <DatabaseOutlined />,
          label: 'Backup/Import dữ liệu',
        },
      ].filter(Boolean),
    },
  ].filter(Boolean);

  const userMenuItems = [
    {
      key: 'change-password',
      icon: <KeyOutlined />,
      label: 'Đổi mật khẩu',
      onClick: () => navigate('/change-password'),
    },
    { type: 'divider' as const },
    {
      key: 'logout',
      icon: <LogoutOutlined />,
      label: 'Đăng xuất',
      danger: true,
      onClick: handleLogout,
    },
  ];

  const selectedKeys = [location.pathname];
  const openKeys = ['catalog', 'leave-management', 'duty-management'];

  const displayName = user ? getUserDisplayName(user) : '';
  const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:8080';

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider
        collapsible
        collapsed={collapsed}
        onCollapse={(value) => setCollapsed(value)}
        breakpoint="lg"
        trigger={null}
        width={240}
        collapsedWidth={80}
        style={{ background: token.colorPrimaryText ?? '#0f2546' }}
        theme="dark"
      >
        {/* Logo */}
        <div
          style={{
            height: 64,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '0 16px',
            background: 'rgba(0,0,0,0.15)',
            overflow: 'hidden',
          }}
        >
          <CalendarOutlined style={{ fontSize: 24, color: '#fff' }} />
          {!collapsed && (
            <Text
              strong
              style={{
                color: '#fff',
                marginLeft: 10,
                fontSize: 13,
                lineHeight: 1.3,
              }}
            >
              QL Phép Tranh Thủ
            </Text>
          )}
        </div>

        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={selectedKeys}
          defaultOpenKeys={openKeys}
          items={menuItems as never}
          onClick={({ key }) => navigate(key)}
          style={{ borderRight: 0 }}
        />
      </Sider>

      <Layout>
        <Header
          style={{
            background: '#fff',
            padding: '0 16px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            boxShadow: '0 1px 4px rgba(0,21,41,.08)',
          }}
        >
          <Button
            type="text"
            icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
            onClick={() => setCollapsed(!collapsed)}
            style={{ fontSize: 16 }}
          />

          <Space>
            <Dropdown menu={{ items: userMenuItems }} placement="bottomRight" trigger={['click']}>
              <Space style={{ cursor: 'pointer' }}>
                <Avatar
                  src={user?.avatarUrl ? `${apiUrl}/${user.avatarUrl}` : undefined}
                  icon={!user?.avatarUrl ? <UserOutlined /> : undefined}
                  style={{ background: '#1a3a6b' }}
                />
                <Text style={{ maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {displayName}
                </Text>
              </Space>
            </Dropdown>
          </Space>
        </Header>

        <Content
          style={{
            margin: '16px',
            minHeight: 280,
            overflow: 'auto',
          }}
        >
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  );
};

export default MainLayout;
