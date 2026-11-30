import React, { useState, useEffect } from 'react';
import { Card, Table, Button, Modal, Form, Input, Select, Space, Tag, message, DatePicker } from 'antd';
import { PlusOutlined, FileTextOutlined } from '@ant-design/icons';
import api from '../../services/api';
import dayjs from 'dayjs';

interface Prescription {
  id: string;
  prescriptionNumber: string;
  patientName: string;
  patientTcNo?: string;
  prescriptionDate: string;
  status: string;
  diagnosis?: string;
  medications?: string;
}

const PharmacyPrescriptions: React.FC = () => {
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [form] = Form.useForm();

  useEffect(() => {
    fetchPrescriptions();
  }, []);

  const fetchPrescriptions = async () => {
    setLoading(true);
    try {
      const response = await api.get('/api/app/prescription?skipCount=0&maxResultCount=100');
      setPrescriptions(response.data?.data?.items ?? response.data?.items ?? []);
    } catch (error: any) {
      if (error?.response?.status === 401) {
        localStorage.removeItem('token');
        window.location.href = '/';
        return;
      }
      message.error('Reçeteler yüklenemedi');
    } finally {
      setLoading(false);
    }
  };

  const handleCreatePrescription = async (values: any) => {
    try {
      await api.post('/api/app/prescription', {
        patientName: values.patientName,
        patientTcNo: values.patientTcNo,
        prescriptionDate: values.prescriptionDate.toISOString(),
        diagnosis: values.diagnosis,
        medications: values.medications,
        status: 'Active'
      });
      message.success('Reçete başarıyla oluşturuldu');
      setModalVisible(false);
      form.resetFields();
      fetchPrescriptions();
    } catch (error: any) {
      message.error(error?.response?.data?.error?.message || 'Reçete oluşturulamadı');
    }
  };

  const getStatusColor = (status: string) => {
    const colors: Record<string, string> = {
      Active: 'green',
      Completed: 'blue',
      Cancelled: 'red'
    };
    return colors[status] || 'default';
  };

  const getStatusText = (status: string) => {
    const texts: Record<string, string> = {
      Active: 'Aktif',
      Completed: 'Tamamlandı',
      Cancelled: 'İptal Edildi'
    };
    return texts[status] || status;
  };

  const columns = [
    {
      title: 'Reçete No',
      dataIndex: 'prescriptionNumber',
      key: 'prescriptionNumber',
      width: 150,
      render: (text: string) => <span style={{ fontWeight: 600, color: '#1D4ED8' }}>{text}</span>
    },
    {
      title: 'Hasta Adı',
      dataIndex: 'patientName',
      key: 'patientName',
      width: 200
    },
    {
      title: 'TC Kimlik No',
      dataIndex: 'patientTcNo',
      key: 'patientTcNo',
      width: 150
    },
    {
      title: 'Reçete Tarihi',
      dataIndex: 'prescriptionDate',
      key: 'prescriptionDate',
      width: 150,
      render: (date: string) => date ? new Date(date).toLocaleDateString('tr-TR') : '-'
    },
    {
      title: 'Tanı',
      dataIndex: 'diagnosis',
      key: 'diagnosis',
      ellipsis: true
    },
    {
      title: 'Durum',
      dataIndex: 'status',
      key: 'status',
      width: 120,
      render: (status: string) => <Tag color={getStatusColor(status)}>{getStatusText(status)}</Tag>
    }
  ];

  return (
    <div style={{ padding: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <div>
          <h2 style={{ margin: 0, color: '#0F172A', fontSize: 24, fontWeight: 700 }}>Reçeteler</h2>
          <p style={{ margin: '4px 0 0', color: '#64748B', fontSize: 14 }}>Eczanenize ait reçeteleri yönetin</p>
        </div>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => setModalVisible(true)}
          size="large"
          style={{ background: '#1D4ED8', borderColor: '#1D4ED8' }}
        >
          Yeni Reçete
        </Button>
      </div>

      <Card>
        <Table
          columns={columns}
          dataSource={prescriptions}
          rowKey="id"
          loading={loading}
          pagination={{ pageSize: 10, showSizeChanger: true, showTotal: (total) => `${total} reçete` }}
        />
      </Card>

      <Modal
        title="Yeni Reçete Oluştur"
        open={modalVisible}
        onCancel={() => {
          setModalVisible(false);
          form.resetFields();
        }}
        onOk={() => form.submit()}
        okText="Reçeteyi Oluştur"
        cancelText="İptal"
        width={700}
      >
        <Form form={form} layout="vertical" onFinish={handleCreatePrescription}>
          <Form.Item
            label="Hasta Adı Soyadı"
            name="patientName"
            rules={[{ required: true, message: 'Hasta adı girin' }]}
          >
            <Input placeholder="Hasta adı soyadı" />
          </Form.Item>

          <Form.Item
            label="TC Kimlik No"
            name="patientTcNo"
            rules={[{ required: false, len: 11, message: 'TC Kimlik No 11 haneli olmalıdır' }]}
          >
            <Input placeholder="11 haneli TC Kimlik No" maxLength={11} />
          </Form.Item>

          <Form.Item
            label="Reçete Tarihi"
            name="prescriptionDate"
            rules={[{ required: true, message: 'Tarih seçin' }]}
            initialValue={dayjs()}
          >
            <DatePicker style={{ width: '100%' }} format="DD.MM.YYYY" />
          </Form.Item>

          <Form.Item
            label="Tanı"
            name="diagnosis"
          >
            <Input.TextArea rows={3} placeholder="Hastanın tanısı" />
          </Form.Item>

          <Form.Item
            label="İlaçlar"
            name="medications"
            rules={[{ required: true, message: 'İlaç bilgisi girin' }]}
          >
            <Input.TextArea rows={4} placeholder="Reçete edilen ilaçlar ve dozajları" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default PharmacyPrescriptions;