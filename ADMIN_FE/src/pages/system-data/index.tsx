import React from 'react';
import { App, Button, Card, Space, Typography, Upload } from 'antd';
import {
  CloudDownloadOutlined,
  DatabaseOutlined,
  UploadOutlined,
} from '@ant-design/icons';
import { systemDataApi } from '@/api/system-data.api';

const { Title, Text } = Typography;

const SystemDataPage: React.FC = () => {
  const { message } = App.useApp();
  const [loadingExport, setLoadingExport] = React.useState(false);
  const [loadingBackup, setLoadingBackup] = React.useState(false);
  const [loadingImport, setLoadingImport] = React.useState(false);

  const handleExport = async () => {
    try {
      setLoadingExport(true);
      const response = await systemDataApi.exportJson();
      const blob = new Blob([response.data], { type: 'application/json' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `system-export-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      message.success('Đã export dữ liệu');
    } catch {
      message.error('Export dữ liệu thất bại');
    } finally {
      setLoadingExport(false);
    }
  };

  const handleBackup = async () => {
    try {
      setLoadingBackup(true);
      const response = await systemDataApi.backup();
      const fileName = response.data?.fileName;
      message.success(fileName ? `Đã backup: ${fileName}` : 'Đã backup dữ liệu');
    } catch {
      message.error('Backup dữ liệu thất bại');
    } finally {
      setLoadingBackup(false);
    }
  };

  return (
    <div>
      <Title level={4} style={{ marginBottom: 16 }}>Sao lưu và đồng bộ dữ liệu</Title>

      <Card>
        <Space direction="vertical" size={14} style={{ width: '100%' }}>
          <Text type="secondary">
            Export để tải dữ liệu hệ thống ra file JSON. Backup để lưu bản sao trong máy chủ.
            Import sẽ nạp dữ liệu từ file JSON vào hệ thống theo cơ chế cập nhật/ghi đè theo mã định danh.
          </Text>

          <Space wrap>
            <Button
              type="primary"
              icon={<CloudDownloadOutlined />}
              loading={loadingExport}
              onClick={handleExport}
            >
              Export dữ liệu (JSON)
            </Button>

            <Button
              icon={<DatabaseOutlined />}
              loading={loadingBackup}
              onClick={handleBackup}
            >
              Backup vào máy chủ
            </Button>

            <Upload
              accept=".json"
              showUploadList={false}
              beforeUpload={async (file) => {
                try {
                  setLoadingImport(true);
                  await systemDataApi.importJson(file);
                  message.success('Import dữ liệu thành công');
                } catch {
                  message.error('Import dữ liệu thất bại');
                } finally {
                  setLoadingImport(false);
                }
                return false;
              }}
            >
              <Button icon={<UploadOutlined />} loading={loadingImport}>
                Import từ JSON
              </Button>
            </Upload>
          </Space>
        </Space>
      </Card>
    </div>
  );
};

export default SystemDataPage;
