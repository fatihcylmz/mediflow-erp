import React, { useEffect, useState } from 'react';
import { Modal, Descriptions, Table, Tag, Button, Card, Row, Col, Typography, Space, Divider, Empty } from 'antd';
import {
  ShoppingCartOutlined, InboxOutlined, DatabaseOutlined, TruckOutlined,
  FileTextOutlined, ClockCircleOutlined, CheckCircleOutlined, CloseCircleOutlined,
  WarningOutlined, SyncOutlined, ShoppingOutlined, UserOutlined, BuildOutlined,
  DollarOutlined, TagOutlined, BankOutlined
} from '@ant-design/icons';
import dayjs from 'dayjs';
import api from '../../services/api';

const { Title, Text } = Typography;

interface OrderItemDetail {
  id: string;
  orderId: string;
  drugId: string;
  drugName: string;
  activeIngredient: string;
  requestedQuantity: number;
  approvedQuantity: number;
  unitPrice: number;
  lineTotal: number;
}

interface ShipmentDetail {
  id: string;
  trackingNumber: string;
  shipmentDate: string;
  status: number;
  deliveryDate?: string;
  temperatureCelsius?: number;
  coldChainStatus: number;
}

interface InvoiceDetail {
  id: string;
  invoiceNumber: string;
  issuedDate: string;
  dueDate: string;
  status: number;
  grandTotal: number;
}

interface OrderDetailProps {
  open: boolean;
  onClose: () => void;
  orderId: string;
  userRole: string;
}

const getStatusTag = (status: number) => {
  switch (status) {
    case 0: return <Tag icon={<SyncOutlined spin />} color="processing">Bekliyor</Tag>;
    case 1: return <Tag icon={<CheckCircleOutlined />} color="success">Onaylandı</Tag>;
    case 2: return <Tag color="purple">Sevk Edildi / Tamamlandı</Tag>;
    case 3: return <Tag icon={<CloseCircleOutlined />} color="error">İptal / Reddedildi</Tag>;
    case 4: return <Tag icon={<WarningOutlined />} color="warning">Kısmi Onay</Tag>;
    default: return <Tag>Diğer</Tag>;
  }
};

const getShipmentStatusTag = (status: number) => {
  switch (status) {
    case 0: return <Tag color="processing">Hazırlanıyor</Tag>;
    case 1: return <Tag color="blue">Sevk Edildi</Tag>;
    case 2: return <Tag color="purple">Yolda</Tag>;
    case 3: return <Tag icon={<CheckCircleOutlined />} color="success">Teslim Edildi</Tag>;
    case 4: return <Tag icon={<CloseCircleOutlined />} color="error">İade / Sorunlu</Tag>;
    default: return <Tag>Bilinmiyor</Tag>;
  }
};

const getInvoiceStatusTag = (status: number) => {
  switch (status) {
    case 0: return <Tag color="processing">Taslak</Tag>;
    case 1: return <Tag color="blue">Kesildi</Tag>;
    case 2: return <Tag color="warning">Kısmi Ödendi</Tag>;
    case 3: return <Tag icon={<CheckCircleOutlined />} color="success">Ödendi</Tag>;
    case 4: return <Tag icon={<CloseCircleOutlined />} color="error">İptal</Tag>;
    case 5: return <Tag icon={<WarningOutlined />} color="warning">Gecikmiş</Tag>;
    default: return <Tag>Diğer</Tag>;
  }
};

const getDirectionLabel = (direction: string) => {
  switch (direction) {
    case 'PharmacyToWarehouse': return 'Eczane → Depo';
    case 'WarehouseToSupplier': return 'Depo → Tedarikçi';
    default: return direction;
  }
};

const getDirectionIcon = (direction: string) => {
  switch (direction) {
    case 'PharmacyToWarehouse': return <ShoppingCartOutlined style={{ color: '#FF7A00' }} />;
    case 'WarehouseToSupplier': return <DatabaseOutlined style={{ color: '#1D4ED8' }} />;
    default: return <ShoppingOutlined />;
  }
};

