import React from 'react';
import { Button, Modal, Form, Input, Select, Table, Tag, Spin, message, Divider } from 'antd';
import { PlusOutlined, CloseOutlined, CheckCircleOutlined, ExclamationCircleOutlined } from '@ant-design/icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/services/api';

const { Option } = Select;

interface RecallDto {
  id: string;
  batchId: string;
  reason: string;
  initiatedByUserId: string;
  affectedCount: number;
  status: 'Active' | 'Resolved';
  initiatedAt: string;
  resolvedAt?: string;
}

export const RecallManagementModal: React.FC<{ visible: boolean; onClose: () => void }> = ({ visible, onClose }) => {
  const queryClient = useQueryClient();
  const [selectedBatch, setSelectedBatch] = React.useState<RecallDto | null>(null);
  const [reason, setReason] = React.useState<string>('');

  const recallsQuery = useQuery<RecallDto[]>({
    queryKey: ['recalls'],
    queryFn: () => api.get('/api/app/recall/active').then(res => res.data),
  });
  const recalls = recallsQuery.data ?? [];
  const isLoading = recallsQuery.isLoading;

  const createRecall = useMutation({
    mutationFn: (data: { batchId: string; reason: string }) => api.post('/api/app/recall/create', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recalls'] });
      message.success('Geri çağırma oluşturuldu');
      setSelectedBatch(null);
      setReason('');
    },
    onError: (err: any) => message.error('Oluşturma hatası: ' + err.message),
  });

  const resolveRecall = useMutation({
    mutationFn: (id: string) => api.post(`/api/app/recall/${id}/resolve`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recalls'] });
      message.success('Geri çağırma çözüldü');
    },
    onError: (err: any) => message.error('Çözüm hatası: ' + err.message),
  });

  const handleCreateRecall = () => {
    if (!selectedBatch || !reason.trim()) return;
    createRecall.mutate({ batchId: selectedBatch.batchId, reason });
  };

  const handleResolve = (id: string) => {
    if (window.confirm('Bu geri çağırma çözülecek. Devam etmek istediğinize emin misiniz?')) {
      resolveRecall.mutate(id);
    }
  };

  const statusTags: Record<RecallDto['status'], { color: string; text: string }> = {
    Active: { color: 'orange', text: 'Aktif' },
    Resolved: { color: 'green', text: 'Çözüldü' },
  };

  return (
    <Modal title="Geri Çağırma Yönetimi" visible={visible} onCancel={onClose} footer={[
      <Button key="cancel" onClick={onClose}>Kapat</Button>,
    ]}>
      <Form layout="vertical" style={{ maxHeight: 600, overflowY: 'auto' }}>
        <Form.Item label="Parti Seçimi">
          <Select
            value={selectedBatch?.batchId ?? ''}
            onChange={(value) => {
              const batch = recalls.find((r: RecallDto) => r.batchId === value);
              setSelectedBatch(batch ?? null);
            }}
            placeholder="Parti seçin"
            disabled={isLoading}
          >
            {recalls.map((b: RecallDto) => (
              <Option key={b.batchId} value={b.batchId}>
                {b.batchId} ({b.reason})
              </Option>
            ))}
          </Select>
          {selectedBatch && (
            <div style={{ marginTop: 8, fontSize: 14 }}>
              <p><strong>Parti No:</strong> {selectedBatch.batchId}</p>
              <p><strong>Neden:</strong> {selectedBatch.reason}</p>
              <p><strong>Başlangıç:</strong> {selectedBatch.initiatedAt}</p>
            </div>
          )}
        </Form.Item>

        <Form.Item label="Geri Çağırma Nedeni">
          <Input.TextArea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={4}
            placeholder="Geri çağırma nedenini girin"
            disabled={!selectedBatch}
          />
        </Form.Item>

        <Form.Item>
          <Button type="primary" onClick={handleCreateRecall} loading={createRecall.isPending} disabled={!selectedBatch || !reason.trim()}>
            Geri Çağırma Oluştur
          </Button>
        </Form.Item>

        <Divider />
        <Form.Item label="Aktif Geri Çağırmalar">
          <Spin spinning={isLoading}>
            <Table
              dataSource={recalls}
              rowKey="id"
              columns={[
                { title: 'ID', dataIndex: 'id', width: 100 },
                { title: 'Parti', dataIndex: 'batchId', width: 120 },
                { title: 'Neden', dataIndex: 'reason', width: 200 },
                { title: 'Etkilenen', dataIndex: 'affectedCount', width: 100 },
                { title: 'Başlatan', dataIndex: 'initiatedByUserId', width: 120 },
                { title: 'Başlangıç', dataIndex: 'initiatedAt', width: 140 },
                { title: 'Durum', dataIndex: 'status', width: 100, render: (text: RecallDto['status']) => <Tag color={statusTags[text].color}>{statusTags[text].text}</Tag> },
                { title: 'Eylemler', width: 100, render: (_, record: RecallDto) => {
                    if (record.status === 'Active') {
                      return (
                        <Button type="link" size="small" onClick={() => handleResolve(record.id)}>
                          Çözümle
                        </Button>
                      );
                    }
                    return <Button disabled size="small">Çözüldü</Button>;
                  }
                }
              ]}
              pagination={{ pageSize: 20 }}
            />
          </Spin>
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default RecallManagementModal;
