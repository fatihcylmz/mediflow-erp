import { Modal, Typography, Descriptions, Divider, Table, Tag, Space, Button, Row, Col } from 'antd';
import { DollarOutlined, InboxOutlined, ClockCircleOutlined, SendOutlined, CheckCircleOutlined, CloseCircleOutlined, PrinterOutlined, FileTextOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';

const { Text } = Typography;

interface Invoice {
  id: string;
  pharmacyId: string;
  warehouseId?: string;
  warehouseName?: string;
  shipmentId: string;
  invoiceNumber: string;
  issueDate?: string;
  issuedDate?: string;
  dueDate: string;
  subTotal: number;
  taxTotal: number;
  grandTotal: number;
  status: number;
  items?: any[];
  agingStatus?: number;
}

interface Drug { id: string; name: string; }

interface InvoiceDetailModalProps {
  open: boolean;
  invoice: Invoice | null;
  onClose: () => void;
  drugs: Drug[];
}

const getStatusTag = (status: number) => {
  switch (status) {
    case 0: return <Tag color="processing" icon={<ClockCircleOutlined />}>Taslak</Tag>;
    case 1: return <Tag color="blue" icon={<SendOutlined />}>Gönderildi</Tag>;
    case 2: return <Tag color="success" icon={<CheckCircleOutlined />}>Ödendi</Tag>;
    case 3: return <Tag color="orange" icon={<CloseCircleOutlined />}>Vadesi Geçti</Tag>;
    case 4: return <Tag color="default" icon={<CloseCircleOutlined />}>İptal Edildi</Tag>;
    default: return <Tag>{status}</Tag>;
  }
};

const getAgingTag = (agingStatus?: number) => {
  switch (agingStatus) {
    case 1: return <Tag color="error">Vadesi Geçti</Tag>;
    case 2: return <Tag color="orange">7 Gün İçinde</Tag>;
    case 3: return <Tag color="green">Güncel</Tag>;
    case 0: return <Tag color="default">Ödendi</Tag>;
    default: return <Tag color="default">-</Tag>;
  }
};

export default function InvoiceDetailModal({ open, invoice, onClose, drugs }: InvoiceDetailModalProps) {
  if (!invoice) return null;

  const itemColumns = [
    {
      title: 'İlaç Adı',
      key: 'drugName',
      width: 200,
      render: (_: any, record: any) => {
        const drug = drugs.find(d => d.id === record.drugId);
        return <Text strong>{drug ? drug.name : 'Bilinmeyen İlaç'}</Text>;
      }
    },
    {
      title: 'Miktar',
      key: 'quantity',
      width: 80,
      render: (_: any, record: any) => <Text strong>{record.quantity || 0} Kutu</Text>
    },
    {
      title: 'Birim Fiyat',
      key: 'unitPrice',
      width: 100,
      render: (v: number) => <Text>{v.toLocaleString('tr-TR')} ₺</Text>
    },
    {
      title: 'KDV %',
      key: 'taxRate',
      width: 80,
      render: (v: number) => <Text>%{v}</Text>
    },
    {
      title: 'Satır Toplamı',
      key: 'lineTotal',
      width: 120,
      render: (v: number) => <Text strong>{v.toLocaleString('tr-TR')} ₺</Text>
    }
  ];

  return (
    <Modal
      title={
        <Space>
          <FileTextOutlined style={{ color: '#3b82f6' }} />
          <Text strong>Fatura Detayı</Text>
          <Tag color="blue">{invoice.invoiceNumber}</Tag>
        </Space>
      }
      open={open}
      onCancel={onClose}
      width={800}
      footer={[
        <Button key="print" icon={<PrinterOutlined />} onClick={() => window.print()}>Yazdır</Button>,
        <Button key="close" onClick={onClose}>Kapat</Button>
      ]}
    >
      <Descriptions size="small" column={2} bordered style={{ marginBottom: 16 }}>
        <Descriptions.Item label="Fatura No">{invoice.invoiceNumber}</Descriptions.Item>
        <Descriptions.Item label="Durum">{getStatusTag(invoice.status)}</Descriptions.Item>
        <Descriptions.Item label="Fatura Tarihi">
          {invoice.issueDate || invoice.issuedDate ? dayjs(invoice.issueDate || invoice.issuedDate).format('DD.MM.YYYY') : '-'}
        </Descriptions.Item>
        <Descriptions.Item label="Vade Tarihi">
          {invoice.dueDate ? dayjs(invoice.dueDate).format('DD.MM.YYYY') : '-'}
        </Descriptions.Item>
        <Descriptions.Item label="Vade Yaşlandırma">{getAgingTag(invoice.agingStatus)}</Descriptions.Item>
        <Descriptions.Item label="Hedef Depo / Ödeyen Depo">
          <InboxOutlined style={{ marginRight: 4 }} />
          {invoice.warehouseName || 'Bilinmeyen Depo'}
        </Descriptions.Item>
        <Descriptions.Item label="İlişkili Sevkiyat">
          {invoice.shipmentId ? <Tag color="blue">{invoice.shipmentId.slice(0, 8)}...</Tag> : <Text type="secondary">-</Text>}
        </Descriptions.Item>
        <Descriptions.Item label="Ara Toplam">
          <Text strong>{invoice.subTotal.toLocaleString('tr-TR')} ₺</Text>
        </Descriptions.Item>
        <Descriptions.Item label="KDV">
          <Text strong>{invoice.taxTotal.toLocaleString('tr-TR')} ₺</Text>
        </Descriptions.Item>
        <Descriptions.Item label="Genel Toplam">
          <Text strong style={{ color: '#059669', fontSize: 16 }}>{invoice.grandTotal.toLocaleString('tr-TR')} ₺</Text>
        </Descriptions.Item>
      </Descriptions>

      <Divider style={{ margin: '8px 0 16px' }}>Fatura Kalemleri</Divider>

      <Table
        dataSource={invoice.items || []}
        columns={itemColumns}
        rowKey="id"
        pagination={false}
        size="small"
        bordered
        locale={{ emptyText: 'Fatura kalemi yok' }}
      />
    </Modal>
  );
}