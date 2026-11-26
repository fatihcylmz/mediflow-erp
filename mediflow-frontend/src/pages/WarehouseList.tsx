import { useEffect, useState } from 'react';
import { Table, Typography, Card, Button, Modal, Form, Input, Switch, Space, Popconfirm, Tag, Row, Col, Divider, Avatar, Badge, Descriptions, Statistic } from 'antd';
import { App } from 'antd';
import { DatabaseOutlined, PlusOutlined, EditOutlined, DeleteOutlined, ApartmentOutlined, EnvironmentOutlined, UserOutlined, FireOutlined, BulbOutlined, InboxOutlined, ShoppingOutlined, WarningOutlined, TruckOutlined } from '@ant-design/icons';
import api from '../services/api';
import { KPICard } from '../components/charts/DashboardCharts';

const { Title, Text } = Typography;

interface Warehouse {
  id: string;
  name: string;
  locationAddress: string;
  managerName: string;
  hasColdStorage: boolean;
}

interface StockBatch {
  id: string;
  drugId: string;
  lotNumber: string;
  quantity: number;
  reservedQuantity: number;
  expirationDate: string;
}

interface ShipmentMovement {
  id: string;
  trackingNumber: string;
  status: number;
  shipmentDate: string;
}

export default function WarehouseList() {
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [isModalVisible, setIsModalVisible] = useState<boolean>(false);
  const [form] = Form.useForm();
  const [editingId, setEditingId] = useState<string | null>(null);
  const role = localStorage.getItem('role') || '';
  const isAdmin = role === 'admin';
  const isWarehouse = role === 'warehouse';
  const { message } = App.useApp();

  // Kendi depo profil verileri (sadece warehouse rolü için)
  const [myWarehouse, setMyWarehouse] = useState<Warehouse | null>(null);
  const [stockBatches, setStockBatches] = useState<StockBatch[]>([]);
  const [shipments, setShipments] = useState<ShipmentMovement[]>([]);

  useEffect(() => {
    fetchWarehouses();
  }, []);

  const fetchWarehouses = async () => {
    try {
      setLoading(true);
      const response = await api.get('/api/app/warehouse');
      setWarehouses(response.data.items || []);
    } catch (error) {
      message.error('Depolar yüklenirken bir hata oluştu.');
    } finally {
      setLoading(false);
    }
  };

  const fetchMyWarehouseProfile = async () => {
    try {
      const res = await api.get('/api/app/warehouse');
      const items = res.data.items || [];
      // Depo ayse kullanıcısı için "Ana Lojistik Dağıtım Merkezi" depo
      const my = items.find((w: Warehouse) => w.name === 'Ana Lojistik Dağıtım Merkezi') || items[0] || null;
      setMyWarehouse(my);

      if (my) {
        const [stockRes, shipRes] = await Promise.all([
          api.get('/api/app/stock-batch'),
          api.get('/api/app/shipment'),
        ]);
        const allStock = stockRes.data.items || [];
        const allShips = shipRes.data.items || [];
        setStockBatches(allStock.filter((s: any) => s.warehouseId === my.id));
        setShipments(allShips.filter((s: any) => s.warehouseId === my.id));
      }
    } catch (error) {
      message.error('Depo profili yüklenemedi.');
    }
  };

  useEffect(() => {
    if (isWarehouse) {
      fetchMyWarehouseProfile();
    }
  }, [role]);

  const showAddModal = () => {
    setEditingId(null);
    form.resetFields();
    form.setFieldsValue({ hasColdStorage: false });
    setIsModalVisible(true);
  };

  const showEditModal = (record: Warehouse) => {
    setEditingId(record.id);
    form.setFieldsValue(record);
    setIsModalVisible(true);
  };

  const handleSave = async (values: any) => {
    try {
      if (editingId) {
        await api.put(`/api/app/warehouse/${editingId}`, values);
        message.success('Depo güncellendi.');
      } else {
        await api.post('/api/app/warehouse', values);
        message.success('Yeni depo eklendi.');
      }
      setIsModalVisible(false);
      fetchWarehouses();
    } catch (error) {
      message.error('Depo kaydedilemedi.');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await api.delete(`/api/app/warehouse/${id}`);
      message.success('Depo silindi.');
      fetchWarehouses();
    } catch (error) {
      message.error('Depo silinemedi (İçinde stok bulunuyor olabilir).');
    }
  };

  const columns = [
    { title: 'Depo Adı', dataIndex: 'name', key: 'name', render: (text: string) => <Text strong>{text}</Text> },
    { title: 'Yönetici', dataIndex: 'managerName', key: 'managerName', render: (v: string) => v ? <span><UserOutlined style={{ marginRight: 6, color: '#64748b' }} />{v}</span> : '-' },
    { title: 'Adres', dataIndex: 'locationAddress', key: 'locationAddress', render: (v: string) => v ? <span><EnvironmentOutlined style={{ marginRight: 6, color: '#ff7a00' }} />{v}</span> : '-' },
    {
      title: 'Soğuk Zincir',
      dataIndex: 'hasColdStorage',
      key: 'hasColdStorage',
      render: (has: boolean) => has
        ? <Tag color="blue" style={{ borderRadius: 20, padding: '2px 10px', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 4 }}><FireOutlined /> Aktif</Tag>
        : <Tag color="default" style={{ borderRadius: 20, padding: '2px 10px' }}>Yok</Tag>,
    },
    {
      title: 'İşlemler',
      key: 'actions',
      render: (_: any, record: Warehouse) => (
        <Space>
          {isAdmin && <Button type="primary" ghost icon={<EditOutlined />} onClick={() => showEditModal(record)} size="small" style={{ borderRadius: 8 }} />}
          {isAdmin && (
            <Popconfirm title="Depoyu sil?" onConfirm={() => handleDelete(record.id)}>
              <Button danger icon={<DeleteOutlined />} size="small" style={{ borderRadius: 8 }} />
            </Popconfirm>
          )}
        </Space>
      ),
    }
  ];

  const coldCount = warehouses.filter(w => w.hasColdStorage).length;

  const totalStock = stockBatches.reduce((sum, b) => sum + b.quantity, 0);
  const activeLotCount = stockBatches.length;
  const pendingShipments = shipments.filter(s => s.status === 0 || s.status === 1).length;
  const criticalStock = stockBatches.filter(b => b.quantity < 100).length;

  const getStatusDate = (dateStr: string) => dateStr ? new Date(dateStr).toLocaleDateString('tr-TR') : '-';

  if (isWarehouse) {
    return (
      <div className="space-y-4" style={{ padding: '24px', height: '100%' }}>
        {/* Üst Tesis Kimlik Kartı */}
        <Card className="rounded-xl shadow-sm border border-[#E2E8F0]" styles={{ body: { padding: 0 } }}>
          <div style={{ padding: '24px 32px', background: 'linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%)', borderBottom: '1px solid #bae6fd' }}>
            <Row align="middle" gutter={16}>
              <Col xs={24} sm={4} md={2}>
                <div style={{ width: 60, height: 60, borderRadius: 16, background: 'linear-gradient(135deg, #3b82f6, #60a5fa)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <ApartmentOutlined style={{ fontSize: 28, color: 'white' }} />
                </div>
              </Col>
              <Col xs={24} sm={8} md="auto">
                <Title level={3} style={{ margin: 0, fontWeight: 800, color: '#0F172A' }}>
                  {myWarehouse?.name || 'Depo Profili Yükleniyor...'}
                </Title>
                <Text type="secondary" style={{ fontSize: 13, color: '#1e293b' }}>
                  {myWarehouse?.locationAddress || 'Adres bilgisi yok'}
                </Text>
              </Col>
              <Col xs={24} sm={6} md={4}>
                <Badge status={myWarehouse?.hasColdStorage ? 'processing' : 'default'} text={myWarehouse?.hasColdStorage ? 'Soğuk Zincir Aktif' : 'Standart Depo'} />
              </Col>
              <Col xs={24} sm={6} md={4} style={{ textAlign: 'right' }}>
                {isAdmin && (
                  <Button type="primary" icon={<EditOutlined />} onClick={() => setIsModalVisible(true)} style={{ background: 'linear-gradient(135deg, #ff7a00, #ff9e4d)', borderColor: 'transparent', borderRadius: 8 }}>
                    Bilgileri Düzenle
                  </Button>
                )}
              </Col>
            </Row>
          </div>
          <div style={{ padding: '24px 32px' }}>
            <Row gutter={[16, 16]} className="mb-6">
              <Col xs={24} sm={12} lg={6}>
                <Descriptions column={2} className="mb-4">
                  <Descriptions.Item label="Depo Kodu"><span style={{ fontWeight: 600, color: '#0F172A' }}>{myWarehouse?.id?.slice(0, 8).toUpperCase() || '-'}</span></Descriptions.Item>
                  <Descriptions.Item label="Sorumlu Yönetici"><span style={{ fontWeight: 600, color: '#0F172A' }}>{myWarehouse?.managerName || 'Ayşe Depocu'}</span></Descriptions.Item>
                  <Descriptions.Item label="Açık Adres"><span style={{ fontWeight: 600, color: '#0F172A' }}>{myWarehouse?.locationAddress || '-'}</span></Descriptions.Item>
                  <Descriptions.Item label="Soğuk Zincir Durumu"><Badge status={myWarehouse?.hasColdStorage ? 'processing' : 'default'} text={myWarehouse?.hasColdStorage ? 'Aktif' : 'Kapalı'} /></Descriptions.Item>
                </Descriptions>
              </Col>
              <Col xs={24} sm={12} lg={6}>
                <Card className="shadow-sm rounded-xl" styles={{ body: { padding: 16 } }}>
                  <div className="flex items-center justify-between mb-4">
                    <span className="text-sm font-medium text-slate-600">Sistemdeki Rol</span>
                    <Badge color="blue" text="Depo Yöneticisi" />
                  </div>
                  <div className="text-sm text-slate-500">Bu depo sadece kendi stok, sevkiyat ve envanter verilerini görebilir.</div>
                </Card>
              </Col>
            </Row>

            {/* Depoya Özel 4 Operasyonel Özet Kartı */}
            <Row gutter={[16, 16]} className="mb-6">
              <Col xs={24} sm={12} lg={3}>
                <KPICard title="Toplam Fiziksel Stok" value={totalStock} subtitle="kutu" color="#1D4ED8" icon={<InboxOutlined />} />
              </Col>
              <Col xs={24} sm={12} lg={3}>
                <KPICard title="Aktif Lot/Parti" value={activeLotCount} subtitle="depodaki partiler" color="#0EA5E9" icon={<ShoppingOutlined />} />
              </Col>
              <Col xs={24} sm={12} lg={3}>
                <KPICard title="Sevkiyat Bekleyen" value={pendingShipments} subtitle="hazırlanıyor / yolda" color="#FF7A00" icon={<TruckOutlined />} />
              </Col>
              <Col xs={24} sm={12} lg={3}>
                <KPICard title="SKT / Kritik Stok" value={criticalStock} subtitle="uyarı altı kalem" color="#DC2626" icon={<WarningOutlined />} />
              </Col>
            </Row>

            {/* Alt Detay Bölümü */}
            <Divider style={{ margin: '24px 0' }} />
            <div style={{ padding: '0 8px' }}>
              <Row align="middle" gutter={16} style={{ marginBottom: 16 }}>
                <Col span={24}>
                  <Title level={4} style={{ margin: 0, fontWeight: 700 }}>
                    <InboxOutlined style={{ color: '#ff7a00', marginRight: 8 }} />
                    Aktif İlaç Partileri & Son Sevkiyatlar
                  </Title>
                </Col>
              </Row>
              <Row gutter={[16, 16]}>
                <Col xs={24} lg={12}>
                  <Card className="shadow-sm rounded-xl overflow-hidden" styles={{ header: { borderBottom: '1px solid #F1F5F9', padding: '12px 20px' }, body: { padding: '16px 20px' } }}
                    title={<div className="flex items-center gap-2"><DatabaseOutlined style={{ color: '#1D4ED8' }} /><span style={{ fontSize: 14, fontWeight: 600, color: '#0F172A' }}>Depodaki Parti Listesi</span></div>}>
                    <Table
                      dataSource={stockBatches.slice(0, 8)}
                      columns={[
                        { title: 'Lot No', dataIndex: 'lotNumber', key: 'lotNumber', render: (t: string) => <Text strong>{t}</Text> },
                        { title: 'Miktar', dataIndex: 'quantity', key: 'quantity', render: (q: number) => <Text strong>{q} Kutu</Text> },
                        { title: 'SKT', dataIndex: 'expirationDate', key: 'expirationDate', render: (d: string) => <Text type={new Date(d) < new Date() ? 'danger' : undefined}>{getStatusDate(d)}</Text> },
                      ]}
                      rowKey="id"
                      size="small"
                      pagination={false}
                      locale={{ emptyText: <Text type="secondary">Henüz stok kaydı yok.</Text> }}
                    />
                  </Card>
                </Col>
                <Col xs={24} lg={12}>
                  <Card className="shadow-sm rounded-xl overflow-hidden" styles={{ header: { borderBottom: '1px solid #F1F5F9', padding: '12px 20px' }, body: { padding: '16px 20px' } }}
                    title={<div className="flex items-center gap-2"><TruckOutlined style={{ color: '#FF7A00' }} /><span style={{ fontSize: 14, fontWeight: 600, color: '#0F172A' }}>Son Sevkiyat Hareketleri</span></div>}>
                    <Table
                      dataSource={shipments.slice(0, 8).map((s, i) => ({ ...s, key: i.toString() }))}
                      columns={[
                        { title: 'Takip No', dataIndex: 'trackingNumber', key: 'trackingNumber', width: 140, render: (t: string) => <Text strong>{t}</Text> },
                        { title: 'Tarih', dataIndex: 'shipmentDate', key: 'shipmentDate', width: 130, render: (d: string) => getStatusDate(d) },
                        { title: 'Durum', dataIndex: 'status', key: 'status', width: 110, render: (st: number) => {
                          const map: Record<string, string> = { '0': 'Hazırlanıyor', '1': 'Yola Çıktı', '2': 'Teslim Edildi', '3': 'İptal Edildi' };
                          return <Tag color={st === 2 ? 'success' : st === 3 ? 'error' : 'processing'}>{map[String(st)] || 'Bilinmiyor'}</Tag>;
                        }},
                      ]}
                      rowKey="id"
                      size="small"
                      pagination={false}
                      locale={{ emptyText: <Text type="secondary">Henüz sevkiyat kaydı yok.</Text> }}
                    />
                  </Card>
                </Col>
              </Row>
            </div>
          </div>
        </Card>

        {/* Bilgileri Düzenle Modalı */}
        <Modal
          title={
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{ width: 32, height: 32, borderRadius: 8, background: 'linear-gradient(135deg, #3b82f6, #60a5fa)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <ApartmentOutlined style={{ fontSize: 16, color: 'white' }} />
              </div>
              <span style={{ fontWeight: 700 }}>{editingId ? 'Depoyu Düzenle' : 'Depo Bilgilerini Güncelle'}</span>
            </div>
          }
          open={isModalVisible}
          onCancel={() => setIsModalVisible(false)}
          footer={null}
          width={600}
          styles={{ body: { paddingTop: 16 } }}
        >
          <Form form={form} layout="vertical" onFinish={handleSave}>
            <Form.Item name="name" label="Depo Adı" rules={[{ required: true, max: 128, message: 'Depo adı zorunludur' }]}>
              <Input maxLength={128} showCount prefix={<DatabaseOutlined style={{ color: '#3b82f6' }} />} placeholder="Depo adını girin" style={{ borderRadius: 10 }} />
            </Form.Item>

            <Form.Item name="managerName" label="Depo Yöneticisi">
              <Input prefix={<UserOutlined style={{ color: '#64748b' }} />} placeholder="Yönetici adı soyadı" style={{ borderRadius: 10 }} />
            </Form.Item>

            <Form.Item name="locationAddress" label="Adres">
              <Input.TextArea rows={2} placeholder="Depo adresini girin" style={{ borderRadius: 10 }} />
            </Form.Item>

            <Form.Item name="hasColdStorage" label="Soğuk Zincir Var mı?" valuePropName="checked">
              <Switch checkedChildren={<FireOutlined />} unCheckedChildren="Kapalı" />
            </Form.Item>

            <Divider style={{ margin: '16px 0 20px' }} />

            <div style={{ textAlign: 'right', marginTop: 0 }}>
              <Button onClick={() => setIsModalVisible(false)} style={{ marginRight: 8, borderRadius: 8, height: 40, padding: '0 16px' }}>
                İptal
              </Button>
              <Button type="primary" htmlType="submit" style={{
                borderRadius: 8, height: 40, padding: '0 24px',
                background: 'linear-gradient(135deg, #3b82f6, #60a5fa)', borderColor: 'transparent', fontWeight: 600
              }}>
                Kaydet
              </Button>
            </div>
          </Form>
        </Modal>
      </div>
    );
  }

  return (
    <div className="space-y-4" style={{ padding: 0 }}>
      {/* Header Section */}
      <Card
        className="rounded-xl shadow-sm border-0 bg-white"
        styles={{ body: { padding: 0 } }}
      >
        <div style={{ padding: '20px 24px', borderBottom: '1px solid #f1f5f9' }}>
          <Row align="middle" gutter={16}>
            <Col>
              <div style={{ width: 44, height: 44, borderRadius: 12, background: 'linear-gradient(135deg, #3b82f6, #60a5fa)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <ApartmentOutlined style={{ fontSize: 22, color: 'white' }} />
              </div>
            </Col>
            <Col flex="auto">
              <Title level={4} style={{ margin: 0, fontWeight: 800 }}>Depolar</Title>
              <Text type="secondary" style={{ fontSize: 13 }}>Tüm depoları ve soğuk zincir bilgilerini yönetin</Text>
            </Col>
            <Col>
              {isAdmin && (
                <Button type="primary" icon={<PlusOutlined />} onClick={showAddModal} size="large" style={{
                  background: 'linear-gradient(135deg, #3b82f6, #60a5fa)', borderColor: 'transparent',
                  borderRadius: 10, height: 42, fontWeight: 600, boxShadow: '0 4px 12px rgba(59,130,246,0.3)'
                }}>
                  Yeni Depo Ekle
                </Button>
              )}
            </Col>
          </Row>
        </div>

        {/* KPI Cards - Modern White Surface */}
        <Row gutter={[16, 16]} className="mb-6">
          <Col xs={24} sm={12} lg={8}>
            <KPICard title="Toplam Depo" value={warehouses.length} subtitle="depovariante" color="#1D4ED8" icon={<DatabaseOutlined />} />
          </Col>
          <Col xs={24} sm={12} lg={8}>
            <KPICard title="Soğuk Zincir Aktif" value={coldCount} subtitle="soğuk zincir depolara sahip" color="#0EA5E9" icon={<FireOutlined />} />
          </Col>
          <Col xs={24} sm={12} lg={8}>
            <KPICard title="Soğuk Zincir Yok" value={warehouses.length - coldCount} subtitle="standart depo" color="#10B981" icon={<BulbOutlined />} />
          </Col>
        </Row>

        <div style={{ padding: '0 24px 24px' }}>
          <Table
            dataSource={warehouses}
            columns={columns}
            rowKey="id"
            loading={loading}
            size="middle"
            style={{ borderRadius: 12, overflow: 'hidden' }}
            className="border border-slate-200 rounded-xl"
            rowClassName={(record, index) => index % 2 === 0 ? 'bg-slate-50' : ''}
            pagination={{ pageSize: 10, showSizeChanger: true, showTotal: (t) => `Toplam ${t} kayıt` }}
          />
        </div>
      </Card>

      {/* Add/Edit Modal - Modern Design */}
      <Modal
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 32, height: 32, borderRadius: 8, background: 'linear-gradient(135deg, #3b82f6, #60a5fa)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <ApartmentOutlined style={{ fontSize: 16, color: 'white' }} />
            </div>
            <span style={{ fontWeight: 700 }}>{editingId ? 'Depoyu Düzenle' : 'Yeni Depo Ekle'}</span>
          </div>
        }
        open={isModalVisible}
        onCancel={() => setIsModalVisible(false)}
        footer={null}
        width={600}
        styles={{ body: { paddingTop: 16 } }}
      >
        <Form form={form} layout="vertical" onFinish={handleSave}>
          <Form.Item name="name" label="Depo Adı" rules={[{ required: true, max: 128, message: 'Depo adı zorunludur' }]}>
            <Input maxLength={128} showCount prefix={<DatabaseOutlined style={{ color: '#3b82f6' }} />} placeholder="Depo adını girin" style={{ borderRadius: 10 }} />
          </Form.Item>

          <Form.Item name="managerName" label="Depo Yöneticisi">
            <Input prefix={<UserOutlined style={{ color: '#64748b' }} />} placeholder="Yönetici adı soyadı" style={{ borderRadius: 10 }} />
          </Form.Item>

          <Form.Item name="locationAddress" label="Adres">
            <Input.TextArea rows={2} placeholder="Depo adresini girin" style={{ borderRadius: 10 }} />
          </Form.Item>

          <Form.Item name="hasColdStorage" label="Soğuk Zincir Var mı?" valuePropName="checked">
            <Switch checkedChildren={<FireOutlined />} unCheckedChildren="Kapalı" />
          </Form.Item>

          <Divider style={{ margin: '16px 0 20px' }} />

          <div style={{ textAlign: 'right', marginTop: 0 }}>
            <Button onClick={() => setIsModalVisible(false)} style={{ marginRight: 8, borderRadius: 8, height: 40, padding: '0 16px' }}>
              İptal
            </Button>
            <Button type="primary" htmlType="submit" style={{
              borderRadius: 8, height: 40, padding: '0 24px',
              background: 'linear-gradient(135deg, #3b82f6, #60a5fa)', borderColor: 'transparent', fontWeight: 600
            }}>
              Kaydet
            </Button>
          </div>
        </Form>
      </Modal>
    </div>
  );
}
