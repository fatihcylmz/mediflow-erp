import React, { useState, useEffect } from 'react';
import { Card, Table, Button, Modal, Form, Input, Select, Space, Tag, message, Row, Col, Statistic, Badge, Divider } from 'antd';
import { PlusOutlined, DollarOutlined, CreditCardOutlined, BankOutlined, CheckOutlined, ClockCircleOutlined } from '@ant-design/icons';
import api from '../../services/api';

interface Invoice {
  id: string;
  invoiceNumber: string;
  invoiceDate: string;
  totalAmount: number;
  paidAmount: number;
  remainingAmount: number;
  status: string;
  supplierName?: string;
}

interface Payment {
  id: string;
  paymentNumber: string;
  paymentDate: string;
  amount: number;
  paymentMethod: string;
  status: string;
  invoiceNumbers?: string;
}

const PharmacyPayments: React.FC = () => {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [form] = Form.useForm();
  const [selectedInvoices, setSelectedInvoices] = useState<string[]>([]);

  useEffect(() => {
    fetchPayments();
    fetchUnpaidInvoices();
  }, []);

  const fetchPayments = async () => {
    setLoading(true);
    try {
      const response = await api.get('/api/app/payment-transaction?skipCount=0&maxResultCount=100');
      setPayments(response.data?.data?.items ?? response.data?.items ?? []);
    } catch (error: any) {
      if (error?.response?.status === 401) {
        localStorage.removeItem('token');
        window.location.href = '/';
        return;
      }
      message.error('Ödemeler yüklenemedi');
    } finally {
      setLoading(false);
    }
  };

  const fetchUnpaidInvoices = async () => {
    try {
      const response = await api.get('/api/app/invoice?skipCount=0&maxResultCount=100&filter=unpaid');
      const allInvoices = response.data?.data?.items ?? response.data?.items ?? [];
      const unpaid = allInvoices.filter((inv: Invoice) => inv.remainingAmount > 0);
      setInvoices(unpaid);
    } catch (error) {
      message.error('Faturalar yüklenemedi');
    }
  };

  const handleCreatePayment = async (values: any) => {
    if (!values.invoiceIds || values.invoiceIds.length === 0) {
      message.warning('En az bir fatura seçin');
      return;
    }
    if (!values.amount || values.amount <= 0) {
      message.warning('Geçerli bir tutar girin');
      return;
    }

    try {
      await api.post('/api/app/payment-transaction', {
        invoiceIds: values.invoiceIds,
        paymentDate: new Date().toISOString(),
        amount: values.amount,
        paymentMethod: values.paymentMethod,
        status: 'Completed',
        notes: values.notes
      });
      message.success('Ödeme kaydı başarıyla oluşturuldu');
      setModalVisible(false);
      form.resetFields();
      setSelectedInvoices([]);
      fetchPayments();
      fetchUnpaidInvoices();
    } catch (error: any) {
      message.error(error?.response?.data?.error?.message || 'Ödeme kaydı oluşturulamadı');
    }
  };

  const handleInvoiceChange = (selectedRowKeys: React.Key[], selectedRows: Invoice[]) => {
    const ids = selectedRowKeys.map(String);
    setSelectedInvoices(ids);
    form.setFieldsValue({ invoiceIds: ids });
    if (ids.length > 0) {
      const totalRemaining = invoices
        .filter(inv => ids.includes(inv.id))
        .reduce((sum, inv) => sum + inv.remainingAmount, 0);
      form.setFieldsValue({ amount: totalRemaining });
    } else {
      form.setFieldsValue({ amount: 0 });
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
      Failed: 'red',
      Cancelled: 'red'
    };
    return colors[status] || 'default';
  };

  const getStatusText = (status: string) => {
    const texts: Record<string, string> = {
      Completed: 'Tamamlandı',
      Pending: 'Beklemede',
      Failed: 'Başarısız',
      Cancelled: 'İptal Edildi'
    };
    return texts[status] || status;
  };

  const totalPaid = payments.filter(p => p.status === 'Completed').reduce((sum, p) => sum + p.amount, 0);
  const totalPending = payments.filter(p => p.status === 'Pending').reduce((sum, p) => sum + p.amount, 0);
  const totalUnpaidInvoices = invoices.reduce((sum, inv) => sum + inv.remainingAmount, 0);

  const paymentColumns = [
    {
      title: 'Ödeme No',
      dataIndex: 'paymentNumber',
      key: 'paymentNumber',
      width: 150,
      render: (text: string) => <span style={{ fontWeight: 600, color: '#1D4ED8' }}>{text}</span>
    },
    {
      title: 'Ödeme Tarihi',
      dataIndex: 'paymentDate',
      key: 'paymentDate',
      width: 150,
      render: (date: string) => date ? new Date(date).toLocaleDateString('tr-TR') : '-'
    },
    {
      title: 'İlgili Faturalar',
      dataIndex: 'invoiceNumbers',
      key: 'invoiceNumbers',
      width: 200
    },
    {
      title: 'Tutar',
      dataIndex: 'amount',
      key: 'amount',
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

  const invoiceColumns = [
    {
      title: 'Fatura No',
      dataIndex: 'invoiceNumber',
      key: 'invoiceNumber',
      width: 150,
      render: (text: string) => <span style={{ fontWeight: 600, color: '#1D4ED8' }}>{text}</span>
    },
    {
      title: 'Fatura Tarihi',
      dataIndex: 'invoiceDate',
      key: 'invoiceDate',
      width: 150,
      render: (date: string) => date ? new Date(date).toLocaleDateString('tr-TR') : '-'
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
      width: 140,
      align: 'right' as const,
      render: (amount: number) => new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(amount)
    },
    {
      title: 'Ödenen',
      dataIndex: 'paidAmount',
      key: 'paidAmount',
      width: 140,
      align: 'right' as const,
      render: (amount: number) => new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(amount)
    },
    {
      title: 'Kalan',
      dataIndex: 'remainingAmount',
      key: 'remainingAmount',
      width: 140,
      align: 'right' as const,
      render: (amount: number) => <span style={{ color: '#DC2626', fontWeight: 600 }}>{new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(amount)}</span>
    },
    {
      title: 'Durum',
      dataIndex: 'status',
      key: 'status',
      width: 120,
      render: (status: string) => {
        const color = status === 'Paid' ? 'green' : status === 'PartiallyPaid' ? 'orange' : 'red';
        const text = status === 'Paid' ? 'Ödendi' : status === 'PartiallyPaid' ? 'Kısmi Ödendi' : 'Ödenmedi';
        return <Tag color={color}>{text}</Tag>;
      }
    }
  ];

  return (
    <div style={{ padding: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <div>
          <h2 style={{ margin: 0, color: '#0F172A', fontSize: 24, fontWeight: 700 }}>Ödemeler</h2>
          <p style={{ margin: '4px 0 0', color: '#64748B', fontSize: 14 }}>Eczane ödeme kayıtlarınızı yönetin</p>
        </div>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => setModalVisible(true)}
          size="large"
          style={{ background: '#1D4ED8', borderColor: '#1D4ED8' }}
        >
          Yeni Ödeme Kaydı
        </Button>
      </div>

      <Row gutter={16} style={{ marginBottom: 24 }}>
        <Col xs={24} sm={8}>
          <Card>
            <Statistic
              title="Tamamlanan Ödemeler"
              value={new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY', maximumFractionDigits: 0 }).format(totalPaid)}
              prefix={<CheckOutlined style={{ color: '#10B981' }} />}
              valueStyle={{ color: '#10B981' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card>
            <Statistic
              title="Bekleyen Ödemeler"
              value={new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY', maximumFractionDigits: 0 }).format(totalPending)}
              prefix={<ClockCircleOutlined style={{ color: '#F59E0B' }} />}
              valueStyle={{ color: '#F59E0B' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card>
            <Statistic
              title="Ödenmemiş Fatura Toplamı"
              value={new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY', maximumFractionDigits: 0 }).format(totalUnpaidInvoices)}
              prefix={<DollarOutlined style={{ color: '#DC2626' }} />}
              valueStyle={{ color: '#DC2626' }}
            />
          </Card>
        </Col>
      </Row>

      <Card title="Ödeme Kayıtları" style={{ marginBottom: 24 }}>
        <Table
          columns={paymentColumns}
          dataSource={payments}
          rowKey="id"
          loading={loading}
          pagination={{ pageSize: 10, showSizeChanger: true, showTotal: (total) => `${total} ödeme kaydı` }}
        />
      </Card>

      <Card title="Ödenmemiş / Kısmi Ödenmiş Faturalar">
        <Table
          columns={invoiceColumns}
          dataSource={invoices}
          rowKey="id"
          rowSelection={{
            selectedRowKeys: selectedInvoices,
            onChange: handleInvoiceChange
          }}
          pagination={{ pageSize: 8, showSizeChanger: true, showTotal: (total) => `${total} fatura` }}
        />
      </Card>

      <Modal
        title="Yeni Ödeme Kaydı"
        open={modalVisible}
        onCancel={() => {
          setModalVisible(false);
          form.resetFields();
          setSelectedInvoices([]);
        }}
        onOk={() => form.submit()}
        okText="Ödemeyi Kaydet"
        cancelText="İptal"
        width={800}
        destroyOnClose
      >
        <Form form={form} layout="vertical" onFinish={handleCreatePayment}>
          <Form.Item
            label="Ödenecek Faturalar"
            name="invoiceIds"
            rules={[{ required: true, message: 'En az bir fatura seçin' }]}
          >
            <Space direction="vertical" style={{ width: '100%' }}>
              <Select
                mode="multiple"
                placeholder="Yukarıdaki tablodan fatura(lar) seçin"
                style={{ width: '100%' }}
                showSearch
                onChange={(vals: string[]) => {
                  const ids = vals;
                  setSelectedInvoices(ids);
                  form.setFieldsValue({ invoiceIds: ids });
                  if (ids.length > 0) {
                    const totalRemaining = invoices
                      .filter(inv => ids.includes(inv.id))
                      .reduce((sum, inv) => sum + inv.remainingAmount, 0);
                    form.setFieldsValue({ amount: totalRemaining });
                  } else {
                    form.setFieldsValue({ amount: 0 });
                  }
                }}
              >
                {invoices.map(inv => (
                  <Select.Option key={inv.id} value={inv.id}>
                    {inv.invoiceNumber} - {inv.supplierName} - Kalan: {new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(inv.remainingAmount)}
                  </Select.Option>
                ))}
              </Select>
              {selectedInvoices.length > 0 && (
                <div style={{ padding: 12, background: '#F0FDF4', borderRadius: 8, border: '1px solid #BBF7D0' }}>
                  <strong>Seçili Faturalar Toplam Kalan: </strong>
                  {invoices.filter(inv => selectedInvoices.includes(inv.id)).map(inv => (
                    <span key={inv.id} style={{ marginRight: 16 }}>
                      {inv.invoiceNumber}: {new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(inv.remainingAmount)}
                    </span>
                  ))}
                </div>
              )}
            </Space>
          </Form.Item>

          <Form.Item
            label="Ödeme Tutarı"
            name="amount"
            rules={[{ required: true, message: 'Tutar girin' }, { validator: (_, value) => value > 0 ? Promise.resolve() : Promise.reject('Tutar 0\'dan büyük olmalı') }]}
          >
            <Input type="number" placeholder="Ödeme tutarı" min={0.01} step={0.01} style={{ width: '100%' }} />
          </Form.Item>

          <Form.Item
            label="Ödeme Yöntemi"
            name="paymentMethod"
            rules={[{ required: true, message: 'Ödeme yöntemi seçin' }]}
          >
            <Select placeholder="Ödeme yöntemi seçin" style={{ width: '100%' }}>
              <Select.Option value="HavaleEFT" icon={<BankOutlined />}>Havale/EFT</Select.Option>
              <Select.Option value="CreditCard" icon={<CreditCardOutlined />}>Kredi Kartı</Select.Option>
              <Select.Option value="Check">Çek</Select.Option>
            </Select>
          </Form.Item>

          <Form.Item
            label="Notlar"
            name="notes"
          >
            <Input.TextArea rows={3} placeholder="Ödeme ile ilgili notlar" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default PharmacyPayments;