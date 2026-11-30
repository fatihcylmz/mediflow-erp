import React, { useState, useEffect } from 'react';
import { Card, Table, Button, Modal, Form, Input, Select, Space, Tag, message, Row, Col, Statistic, Badge } from 'antd';
import { PlusOutlined, ShoppingCartOutlined, ClockCircleOutlined, CheckCircleOutlined, CloseCircleOutlined } from '@ant-design/icons';
import api from '../../services/api';

interface Order {
  id: string;
  orderNumber: string;
  warehouseId: string;
  warehouseName?: string;
  orderDate: string;
  expectedDeliveryDate?: string;
  status: string;
  totalAmount: number;
  items?: Array<{ drugName: string; quantity: number; unitPrice: number }>;
}

interface Warehouse {
  id: string;
  name: string;
}

interface PharmacyStock {
  id: string;
  drugId: string;
  drugName: string;
  lotNumber: string;
  quantity: number;
  unitPrice: number;
}

const PharmacyOrders: React.FC = () => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [pharmacyStock, setPharmacyStock] = useState<PharmacyStock[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [selectedWarehouse, setSelectedWarehouse] = useState<string>('');
  const [form] = Form.useForm();

  useEffect(() => {
    fetchOrders();
    fetchWarehouses();
  }, []);

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const response = await api.get('/api/app/order?skipCount=0&maxResultCount=100');
      setOrders(response.data?.data?.items ?? response.data?.items ?? []);
    } catch (error: any) {
      if (error?.response?.status === 401) {
        localStorage.removeItem('token');
        window.location.href = '/';
        return;
      }
      message.error('Siparişler yüklenemedi');
    } finally {
      setLoading(false);
    }
  };

  const fetchWarehouses = async () => {
    try {
      const response = await api.get('/api/app/warehouse?skipCount=0&maxResultCount=100');
      setWarehouses(response.data?.data?.items ?? response.data?.items ?? []);
    } catch (error) {
      message.error('Depolar yüklenemedi');
    }
  };

  const fetchWarehouseStock = async (warehouseId: string) => {
    try {
      const response = await api.get(`/api/app/pharmacy-stock?warehouseId=${warehouseId}&skipCount=0&maxResultCount=200`);
      setPharmacyStock(response.data?.data?.items ?? response.data?.items ?? []);
    } catch (error) {
      message.error('Depo stokları yüklenemedi');
    }
  };

  const handleWarehouseChange = (value: string) => {
    setSelectedWarehouse(value);
    form.setFieldsValue({ items: [] });
    if (value) {
      fetchWarehouseStock(value);
    }
  };

  const handleCreateOrder = async (values: any) => {
    if (!selectedWarehouse) {
      message.warning('Lütfen hedef depo seçin');
      return;
    }
    if (!values.items || values.items.length === 0) {
      message.warning('En az bir ürün ekleyin');
      return;
    }

    try {
      await api.post('/api/app/order', {
        warehouseId: selectedWarehouse,
        orderDate: new Date().toISOString(),
        status: 'Pending',
        items: values.items.map((item: any) => ({
          drugId: item.drugId,
          lotNumber: item.lotNumber,
          quantity: item.quantity,
          unitPrice: item.unitPrice
        }))
      });
      message.success('Sipariş başarıyla oluşturuldu');
      setModalVisible(false);
      form.resetFields();
      setSelectedWarehouse('');
      setPharmacyStock([]);
      fetchOrders();
    } catch (error: any) {
      message.error(error?.response?.data?.error?.message || 'Sipariş oluşturulamadı');
    }
  };

  const getStatusColor = (status: string) => {
    const colors: Record<string, string> = {
      Pending: 'orange',
      Approved: 'blue',
      Shipped: 'cyan',
      Delivered: 'green',
      Cancelled: 'red'
    };
    return colors[status] || 'default';
  };

  const getStatusText = (status: string) => {
    const texts: Record<string, string> = {
      Pending: 'Beklemede',
      Approved: 'Onaylandı',
      Shipped: 'Sevk Edildi',
      Delivered: 'Teslim Edildi',
      Cancelled: 'İptal Edildi'
    };
    return texts[status] || status;
  };

  const columns = [
    {
      title: 'Sipariş No',
      dataIndex: 'orderNumber',
      key: 'orderNumber',
      width: 150,
      render: (text: string) => <span style={{ fontWeight: 600, color: '#1D4ED8' }}>{text}</span>
    },
    {
      title: 'Hedef Depo',
      dataIndex: 'warehouseName',
      key: 'warehouseName',
      width: 180
    },
    {
      title: 'Sipariş Tarihi',
      dataIndex: 'orderDate',
      key: 'orderDate',
      width: 150,
      render: (date: string) => date ? new Date(date).toLocaleDateString('tr-TR') : '-'
    },
    {
      title: 'Beklenen Teslimat',
      dataIndex: 'expectedDeliveryDate',
      key: 'expectedDeliveryDate',
      width: 150,
      render: (date: string) => date ? new Date(date).toLocaleDateString('tr-TR') : '-'
    },
    {
      title: 'Durum',
      dataIndex: 'status',
      key: 'status',
      width: 120,
      render: (status: string) => <Tag color={getStatusColor(status)}>{getStatusText(status)}</Tag>
    },
    {
      title: 'Toplam Tutar',
      dataIndex: 'totalAmount',
      key: 'totalAmount',
      width: 150,
      align: 'right' as const,
      render: (amount: number) => new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(amount)
    }
  ];

  const pendingCount = orders.filter(o => o.status === 'Pending').length;
  const approvedCount = orders.filter(o => o.status === 'Approved').length;
  const deliveredCount = orders.filter(o => o.status === 'Delivered').length;

  return (
    <div style={{ padding: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <div>
          <h2 style={{ margin: 0, color: '#0F172A', fontSize: 24, fontWeight: 700 }}>Siparişler</h2>
          <p style={{ margin: '4px 0 0', color: '#64748B', fontSize: 14 }}>Depolardan stok siparişlerinizi yönetin</p>
        </div>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => setModalVisible(true)}
          size="large"
          style={{ background: '#1D4ED8', borderColor: '#1D4ED8' }}
        >
          Yeni Sipariş
        </Button>
      </div>

      <Row gutter={16} style={{ marginBottom: 24 }}>
        <Col xs={24} sm={8}>
          <Card>
            <Statistic
              title="Bekleyen Siparişler"
              value={pendingCount}
              prefix={<ClockCircleOutlined style={{ color: '#F59E0B' }} />}
              valueStyle={{ color: '#F59E0B' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card>
            <Statistic
              title="Onaylanan"
              value={approvedCount}
              prefix={<CheckCircleOutlined style={{ color: '#3B82F6' }} />}
              valueStyle={{ color: '#3B82F6' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card>
            <Statistic
              title="Teslim Edilen"
              value={deliveredCount}
              prefix={<CheckCircleOutlined style={{ color: '#10B981' }} />}
              valueStyle={{ color: '#10B981' }}
            />
          </Card>
        </Col>
      </Row>

      <Card>
        <Table
          columns={columns}
          dataSource={orders}
          rowKey="id"
          loading={loading}
          pagination={{ pageSize: 10, showSizeChanger: true, showTotal: (total) => `${total} sipariş` }}
        />
      </Card>

      <Modal
        title="Yeni Sipariş Oluştur"
        open={modalVisible}
        onCancel={() => {
          setModalVisible(false);
          form.resetFields();
          setSelectedWarehouse('');
          setPharmacyStock([]);
        }}
        onOk={() => form.submit()}
        okText="Siparişi Oluştur"
        cancelText="İptal"
        width={900}
      >
        <Form form={form} layout="vertical" onFinish={handleCreateOrder}>
          <Form.Item
            label="Hedef Depo"
            name="warehouseId"
            rules={[{ required: true, message: 'Lütfen hedef depo seçin' }]}
          >
            <Select
              placeholder="Depo seçin"
              onChange={handleWarehouseChange}
              showSearch
              optionFilterProp="label"
            >
              {warehouses.map(w => (
                <Select.Option key={w.id} value={w.id} label={w.name}>
                  {w.name}
                </Select.Option>
              ))}
            </Select>
          </Form.Item>

          <Form.List name="items">
            {(fields, { add, remove }) => (
              <>
                {fields.map((field, index) => (
                  <Space key={field.key} style={{ display: 'flex', marginBottom: 8 }} align="baseline">
                    <Form.Item
                      {...field}
                      name={[field.name, 'drugId']}
                      rules={[{ required: true, message: 'İlaç seçin' }]}
                      style={{ width: 250 }}
                    >
                      <Select
                        placeholder="İlaç seçin"
                        showSearch
                        optionFilterProp="label"
                        disabled={!selectedWarehouse}
                      >
                        {pharmacyStock.map(s => (
                          <Select.Option key={s.drugId} value={s.drugId} label={`${s.drugName} - Lot: ${s.lotNumber}`}>
                            {s.drugName} - Lot: {s.lotNumber} (Stok: {s.quantity})
                          </Select.Option>
                        ))}
                      </Select>
                    </Form.Item>
                    <Form.Item
                      {...field}
                      name={[field.name, 'lotNumber']}
                      rules={[{ required: true, message: 'Lot girin' }]}
                    >
                      <Input placeholder="Lot No" style={{ width: 120 }} />
                    </Form.Item>
                    <Form.Item
                      {...field}
                      name={[field.name, 'quantity']}
                      rules={[{ required: true, message: 'Adet girin' }]}
                    >
                      <Input type="number" placeholder="Adet" style={{ width: 100 }} min={1} />
                    </Form.Item>
                    <Form.Item
                      {...field}
                      name={[field.name, 'unitPrice']}
                      rules={[{ required: true, message: 'Fiyat girin' }]}
                    >
                      <Input type="number" placeholder="Birim Fiyat" style={{ width: 120 }} min={0} step={0.01} />
                    </Form.Item>
                    {fields.length > 1 && (
                      <Button danger onClick={() => remove(field.name)}>Sil</Button>
                    )}
                  </Space>
                ))}
                <Button
                  type="dashed"
                  onClick={() => add()}
                  block
                  icon={<PlusOutlined />}
                  disabled={!selectedWarehouse}
                >
                  Ürün Ekle
                </Button>
              </>
            )}
          </Form.List>
        </Form>
      </Modal>
    </div>
  );
};

export default PharmacyOrders;