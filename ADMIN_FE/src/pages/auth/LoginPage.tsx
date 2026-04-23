import React from 'react';
import { Card, Form, Input, Button, Typography, App } from 'antd';
import { UserOutlined, LockOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { authApi } from '@/api/auth.api';
import { useAuthStore } from '@/stores/auth.store';
import type { ProfileUser } from '@/types';

const { Title, Text } = Typography;

interface LoginForm {
  email: string;
  password: string;
}

const LoginPage: React.FC = () => {
  const [form] = Form.useForm<LoginForm>();
  const [loading, setLoading] = React.useState(false);
  const navigate = useNavigate();
  const { setAuth } = useAuthStore();
  const { message: msg } = App.useApp();
  const qc = useQueryClient();

  React.useEffect(() => {
    qc.clear();
  }, [qc]);

  const handleSubmit = async (values: LoginForm) => {
    setLoading(true);
    try {
      const loginRes = await authApi.login(values);
      const accessToken = loginRes.data.accessToken;

      // Fetch full profile
      const tempStore = useAuthStore.getState();
      tempStore.setAuth(accessToken, {} as ProfileUser);
      const profileRes = await authApi.getProfile();
      setAuth(accessToken, profileRes.data);

      navigate('/dashboard', { replace: true });
    } catch (err: unknown) {
      const error = err as { response?: { data?: { message?: string } } };
      msg.error(error.response?.data?.message || 'Sai email hoặc mật khẩu');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card
      style={{
        width: 420,
        borderRadius: 12,
        boxShadow: '0 20px 60px rgba(0,0,0,.35)',
      }}
      bodyStyle={{ padding: '40px 40px 32px' }}
    >
      <div style={{ textAlign: 'center', marginBottom: 32 }}>
        <Title level={3} style={{ color: '#1a3a6b', margin: 0 }}>
          QUẢN LÝ TÌNH TRẠNG KỸ THUẬT
        </Title>
        <Text type="secondary">Vui lòng đăng nhập để tiếp tục</Text>
      </div>

      <Form form={form} layout="vertical" onFinish={handleSubmit} size="large">
        <Form.Item
          name="email"
          rules={[
            { required: true, message: 'Vui lòng nhập email' },
            { type: 'email', message: 'Email không hợp lệ' },
          ]}
        >
          <Input prefix={<UserOutlined />} placeholder="Email" autoComplete="email" />
        </Form.Item>

        <Form.Item
          name="password"
          rules={[{ required: true, message: 'Vui lòng nhập mật khẩu' }]}
        >
          <Input.Password
            prefix={<LockOutlined />}
            placeholder="Mật khẩu"
            autoComplete="current-password"
          />
        </Form.Item>

        <Form.Item style={{ marginBottom: 0 }}>
          <Button type="primary" htmlType="submit" block loading={loading}
            style={{ height: 44 }}>
            Đăng nhập
          </Button>
        </Form.Item>
      </Form>
    </Card>
  );
};

export default LoginPage;
