import React, { useState, useEffect } from 'react';
import { Card, Table, Button, Modal, Form, Input, Select, Space, Tag, message, Row, Col, Statistic, Badge, Drawer, Divider, Tabs, Typography } from 'antd';
import { SearchOutlined, WarningOutlined, ExclamationCircleOutlined, ClockCircleOutlined, MedicineBoxOutlined, DownloadOutlined, ShoppingCartOutlined, DollarOutlined } from '@ant-design/icons';
import api from '../../services/api';

const { Title, Text, Paragraph } = Typography;

interface PharmacyStock {
  id: string;
  drugId: string;
  drugName: string;
  drugCode?: string;
  lotNumber: string;
  expirationDate: string;
  quantity: number;
  minimumStock?: number;
  unitPrice: number;
  supplierId?: string;
  supplierName?: string;
  warehouseId?: string;
  warehouseName?: string;
  createdAt?: string;
  updatedAt?: string;
}

interface LotDetail {
  lotNumber: string;
  expirationDate: string;
  quantity: number;
  unitPrice: number;
  supplierName?: string;
  createdAt?: string;
}

const PharmacyInventory: React.FC = () => {
  const [stock, setStock] = useState<PharmacyStock[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [selectedDrug, setSelectedDrug] = useState<PharmacyStock | null>(null);
  const [drawerVisible, setDrawerVisible] = useState(false);
  const [drugLots, setDrugLots] = useState<LotDetail[]>([]);
  const [lotLoading, setLotLoading] = useState(false);

  useEffect(() => {
    fetchStock();
  }, []);

  const fetchStock = async () => {
    setLoading(true);
    try {
      const response = await api.get('/api/app/pharmacy-stock?skipCount=0&maxResultCount=500');
      const items = response.data?.data?.items ?? response.data?.items ?? [];
      setStock(items);
    } catch (error: any) {
      if (error?.response?.status === 401) {
        localStorage.removeItem('token');
        window.location.href = '/';
        return;
      }
      message.error('Stoklar yüklenemedi');
    } finally {
      setLoading(false);
    }
  };

  const fetchDrugLots = async (drugId: string) => {
    setLotLoading(true);
    try {
      const response = await api.get(`/api/app/pharmacy-stock?drugId=${drugId}&skipCount=0&maxResultCount=200`);
      const items = response.data?.data?.items ?? response.data?.items ?? [];
      setDrugLots(items.map((item: any) => ({
        lotNumber: item.lotNumber,
        expirationDate: item.expirationDate,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        supplierName: item.supplierName,
        createdAt: item.createdAt
      })));
    } catch (error) {
      message.error('Parti detayları yüklenemedi');
    } finally {
      setLotLoading(false);
    }
  };

  const handleViewLots = (drug: PharmacyStock) => {
    setSelectedDrug(drug);
    setDrawerVisible(true);
    fetchDrugLots(drug.drugId);
  };

  const filteredStock = stock.filter(item =>
    item.drugName?.toLowerCase().includes(searchText.toLowerCase()) ||
    item.drugCode?.toLowerCase().includes(searchText.toLowerCase()) ||
    item.lotNumber?.toLowerCase().includes(searchText.toLowerCase()) ||
    item.supplierName?.toLowerCase().includes(searchText.toLowerCase())
  );

  // Group by drug for KPIs
  const uniqueDrugs = new Map<string, PharmacyStock>();
  stock.forEach(item => {
    if (!uniqueDrugs.has(item.drugId)) {
      uniqueDrugs.set(item.drugId, item);
    }
  });

  const totalDrugTypes = uniqueDrugs.size;
  const criticalStockCount = Array.from(uniqueDrugs.values()).filter(d => (d.quantity ?? 0) <= (d.minimumStock ?? 10)).length;
  const lowStockCount = Array.from(uniqueDrugs.values()).filter(d => (d.quantity ?? 0) > (d.minimumStock ?? 10) && (d.quantity ?? 0) <= (d.minimumStock ?? 10) * 2).length;

  const now = new Date();
  const ninetyDaysLater = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000);
  const nearExpiryCount = stock.filter(item => {
    const expDate = new Date(item.expirationDate);
    return expDate <= ninetyDaysLater && expDate >= now;
  }).length;
  const expiredCount = stock.filter(item => new Date(item.expirationDate) < now).length;

  const columns = [
    {
      title: 'İlaç Kodu',
      dataIndex: 'drugCode',
      key: 'drugCode',
      width: 120,
      ellipsis: true
    },
    {
      title: 'İlaç Adı',
      dataIndex: 'drugName',
      key: 'drugName',
      width: 250,
      ellipsis: true,
      render: (name: string, record: PharmacyStock) => (
        <span style={{ cursor: 'pointer', color: '#1D4ED8', textDecoration: 'underline' }} onClick={() => handleViewLots(record)}>
          {name}
        </span>
      )
    },
    {
      title: 'Parti No',
      dataIndex: 'lotNumber',
      key: 'lotNumber',
      width: 130
    },
    {
      title: 'SKT',
      dataIndex: 'expirationDate',
      key: 'expirationDate',
      width: 130,
      render: (date: string) => {
        if (!date) return '-';
        const expDate = new Date(date);
        const daysDiff = Math.ceil((expDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
        const formatted = expDate.toLocaleDateString('tr-TR');
        if (daysDiff < 0) {
          return <Tag color="red">{formatted} (Miadı Doldu)</Tag>;
        }
        if (daysDiff <= 30) {
          return <Tag color="red">{formatted} ({daysDiff} Gün)</Tag>;
        }
        if (daysDiff <= 90) {
          return <Tag color="orange">{formatted} ({daysDiff} Gün)</Tag>;
        }
        if (daysDiff <= 180) {
          return <Tag color="yellow">{formatted} ({daysDiff} Gün)</Tag>;
        }
        return <span>{formatted}</span>;
      }
    },
    {
      title: 'Miktar',
      dataIndex: 'quantity',
      key: 'quantity',
      width: 100,
      align: 'center' as const,
      render: (qty: number, record: PharmacyStock) => {
        const minStock = record.minimumStock ?? 10;
        if (qty <= minStock) {
          return <span style={{ color: '#DC2626', fontWeight: 700 }}>{qty}</span>;
        }
        if (qty <= minStock * 2) {
          return <span style={{ color: '#F59E0B', fontWeight: 600 }}>{qty}</span>;
        }
        return <span>{qty}</span>;
      }
    },
    {
      title: 'Min. Stok',
      dataIndex: 'minimumStock',
      key: 'minimumStock',
      width: 100,
      align: 'center' as const
    },
    {
      title: 'Birim Fiyat',
      dataIndex: 'unitPrice',
      key: 'unitPrice',
      width: 130,
      align: 'right' as const,
      render: (price: number) => new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(price)
    },
    {
      title: 'Tedarikçi',
      dataIndex: 'supplierName',
      key: 'supplierName',
      width: 180,
      ellipsis: true
    },
    {
      title: 'Durum',
      key: 'status',
      width: 130,
      render: (_: any, record: PharmacyStock) => {
        const qty = record.quantity ?? 0;
        const minStock = record.minimumStock ?? 10;
        const expDate = new Date(record.expirationDate);
        const daysDiff = Math.ceil((expDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

        if (daysDiff < 0) return <Tag color="red">SKT Geçmiş</Tag>;
        if (daysDiff <= 30) return <Tag color="red">Kritik SKT</Tag>;
        if (daysDiff <= 90) return <Tag color="orange">SKT Yaklaşıyor</Tag>;
        if (qty <= minStock) return <Tag color="red">Kritik Stok</Tag>;
        if (qty <= minStock * 2) return <Tag color="orange">Düşük Stok</Tag>;
        return <Tag color="green">Normal</Tag>;
      }
    }
  ];

  return (
    <div style={{ padding: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <div>
          <h2 style={{ margin: 0, color: '#0F172A', fontSize: 24, fontWeight: 700 }}>Eczane Stok ve Raf Yönetimi</h2>
          <p style={{ margin: '4px 0 0', color: '#64748B', fontSize: 14 }}>Eczanenize ait stokları, partileri ve SKT takibini yönetin</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <Button
            icon={<DownloadOutlined />}
            onClick={() => message.info('Export functionality to be implemented')}
          >
            Excel Dışa Aktar
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <Row gutter={16} style={{ marginBottom: 24 }}>
        <Col xs={24} sm={12} md={6} lg={3}>
          <Card
            styles={{ body: { padding: 20 } }}
            className="shadow-sm rounded-xl border-l-4"
            style={{ borderLeftColor: '#1D4ED8', borderLeftWidth: 4 }}
          >
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">Toplam İlaç Çeşidi</div>
                <Statistic value={totalDrugTypes} valueStyle={{ fontSize: 28, fontWeight: 700, color: '#1D4ED8' }} />
              </div>
              <div className="w-12 h-12 rounded-xl flex items-center justify-center" style={{ background: '#EFF6FF' }}>
                <MedicineBoxOutlined style={{ fontSize: 20, color: '#1D4ED8' }} />
              </div>
            </div>
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6} lg={3}>
          <Card
            styles={{ body: { padding: 20 } }}
            className="shadow-sm rounded-xl border-l-4"
            style={{ borderLeftColor: '#DC2626', borderLeftWidth: 4 }}
          >
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">Kritik Stok Altı</div>
                <Statistic value={criticalStockCount} valueStyle={{ fontSize: 28, fontWeight: 700, color: '#DC2626' }} />
              </div>
              <div className="w-12 h-12 rounded-xl flex items-center justify-center" style={{ background: '#FEF2F2' }}>
                <ExclamationCircleOutlined style={{ fontSize: 20, color: '#DC2626' }} />
              </div>
            </div>
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6} lg={3}>
          <Card
            styles={{ body: { padding: 20 } }}
            className="shadow-sm rounded-xl border-l-4"
            style={{ borderLeftColor: '#F59E0B', borderLeftWidth: 4 }}
          >
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">90 Gün Yaklaşan SKT</div>
                <Statistic value={nearExpiryCount} valueStyle={{ fontSize: 28, fontWeight: 700, color: '#F59E0B' }} />
              </div>
              <div className="w-12 h-12 rounded-xl flex items-center justify-center" style={{ background: '#FFFBEB' }}>
                <ClockCircleOutlined style={{ fontSize: 20, color: '#F59E0B' }} />
              </div>
            </div>
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6} lg={3}>
          <Card
            styles={{ body: { padding: 20 } }}
            className="shadow-sm rounded-xl border-l-4"
            style={{ borderLeftColor: '#DC2626', borderLeftWidth: 4 }}
          >
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">Miadı Dolan</div>
                <Statistic value={expiredCount} valueStyle={{ fontSize: 28, fontWeight: 700, color: '#DC2626' }} />
              </div>
              <div className="w-12 h-12 rounded-xl flex items-center justify-center" style={{ background: '#FEF2F2' }}>
                <WarningOutlined style={{ fontSize: 20, color: '#DC2626' }} />
              </div>
            </div>
          </Card>
        </Col>
      </Row>

      {/* Search Bar */}
      <Card style={{ marginBottom: 16, borderRadius: 12 }}>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
          <Input.Search
            placeholder="İlaç adı, kodu, parti no veya tedarikçi ara..."
            value={searchText}
            onChange={e => setSearchText(e.target.value)}
            onSearch={value => setSearchText(value)}
            style={{ width: 400 }}
            enterButton
            prefix={<SearchOutlined />}
            size="large"
          />
          <Badge count={filteredStock.length} color="blue" text="kayıt" style={{ fontSize: 14 }} />
        </div>
      </Card>

      {/* Stock Table */}
      <Card>
        <Table
          columns={columns}
          dataSource={filteredStock}
          rowKey="id"
          loading={loading}
          pagination={{ pageSize: 20, showSizeChanger: true, showTotal: (total) => `${total} stok kaydı` }}
          scroll={{ x: 1400 }}
        />
      </Card>

      {/* Lot Detail Drawer */}
      <Drawer
        title={
          selectedDrug ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <MedicineBoxOutlined style={{ color: '#1D4ED8' }} />
              <div>
                <div style={{ fontWeight: 600, color: '#0F172A' }}>{selectedDrug.drugName}</div>
                <div style={{ fontSize: 12, color: '#64748B' }}>Kod: {selectedDrug.drugCode || '-'} | Toplam: {stock.filter(s => s.drugId === selectedDrug?.drugId).reduce((sum, s) => sum + s.quantity, 0)} adet</div>
              </div>
            </div>
          ) : 'Parti Detayları'
        }
        placement="right"
        open={drawerVisible}
        onClose={() => { setDrawerVisible(false); setSelectedDrug(null); }}
        width={600}
        size="large"
      >
        {lotLoading ? (
          <div className="flex h-64 items-center justify-center"><div className="animate-spin rounded-full h-8 w-8 border-2 border-blue-500 border-t-transparent" /></div>
        ) : drugLots.length > 0 ? (
          <div>
            <Table
              dataSource={drugLots}
              rowKey="lotNumber"
              columns={[
                { title: 'Parti No', dataIndex: 'lotNumber', key: 'lotNumber', width: 120 },
                { title: 'SKT', dataIndex: 'expirationDate', key: 'expirationDate', width: 130, render: (date: string) => {
                    if (!date) return '-';
                    const expDate = new Date(date);
                    const daysDiff = Math.ceil((expDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
                    const formatted = expDate.toLocaleDateString('tr-TR');
                    if (daysDiff < 0) return <Tag color="red">{formatted} (Miadı Doldu)</Tag>;
                    if (daysDiff <= 30) return <Tag color="red">{formatted} ({daysDiff} Gün)</Tag>;
                    if (daysDiff <= 90) return <Tag color="orange">{formatted} ({daysDiff} Gün)</Tag>;
                    return <span>{formatted}</span>;
                  } },
                { title: 'Miktar', dataIndex: 'quantity', key: 'quantity', width: 80, align: 'center' as const },
                { title: 'Birim Fiyat', dataIndex: 'unitPrice', key: 'unitPrice', width: 100, align: 'right' as const, render: (v: number) => new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(v) },
                { title: 'Tedarikçi', dataIndex: 'supplierName', key: 'supplierName', ellipsis: true }
              ]}
              pagination={false}
              bordered
              size="small"
            />
            <Divider style={{ margin: 16 }} />
            <Card title="Parti Özeti" size="small">
              <Row gutter={16}>
                <Col span={12}>
                  <Statistic
                    title="Toplam Parti Sayısı"
                    value={drugLots.length}
                    prefix={<MedicineBoxOutlined />}
                  />
                </Col>
                <Col span={12}>
                  <Statistic
                    title="Toplam Stok"
                    value={drugLots.reduce((sum, l) => sum + l.quantity, 0)}
                    prefix={<ShoppingCartOutlined />}
                  />
                </Col>
                <Col span={12}>
                  <Statistic
                    title="En Yakın SKT"
                    value={drugLots.length > 0 ? new Date(Math.min(...drugLots.map(l => new Date(l.expirationDate).getTime()))).toLocaleDateString('tr-TR') : '-'}
                    prefix={<ClockCircleOutlined />}
                  />
                </Col>
                <Col span={12}>
                  <Statistic
                    title="Ortalama Birim Fiyat"
                    value={drugLots.length > 0 ? new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(drugLots.reduce((sum, l) => sum + l.unitPrice, 0) / drugLots.length) : '-'}
                    prefix={<DollarOutlined />}
                  />
                </Col>
              </Row>
            </Card>
          </div>
        ) : (
          <div className="flex h-64 items-center justify-center text-slate-400">
            <div className="text-center">
              <MedicineBoxOutlined style={{ fontSize: 48, marginBottom: 16 }} />
              <p>Bu ilaç için parti bulunamadı</p>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
};

export default PharmacyInventory;