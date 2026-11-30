import { useEffect, useState } from 'react';
import { Modal, Table, Typography, Tag, Space, Button, Form, Select, InputNumber, message, Descriptions, Divider } from 'antd';
import { PlusOutlined, FileTextOutlined, InboxOutlined, CheckCircleOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import api from '../../services/api';
import { getExpiryStatus } from '../../utils/expiry';

const { Text } = Typography;

interface Shipment {
  id: string;
  orderId?: string;
  orderNumber?: string;
  pharmacyId: string;
  warehouseId?: string;
  warehouseName?: string;
  trackingNumber: string;
  shipmentDate: string;
  status: number;
  deliveryDate: string | null;
  temperatureCelsius?: number;
  coldChainStatus?: number;
}

interface StockBatch { id: string; lotNumber: string; drugId: string; expirationDate: string; isRecalled: boolean; }
interface Drug { id: string; name: string; }

interface ShipmentDetailModalProps {
  open: boolean;
  shipment: Shipment | null;
  onClose: () => void;
  drugs: Drug[];
  stockBatches: StockBatch[];
  onChanged: () => void;
}

const getStatusText = (status: number) => {
  switch (status) {
    case 0: return 'Hazırlanıyor';
    case 1: return 'Yola Çıktı';
    case 2: return 'Teslim Edildi';
    case 3: return 'İptal Edildi';
    default: return 'Bilinmiyor';
  }
};

const getColdChainTag = (status?: number) => {
  if (status === 2) return <Tag color="error">Soğuk Zincir İhlali</Tag>;
  if (status === 1) return <Tag color="green">2°C–8°C Uygun</Tag>;
  return <Tag color="default">-</Tag>;
};

export default function ShipmentDetailModal({ open, shipment, onClose, drugs, stockBatches, onChanged }: ShipmentDetailModalProps) {
  const [items, setItems] = useState<any[]>([]);
  const [loadingItems, setLoadingItems] = useState<boolean>(false);
  const [addingItem, setAddingItem] = useState<boolean>(false);
  const [creatingInvoice, setCreatingInvoice] = useState<boolean>(false);
  const [addForm] = Form.useForm();

  useEffect(() => {
    if (open && shipment) {
      fetchItems();
      addForm.resetFields();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, shipment?.id]);

  const fetchItems = async () => {
    if (!shipment) return;
    setLoadingItems(true);
    try {
      const res = await api.get('/api/app/shipment-item', {
        params: { filter: shipment.id, maxResultCount: 100 }
      });
      const all = res.data.items || [];
      setItems(all.filter((i: any) => i.shipmentId === shipment.id));
    } catch (error: any) {
      const errorMsg = error.response?.data?.error?.message || 'Sevkiyat kalemleri yüklenemedi.';
      message.error(errorMsg);
    } finally {
      setLoadingItems(false);
    }
  };

  const handleAddItem = async () => {
    try {
      const values = await addForm.validateFields();
      setAddingItem(true);
      await api.post('/api/app/shipment-item', {
        shipmentId: shipment!.id,
        stockBatchId: values.stockBatchId,
        quantity: values.quantity
      });
      message.success('Yeni ilaç/lot kalemi eklendi.');
      addForm.resetFields();
      fetchItems();
      onChanged();
    } catch (error: any) {
      if (error?.errorFields) return;
      const errorMsg = error.response?.data?.error?.message || 'Kalem eklenemedi.';
      message.error(errorMsg);
    } finally {
      setAddingItem(false);
    }
  };

  const handleCreateInvoice = async () => {
    if (!shipment) return;
    setCreatingInvoice(true);
    try {
      const randomCode = Math.floor(1000 + Math.random() * 9000);
      const invoiceNumber = `FV-${dayjs().format('YYYYMMDD')}-${randomCode}`;
      await api.post('/api/app/invoice', {
        pharmacyId: shipment.pharmacyId,
        warehouseId: shipment.warehouseId || null,
        shipmentId: shipment.id,
        invoiceNumber,
        issuedDate: dayjs().toISOString(),
        dueDate: dayjs().add(15, 'day').toISOString(),
        subTotal: 0,
        taxTotal: 0,
        grandTotal: 0,
        status: 0,
        items: []
      });
      message.success(`Fatura oluşturuldu: ${invoiceNumber}`);
      onChanged();
    } catch (error: any) {
      const errorMsg = error.response?.data?.error?.message || 'Fatura oluşturulamadı.';
      message.error(errorMsg);
    } finally {
      setCreatingInvoice(false);
    }
  };

  const itemColumns = [
    {
      title: 'İlaç Adı',
      key: 'drugName',
      render: (_: any, record: any) => {
        const batch = stockBatches.find(b => b.id === record.stockBatchId);
        const drug = drugs.find(d => d.id === batch?.drugId);
        return <Text strong>{drug ? drug.name : 'Bilinmeyen İlaç'}</Text>;
      }
    },
    {
      title: 'Lot No',
      key: 'lotNumber',
      render: (_: any, record: any) => {
        const batch = stockBatches.find(b => b.id === record.stockBatchId);
        return batch ? <Text>{batch.lotNumber}</Text> : <Text type="secondary">Parti atanmamış</Text>;
      }
    },
    {
      title: 'SKT',
      key: 'skt',
      render: (_: any, record: any) => {
        const batch = stockBatches.find(b => b.id === record.stockBatchId);
        if (!batch || !batch.expirationDate) return <Text type="secondary">-</Text>;
        const status = getExpiryStatus(batch.expirationDate);
        const formatted = dayjs(batch.expirationDate).format('DD.MM.YYYY');
        return (
          <Space size={4}>
            <Text>{formatted}</Text>
            <Tag color={status.color as any} style={{ fontSize: 11 }}>{status.label}</Tag>
          </Space>
        );
      }
    },
    {
      title: 'Miktar',
      key: 'quantity',
      render: (_: any, record: any) => <Text strong>{record.quantity || 0} Kutu</Text>
    }
  ];

  if (!shipment) return null;

  const canAddItem = shipment.status === 0;
  const canCreateInvoice = shipment.status === 2;

  return (
    <Modal
      title={`Sevkiyat İçeriği - ${shipment.trackingNumber}`}
      open={open}
      onCancel={onClose}
      width={760}
      footer={[
        <Button key="close" onClick={onClose}>Kapat</Button>
      ]}
    >
      <Descriptions size="small" column={2} bordered style={{ marginBottom: 16 }}>
        <Descriptions.Item label="Takip No">{shipment.trackingNumber}</Descriptions.Item>
        <Descriptions.Item label="İlgili Sipariş No">
          {shipment.orderNumber ? <Tag color="blue">{shipment.orderNumber}</Tag> : <Text type="secondary">Bağlantı Yok</Text>}
        </Descriptions.Item>
        <Descriptions.Item label="Hedef Depo">
          <InboxOutlined style={{ marginRight: 4 }} />
          {shipment.warehouseName || 'Bilinmeyen Depo'}
        </Descriptions.Item>
        <Descriptions.Item label="Sevkiyat Tarihi">
          {shipment.shipmentDate ? dayjs(shipment.shipmentDate).format('DD.MM.YYYY') : '-'}
        </Descriptions.Item>
        <Descriptions.Item label="Soğuk Zincir Durumu">{getColdChainTag(shipment.coldChainStatus)}</Descriptions.Item>
        <Descriptions.Item label="Durum">{getStatusText(shipment.status)}</Descriptions.Item>
      </Descriptions>

      <Divider style={{ margin: '8px 0 16px' }}>Sevkiyat Kalemleri</Divider>

      <Table
        dataSource={items}
        columns={itemColumns}
        rowKey="id"
        loading={loadingItems}
        pagination={false}
        size="small"
        bordered
        locale={{ emptyText: 'Henüz kalem yok' }}
      />

      {canAddItem && (
        <>
          <Divider style={{ margin: '16px 0' }}>Yeni İlaç / Lot Kalemi Ekle</Divider>
          <Form form={addForm} layout="inline" style={{ rowGap: 12, width: '100%' }}>
            <Form.Item
              name="stockBatchId"
              rules={[{ required: true, message: 'Lot seçiniz' }]}
              style={{ flex: 1, minWidth: 220 }}
            >
              <Select
                placeholder="İlaç / Lot Seçin"
                showSearch
                optionFilterProp="label"
                options={stockBatches.filter(b => !b.isRecalled).map(b => {
                  const drug = drugs.find(d => d.id === b.drugId);
                  return {
                    value: b.id,
                    label: `${drug?.name || 'İlaç'} · ${b.lotNumber} · SKT ${b.expirationDate ? dayjs(b.expirationDate).format('DD.MM.YYYY') : '-'}`
                  };
                })}
                style={{ width: '100%' }}
              />
            </Form.Item>
            <Form.Item
              name="quantity"
              rules={[{ required: true, message: 'Miktar giriniz' }]}
            >
              <InputNumber min={1} placeholder="Miktar" style={{ width: 120 }} />
            </Form.Item>
            <Form.Item>
              <Button type="primary" icon={<PlusOutlined />} loading={addingItem} onClick={handleAddItem}>
                Kalem Ekle
              </Button>
            </Form.Item>
          </Form>
        </>
      )}

      {canCreateInvoice && (
        <>
          <Divider style={{ margin: '16px 0' }} />
          <Button
            type="primary"
            icon={<FileTextOutlined />}
            loading={creatingInvoice}
            onClick={handleCreateInvoice}
            style={{ background: 'linear-gradient(135deg, #059669, #34d399)', borderColor: 'transparent' }}
          >
            Fatura Oluştur
          </Button>
        </>
      )}
    </Modal>
  );
}