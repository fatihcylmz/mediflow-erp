import { useEffect, useState } from 'react';
import {
  Table, Typography, message, Card, Button, Modal, Form, Input,
  Select, DatePicker, Tag, Space, Popconfirm, InputNumber, Row, Col,
  Drawer, Divider, Badge, Descriptions, Empty, Tooltip
} from 'antd';
import {
  ShoppingOutlined, CheckCircleOutlined, SyncOutlined, CloseCircleOutlined,
  PlusOutlined, EditOutlined, DeleteOutlined, WarningOutlined, SaveOutlined,
  MinusCircleOutlined, CheckOutlined, InboxOutlined, ShoppingCartOutlined,
  CarOutlined, ClockCircleOutlined, FileTextOutlined, TruckOutlined
} from '@ant-design/icons';
import dayjs from 'dayjs';
import api from '../services/api';
import { KPICard } from '../components/charts/DashboardCharts';
import { useNavigate } from 'react-router-dom';

const { Title, Text } = Typography;

interface Order {
  id: string;
  pharmacyId: string;
  warehouseId?: string;
  warehouseName?: string;
  orderNumber: string;
  orderDate: string;
  status: number;
  notes: string;
  totalAmount?: number;
}

interface OrderItem {
  id: string;
  orderId: string;
  drugId: string;
  requestedQuantity: number;
  approvedQuantity: number;
}

interface StockBatch {
  id: string;
  drugId: string;
  warehouseId: string;
  supplierId: string;
  lotNumber: string;
  expirationDate: string;
  quantity: number;
  reservedQuantity: number;
  shelfLocation: string;
  isQuarantined: boolean;
}

interface Pharmacy { id: string; name: string; }
interface Drug { id: string; name: string; }
interface Warehouse { id: string; name: string; locationAddress?: string; }

const isSupplier = () => localStorage.getItem('role') === 'supplier';
const isPharmacy = () => localStorage.getItem('role') === 'pharmacy';
const isWarehouse = () => localStorage.getItem('role') === 'warehouse';
const role = localStorage.getItem('role') || '';

