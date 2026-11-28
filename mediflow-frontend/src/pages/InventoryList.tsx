import { useEffect, useState } from 'react';
import { Table, Typography, Card, Button, Modal, Form, Input, InputNumber, Select, Switch, Space, Popconfirm, Tag, DatePicker, Row, Col, Drawer, Empty, Tooltip, Alert, Badge } from 'antd';
import { App } from 'antd';
import { InboxOutlined, PlusOutlined, EditOutlined, DeleteOutlined, HistoryOutlined, EyeOutlined, ReloadOutlined, SearchOutlined, ClockCircleOutlined, CloseCircleOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import api from '../services/api';
import { getExpiryStatus } from '../utils/expiry';

const { Title, Text } = Typography;

// GS1 Application Identifier (AI) ayrıştırma regex'leri
// Format: (01)GTIN(21)SeriNo(17)SKT(10)PartiNo
// AI (Application Identifier) numaraları:
// (01) = GTIN (Global Trade Item Number)
// (21) = Seri Numarası
// (17) = SKT (Son Kullanma Tarihi)
// (10) = Parti Numarası
const GS1_AI_PATTERNS = {
  GTIN: /\(01\)(\d{14})/,        // 14 basamaklı GTIN
  SERIAL: /\(21\)(\d{20})/,      // 20 basamaklı Seri No
  EXPIRY: /\(17\)(\d{6})/,        // YYMMDD formatında SKT
  BATCH: /\(10\)(\d{20})/,        // 20 basamaklı Parti No
};

// GS1 kodundan alanları çıkar
function parseGS1Code(code: string | null | undefined): { gtin?: string; serial?: string; expiry?: string; batch?: string } | null {
  if (!code) return null;

  const trimmed = code.trim();
  const result: { gtin?: string; serial?: string; expiry?: string; batch?: string } = {};

  // GTIN (01)
  const gtinMatch = trimmed.match(GS1_AI_PATTERNS.GTIN);
  if (gtinMatch) {
    result.gtin = gtinMatch[1];
  }

  // Seri No (21)
  const serialMatch = trimmed.match(GS1_AI_PATTERNS.SERIAL);
  if (serialMatch) {
    result.serial = serialMatch[1];
  }

  // SKT (17) - YYMMDD -> DD/MM/YYYY
  const expiryMatch = trimmed.match(GS1_AI_PATTERNS.EXPIRY);
  if (expiryMatch) {
    const dateStr = expiryMatch[1];
    // YYMMDD formatını Parse et
    const year = '20' + dateStr.substring(0, 2);
    const month = dateStr.substring(2, 4);
    const day = dateStr.substring(4, 6);
    if (parseInt(year) >= 2000 && parseInt(month) >= 1 && parseInt(month) <= 12 && parseInt(day) >= 1 && parseInt(day) <= 31) {
      result.expiry = `${day}/${month}/${year}`;
    }
  }

  // Parti No (10)
  const batchMatch = trimmed.match(GS1_AI_PATTERNS.BATCH);
  if (batchMatch) {
    result.batch = batchMatch[1];
  }

  // Hiç AI bulunamadıysa null döndür
  if (!result.gtin && !result.serial && !result.expiry && !result.batch) return null;

  return result;
}

// GS1 kodu kontrol et - sadece numeric/paren içermeliyiz
function isValidGS1Format(code: string): boolean {
  // GS1 kodu (01), (21), (17), (10) AI'lerinin içermesi gerekir
  // Basit kontrol: parantez ve rakamlar içermeliyiz
  return /^[0-9()]+$/.test(code);
}

// - Inventories Domain
interface StockBatch {
  id: string;
  drugId: string;
  warehouseId: string;
  supplierId?: string; // Tedarikçi desteği eklendi
  lotNumber: string;
  expirationDate: string;
  quantity: number;
  reservedQuantity: number;
  shelfLocation: string;
  isQuarantined: boolean;
  // Recall alanları
  isRecalled: boolean;
  recallReason?: string;
}

interface StockMovementLog {
  id: string;
  stockBatchId: string;
  movementType: number;
  quantityChange: number;
  referenceId: string | null;
  description: string;
  creationTime: string;
}

interface Drug { id: string; name: string; }
interface Warehouse { id: string; name: string; }
interface Supplier { id: string; name: string; }

// İlaç bazlı gruplanmış özet arayüzü
interface DrugSummary {
  drugId: string;
  drugName: string;
  totalQuantity: number;
  totalAvailable: number;
  batches: StockBatch[];
}

export default function InventoryList() {
  const [stockBatches, setStockBatches] = useState<StockBatch[]>([]);
  const [drugs, setDrugs] = useState<Drug[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const { message } = App.useApp();

  const role = localStorage.getItem('role') || '';
  const isPharmacyOrSales = role === 'pharmacy' || role === 'sales';

  // Depo Filtresi (Tümü veya seçilen depo ID)
  const [selectedWarehouseFilter, setSelectedWarehouseFilter] = useState<string | null>(null);

  // Lot CRUD Form State'leri
  const [isFormModalVisible, setIsFormModalVisible] = useState<boolean>(false);
  const [form] = Form.useForm();
  const [editingId, setEditingId] = useState<string | null>(null);

  // Detay Modal / Drawer (İlaç bazlı lotları görmek için)
  const [isDetailDrawerVisible, setIsDetailDrawerVisible] = useState<boolean>(false);
  const [selectedDrugSummary, setSelectedDrugSummary] = useState<DrugSummary | null>(null);

  // Hareket Logları Drawer State'leri
  const [isLogDrawerVisible, setIsLogDrawerVisible] = useState<boolean>(false);
  const [movements, setMovements] = useState<StockMovementLog[]>([]);
  const [loadingMovements, setLoadingMovements] = useState<boolean>(false);

  useEffect(() => {
    fetchInitialData();
  }, []);

  const fetchInitialData = async () => {
    try {
      setLoading(true);
      const [stockRes, drugRes, warehouseRes, supRes] = await Promise.all([
        api.get('/api/app/stock-batch'),
        api.get('/api/app/drug').catch(() => ({ data: { items: [] } })),
        api.get('/api/app/warehouse').catch(() => ({ data: { items: [] } })),
        api.get('/api/app/supplier').catch(() => ({ data: { items: [] } }))
      ]);
      setStockBatches(stockRes.data.items || []);
      setDrugs(drugRes.data.items || []);
      setWarehouses(warehouseRes.data.items || []);
      setSuppliers(supRes.data.items || []);
    } catch (error) {
      message.error('Envanter verileri yüklenemedi.');
    } finally {
      setLoading(false);
    }
  };

  const showAddModal = () => {
    setEditingId(null);
    form.resetFields();
    form.setFieldsValue({ quantity: 1, reservedQuantity: 0, isQuarantined: false });
    setIsFormModalVisible(true);
  };

  const showEditModal = (record: StockBatch) => {
    setEditingId(record.id);
    form.setFieldsValue({
      ...record,
      expirationDate: record.expirationDate ? dayjs(record.expirationDate) : null
    });
    setIsFormModalVisible(true);
  };

  // GS1 kodu değiştiğinde otomatik alan doldurma
  const handleGS1CodeChange = (value: string) => {
    if (!value) return;

    const parsed = parseGS1Code(value);
    if (parsed) {
      // GTIN kısmını ilaç seçimiyle eşleştirme - burada basitçe lotNumber'a alıyoruz
      // TODO: GTIN ile ilaç eşleştirme API'si varsa entegrasyon yapılmalı
      form.setFieldsValue({
        lotNumber: value,
        // expiry varsa SKT'yi otomatik doldur
        ...(parsed.expiry && { expirationDate: dayjs(parsed.expiry, 'DD/MM/YYYY') }),
        // batch varsa lotNumber'a ek olarak tut (veya batch alanını ekle)
        // TODO: batchNumber alanı varsa güncelle
      });
    } else {
      // GS1 formatı değilse manuel lotNumber olarak tut
      form.setFieldsValue({ lotNumber: value });
    }
  };

  // Admin rolü kontrolü - Recall butonu için
  const isAdmin = role === 'admin';

  // Recall tetikleyici butonu (Admin-only)
  const handleRecallBatch = async (batchId: string, batchLot: string) => {
    try {
      // Reason modalını açıp kullanıcıdan alıyoruz
      const reason = window.prompt('Geri çağrı sebebi giriniz:', '');
      if (reason === null || reason === '') {
        message.warning('Geri çağrı sebebi zorunludur.');
        return;
      }

      const response = await api.post('/api/app/stock-batch/recall', {
        batchNumber: batchLot,
        reason
      });

      if (response.data) {
        message.success('Parti başarıyla geri çağrıldı.');
        fetchInitialData();
      }
    } catch (error: any) {
      message.error(error.response?.data?.message || 'Geri çağrı işlemi başarısız.');
    }
  };

  // Recall distribütör zinciri modalı
  const [isRecallModalVisible, setIsRecallModalVisible] = useState<boolean>(false);
  const [recallDistribution, setRecallDistribution] = useState<Array<{type: 'warehouse' | 'pharmacy', name: string, quantity: number}>>([]);
  const [recallBatchNumber, setRecallBatchNumber] = useState<string>('');

  const showRecallDistributionModal = async (batchNumber: string) => {
    setRecallBatchNumber(batchNumber);
    try {
      const response = await api.get(`/api/app/stock-batch/distribution?batchNumber=${batchNumber}`);
      setRecallDistribution(response.data.data?.distribution || []);
      setIsRecallModalVisible(true);
    } catch (error: any) {
      message.error('Dağıtım zinciri yüklenemedi.');
    }
  };

  const handleRecallModalClose = () => {
    setIsRecallModalVisible(false);
    setRecallDistribution([]);
    setRecallBatchNumber('');
  };

  const handleSave = async (values: any) => {
    try {
      const payload = {
        ...values,
        expirationDate: values.expirationDate ? values.expirationDate.toISOString() : null,
      };

      if (editingId) {
        await api.put(`/api/app/stock-batch/${editingId}`, payload);
        message.success('Lot bilgisi güncellendi.');
      } else {
        await api.post('/api/app/stock-batch', payload);
        message.success('Mal kabul başarılı (Yeni Lot ve Tedarikçi bağlandı).');
      }
      setIsFormModalVisible(false);
      fetchInitialData();
    } catch (error) {
      message.error('Kaydetme hatası.');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await api.delete(`/api/app/stock-batch/${id}`);
      message.success('Lot silindi.');
      fetchInitialData();
    } catch (error) {
      message.error('Silme başarısız (Siparişte kullanılmış olabilir).');
    }
  };

  const showMovements = async (batchId: string) => {
    setIsLogDrawerVisible(true);
    setLoadingMovements(true);
    try {
      const response = await api.get('/api/app/stock-movement-log');
      const allLogs = response.data.items || [];
      const filtered = allLogs.filter((log: StockMovementLog) => log.stockBatchId === batchId);
      setMovements(filtered);
    } catch (error) {
      message.error('Hareket logları yüklenemedi.');
    } finally {
      setLoadingMovements(false);
    }
  };

  const getMovementTag = (type: number) => {
    switch(type) {
      case 0: return <Tag color="green">Giriş (+)</Tag>;
      case 1: return <Tag color="blue">Çıkış (-)</Tag>;
      case 2: return <Tag color="purple">İade (+)</Tag>;
      case 3: return <Tag color="red">Fire (-)</Tag>;
      case 4: return <Tag color="orange">Düzeltme</Tag>;
      default: return <Tag>Bilinmiyor</Tag>;
    }
  };

  // --- İLAÇ BAZLI ÖZET HESAPLAMA (Seçilen depoya göre filtreleyerek) ---
  const getGroupedDrugSummaries = (): DrugSummary[] => {
    const filteredBatches = selectedWarehouseFilter
      ? stockBatches.filter(b => b.warehouseId === selectedWarehouseFilter)
      : stockBatches;

    const summaryMap: { [drugId: string]: StockBatch[] } = {};

    filteredBatches.forEach(batch => {
      if (!summaryMap[batch.drugId]) {
        summaryMap[batch.drugId] = [];
      }
      summaryMap[batch.drugId].push(batch);
    });

    return Object.keys(summaryMap).map(drugId => {
      const batches = summaryMap[drugId];
      const drug = drugs.find(d => d.id === drugId);
      const totalQuantity = batches.reduce((acc, curr) => acc + curr.quantity, 0);
      const totalAvailable = batches.reduce((acc, curr) => acc + (curr.quantity - (curr.reservedQuantity || 0)), 0);

      return {
        drugId,
        drugName: drug ? drug.name : 'Bilinmeyen İlaç',
        totalQuantity,
        totalAvailable,
        batches
      };
    });
  };

  const summaryData = getGroupedDrugSummaries();

  // MİAD RİSK ÖZETİ SAYAÇLARI (seçilen depoya göre filtrelenmiş partiler)
  const allFilteredBatches = selectedWarehouseFilter
    ? stockBatches.filter(b => b.warehouseId === selectedWarehouseFilter)
    : stockBatches;
  const expiredCount = allFilteredBatches.filter(b => getExpiryStatus(b.expirationDate).expired).length;
  const kritik30Count = allFilteredBatches.filter(b => getExpiryStatus(b.expirationDate).label === '30 Gün Kritik').length;
  const yaklasan90Count = allFilteredBatches.filter(b => getExpiryStatus(b.expirationDate).label === '90 Gün Yaklaşan').length;

  const summaryColumns = [
    {
      title: 'İlaç Adı',
      dataIndex: 'drugName',
      key: 'drugName',
      render: (text: string) => <Text strong style={{ fontSize: '15px' }}>{text}</Text>
    },
    {
      title: 'Toplam Fiziki Stok',
      key: 'totalQuantity',
      render: (_: any, record: DrugSummary) => <Tag color="blue" style={{ fontSize: '14px', padding: '4px 8px' }}>{record.totalQuantity} Kutu</Tag>
    },
    {
      title: 'Toplam Serbest Stok',
      key: 'totalAvailable',
      render: (_: any, record: DrugSummary) => <Tag color="green" style={{ fontSize: '14px', padding: '4px 8px' }}>{record.totalAvailable} Kutu</Tag>
    },
    {
      title: 'SKT Durumu',
      key: 'expirySummary',
      render: (_: any, record: DrugSummary) => {
        const statuses = record.batches.map(b => getExpiryStatus(b.expirationDate));
        const hasExpired = statuses.some(s => s.expired);
        const hasCritical30 = statuses.some(s => s.label === '30 Gün Kritik');
        const hasNear90 = statuses.some(s => s.label === '90 Gün Yaklaşan');
        if (hasExpired) {
          const expiredQty = record.batches.filter(b => getExpiryStatus(b.expirationDate).expired).length;
          return <Tag color="red" icon={<ClockCircleOutlined />}>{expiredQty} Parti Miadı Dolmuş</Tag>;
        }
        if (hasCritical30) {
          return <Tag color="orange" icon={<ClockCircleOutlined />}>Kritik: 30 GÜN İçi</Tag>;
        }
        if (hasNear90) {
          return <Tag color="blue">90 GÜN Yaklaşan</Tag>;
        }
        return <Tag color="green">SKT Uygun</Tag>;
      }
    },
    {
      title: 'Lot / Detay İşlemleri',
      key: 'action',
      render: (_: any, record: DrugSummary) => (
        <Button
          type="primary"
          icon={<EyeOutlined />}
          onClick={() => {
            setSelectedDrugSummary(record);
            setIsDetailDrawerVisible(true);
          }}
        >
          Lot ve SKT Detayları ({record.batches.length} Lot)
        </Button>
      )
    }
  ];

  return (
    <div style={{ padding: '24px', height: '100%' }}>
      <Card
        title={<Title level={2} style={{ margin: 0, fontWeight: 700 }}><InboxOutlined style={{ color: '#ff7a00', marginRight: 12 }} />Depo ve Stok Yönetimi</Title>}
        extra={
          <Space>
            {/* DEPO SEÇİM / FİLTRE DROPDOWN */}
            <Select
              allowClear
              placeholder="Tüm Depolar (Genel Görünüm)"
              style={{ width: 260 }}
              value={selectedWarehouseFilter}
              onChange={(val) => setSelectedWarehouseFilter(val)}
              showSearch
              optionFilterProp="children"
            >
              {warehouses.map(w => <Select.Option key={w.id} value={w.id}>{w.name}</Select.Option>)}
            </Select>

            {role !== 'pharmacy' && (
              <Button type="primary" icon={<PlusOutlined />} onClick={showAddModal} size="large" style={{ background: 'linear-gradient(135deg, #ff7a00, #ff9e4d)', borderColor: 'transparent', borderRadius: 10 }}>
                Mal Kabul (Yeni Lot)
              </Button>
            )}
          </Space>
        }
      >
        {isPharmacyOrSales && (
          <Tag color="orange" style={{ borderRadius: 6, marginBottom: 12 }}>
            Sadece kendi eczanenizin stoklarını görüntülüyorsunuz
          </Tag>
        )}

        {/* MİAD RİSK ÖZETİ (SKT bazlı) */}
        <Row gutter={[16, 16]} className="mb-6">
          <Col xs={24} sm={12} lg={6}>
            <Card size="small" style={{ borderRadius: 10, border: '1px solid #FEE2E2', background: '#FFF1F2' }}>
              <div className="text-xs text-red-600 font-semibold uppercase tracking-wider mb-1">Miadı Dolan</div>
              <div className="text-2xl font-bold text-red-700">{expiredCount}</div>
              <div className="text-xs text-red-500 mt-1">SKT geçmiş parti sayısı</div>
            </Card>
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <Card size="small" style={{ borderRadius: 10, border: '1px solid #FEF3C7', background: '#FFF7ED' }}>
              <div className="text-xs text-orange-600 font-semibold uppercase tracking-wider mb-1">30 Gün Kritik</div>
              <div className="text-2xl font-bold text-orange-700">{kritik30Count}</div>
              <div className="text-xs text-orange-500 mt-1">0-30 gün kalan parti</div>
            </Card>
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <Card size="small" style={{ borderRadius: 10, border: '1px solid #DBEAFE', background: '#EFF6FF' }}>
              <div className="text-xs text-blue-600 font-semibold uppercase tracking-wider mb-1">90 Gün Yaklaşan</div>
              <div className="text-2xl font-bold text-blue-700">{yaklasan90Count}</div>
              <div className="text-xs text-blue-500 mt-1">31-90 gün kalan parti</div>
            </Card>
          </Col>
        </Row>

        <Table
          dataSource={summaryData}
          columns={summaryColumns}
          rowKey="drugId"
          loading={loading}
          bordered={false}
          size="middle"
          className="border border-slate-200 rounded-xl"
          locale={{ emptyText: <Empty description="Henüz stok kaydı yok" /> }}
        />
      </Card>

      {/* MAL KABUL MODALI */}
      <Modal title={editingId ? "Lot Düzenle" : "Mal Kabul (Depo Girişi)"} open={isFormModalVisible} onCancel={() => setIsFormModalVisible(false)} footer={null} width={700}>
        <Form form={form} layout="vertical" onFinish={handleSave}>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="drugId" label="Gelen İlaç" rules={[{ required: true }]}>
                <Select placeholder="İlaç Seçin" showSearch optionFilterProp="children">
                  {drugs.map(d => <Select.Option key={d.id} value={d.id}>{d.name}</Select.Option>)}
                </Select>
              </Form.Item>
            </Col>
            {role !== 'warehouse' && (
              <Col span={12}>
                <Form.Item name="warehouseId" label="Hangi Depoya İnecek?" rules={[{ required: true }]}>
                  <Select placeholder="Depo Seçin" showSearch optionFilterProp="children">
                    {warehouses.map(w => <Select.Option key={w.id} value={w.id}>{w.name}</Select.Option>)}
                  </Select>
                </Form.Item>
              </Col>
            )}
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              {/* TEDARİKÇİ SEÇİMİ MAL KABULA EKLENDİ */}
              <Form.Item name="supplierId" label="Tedarikçi Firma" rules={[{ required: true, message: 'Tedarikçi seçilmelidir' }]}>
                <Select placeholder="Tedarikçi Seçin" showSearch optionFilterProp="children">
                  {suppliers.map(s => <Select.Option key={s.id} value={s.id}>{s.name}</Select.Option>)}
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="lotNumber" label="Karekod / Lot Numarası" rules={[{ required: true, max: 100 }]}>
                <Input placeholder="GS1 kodu (01)GTIN(21)SeriNo(17)SKT(10)PartiNo veya Lot No" maxLength={100} showCount />
                <span style={{ fontSize: 11, color: '#64748B', marginLeft: 8, display: 'block' }}>GS1 formatı örneği: (01)1234567890123(21)ABC123(17)261231(10)BATCH001</span>
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="expirationDate" label="SKT (Son Kullanma Tarihi)" rules={[{ required: true }]}>
                <DatePicker format="DD/MM/YYYY" style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={6}>
              <Form.Item name="quantity" label="Miktar (Kutu)" rules={[{ required: true }]}>
                <InputNumber min={1} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={6}>
              <Form.Item name="shelfLocation" label="Raf Konumu">
                <Input placeholder="Raf A-3" />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item name="reservedQuantity" hidden><InputNumber /></Form.Item>
          <Form.Item name="isQuarantined" label="Karantinaya Al?" valuePropName="checked"><Switch /></Form.Item>

          <Form.Item style={{ textAlign: 'right', margin: 0 }}>
            <Button onClick={() => setIsFormModalVisible(false)} style={{ marginRight: 8, borderRadius: 10, height: 44, border: '1px solid #e2e8f0' }}>İptal</Button>
            <Button type="primary" htmlType="submit" style={{ background: 'linear-gradient(135deg, #ff7a00, #ff9e4d)', borderRadius: 10, height: 44, border: 'none', boxShadow: '0 4px 15px rgba(255, 122, 0, 0.3)' }}>Kaydet</Button>
          </Form.Item>
        </Form>
      </Modal>

      {/* İLAÇ DETAY / LOT & TEDARİKÇİ KIRILIM DRAWERI */}
      <Drawer
        title={selectedDrugSummary ? `${selectedDrugSummary.drugName} - Lot, SKT ve Tedarikçi Detayları` : 'Detaylar'}
        placement="right"
        size={850}
        onClose={() => setIsDetailDrawerVisible(false)}
        open={isDetailDrawerVisible}
      >
        <Table
          dataSource={selectedDrugSummary?.batches || []}
          rowKey="id"
          pagination={false}
          bordered
          columns={[
            { title: 'Lot No', dataIndex: 'lotNumber', key: 'lotNumber', render: (text: string, record: StockBatch) => {
                if (record.isRecalled) {
                  return (
                    <Space size={4}>
                      <Text strong>{text}</Text>
                      <Badge color="error" text="GERİ ÇAĞRILDI" />
                    </Space>
                  );
                }
                return <Text strong>{text}</Text>;
              }
            },
            {
              title: 'Tedarikçi Firma',
              key: 'supplier',
              render: (_, record) => {
                const sup = suppliers.find(s => s.id === record.supplierId);
                return sup ? <Tag color="purple">{sup.name}</Tag> : <Text type="secondary">Belirtilmemiş</Text>;
              }
            },
            {
              title: 'Bulunduğu Depo',
              key: 'warehouse',
              render: (_, record) => {
                const wh = warehouses.find(w => w.id === record.warehouseId);
                return wh ? wh.name : '-';
              }
            },
            {
              title: 'SKT',
              dataIndex: 'expirationDate',
              key: 'expirationDate',
              render: (date) => {
                const status = getExpiryStatus(date);
                const isExpired = status.expired;
                return (
                  <Space size={6}>
                    <Text type={isExpired ? "danger" : undefined}>{date ? new Date(date).toLocaleDateString('tr-TR') : '-'}</Text>
                    <Tag color={status.color as any} style={{ marginInlineEnd: 0 }}>
                      {status.expired ? `${Math.abs(status.gun || 0)} Gün Önce` : `${status.gun} Gün Kaldı`}
                    </Tag>
                  </Space>
                );
              }
            },
            {
              title: 'SKT Durumu',
              key: 'expiryStatus',
              render: (_: any, record: StockBatch) => {
                const status = getExpiryStatus(record.expirationDate);
                const tagColorMap: Record<string, string> = {
                  success: 'green',
                  warning: 'orange',
                  error: 'red',
                  processing: 'blue',
                  default: 'default'
                };
                return <Tag color={tagColorMap[status.color] || 'default'}>{status.label}</Tag>;
              }
            },
            {
              title: 'Miktar',
              key: 'qty',
              render: (_, record) => <Text strong>{record.quantity} Kutu</Text>
            },
            {
              title: 'İşlemler',
              key: 'actions',
              render: (_, record) => (
                <Space>
                  <Button size="small" type="dashed" icon={<HistoryOutlined />} onClick={() => showMovements(record.id)}>Log</Button>
                  <Button size="small" type="text" icon={<EditOutlined />} onClick={() => { setIsDetailDrawerVisible(false); showEditModal(record); }} />
                  <Popconfirm title="Lotu sil?" onConfirm={async () => { await handleDelete(record.id); setIsDetailDrawerVisible(false); }}>
                    <Button danger size="small" type="text" icon={<DeleteOutlined />} />
                  </Popconfirm>
                  {isAdmin && !record.isRecalled && (
                    <Button size="small" danger type="text" icon={<CloseCircleOutlined />} onClick={() => handleRecallBatch(record.id, record.lotNumber)}>
                      Geri Çağır
                    </Button>
                  )}
                </Space>
              )
            }
          ]}
        />
      </Drawer>

      {/* HAREKET LOGLARI DRAWERI */}
      <Drawer
        title="Lot Hareket Geçmişi (Giriş/Çıkış Logları)"
        placement="right"
        size={600}
        onClose={() => setIsLogDrawerVisible(false)}
        open={isLogDrawerVisible}
      >
        <Table dataSource={movements} columns={[
          { title: 'Tarih', dataIndex: 'creationTime', key: 'creationTime', render: (d) => d ? new Date(d).toLocaleString('tr-TR') : '-' },
          { title: 'Tip', dataIndex: 'movementType', key: 'movementType', render: (type: number) => getMovementTag(type) },
          { title: 'Değişim', dataIndex: 'quantityChange', key: 'quantityChange', render: (q) => <Text strong>{q > 0 ? `+${q}` : q}</Text> },
          { title: 'Açıklama', dataIndex: 'description', key: 'description' }
        ]} rowKey="id" size="small" loading={loadingMovements} pagination={false} bordered />
      </Drawer>

      {/* GERİ ÇAĞRI DAĞITIM MODALI */}
      <Modal
        title={recallBatchNumber ? `${recallBatchNumber} - Dağıtım Zinciri ve Geri Çağrı Bilgileri` : 'Geri Çağrı Bilgisi'}
        open={isRecallModalVisible}
        onCancel={handleRecallModalClose}
        width={700}
        footer={[<Button key="close" onClick={handleRecallModalClose}>Kapat</Button>]}
      >
        <Card size="small" style={{ marginBottom: 16 }}>
          <div className="flex items-center justify-between mb-4">
            <Text strong>Parti No:</Text>
            <Text strong>{recallBatchNumber}</Text>
          </div>
          <div className="flex items-center gap-4 mb-4">
            <Tag color="error">Geri Çağrıldı</Tag>
          </div>
          <div style={{ fontSize: 14, color: '#64748B' }}>Dağıtım Zinciri: Tedarikçi → Depo → Eczane</div>
          <Table
            dataSource={recallDistribution}
            columns={[
              { title: 'Tür', dataIndex: 'type', key: 'type', render: (t: string) => t === 'warehouse' ? <Tag>Depo</Tag> : <Tag>Eczane</Tag> },
              { title: 'İsim', dataIndex: 'name', key: 'name' },
              { title: 'Miktar', dataIndex: 'quantity', key: 'quantity', render: (q: number) => <Text strong>{q} Kutu</Text> }
            ]}
            pagination={false}
            locale={{ emptyText: <Text type="secondary">Dağıtım bilgisi bulunamadı.</Text> }}
          />
        </Card>
      </Modal>
    </div>
  );
}