export const OrderDetailModal: React.FC<OrderDetailProps> = ({
  open,
  onClose,
  orderId,
  userRole
}) => {
  const [loading, setLoading] = useState(false);
  const [order, setOrder] = useState<any>(null);
  const [orderItems, setOrderItems] = useState<OrderItemDetail[]>([]);
  const [shipment, setShipment] = useState<ShipmentDetail | null>(null);
  const [invoice, setInvoice] = useState<InvoiceDetail | null>(null);

  useEffect(() => {
    if (open && orderId) {
      fetchOrderDetail();
    }
  }, [open, orderId]);

  const fetchOrderDetail = async () => {
    setLoading(true);
    try {
      const [orderRes, itemsRes, shipmentRes, invoiceRes] = await Promise.all([
        api.get(`/api/app/order/${orderId}`),
        api.get(`/api/app/order-item?orderId=${orderId}`).catch(() => ({ data: { items: [] } })),
        api.get(`/api/app/shipment?orderId=${orderId}`).catch(() => ({ data: { items: [] } })),
        api.get(`/api/app/invoice?orderId=${orderId}`).catch(() => ({ data: { items: [] } }))
      ]);

      setOrder(orderRes.data);
      setOrderItems(itemsRes.data.items || []);

      if (shipmentRes.data.items && shipmentRes.data.items.length > 0) {
        setShipment(shipmentRes.data.items[0]);
      }

      if (invoiceRes.data.items && invoiceRes.data.items.length > 0) {
        setInvoice(invoiceRes.data.items[0]);
      }
    } catch (error: any) {
      console.error('Sipariş detayı yüklenemedi:', error);
    } finally {
      setLoading(false);
    }
  };

  if (!open) return null;

  const itemColumns = [
    { title: 'İlaç Adı', dataIndex: 'drugName', key: 'drugName', width: 200 },
    { title: 'Etkin Madde', dataIndex: 'activeIngredient', key: 'activeIngredient', width: 180 },
    { title: 'Talep Edilen', dataIndex: 'requestedQuantity', key: 'requestedQuantity', align: 'center', width: 100, render: (v: number) => <Tag color="blue">{v} Kutu</Tag> },
    { title: 'Onaylanan', dataIndex: 'approvedQuantity', key: 'approvedQuantity', align: 'center', width: 100, render: (v: number) => <Tag color="green">{v} Kutu</Tag> },
    { title: 'Birim Fiyat', dataIndex: 'unitPrice', key: 'unitPrice', align: 'right', width: 120, render: (v: number) => <Text strong>{v.toLocaleString('tr-TR', { style: 'currency', currency: 'TRY' })}</Text> },
    { title: 'Satır Toplamı', dataIndex: 'lineTotal', key: 'lineTotal', align: 'right', width: 140, render: (v: number) => <Text strong style={{ color: '#059669', fontSize: 14 }}>{v.toLocaleString('tr-TR', { style: 'currency', currency: 'TRY' })}</Text> },
  ];

  const totalAmount = orderItems.reduce((sum, item) => sum + item.lineTotal, 0);

  return (
    <Modal
      title={
        <Space>
          <ShoppingCartOutlined style={{ color: '#FF7A00' }} />
          <Text strong>Sipariş Detayı: {order?.orderNumber || orderId}</Text>
        </Space>
      }
      open={open}
      onCancel={onClose}
      width={1100}
      footer={[
        <Button key="back" onClick={onClose}>Kapat</Button>,
        <Button key="print" type="primary" icon={<FileTextOutlined />} onClick={() => window.print()}>Yazdır / PDF</Button>
      ]}
      destroyOnClose
      maskClosable={false}
    >
      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: 60 }}>
          <div style={{ textAlign: 'center' }}>
            <SyncOutlined spin style={{ fontSize: 24, color: '#FF7A00' }} />
            <p style={{ marginTop: 12, color: '#64748B' }}>Sipariş detayları yükleniyor...</p>
          </div>
        </div>
      ) : order ? (
        <>
          {/* Header Info Section */}
          <Card style={{ marginBottom: 20, background: '#fafafa', borderColor: '#f1f5f9' }}>
            <Descriptions bordered size="small" column={3} layout="horizontal">
              <Descriptions.Item label="Sipariş No" span={1}>
                <Text strong style={{ fontSize: 16 }}>{order.orderNumber}</Text>
              </Descriptions.Item>
              <Descriptions.Item label="Sipariş Yönü" span={1}>
                <Space>
                  {getDirectionIcon(order.direction)}
                  <Text strong>{getDirectionLabel(order.direction)}</Text>
                </Space>
              </Descriptions.Item>
              <Descriptions.Item label="Durum" span={1}>
                {getStatusTag(order.status)}
              </Descriptions.Item>

              {/* Ordering Institution (Siparişi Veren) */}
              <Descriptions.Item label={order.direction === 'PharmacyToWarehouse' ? 'Siparişi Veren Eczane' : 'Siparişi Veren Depo'} span={1}>
                <Space>
                  <UserOutlined style={{ color: '#64748B' }} />
                  <Text strong>{order.pharmacyName || order.warehouseName || 'Bilinmiyor'}</Text>
                </Space>
              </Descriptions.Item>

              {/* Target Institution (Karşı Kurum) */}
              <Descriptions.Item label={order.direction === 'PharmacyToWarehouse' ? 'Hedef Depo (Stok Kaynağı)' : 'Hedef Tedarikçi (Stok Kaynağı)'} span={1}>
                <Space>
                  <BankOutlined style={{ color: '#64748B' }} />
                  <Text strong>{order.warehouseName || order.supplierName || 'Bilinmiyor'}</Text>
                </Space>
              </Descriptions.Item>

              {/* Yetkili Kişi - Eczacı/Depo Müdürü */}
              <Descriptions.Item label="Yetkili Kişi" span={1}>
                {order.direction === 'PharmacyToWarehouse' ? (
                  <>Eczacı: <Text strong>{order.pharmacistName || '-'}</Text></>
                ) : (
                  <>Depo Müdürü: <Text strong>{order.managerName || '-'}</Text></>
                )}
              </Descriptions.Item>

              <Descriptions.Item label="Sipariş Tarihi" span={1}>
                {order.orderDate ? dayjs(order.orderDate).format('DD.MM.YYYY HH:mm') : '-'}
              </Descriptions.Item>
              <Descriptions.Item label="Sipariş Notu" span={3}>
                {order.notes || <Text type="secondary">Not yok</Text>}
              </Descriptions.Item>
            </Descriptions>
          </Card>

          {/* Shipment & Invoice Status Section */}
          <Row gutter={[16, 16]} style={{ marginBottom: 20 }}>
            {/* Shipment Card */}
            <Col xs={24} md={12}>
              <Card
                title={<Space><TruckOutlined /><Text strong>Sevkiyat Bilgileri</Text></Space>}
                size="small"
                bordered={!!shipment}
              >
                {shipment ? (
                  <Descriptions bordered size="small" column={2} layout="horizontal">
                    <Descriptions.Item label="Takip No">
                      <Text strong style={{ fontFamily: 'monospace' }}>{shipment.trackingNumber}</Text>
                    </Descriptions.Item>
                    <Descriptions.Item label="Durum">
                      {getShipmentStatusTag(shipment.status)}
                    </Descriptions.Item>
                    <Descriptions.Item label="Sevkiyat Tarihi">
                      {shipment.shipmentDate ? dayjs(shipment.shipmentDate).format('DD.MM.YYYY HH:mm') : '-'}
                    </Descriptions.Item>
                    <Descriptions.Item label="Teslim Tarihi">
                      {shipment.deliveryDate ? dayjs(shipment.deliveryDate).format('DD.MM.YYYY HH:mm') : <Text type="secondary">Henüz teslim edilmedi</Text>}
                    </Descriptions.Item>
                    <Descriptions.Item label="Soğuk Zincir Durumu">
                      {shipment.coldChainStatus === 0 ? <Tag color="success">Uygun</Tag> : <Tag color="error">Boşulma Riski</Tag>}
                    </Descriptions.Item>
                    {shipment.temperatureCelsius !== undefined && (
                      <Descriptions.Item label="Sıcaklık (°C)">
                        <Text strong style={{ color: shipment.temperatureCelsius > 8 ? '#ef4444' : '#059669' }}>
                          {shipment.temperatureCelsius}°C
                        </Text>
                      </Descriptions.Item>
                    )}
                  </Descriptions>
                ) : (
                  <div style={{ textAlign: 'center', padding: 30, color: '#94a3b8' }}>
                    <TruckOutlined style={{ fontSize: 32, marginBottom: 8, display: 'block', opacity: 0.5 }} />
                    <Text type="secondary">Bu sipariş için henüz sevkiyat oluşturulmamış.</Text>
                  </div>
                )}
              </Card>
            </Col>

            {/* Invoice Card */}
            <Col xs={24} md={12}>
              <Card
                title={<Space><FileTextOutlined /><Text strong>Fatura Bilgileri</Text></Space>}
                size="small"
                bordered={!!invoice}
              >
                {invoice ? (
                  <Descriptions bordered size="small" column={2} layout="horizontal">
                    <Descriptions.Item label="Fatura No">
                      <Text strong style={{ fontFamily: 'monospace' }}>{invoice.invoiceNumber}</Text>
                    </Descriptions.Item>
                    <Descriptions.Item label="Durum">
                      {getInvoiceStatusTag(invoice.status)}
                    </Descriptions.Item>
                    <Descriptions.Item label="Kesim Tarihi">
                      {invoice.issuedDate ? dayjs(invoice.issuedDate).format('DD.MM.YYYY') : '-'}
                    </Descriptions.Item>
                    <Descriptions.Item label="Vade Tarihi">
                      {invoice.dueDate ? dayjs(invoice.dueDate).format('DD.MM.YYYY') : '-'}
                    </Descriptions.Item>
                    <Descriptions.Item label="Genel Toplam" span={2}>
                      <Text strong style={{ fontSize: 18, color: '#059669' }}>
                        {invoice.grandTotal.toLocaleString('tr-TR', { style: 'currency', currency: 'TRY' })}
                      </Text>
                    </Descriptions.Item>
                  </Descriptions>
                ) : (
                  <div style={{ textAlign: 'center', padding: 30, color: '#94a3b8' }}>
                    <FileTextOutlined style={{ fontSize: 32, marginBottom: 8, display: 'block', opacity: 0.5 }} />
                    <Text type="secondary">Bu sipariş için henüz fatura kesilmemiş.</Text>
                  </div>
                )}
              </Card>
            </Col>
          </Row>

          {/* Order Items Table */}
          <Card
            title={
              <Space>
                <TagOutlined />
                <Text strong>Sipariş Kalemleri ({orderItems.length} adet)</Text>
                <Text type="secondary">Toplam: {totalAmount.toLocaleString('tr-TR', { style: 'currency', currency: 'TRY' })}</Text>
              </Space>
            }
            size="small"
            style={{ marginBottom: 0 }}
          >
            {orderItems.length > 0 ? (
              <Table
                dataSource={orderItems}
                columns={itemColumns as any}
                rowKey="id"
                pagination={false}
                size="middle"
                bordered
                loading={loading}
                locale={{ emptyText: <Empty description="Kalemi bulunamadı." /> }}
              />
            ) : (
              <Empty description="Bu siparişte henüz ilaç kalemi bulunmuyor." style={{ padding: 40 }} />
            )}

            {/* Total Row */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', padding: '16px 24px', borderTop: '2px solid #f1f5f9', marginTop: 8, background: '#fafafa' }}>
              <Space direction="vertical" style={{ textAlign: 'right' }}>
                <Text strong style={{ fontSize: 16 }}>Genel Toplam:</Text>
                <Text strong style={{ fontSize: 20, color: '#059669' }}>
                  {totalAmount.toLocaleString('tr-TR', { style: 'currency', currency: 'TRY' })}
                </Text>
              </Space>
            </div>
          </Card>
        </>
      ) : (
        <div style={{ display: 'flex', justifyContent: 'center', padding: 60 }}>
          <Text type="secondary">Sipariş verisi yüklenemedi.</Text>
        </div>
      )}
    </Modal>
  );
};

export default OrderDetailModal;