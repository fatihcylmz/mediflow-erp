import React from 'react';
import type { AutoReplenishmentOrderDto, AutoReplenishmentOrderItemDto } from '@/types/auto-replenishment-order';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/services/api';
import { Button, Table, Tag, Divider, Space, Modal, Popconfirm, Form, Input, Select, Spin, Alert, message } from 'antd';
import { PlusOutlined, CheckCircleOutlined, CloseOutlined, SyncOutlined, HistoryOutlined } from '@ant-design/icons';

const { Option } = Select;

const AutoReplenishmentOrderAppService = {
  getPending: () => api.get<AutoReplenishmentOrderDto[]>('/api/app/auto-replenishment/pending').then(res => res.data),
  approve: (id: string) => api.post(`/api/app/auto-replenishment/${id}/approve`).then(res => res.data),
  reject: (id: string) => api.post(`/api/app/auto-replenishment/${id}/reject`).then(res => res.data),
  convertToOrder: (id: string) => api.post(`/api/app/auto-replenishment/${id}/convert`).then(res => res.data),
  getById: (id: string) => api.get<AutoReplenishmentOrderDto>(`/api/app/auto-replenishment/${id}`).then(res => res.data),
  getItems: (orderId: string) => api.get<AutoReplenishmentOrderItemDto[]>(`/api/app/auto-replenishment/${orderId}/items`).then(res => res.data),
};

export const AutoReplenishmentOrderList: React.FC = () => {
  const queryClient = useQueryClient();
  const { data: orders = [], isLoading, error } = useQuery({
    queryKey: ['auto-replenishment-pending'],
    queryFn: () => AutoReplenishmentOrderAppService.getPending(),
  });

  const [selectedOrder, setSelectedOrder] = React.useState<AutoReplenishmentOrderDto | null>(null);
  const [actionType, setActionType] = React.useState<'approve' | 'reject' | 'convert' | null>(null);

  const handleApprove = async (orderId: string) => {
    try {
      await AutoReplenishmentOrderAppService.approve(orderId);
      await queryClient.invalidateQueries({ queryKey: ['auto-replenishment-pending'] });
      message.success('Sipariş onaylandı');
    } catch (err: any) {
      message.error('Onaylama hatası: ' + err.message);
    }
  };

  const handleReject = async (orderId: string) => {
    try {
      await AutoReplenishmentOrderAppService.reject(orderId);
      await queryClient.invalidateQueries({ queryKey: ['auto-replenishment-pending'] });
      message.success('Sipariş reddedildi');
    } catch (err: any) {
      message.error('Reddetme hatası: ' + err.message);
    }
  };

  const handleConvert = async (orderId: string) => {
    try {
      await AutoReplenishmentOrderAppService.convertToOrder(orderId);
      await queryClient.invalidateQueries({ queryKey: ['auto-replenishment-pending'] });
      message.success('Sipariş gerçek siparişe dönüştürüldü');
    } catch (err: any) {
      message.error('Dönüştürme hatası: ' + err.message);
    }
  };

  const showModal = (order: AutoReplenishmentOrderDto, type: 'approve' | 'reject' | 'convert') => {
    setSelectedOrder(order);
    setActionType(type);
  };

  const closeModal = () => {
    setSelectedOrder(null);
    setActionType(null);
  };

  const statusTags: Record<AutoReplenishmentOrderDto['status'], { color: string; text: string }> = {
    PendingApproval: { color: 'orange', text: 'Bekliyor' },
    Approved: { color: 'green', text: 'Onaylandı' },
    Rejected: { color: 'red', text: 'Reddedildi' },
    ConvertedToOrder: { color: 'blue', text: 'Dönüştürüldü' },
  };

  if (isLoading) return <Spin size="large" />;
  if (error) return <Alert message="Yükleme hatası" description={error.message} type="error" />;

  return (
    <div style={{ padding: 24 }}>
      <Space style={{ marginBottom: 16 }}>
        <Button type="primary" icon={<SyncOutlined />} onClick={() => queryClient.invalidateQueries({ queryKey: ['auto-replenishment-pending'] })}>
          Yenile
        </Button>
      </Space>

      <Table
        dataSource={orders}
        rowKey="id"
        columns={[
          { title: 'ID', dataIndex: 'id', width: 100 },
          { title: 'Oluşturulma', dataIndex: 'createdAt', width: 140, render: (text: string) => new Date(text).toLocaleString() },
          { title: 'Başlatan', dataIndex: 'initiatedByUserId', width: 120 },
          { title: 'Durum', dataIndex: 'status', width: 120, render: (text: AutoReplenishmentOrderDto['status']) => <Tag color={statusTags[text].color}>{statusTags[text].text}</Tag> },
          { title: 'İtem Sayısı', dataIndex: 'items', width: 100, render: (items: AutoReplenishmentOrderItemDto[]) => items.length },
          { title: 'Eylemler', width: 180, render: (_, record) => {
              if (record.status === 'PendingApproval') {
                return (
                  <Space size="middle">
                    <Popconfirm title="Bu siparişi onaylamak istediğinize emin misiniz?" onConfirm={() => handleApprove(record.id)}>
                      <Button type="primary" size="small" icon={<CheckCircleOutlined />}>Onayla</Button>
                    </Popconfirm>
                    <Popconfirm title="Bu siparişi reddetmek istediğinize emin misiniz?" onConfirm={() => handleReject(record.id)}>
                      <Button danger size="small" icon={<CloseOutlined />}>Reddet</Button>
                    </Popconfirm>
                    <Button type="link" size="small" icon={<HistoryOutlined />} onClick={() => showModal(record, 'convert')}>
                      Siparişe Dönüştür
                    </Button>
                  </Space>
                );
              }
              return <Space size="middle">
                <Button disabled size="small" icon={<CheckCircleOutlined />}>Onaylandı</Button>
                <Button disabled size="small" icon={<CloseOutlined />}>Reddedildi</Button>
                <Button disabled size="small" icon={<HistoryOutlined />}>Dönüştürüldü</Button>
              </Space>;
            }
          }
        ]}
        pagination={{ pageSize: 20 }}
        loading={isLoading}
      />

      <Modal title="Siparişe Dönüştür" open={selectedOrder !== null && actionType === 'convert'} onCancel={closeModal} footer={[
        <Button key="cancel" onClick={closeModal}>İptal</Button>,
        <Button key="confirm" type="primary" loading={false} onClick={() => {
          handleConvert(selectedOrder!.id);
          closeModal();
        }}>
          Siparişe Dönüştür
        </Button>
      ]}>
        <div>
          <p><strong>Sipariş ID:</strong> {selectedOrder?.id}</p>
          <p><strong>Durum:</strong> {selectedOrder?.status ? statusTags[selectedOrder.status].text : '-'}</p>
          <p><strong>İtem Sayısı:</strong> {selectedOrder?.items?.length || 0}</p>
          <p><strong>Oluşturulma:</strong> {selectedOrder?.createdAt ? new Date(selectedOrder.createdAt).toLocaleString() : '-'}</p>
          <p><strong>İtemler:</strong></p>
          <Table dataSource={selectedOrder?.items || []} columns={[
            { title: 'İlaç', dataIndex: 'drug.name' },
            { title: 'Parti', dataIndex: 'stockBatch.lotNumber' },
            { title: 'Önerilen', dataIndex: 'recommendedQuantity' },
            { title: 'Onaylanan', dataIndex: 'approvedQuantity' },
          ]} />
        </div>
      </Modal>
    </div>
  );
};

export default AutoReplenishmentOrderList;