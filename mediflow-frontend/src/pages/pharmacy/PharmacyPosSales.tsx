import React, { useState, useEffect } from 'react';
import { Card, Table, Button, Modal, Form, Input, Select, Space, Tag, message, Row, Col, Statistic, Badge, Divider } from 'antd';
import { PlusOutlined, ShoppingCartOutlined, DollarOutlined, DeleteOutlined, ShoppingOutlined, CreditCardOutlined } from '@ant-design/icons';
import api from '../../services/api';

interface PharmacyStockItem {
  id: string;
  drugId: string;
  drugName: string;
  lotNumber: string;
  expirationDate: string;
  quantity: number;
  unitPrice: number;
  supplierName?: string;
}

interface SaleItem {
  id: string;
  drugId: string;
  drugName: string;
  lotNumber: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

interface Sale {
  id: string;
  invoiceNumber: string;
  saleDate: string;
  totalAmount: number;
  paymentMethod: string;
  status: string;
  items?: SaleItem[];
}

const PharmacyPosSales: React.FC = () => {
  const [sales, setSales] = useState<Sale[]>([]);
  const [pharmacyStock, setPharmacyStock] = useState<PharmacyStockItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [saleModalVisible, setSaleModalVisible] = useState(false);
  const [saleItems, setSaleItems] = useState<SaleItem[]>([]);
  const [form] = Form.useForm();
  const [pharmacyName, setPharmacyName] = useState<string>('');

  useEffect(() => {
    fetchSales();
    fetchPharmacyStock();
    fetchPharmacyInfo();
  }, []);

  const fetchSales = async () => {
    setLoading(true);
    try {
      const response = await api.get('/api/app/sale?skipCount=0&maxResultCount=100');
      setSales(response.data?.data?.items ?? response.data?.items ?? []);
    } catch (error: any) {
      if (error?.response?.status === 401) {
        localStorage.removeItem('token');
        window.location.href = '/';
        return;
      }
      message.error('Satışlar yüklenemedi');
    } finally {
      setLoading(false);
    }
  };

  const fetchPharmacyStock = async () => {
    try {
      const response = await api.get('/api/app/pharmacy-stock?skipCount=0&maxResultCount=200');
      setPharmacyStock(response.data?.data?.items ?? response.data?.items ?? []);
    } catch (error) {
      message.error('Stok bilgileri yüklenemedi');
    }
  };

  const fetchPharmacyInfo = () => {
    try {
      const token = localStorage.getItem('token');
      if (token) {
        const payload = JSON.parse(atob(token.split('.')[1]));
        const name = payload['PharmacyName'] || payload['pharmacyName'];
        if (name) setPharmacyName(name);
      }
    } catch (error) {
      console.log('Pharmacy info not available');
    }
  };

  const handleAddItem = (values: any) => {
    const stockItem = pharmacyStock.find(s => s.drugId === values.drugId);
    if (!stockItem) {
      message.error('İlaç bulunamadı');
      return;
    }

    if (values.quantity > stockItem.quantity) {
      message.error(`Stokta sadece ${stockItem.quantity} adet var`);
      return;
    }

    const existingIndex = saleItems.findIndex(item =>
      item.drugId === values.drugId && item.lotNumber === values.lotNumber
    );

    const newItem: SaleItem = {
      id: `${values.drugId}-${values.lotNumber}-${Date.now()}`,
      drugId: values.drugId,
      drugName: stockItem.drugName,
      lotNumber: values.lotNumber || stockItem.lotNumber,
      quantity: values.quantity,
      unitPrice: values.unitPrice,
      total: values.quantity * values.unitPrice
    };

    if (existingIndex >= 0) {
      const updatedItems = [...saleItems];
      updatedItems[existingIndex] = {
        ...updatedItems[existingIndex],
        quantity: updatedItems[existingIndex].quantity + values.quantity,
        total: (updatedItems[existingIndex].quantity + values.quantity) * values.unitPrice
      };
      setSaleItems(updatedItems);
    } else {
      setSaleItems([...saleItems, newItem]);
    }
    form.resetFields(['drugId', 'lotNumber', 'quantity', 'unitPrice']);
  };

  const handleRemoveItem = (itemId: string) => {
    setSaleItems(saleItems.filter(item => item.id !== itemId));
  };

  const handleCreateSale = async (values: any) => {
    if (saleItems.length === 0) {
      message.warning('En az bir ürün ekleyin');
      return;
    }

    try {
      await api.post('/api/app/sale', {
        saleDate: new Date().toISOString(),
        paymentMethod: values.paymentMethod,
        status: 'Completed',
        items: saleItems.map(item => ({
          drugId: item.drugId,
          lotNumber: item.lotNumber,
          quantity: item.quantity,
          unitPrice: item.unitPrice
        }))
      });
      message.success('Satış başarıyla tamamlandı');
      setSaleModalVisible(false);
      form.resetFields();
      setSaleItems([]);
      fetchSales();
      fetchPharmacyStock();
    } catch (error: any) {
      message.error(error?.response?.data?.error?.message || 'Satış oluşturulamadı');
    }
  };

  const getPaymentMethodText = (method: string) => {
    const texts: Record<string, string> = {
      Cash: 'Nakit',
      HavaleEFT: 'Havale/EFT',
      CreditCard: 'Kredi Kartı',
      Check: 'Çek'
    };
    return texts[method] || method;
  };

  const getStatusColor = (status: string) => {
    const colors: Record<string, string> = {
      Completed: 'green',
      Pending: 'orange',
      Cancelled: 'red'
    };
    return colors[status] || 'default';
  };

  const getStatusText = (status: string) => {
    const texts: Record<string, string> = {
      Completed: 'Tamamlandı',
      Pending: 'Beklemede',
      Cancelled: 'İptal Edildi'
    };
    return texts[status] || status;
  };

  const totalAmount = saleItems.reduce((sum, item) => sum + item.total, 0);

  const columns = [
    {
      title: 'Fatura No',
      dataIndex: 'invoiceNumber',
      key: 'invoiceNumber',
      width: 150,
      render: (text: string) => <span style={{ fontWeight: 600, color: '#1D4ED8' }}>{text}</span>
    },
    {
      title: 'Satış Tarihi',
      dataIndex: 'saleDate',
      key: 'saleDate',
      width: 150,
      render: (date: string) => date ? new Date(date).toLocaleDateString('tr-TR') : '-'
    },
    {
      title: 'Toplam Tutar',
      dataIndex: 'totalAmount',
      key: 'totalAmount',
      width: 150,
      align: 'right' as const,
      render: (amount: number) => new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(amount)
    },
    {
      title: 'Ödeme Yöntemi',
      dataIndex: 'paymentMethod',
      key: 'paymentMethod',
      width: 130,
      render: (method: string) => <Tag color="blue">{getPaymentMethodText(method)}</Tag>
    },
    {
      title: 'Durum',
      dataIndex: 'status',
      key: 'status',
      width: 120,
      render: (status: string) => <Tag color={getStatusColor(status)}>{getStatusText(status)}</Tag>
    }
  ];

  const todaySales = sales.filter(s => {
    const today = new Date().toDateString();
    return new Date(s.saleDate).toDateString() === today;
  });

  const todayAmount = todaySales.reduce((sum, s) => sum + s.totalAmount, 0);

  return (
    <div style={{ padding: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div>
            <h2 style={{ margin: 0, color: '#0F172A', fontSize: 24, fontWeight: 700 }}>Satışlar / POS</h2>
            <p style={{ margin: '4px 0 0', color: '#64748B', fontSize: 14 }}>Eczane satışlarınızı yönetin</p>
          </div>
          <Card style={{ borderColor: '#E2E8F0', borderWidth: 2, borderRadius: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 16px' }}>
              <ShoppingOutlined style={{ color: '#1D4ED8', fontSize: 18 }} />
              <div>
                <div style={{ fontSize: 12, color: '#64748B', fontWeight: 600, textTransform: 'uppercase' }}>Aktif Eczane</div>
                <div style={{ fontSize: 14, color: '#0F172A', fontWeight: 600 }}>{pharmacyName || 'Yükleniyor...'}</div>
              </div>
            </div>
          </Card>
        </div>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => setSaleModalVisible(true)}
          size="large"
          style={{ background: '#1D4ED8', borderColor: '#1D4ED8' }}
        >
          Yeni Satış
        </Button>
      </div>

      <Row gutter={16} style={{ marginBottom: 24 }}>
        <Col xs={24} sm={12}>
          <Card>
            <Statistic
              title="Bugünkü Satış Adedi"
              value={todaySales.length}
              prefix={<ShoppingCartOutlined style={{ color: '#1D4ED8' }} />}
              valueStyle={{ color: '#1D4ED8' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12}>
          <Card>
            <Statistic
              title="Bugünkü Ciro"
              value={new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY', maximumFractionDigits: 0 }).format(todayAmount)}
              prefix={<DollarOutlined style={{ color: '#059669' }} />}
              valueStyle={{ color: '#059669' }}
            />
          </Card>
        </Col>
      </Row>

      <Card>
        <Table
          columns={columns}
          dataSource={sales}
          rowKey="id"
          loading={loading}
          pagination={{ pageSize: 10, showSizeChanger: true, showTotal: (total) => `${total} satış` }}
        />
      </Card>

      <Modal
        title="Yeni POS Satışı"
        open={saleModalVisible}
        onCancel={() => {
          setSaleModalVisible(false);
          form.resetFields();
          setSaleItems([]);
        }}
        onOk={() => form.submit()}
        okText="Satışı Tamamla"
        cancelText="İptal"
        width={1000}
        destroyOnClose
      >
        <Form form={form} layout="vertical" onFinish={handleCreateSale}>
          <Card title="Eczane Bilgisi" style={{ marginBottom: 16 }} extra={<Badge status="processing" text="Bu eczane için satış yapılıyor" />} >
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 8 }}>
              <ShoppingOutlined style={{ color: '#1D4ED8', fontSize: 24 }} />
              <div>
                <div style={{ fontSize: 14, color: '#64748B' }}>Satışı Yapan Eczane</div>
                <div style={{ fontSize: 18, fontWeight: 600, color: '#0F172A' }}>{pharmacyName}</div>
              </div>
            </div>
          </Card>

          <Card title="Ürün Seçimi" style={{ marginBottom: 16 }}>
            <Form.List name="tempItem">
              {(fields, { add, remove }) => (
                <>
                  {fields.length === 0 && add()}
                  {fields.map((field, index) => (
                    <Space key={field.key} style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 8 }} align="baseline">
                      <Form.Item
                        {...field}
                        name={[field.name, 'drugId']}
                        rules={[{ required: true, message: 'İlaç seçin' }]}
                        style={{ flex: 1, minWidth: 280 }}
                      >
                        <Select
                          placeholder="İlaç seçin (Sadece bu eczanenin stokları)"
                          showSearch
                          optionFilterProp="label"
                          allowClear
                        >
                          {pharmacyStock.map(s => (
                            <Select.Option key={s.drugId} value={s.drugId} label={s.drugName}>
                              {s.drugName} - Lot: {s.lotNumber} - SKT: {s.expirationDate?.split('T')[0]} - Stok: {s.quantity} - Fiyat: {new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(s.unitPrice)}
                            </Select.Option>
                          ))}
                        </Select>
                      </Form.Item>
                      <Form.Item
                        {...field}
                        name={[field.name, 'lotNumber']}
                        rules={[{ required: true, message: 'Lot girin' }]}
                        style={{ width: 150 }}
                      >
                        <Input placeholder="Lot No" />
                      </Form.Item>
                      <Form.Item
                        {...field}
                        name={[field.name, 'quantity']}
                        rules={[{ required: true, message: 'Adet girin' }]}
                        style={{ width: 100 }}
                      >
                        <Input type="number" placeholder="Adet" min={1} />
                      </Form.Item>
                      <Form.Item
                        {...field}
                        name={[field.name, 'unitPrice']}
                        rules={[{ required: true, message: 'Fiyat girin' }]}
                        style={{ width: 140 }}
                      >
                        <Input type="number" placeholder="Birim Fiyat" min={0} step={0.01} />
                      </Form.Item>
                      <Button
                        danger
                        icon={<DeleteOutlined />}
                        onClick={() => remove(field.name)}
                        style={{ marginLeft: 8 }}
                      />
                    </Space>
                  ))}
                  <Button type="dashed" onClick={() => add()} block icon={<PlusOutlined />}>
                    Ürün Ekle
                  </Button>
                </>
              )}
            </Form.List>
          </Card>

          {saleItems.length > 0 && (
            <Card title="Sepet" style={{ marginBottom: 16 }}>
              <Table
                dataSource={saleItems}
                rowKey="id"
                columns={[
                  { title: 'İlaç', dataIndex: 'drugName', key: 'drugName', width: 200 },
                  { title: 'Lot No', dataIndex: 'lotNumber', key: 'lotNumber', width: 120 },
                  { title: 'Adet', dataIndex: 'quantity', key: 'quantity', width: 80, align: 'center' as const },
                  { title: 'Birim Fiyat', dataIndex: 'unitPrice', key: 'unitPrice', width: 130, align: 'right' as const, render: (v: number) => new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(v) },
                  { title: 'Tutar', dataIndex: 'total', key: 'total', width: 130, align: 'right' as const, render: (v: number) => <strong>{new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(v)}</strong> },
                  { title: 'İşlem', key: 'action', width: 60, render: (_, record: SaleItem) => <Button danger size="small" icon={<DeleteOutlined />} onClick={() => handleRemoveItem(record.id)} /> }
                ]}
                pagination={false}
                bordered
              />
              <Divider />
              <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 16, marginTop: 12 }}>
                <Statistic
                  title="Toplam Tutar"
                  value={new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(totalAmount)}
                  valueStyle={{ fontSize: 24, color: '#059669' }}
                />
              </div>
            </Card>
          )}

          <Form.Item
            label="Ödeme Yöntemi"
            name="paymentMethod"
            rules={[{ required: true, message: 'Ödeme yöntemi seçin' }]}
          >
            <Select placeholder="Ödeme yöntemi seçin" style={{ width: '100%' }}>
              <Select.Option value="Cash" icon={<ShoppingCartOutlined />}>Nakit</Select.Option>
              <Select.Option value="HavaleEFT" icon={<CreditCardOutlined />}>Havale/EFT</Select.Option>
              <Select.Option value="CreditCard" icon={<CreditCardOutlined />}>Kredi Kartı</Select.Option>
              <Select.Option value="Check">Çek</Select.Option>
            </Select>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default PharmacyPosSales;