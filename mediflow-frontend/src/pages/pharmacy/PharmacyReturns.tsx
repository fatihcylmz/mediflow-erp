import React, { useState, useEffect } from 'react';
import { Card, Table, Button, Modal, Form, Input, Select, Space, Tag, message, Row, Col, Statistic, Badge, Divider, DatePicker } from 'antd';
import { PlusOutlined, RollbackOutlined, DeleteOutlined, ClockCircleOutlined, CheckCircleOutlined, CloseCircleOutlined } from '@ant-design/icons';
import api from '../../services/api';
import dayjs from 'dayjs';

interface ReturnItem {
  id: string;
  drugId: string;
  drugName: string;
  lotNumber: string;
  quantity: number;
  unitPrice: number;
  returnReason: string;
  total: number;
}

interface Return {
  id: string;
  returnNumber: string;
  returnDate: string;
  invoiceNumber: string;
  supplierName?: string;
  status: string;
  totalAmount: number;
  items?: ReturnItem[];
}

const PharmacyReturns: React.FC = () => {
  const [returns, setReturns] = useState<Return[]>([]);
  const [invoices, setInvoices] = useState<Array<{ id: string; invoiceNumber: string; supplierName?: string; totalAmount: number }>>([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [form] = Form.useForm();
  const [returnItems, setReturnItems] = useState<ReturnItem[]>([]);
  const [selectedInvoice, setSelectedInvoice] = useState<string>('');
  const [invoiceItems, setInvoiceItems] = useState<Array<{ drugId: string; drugName: string; lotNumber: string; quantity: number; unitPrice: number }>>([]);

  useEffect(() => {
    fetchReturns();
    fetchDeliveredInvoices();
  }, []);

  const fetchReturns = async () => {
    setLoading(true);
    try {
      const response = await api.get('/api/app/return?skipCount=0&maxResultCount=100');
      setReturns(response.data?.data?.items ?? response.data?.items ?? []);
    } catch (error: any) {
      if (error?.response?.status === 401) {
        localStorage.removeItem('token');
        window.location.href = '/';
        return;
      }
      message.error('İadeler yüklenemedi');
    } finally {
      setLoading(false);
    }
  };

  const fetchDeliveredInvoices = async () => {
    try {
      const response = await api.get('/api/app/invoice?skipCount=0&maxResultCount=100&filter=delivered');
      const allInvoices = response.data?.data?.items ?? response.data?.items ?? [];
      setInvoices(allInvoices.map((inv: any) => ({
        id: inv.id,
        invoiceNumber: inv.invoiceNumber,
        supplierName: inv.supplierName,
        totalAmount: inv.totalAmount
      })));
    } catch (error) {
      message.error('Teslim alınan faturalar yüklenemedi');
    }
  };

  const handleInvoiceChange = async (invoiceId: string) => {
    setSelectedInvoice(invoiceId);
    form.setFieldsValue({ invoiceId });
    if (invoiceId) {
      try {
        const response = await api.get(`/api/app/invoice/${invoiceId}`);
        const invoice = response.data?.data ?? response.data;
        if (invoice?.items) {
          setInvoiceItems(invoice.items.map((item: any) => ({
            drugId: item.drugId,
            drugName: item.drugName,
            lotNumber: item.lotNumber,
            quantity: item.quantity,
            unitPrice: item.unitPrice
          })));
        }
        setReturnItems([]);
      } catch (error) {
        message.error('Fatura kalemleri yüklenemedi');
      }
    } else {
      setInvoiceItems([]);
      setReturnItems([]);
    }
  };

  const handleAddReturnItem = (values: any) => {
    const stockItem = invoiceItems.find(s => s.drugId === values.drugId && s.lotNumber === values.lotNumber);
    if (!stockItem) {
      message.error('İlaç seçin');
      return;
    }

    if (values.quantity > stockItem.quantity) {
      message.error(`Faturada sadece ${stockItem.quantity} adet var`);
      return;
    }

    const existingIndex = returnItems.findIndex(item =>
      item.drugId === values.drugId && item.lotNumber === values.lotNumber
    );

    const newItem: ReturnItem = {
      id: `${values.drugId}-${values.lotNumber}-${Date.now()}`,
      drugId: values.drugId,
      drugName: stockItem.drugName,
      lotNumber: values.lotNumber,
      quantity: values.quantity,
      unitPrice: values.unitPrice,
      returnReason: values.returnReason,
      total: values.quantity * values.unitPrice
    };

    if (existingIndex >= 0) {
      const updatedItems = [...returnItems];
      updatedItems[existingIndex] = {
        ...updatedItems[existingIndex],
        quantity: updatedItems[existingIndex].quantity + values.quantity,
        total: (updatedItems[existingIndex].quantity + values.quantity) * values.unitPrice
      };
      setReturnItems(updatedItems);
    } else {
      setReturnItems([...returnItems, newItem]);
    }
    form.resetFields(['drugId', 'lotNumber', 'quantity', 'returnReason']);
  };

  const handleRemoveReturnItem = (itemId: string) => {
    setReturnItems(returnItems.filter(item => item.id !== itemId));
  };

  const handleCreateReturn = async (values: any) => {
    if (!values.invoiceId) {
      message.warning('Fatura seçin');
      return;
    }
    if (returnItems.length === 0) {
      message.warning('En az bir iade kalemi ekleyin');
      return;
    }

    try {
      await api.post('/api/app/return', {
        invoiceId: values.invoiceId,
        returnDate: new Date().toISOString(),
        status: 'Pending',
        items: returnItems.map(item => ({
          drugId: item.drugId,
          lotNumber: item.lotNumber,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          returnReason: item.returnReason
        }))
      });
      message.success('İade başarıyla oluşturuldu');
      setModalVisible(false);
      form.resetFields();
      setReturnItems([]);
      setSelectedInvoice('');
      setInvoiceItems([]);
      fetchReturns();
    } catch (error: any) {
      message.error(error?.response?.data?.error?.message || 'İade oluşturulamadı');
    }
  };

  const getStatusColor = (status: string) => {
    const colors: Record<string, string> = {
      Pending: 'orange',
      Approved: 'blue',
      Completed: 'green',
      Rejected: 'red'
    };
    return colors[status] || 'default';
  };

  const getStatusText = (status: string) => {
    const texts: Record<string, string> = {
      Pending: 'Beklemede',
      Approved: 'Onaylandı',
      Completed: 'Tamamlandı',
      Rejected: 'Reddedildi'
    };
    return texts[status] || status;
  };

  const returnColumns = [
    {
      title: 'İade No',
      dataIndex: 'returnNumber',
      key: 'returnNumber',
      width: 150,
      render: (text: string) => <span style={{ fontWeight: 600, color: '#1D4ED8' }}>{text}</span>
    },
    {
      title: 'İade Tarihi',
      dataIndex: 'returnDate',
      key: 'returnDate',
      width: 150,
      render: (date: string) => date ? new Date(date).toLocaleDateString('tr-TR') : '-'
    },
    {
      title: 'İlgili Fatura',
      dataIndex: 'invoiceNumber',
      key: 'invoiceNumber',
      width: 150
    },
    {
      title: 'Tedarikçi',
      dataIndex: 'supplierName',
      key: 'supplierName',
      width: 180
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
      title: 'Durum',
      dataIndex: 'status',
      key: 'status',
      width: 120,
      render: (status: string) => <Tag color={getStatusColor(status)}>{getStatusText(status)}</Tag>
    }
  ];

  const pendingCount = returns.filter(r => r.status === 'Pending').length;
  const approvedCount = returns.filter(r => r.status === 'Approved').length;
  const completedCount = returns.filter(r => r.status === 'Completed').length;

  return (
    <div style={{ padding: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <div>
          <h2 style={{ margin: 0, color: '#0F172A', fontSize: 24, fontWeight: 700 }}>İadeler</h2>
          <p style={{ margin: '4px 0 0', color: '#64748B', fontSize: 14 }}>Bu eczaneye teslim edilen faturalardan iade oluşturun</p>
        </div>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => setModalVisible(true)}
          size="large"
          style={{ background: '#1D4ED8', borderColor: '#1D4ED8' }}
        >
          Yeni İade
        </Button>
      </div>

      <Row gutter={16} style={{ marginBottom: 24 }}>
        <Col xs={24} sm={8}>
          <Card>
            <Statistic
              title="Bekleyen İadeler"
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
              title="Tamamlanan"
              value={completedCount}
              prefix={<CheckCircleOutlined style={{ color: '#10B981' }} />}
              valueStyle={{ color: '#10B981' }}
            />
          </Card>
        </Col>
      </Row>

      <Card>
        <Table
          columns={returnColumns}
          dataSource={returns}
          rowKey="id"
          loading={loading}
          pagination={{ pageSize: 10, showSizeChanger: true, showTotal: (total) => `${total} iade` }}
        />
      </Card>

      <Modal
        title="Yeni İade Oluştur"
        open={modalVisible}
        onCancel={() => {
          setModalVisible(false);
          form.resetFields();
          setReturnItems([]);
          setSelectedInvoice('');
          setInvoiceItems([]);
        }}
        onOk={() => form.submit()}
        okText="İadeyi Kaydet"
        cancelText="İptal"
        width={1000}
        destroyOnClose
      >
        <Form form={form} layout="vertical" onFinish={handleCreateReturn}>
          <Form.Item
            label="İade Edilecek Fatura"
            name="invoiceId"
            rules={[{ required: true, message: 'Fatura seçin' }]}
          >
            <Select
              placeholder="Bu eczaneye teslim edilen faturalardan seçin"
              showSearch
              style={{ width: '100%' }}
              onChange={handleInvoiceChange}
              allowClear
            >
              {invoices.map(inv => (
                <Select.Option key={inv.id} value={inv.id}>
                  {inv.invoiceNumber} - {inv.supplierName} - {new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(inv.totalAmount)}
                </Select.Option>
              ))}
            </Select>
          </Form.Item>

          {selectedInvoice && invoiceItems.length > 0 && (
            <Card title="Fatura Kalemleri (İade edilebilir ürünler)" style={{ marginBottom: 16 }}>
              <Table
                dataSource={invoiceItems}
                rowKey={(_, index) => `${index}`}
                columns={[
                  { title: 'İlaç', dataIndex: 'drugName', key: 'drugName', width: 200 },
                  { title: 'Lot No', dataIndex: 'lotNumber', key: 'lotNumber', width: 120 },
                  { title: 'Fatura Adedi', dataIndex: 'quantity', key: 'quantity', width: 120, align: 'center' as const },
                  { title: 'Birim Fiyat', dataIndex: 'unitPrice', key: 'unitPrice', width: 130, align: 'right' as const, render: (v: number) => new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(v) },
                  { title: 'Toplam', key: 'total', width: 130, align: 'right' as const, render: (_, record: any) => new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(record.quantity * record.unitPrice) }
                ]}
                pagination={false}
                bordered
                size="small"
              />
            </Card>
          )}

          <Card title="İade Kalemleri" style={{ marginBottom: 16 }}>
            <Form.List name="returnItem">
              {(fields, { add, remove }) => (
                <>
                  {fields.length === 0 && selectedInvoice && add()}
                  {fields.map((field, index) => (
                    <Space key={field.key} style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 8 }} align="baseline">
                      <Form.Item
                        {...field}
                        name={[field.name, 'drugId']}
                        rules={[{ required: true, message: 'İlaç seçin' }]}
                        style={{ flex: 1, minWidth: 280 }}
                      >
                        <Select
                          placeholder="Faturadaki ilaçlardan seçin"
                          showSearch
                          optionFilterProp="label"
                          allowClear
                          disabled={!selectedInvoice}
                        >
                          {invoiceItems.map(item => (
                            <Select.Option key={item.drugId} value={item.drugId} label={item.drugName}>
                              {item.drugName} - Lot: {item.lotNumber} - Mevcut: {item.quantity}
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
                      <Form.Item
                        {...field}
                        name={[field.name, 'returnReason']}
                        rules={[{ required: true, message: 'İade nedeni girin' }]}
                        style={{ width: 200 }}
                      >
                        <Select
                          placeholder="İade nedeni"
                          allowClear
                          options={[
                            { value: 'Damaged', label: 'Hasarlı / Bozuk' },
                            { value: 'Expired', label: 'SKT Dolmuş' },
                            { value: 'WrongItem', label: 'Yanlış Ürün Gönderilmiş' },
                            { value: 'ExcessStock', label: 'Fazla Stok' },
                            { value: 'QualityIssue', label: 'Kalite Sorunu' },
                            { value: 'Other', label: 'Diğer' }
                          ]}
                        />
                      </Form.Item>
                      <Button
                        danger
                        icon={<DeleteOutlined />}
                        onClick={() => remove(field.name)}
                        style={{ marginLeft: 8 }}
                      />
                    </Space>
                  ))}
                  {selectedInvoice && (
                    <Button type="dashed" onClick={() => add()} block icon={<PlusOutlined />}>
                      İade Kalemi Ekle
                    </Button>
                  )}
                </>
              )}
            </Form.List>
          </Card>

          {returnItems.length > 0 && (
            <Card title="İade Özeti" style={{ marginBottom: 16 }}>
              <Table
                dataSource={returnItems}
                rowKey="id"
                columns={[
                  { title: 'İlaç', dataIndex: 'drugName', key: 'drugName', width: 200 },
                  { title: 'Lot No', dataIndex: 'lotNumber', key: 'lotNumber', width: 120 },
                  { title: 'Adet', dataIndex: 'quantity', key: 'quantity', width: 80, align: 'center' as const },
                  { title: 'Birim Fiyat', dataIndex: 'unitPrice', key: 'unitPrice', width: 130, align: 'right' as const, render: (v: number) => new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(v) },
                  { title: 'İade Nedeni', dataIndex: 'returnReason', key: 'returnReason', width: 150 },
                  { title: 'Tutar', dataIndex: 'total', key: 'total', width: 130, align: 'right' as const, render: (v: number) => <strong>{new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(v)}</strong> },
                  { title: 'İşlem', key: 'action', width: 60, render: (_, record: ReturnItem) => <Button danger size="small" icon={<DeleteOutlined />} onClick={() => handleRemoveReturnItem(record.id)} /> }
                ]}
                pagination={false}
                bordered
              />
              <Divider />
              <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 16, marginTop: 12 }}>
                <Statistic
                  title="Toplam İade Tutarı"
                  value={new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(returnItems.reduce((sum, item) => sum + item.total, 0))}
                  valueStyle={{ fontSize: 24, color: '#DC2626' }}
                />
              </div>
            </Card>
          )}

          <Form.Item
            label="Notlar"
            name="notes"
          >
            <Input.TextArea rows={3} placeholder="İade ile ilgili notlar" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default PharmacyReturns;