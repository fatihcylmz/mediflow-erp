import React from 'react';
import type { ColdChainAlertDto } from '@/types/cold-chain-alert';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/services/api';
import { Button, Table, Tag, Spin, message, Divider, Space, Popconfirm } from 'antd';
import { PlusOutlined, CloseOutlined, CheckCircleOutlined, ExclamationCircleOutlined } from '@ant-design/icons';

export const ColdChainAlertList: React.FC<{ shipmentId: string }> = ({ shipmentId }) => {
  const queryClient = useQueryClient();
  const [resolvingAlertId, setResolvingAlertId] = React.useState<string | null>(null);
  const [resolutionNote, setResolutionNote] = React.useState<string>('');

  const { data: alerts = [], isLoading } = useQuery({
    queryKey: ['cold-chain-alerts', shipmentId],
    queryFn: () => api.get(`/api/app/shipment/${shipmentId}/cold-chain-alerts`).then(res => res.data),
  });

  const resolveAlert = useMutation({
    mutationFn: (data: { id: string; note: string }) => api.post(`/api/app/cold-chain-alert/${data.id}/resolve`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cold-chain-alerts', shipmentId] });
      message.success('Alarm çözüldü');
      setResolvingAlertId(null);
      setResolutionNote('');
    },
    onError: (err: any) => message.error('Çözüm hatası: ' + err.message),
  });

  const handleResolve = (alert: ColdChainAlertDto) => {
    setResolvingAlertId(alert.id);
    setResolutionNote('');
  };

  const statusTags: Record<ColdChainAlertDto['severity'], { color: string; text: string }> = {
    Warning: { color: 'orange', text: 'Uyarı' },
    Critical: { color: 'red', text: 'Kritik' },
  };

  const hasUnresolved = alerts.some((a: ColdChainAlertDto) => !a.isResolved);

  return (
    <div style={{ padding: 16 }}>
      <Spin spinning={isLoading}>
        <Table
          dataSource={alerts}
          rowKey="id"
          columns={[
            { title: 'ID', dataIndex: 'id', width: 100 },
            { title: 'Kayıt Zamanı', dataIndex: 'recordedAt', width: 140 },
            { title: 'Sıcaklık', dataIndex: 'recordedTemp', width: 100, render: (temp) => `${temp}°C` },
            { title: 'Şiddet', dataIndex: 'severity', width: 100, render: (text: ColdChainAlertDto['severity']) => <Tag color={statusTags[text].color}>{statusTags[text].text}</Tag> },
            { title: 'Durum', dataIndex: 'isResolved', width: 100, render: (resolved) => <Tag color={resolved ? 'green' : 'orange'}>{resolved ? 'Çözüldü' : 'Aktif'}</Tag> },
            { title: 'Eylemler', width: 120, render: (_, record: ColdChainAlertDto) => {
                if (!record.isResolved) {
                  return (
                    <Space size="middle">
                      <Button type="link" size="small" onClick={() => handleResolve(record)} disabled={resolvingAlertId === record.id}>
                        {resolvingAlertId === record.id ? 'Çözülüyor...' : 'Çözümle'}
                      </Button>
                      <Popconfirm title="Bu alarmı çözmek istediğinize emin misiniz?" onConfirm={() => {
                        handleResolve(record);
                      }}>
                        <Button danger size="small" icon={<ExclamationCircleOutlined />}>
                          Devam
                        </Button>
                      </Popconfirm>
                    </Space>
                  );
                }
                return <Button disabled size="small">Çözüldü</Button>;
              }
            }
          ]}
          pagination={{ pageSize: 20 }}
        />
      </Spin>
    </div>
  );
};

export default ColdChainAlertList;