export default function OrderList() {
  const navigate = useNavigate();
  const [orders, setOrders] = useState<Order[]>([]);
  const [allOrderItems, setAllOrderItems] = useState<OrderItem[]>([]);
  const [stockBatches, setStockBatches] = useState<StockBatch[]>([]);
  const [pharmacies, setPharmacies] = useState<Pharmacy[]>([]);
  const [drugs, setDrugs] = useState<Drug[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);

  const [isOrderModalVisible, setIsOrderModalVisible] = useState<boolean>(false);
  const [orderForm] = Form.useForm();
  const [editingOrderId, setEditingOrderId] = useState<string | null>(null);

  const [isDetailDrawerVisible, setIsDetailDrawerVisible] = useState<boolean>(false);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [orderItems, setOrderItems] = useState<OrderItem[]>([]);
  const [loadingItems, setLoadingItems] = useState<boolean>(false);
  const [itemForm] = Form.useForm();

  const [approvalQuantities, setApprovalQuantities] = useState<Record<string, number>>({});

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [orderRes, pharmRes, drugRes, itemsRes, stockRes, warehouseRes] = await Promise.all([
        api.get('/api/app/order'),
        api.get('/api/app/pharmacy').catch(() => ({ data: { items: [] } })),
        api.get('/api/app/drug').catch(() => ({ data: { items: [] } })),
        api.get('/api/app/order-item').catch(() => ({ data: { items: [] } })),
        api.get('/api/app/stock-batch').catch(() => ({ data: { items: [] } })),
        api.get('/api/app/warehouse').catch(() => ({ data: { items: [] } }))
      ]);
      setOrders(orderRes.data.items || []);
      setPharmacies(pharmRes.data.items || []);
      setDrugs(drugRes.data.items || []);
      setAllOrderItems(itemsRes.data.items || []);
      setStockBatches(stockRes.data.items || []);
      setWarehouses(warehouseRes.data.items || []);
    } catch (error: any) {
      const errorMsg = error.response?.data?.error?.message || 'Sipariş ve stok verileri yüklenirken bir hata oluştu.';
      message.error(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  const getAvailableStockForDrug = (drugId: string): number => {
    const now = dayjs();
    return stockBatches
      .filter(batch =>
        batch.drugId === drugId &&
        !batch.isQuarantined &&
        dayjs(batch.expirationDate).isAfter(now, 'day')
      )
      .reduce((total, batch) => {
        const netQty = Math.max(0, (batch.quantity || 0) - (batch.reservedQuantity || 0));
        return total + netQty;
      }, 0);
  };

  const updateOrderStatusBasedOnItems = async (order: Order, items: OrderItem[]) => {
    if (!order) return;
    let newStatus = order.status;
    if (order.status === 2 || order.status === 3) return;

    if (items.length === 0) {
      newStatus = 0;
    } else {
      let allApproved = true;
      let hasPartial = false;
      let allZero = true;

      items.forEach(item => {
        if (item.approvedQuantity > 0) allZero = false;
        if (item.approvedQuantity < item.requestedQuantity && item.approvedQuantity > 0) hasPartial = true;
        if (item.approvedQuantity !== item.requestedQuantity) allApproved = false;
      });

      if (allZero) {
        newStatus = 0;
      } else if (allApproved) {
        newStatus = 1;
      } else if (hasPartial || (!allApproved && !allZero)) {
        newStatus = 4;
      }
    }

    if (newStatus !== order.status) {
      const orderPayload = { ...order, status: newStatus };
      await api.put(`/api/app/order/${order.id}`, orderPayload);
      setSelectedOrder(orderPayload);
      fetchData();
    }
  };

  const generateOrderNumber = () => {
    const randomNum = Math.floor(1000 + Math.random() * 9000);
    return `ORD-${dayjs().year()}-${randomNum}`;
  };

  const showAddOrderModal = () => {
    setEditingOrderId(null);
    orderForm.resetFields();
    orderForm.setFieldsValue({
      status: 0,
      orderDate: dayjs(),
      orderNumber: generateOrderNumber(),
      items: [{ drugId: undefined, requestedQuantity: 10 }]
    });
    setIsOrderModalVisible(true);
  };

  const showEditOrderModal = (record: Order) => {
    setEditingOrderId(record.id);
    orderForm.setFieldsValue({
      ...record,
      orderDate: record.orderDate ? dayjs(record.orderDate) : null
    });
    setIsOrderModalVisible(true);
  };

  const handleOrderSave = async (values: any) => {
    try {
      if (!selectedOrder) {
        await api.post('/api/app/order', values);
      } else {
        await api.put(`/api/app/order/${selectedOrder.id}`, values);
      }
      message.success('Sipariş kaydedildi.');
      setIsOrderModalVisible(false);
      orderForm.resetFields();
      fetchData();
    } catch (error: any) {
      const errorMsg = error.response?.data?.error?.message || 'Sipariş kaydedilemedi.';
      message.error(errorMsg);
    }
  };

  const handleOrderDelete = async (id: string) => {
    try {
      const relatedItems = allOrderItems.filter(i => i.orderId === id);
      for (const item of relatedItems) {
        await api.delete(`/api/app/order-item/${item.id}`);
      }
      await api.delete(`/api/app/order/${id}`);
      message.success('Sipariş silindi.');
      if (selectedOrder?.id === id) setIsDetailDrawerVisible(false);
      fetchData();
    } catch (error: any) {
      const errorMsg = error.response?.data?.error?.message || 'Silme işlemi başarısız.';
      message.error(errorMsg);
    }
  };

  const refreshOrderItems = async (order: Order) => {
    const [itemsRes, stockRes] = await Promise.all([
      api.get('/api/app/order-item'),
      api.get('/api/app/stock-batch')
    ]);
    const allItems: OrderItem[] = itemsRes.data.items || [];
    setAllOrderItems(allItems);
    setStockBatches(stockRes.data.items || []);

    const filteredItems = allItems.filter((item: OrderItem) => item.orderId === order.id);
    setOrderItems(filteredItems);

    const qtyMap: Record<string, number> = {};
    filteredItems.forEach(item => {
      qtyMap[item.id] = item.approvedQuantity;
    });
    setApprovalQuantities(qtyMap);
    await updateOrderStatusBasedOnItems(order, filteredItems);
  };

  const showOrderDetails = async (order: Order) => {
    setSelectedOrder(order);
    setIsDetailDrawerVisible(true);
    setLoadingItems(true);
    itemForm.resetFields();
    try {
      await refreshOrderItems(order);
    } catch (error: any) {
      message.error('Sipariş kalemleri yüklenemedi.');
    } finally {
      setLoadingItems(false);
    }
  };

  const handleAddItem = async (values: any) => {
    if (!selectedOrder) return;
    try {
      const payload = {
        orderId: selectedOrder.id,
        drugId: values.drugId,
        requestedQuantity: values.requestedQuantity,
        approvedQuantity: 0
      };
      await api.post('/api/app/order-item', payload);
      await refreshOrderItems(selectedOrder);
      message.success('İlaç kalemi siparişe eklendi.');
      itemForm.resetFields();
    } catch (error: any) {
      message.error('Kalem eklenemedi.');
    }
  };

  const handleRemoveItem = async (id: string) => {
    if (!selectedOrder) return;
    try {
      await api.delete(`/api/app/order-item/${id}`);
      await refreshOrderItems(selectedOrder);
      message.success('Kalem silindi.');
    } catch (error: any) {
      message.error('Silme başarısız.');
    }
  };

  const handleOrderAction = async (orderId: string, status: number) => {
    try {
      await api.put(`/api/app/order/${orderId}`, { status });
      message.success('Sipariş durumu güncellendi.');
      fetchData();
    } catch {
      message.error('İşlem başarısız.');
    }
  };

  const createShipmentForOrder = (orderId: string) => {
    navigate('/supplier/shipments');
  };

  const handleApproveItem = async (record: OrderItem, customQty?: number) => {
    if (!selectedOrder) return;
    const newApprovedQty = customQty !== undefined ? customQty : (approvalQuantities[record.id] ?? record.approvedQuantity);
    if (newApprovedQty === record.approvedQuantity) {
      message.info('Bu miktar zaten onaylanmış durumda.');
      return;
    }
    const availableStock = getAvailableStockForDrug(record.drugId);
    const maxAllowedForThisItem = availableStock + (record.approvedQuantity || 0);
    if (newApprovedQty > record.requestedQuantity) {
      message.error(`Talep edilenden fazla (${record.requestedQuantity} kutu) onaylanamaz!`);
      return;
    }
    if (newApprovedQty > maxAllowedForThisItem) {
      message.warning(`Depoda yeterli kullanılabilir stok yok! Maksimum onaylanabilir: ${maxAllowedForThisItem} Kutu.`);
      return;
    }
    try {
      setLoadingItems(true);
      await api.put(`/api/app/order-item/${record.id}`, {
        orderId: record.orderId,
        drugId: record.drugId,
        requestedQuantity: record.requestedQuantity,
        approvedQuantity: newApprovedQty
      });
      await refreshOrderItems(selectedOrder);
      message.success(`Başarıyla onaylandı! (Onay: ${newApprovedQty} Kutu)`);
    } catch (error: any) {
      message.error('Onaylama işlemi başarısız oldu.');
    } finally {
      setLoadingItems(false);
    }
  };

  const handleApproveAllItems = async () => {
    if (!selectedOrder || orderItems.length === 0) return;
    try {
      setLoadingItems(true);
      let stockShortageCount = 0;
      let updatedCount = 0;
      for (const item of orderItems) {
        const availableStock = getAvailableStockForDrug(item.drugId) + (item.approvedQuantity || 0);
        const safeApproveQty = Math.min(item.requestedQuantity, availableStock);
        if (safeApproveQty < item.requestedQuantity) stockShortageCount++;
        if (safeApproveQty === item.approvedQuantity) continue;
        await api.put(`/api/app/order-item/${item.id}`, {
          orderId: item.orderId,
          drugId: item.drugId,
          requestedQuantity: item.requestedQuantity,
          approvedQuantity: safeApproveQty
        });
        updatedCount++;
      }
      await refreshOrderItems(selectedOrder);
      if (stockShortageCount > 0) message.warning(`${stockShortageCount} kalemde depo stoğu yetersiz!`);
      else if (updatedCount > 0) message.success('Sipariş kalemleri onaylandı!');
      else message.info('Değişiklik bulunmuyor.');
    } catch (error) {
      message.error('Toplu onaylama hatası.');
    } finally {
      setLoadingItems(false);
    }
  };

  const getStatusTag = (status: number) => {
    switch (status) {
      case 0: return <Tag icon={<SyncOutlined spin />} color="processing">Bekliyor</Tag>;
      case 1: return <Tag icon={<CheckCircleOutlined />} color="success">Onaylandı</Tag>;
      case 2: return <Tag color="purple">Tamamlandı</Tag>;
      case 3: return <Tag icon={<CloseCircleOutlined />} color="error">İptal</Tag>;
      case 4: return <Tag icon={<WarningOutlined />} color="warning">Kısmi Onay</Tag>;
      default: return <Tag>Bilinmiyor</Tag>;
    }
  };

  const getCounterpartyName = (record: Order) => {
    if (isSupplier()) {
      return record.warehouseName || 'Bilinmeyen Depo';
    }
    return pharmacies.find(p => p.id === record.pharmacyId)?.name || 'Bilinmeyen';
  };

  const renderDrugOptions = () => drugs.map(d => {
    const availStock = getAvailableStockForDrug(d.id);
    return (
      <Select.Option key={d.id} value={d.id} label={d.name}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>{d.name}</span>
          <Tag color={availStock > 0 ? 'green' : 'red'}>Stok: {availStock}</Tag>
        </div>
      </Select.Option>
    );
  });

  const orderColumns = [
    { title: 'Sipariş No', dataIndex: 'orderNumber', key: 'orderNumber', render: (text: string, record: Order) => <Button type="link" onClick={() => showOrderDetails(record)}>{text}</Button> },
    { title: isSupplier() ? 'Sipariş Veren Depo' : 'Eczane', key: 'counterparty', render: (_: any, r: Order) => (
      <div>
        <Text strong>{getCounterpartyName(r)}</Text>
        {isSupplier() && r.warehouseName && (
          <div style={{ fontSize: 11, color: '#64748B' }}>
            <InboxOutlined style={{ marginRight: 4, verticalAlign: 'middle' }} />
            {r.warehouseName}
          </div>
        )}
      </div>
    )},
    { title: 'Kalem', key: 'items', render: (_: any, r: Order) => <Badge count={allOrderItems.filter(i => i.orderId === r.id).length} /> },
    { title: 'Tarih', dataIndex: 'orderDate', key: 'orderDate', render: (d: string) => d ? new Date(d).toLocaleDateString('tr-TR') : '-' },
    { title: 'Durum', dataIndex: 'status', key: 'status', render: (s: number) => getStatusTag(s) },
    { title: 'İşlemler', key: 'actions', render: (_: any, r: Order) => (
      <Space>
        <Button type="primary" icon={<ShoppingOutlined />} onClick={() => showOrderDetails(r)}>Detay</Button>
        {isSupplier() && r.status === 0 && (
          <>
            <Button size="small" type="primary" icon={<CheckCircleOutlined />} onClick={() => handleOrderAction(r.id, 1)}>Onayla</Button>
            <Button size="small" danger icon={<CloseCircleOutlined />} onClick={() => handleOrderAction(r.id, 3)}>Reddet</Button>
          </>
        )}
        {isSupplier() && r.status === 1 && (
          <Button size="small" type="primary" icon={<TruckOutlined />} onClick={() => createShipmentForOrder(r.id)}>Sevkiyat Oluştur</Button>
        )}
        {!isSupplier() && (
          <>
            <Button icon={<EditOutlined />} onClick={() => showEditOrderModal(r)} />
            <Popconfirm title="Sil?" onConfirm={() => handleOrderDelete(r.id)}><Button danger icon={<DeleteOutlined />} /></Popconfirm>
          </>
        )}
      </Space>
    )}
  ];

  const itemColumns = [
    { title: 'İlaç', key: 'drug', render: (_: any, r: OrderItem) => <Text strong>{drugs.find(d => d.id === r.drugId)?.name || '?'}</Text> },
    { title: 'Talep', dataIndex: 'requestedQuantity', key: 'req', render: (q: number) => <Tag color="blue">{q}</Tag> },
    { title: 'Onay', key: 'approve', render: (_: any, r: OrderItem) => (
      <Space>
        <InputNumber value={approvalQuantities[r.id] ?? r.approvedQuantity} onChange={(v) => setApprovalQuantities(prev => ({...prev, [r.id]: Number(v)}))} />
        <Button size="small" type="primary" icon={<SaveOutlined />} onClick={() => handleApproveItem(r)}>Onayla</Button>
      </Space>
    )}
  ];

  const supplierKpiCards = (
    <Row gutter={[16, 16]} className="mb-6">
      <Col xs={24} sm={12} lg={6}>
        <KPICard title="Toplam Sipariş" value={orders.length} subtitle="Kayıt" color="#FF7A00" icon={<ShoppingCartOutlined />} />
      </Col>
      <Col xs={24} sm={12} lg={6}>
        <KPICard title="Bekleyen" value={orders.filter((o) => o.status === 0).length} subtitle="onay bekliyor" color="#FAAD14" icon={<ClockCircleOutlined />} />
      </Col>
      <Col xs={24} sm={12} lg={6}>
        <KPICard title="Onaylanan" value={orders.filter((o) => o.status === 1).length} subtitle="onaylı sipariş" color="#1D4ED8" icon={<CheckCircleOutlined />} />
      </Col>
      <Col xs={24} sm={12} lg={6}>
        <KPICard title="Depoya Gönderildi" value={orders.filter((o) => o.status === 2).length} subtitle="sevk edildi" color="#7C3AED" icon={<InboxOutlined />} />
      </Col>
    </Row>
  );

  const defaultKpiCards = (
    <Row gutter={[16, 16]} className="mb-6">
      <Col xs={24} sm={12} lg={6}>
        <KPICard title="Toplam Sipariş" value={orders.length} subtitle="Kayıt" color="#FF7A00" icon={<ShoppingCartOutlined />} />
      </Col>
      <Col xs={24} sm={12} lg={6}>
        <KPICard title="Onay Bekleyen" value={orders.filter((o) => o.status === 0).length} subtitle="pending onay" color="#FAAD14" icon={<ClockCircleOutlined />} />
      </Col>
      <Col xs={24} sm={12} lg={6}>
        <KPICard title="Onaylanan" value={orders.filter((o) => o.status === 1).length} subtitle="onaylı sipariş" color="#1D4ED8" icon={<CheckCircleOutlined />} />
      </Col>
      <Col xs={24} sm={12} lg={6}>
        <KPICard title="Tamamlanan" value={orders.filter((o) => o.status === 2).length} subtitle="tamamlandı/sevk" color="#059669" icon={<CarOutlined />} />
      </Col>
    </Row>
  );

  return (
    <div className="p-6 space-y-5">
      {/* Page Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 style={{ color: '#0F172A', fontWeight: 700, margin: 0, fontSize: 22 }}>
            <ShoppingCartOutlined style={{ color: '#FF7A00', marginRight: 10, verticalAlign: 'middle' }} />
            {isSupplier() ? 'B2B Sipariş Yönetimi' : 'Sipariş Yönetimi'}
          </h2>
          <p style={{ color: '#64748B', margin: '4px 0 0', fontSize: 14 }}>
            {isSupplier() ? 'Depo siparişlerini görüntüleyin ve takip edin.' : 'Tüm tedarik siparişlerini görüntüleyin ve yönetin.'}
          </p>
        </div>
        {!isSupplier() && (
          <Button type="primary" icon={<PlusOutlined />} onClick={showAddOrderModal} size="large"
            style={{ background: '#FF7A00', borderColor: '#FF7A00', borderRadius: 10 }}>
            Yeni Sipariş
          </Button>
        )}
      </div>

      {/* KPI Cards - Modern White Surface */}
      {isSupplier() ? supplierKpiCards : defaultKpiCards}

      {/* Table Card */}
      <Card
        className="shadow-sm rounded-xl overflow-hidden"
        styles={{ header: { borderBottom: '1px solid #F1F5F9', padding: '16px 20px' }, body: { padding: 0 } }}
        title={<span style={{ fontSize: 15, fontWeight: 600, color: '#0F172A' }}>{isSupplier() ? 'Depo Sipariş Listesi' : 'Sipariş Listesi'}</span>}
      >
        <Table dataSource={orders} columns={orderColumns} rowKey="id" loading={loading} bordered={false} size="middle" locale={{ emptyText: <Text type="secondary">Henüz sipariş kaydı bulunmuyor.</Text> }} />
      </Card>

      {!isSupplier() && (
        <>
          {/* ANA SİPARİŞ MODALI */}
          <Modal
            title={editingOrderId ? "Sipariş Bilgilerini Düzenle" : "Yeni Sipariş ve İçerik Oluştur"}
            open={isOrderModalVisible}
            onCancel={() => setIsOrderModalVisible(false)}
            width={780}
            footer={null}
          >
            <Form form={orderForm} layout="vertical" onFinish={handleOrderSave}>
              <Row gutter={16}>
                {!isPharmacy() && (
                  <Col span={12}>
                    <Form.Item name="pharmacyId" label="Siparişi Veren Eczane" rules={[{ required: true, message: 'Eczane seçiniz' }]}>
                      <Select placeholder="Eczane Seçin" showSearch optionFilterProp="children">
                        {pharmacies.map(p => <Select.Option key={p.id} value={p.id}>{p.name}</Select.Option>)}
                      </Select>
                    </Form.Item>
                  </Col>
                )}
                <Col span={isPharmacy() ? 24 : 12}>
                  <Form.Item name="warehouseId" label="Hedef Depo" rules={[{ required: true, message: 'Depo seçiniz' }]}>
                    <Select placeholder="Depo Seçin" showSearch optionFilterProp="children">
                      {warehouses.map(w => <Select.Option key={w.id} value={w.id}>{w.name}</Select.Option>)}
                    </Select>
                  </Form.Item>
                </Col>
                <Col span={6}>
                  <Form.Item name="orderNumber" label="Sipariş Numarası" rules={[{ required: true, max: 50 }]}>
                    <Input placeholder="ORD-2026-001" />
                  </Form.Item>
                </Col>
                <Col span={6}>
                  <Form.Item name="orderDate" label="Sipariş Tarihi" rules={[{ required: true }]}>
                    <DatePicker format="DD/MM/YYYY" style={{ width: '100%' }} />
                  </Form.Item>
                </Col>
              </Row>

              <Row gutter={16}>
                {editingOrderId && (
                  <Col span={8}>
                    <Form.Item name="status" label="Sipariş Durumu">
                      <Select>
                        <Select.Option value={0}>Bekliyor</Select.Option>
                        <Select.Option value={1}>Onaylandı</Select.Option>
                        <Select.Option value={2}>Tamamlandı/Sevk Edildi</Select.Option>
                        <Select.Option value={3}>İptal Edildi</Select.Option>
                        <Select.Option value={4}>Kısmi Onaylandı</Select.Option>
                      </Select>
                    </Form.Item>
                  </Col>
                )}
                <Col span={editingOrderId ? 16 : 24}>
                  <Form.Item name="notes" label="Sipariş Notu">
                    <Input placeholder="Örn: Acil sevkiyat, soğuk zincir dikkat vb." />
                  </Form.Item>
                </Col>
              </Row>

              {!editingOrderId && (
                <>
                  <Divider style={{ margin: '12px 0' }}>Sipariş Edilecek İlaçlar (Canlı Depo Stoklu)</Divider>
                  <Form.List name="items">
                    {(fields, { add, remove }) => (
                      <>
                        {fields.map(({ key, name, ...restField }) => (
                          <Row key={key} gutter={12} align="middle" style={{ marginBottom: 8 }}>
                            <Col span={15}>
                              <Form.Item
                                {...restField}
                                name={[name, 'drugId']}
                                rules={[{ required: true, message: 'İlaç seçin' }]}
                                style={{ marginBottom: 0 }}
                              >
                                <Select
                                  placeholder="İlaç Seçin (Anlık Stok Gösterimli)"
                                  showSearch
                                  optionFilterProp="label"
                                >
                                  {renderDrugOptions()}
                                </Select>
                              </Form.Item>
                            </Col>
                            <Col span={7}>
                              <Form.Item
                                {...restField}
                                name={[name, 'requestedQuantity']}
                                rules={[{ required: true, message: 'Miktar girin' }]}
                                style={{ marginBottom: 0 }}
                              >
                                <InputNumber placeholder="Kutu Adedi" min={1} style={{ width: '100%' }} suffix="Kutu" />
                              </Form.Item>
                            </Col>
                            <Col span={2} style={{ textAlign: 'center' }}>
                              {fields.length > 1 && (
                                <MinusCircleOutlined
                                  onClick={() => remove(name)}
                                  style={{ color: '#ff4d4f', fontSize: 18, cursor: 'pointer' }}
                                />
                              )}
                            </Col>
                          </Row>
                        ))}
                        <Form.Item style={{ marginTop: 12 }}>
                          <Button type="dashed" onClick={() => add({ requestedQuantity: 10 })} block icon={<PlusOutlined />}>
                            Başka İlaç Satırı Ekle
                          </Button>
                        </Form.Item>
                      </>
                    )}
                  </Form.List>
                </>
              )}

              <Form.Item style={{ textAlign: 'right', margin: '16px 0 0 0' }}>
                <Button onClick={() => setIsOrderModalVisible(false)} style={{ marginRight: '8px' }}>İptal</Button>
                <Button type="primary" htmlType="submit" loading={submitting}>
                  {editingOrderId ? 'Güncelle' : 'Siparişi ve Kalemleri Oluştur'}
                </Button>
              </Form.Item>
            </Form>
          </Modal>

          {/* DETAY DRAWER */}
          <Drawer
            title={selectedOrder ? `${selectedOrder.orderNumber} - Sipariş ve Stok Onay Yönetimi` : 'Sipariş Detayları'}
            open={isDetailDrawerVisible}
            onClose={() => setIsDetailDrawerVisible(false)}
            size={880}
            extra={
              orderItems.length > 0 && (
                <Button
                  type="primary"
                  icon={<CheckOutlined />}
                  loading={loadingItems}
                  disabled={loadingItems}
                  onClick={handleApproveAllItems}
                  style={{ background: 'linear-gradient(135deg, #ff7a00, #ff9e4d)', borderColor: 'transparent', borderRadius: 10 }}
                >
                  Stok Dahilinde Tümünü Onayla
                </Button>
              )
            }
          >
            {selectedOrder && (
              <>
                <Descriptions bordered size="small" column={2} style={{ marginBottom: 20 }}>
                  <Descriptions.Item label={isSupplier() ? 'Sipariş Veren Depo' : 'Eczane'}>
                    <Text strong>{getCounterpartyName(selectedOrder)}</Text>
                  </Descriptions.Item>
                  <Descriptions.Item label="Sipariş Durumu">
                    {getStatusTag(selectedOrder.status)}
                  </Descriptions.Item>
                  <Descriptions.Item label="Sipariş Tarihi">
                    {selectedOrder.orderDate ? new Date(selectedOrder.orderDate).toLocaleDateString('tr-TR') : '-'}
                  </Descriptions.Item>
                  <Descriptions.Item label="Notlar">
                    {selectedOrder.notes || '-'}
                  </Descriptions.Item>
                </Descriptions>

                <Card size="small" title="Siparişe Yeni İlaç Ekle" style={{ marginBottom: 16, background: '#fafafa' }}>
                  <Form form={itemForm} layout="inline" onFinish={handleAddItem}>
                    <Form.Item name="drugId" rules={[{ required: true, message: 'İlaç Seçin' }]} style={{ flex: 1 }}>
                      <Select placeholder="İlaç Seçin (Canlı Stok)" style={{ width: '100%' }} showSearch optionFilterProp="label">
                        {renderDrugOptions()}
                      </Select>
                    </Form.Item>
                    <Form.Item name="requestedQuantity" rules={[{ required: true, message: 'Miktar' }]}>
                      <InputNumber placeholder="Miktar" min={1} style={{ width: 140 }} suffix="Kutu" />
                    </Form.Item>
                    <Form.Item style={{ marginRight: 0 }}>
                      <Button type="primary" htmlType="submit" icon={<PlusOutlined />} disabled={loadingItems}>Ekle</Button>
                    </Form.Item>
                  </Form>
                </Card>

                <Table
                  dataSource={orderItems}
                  columns={itemColumns}
                  rowKey="id"
                  pagination={false}
                  size="middle"
                  loading={loadingItems}
                  bordered
                  locale={{ emptyText: <Empty description="Bu siparişte henüz ilaç kalemi bulunmuyor." /> }}
                />
              </>
            )}
          </Drawer>
        </>
      )}
    </div>
  );
}