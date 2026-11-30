import { Modal, Typography, Descriptions, Tag, Button, Divider, Space } from 'antd';
import { DollarOutlined, InboxOutlined, ClockCircleOutlined, CheckCircleOutlined, CloseCircleOutlined, ExclamationCircleOutlined, PrinterOutlined, FileTextOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';

const { Text } = Typography;

interface PaymentTransaction {
  id: string;
  invoiceId?: string;
  invoiceNumber?: string;
  saleId?: string;
  paymentMethodId: string;
  paymentMethodName?: string;
  amount: number;
  feeAmount?: number;
  netAmount?: number;
  paymentDate: string;
  transactionReference: string;
  notes: string;
  status: number;
  warehouseId?: string;
  warehouseName?: string;
}

interface PaymentMethod { id: string; name: string; code: string; }

interface PaymentTransactionDetailModalProps {
  open: boolean;
  transaction: PaymentTransaction | null;
  onClose: () => void;
  paymentMethods: PaymentMethod[];
}

const getStatusTag = (status: number) => {
  switch (status) {
    case 0: return <Tag color="orange" icon={<ClockCircleOutlined />}>Beklemede</Tag>;
    case 1: return <Tag color="success" icon={<CheckCircleOutlined />}>Tamamlandı</Tag>;
    case 2: return <Tag color="error" icon={<CloseCircleOutlined />}>Başarısız</Tag>;
    case 3: return <Tag color="blue" icon={<ExclamationCircleOutlined />}>İade Edildi</Tag>;
    case 4: return <Tag color="default" icon={<CloseCircleOutlined />}>İptal Edildi</Tag>;
    default: return <Tag>Bilinmiyor</Tag>;
  }
};

const getVadeDurumu = (status: number) => {
  switch (status) {
    case 1: return <Tag color="success">Completed</Tag>;
    case 0: return <Tag color="orange">Pending</Tag>;
    case 2: return <Tag color="error">Overdue</Tag>;
    default: return <Tag color="default">DueSoon</Tag>;
  }
};

export default function PaymentTransactionDetailModal({ open, transaction, onClose, paymentMethods }: PaymentTransactionDetailModalProps) {
  if (!transaction) return null;

  const method = paymentMethods.find(m => m.id === transaction.paymentMethodId);

  return (
    <Modal
      title={
        <Space>
          <DollarOutlined style={{ color: '#FF7A00' }} />
          <Text strong>Ödeme İşlem Detayı</Text>
          <Tag color="geekblue">{transaction.transactionReference || transaction.id.slice(0, 8)}</Tag>
        </Space>
      }
      open={open}
      onCancel={onClose}
      width={600}
      footer={[
        <Button key="print" icon={<PrinterOutlined />} onClick={() => window.print()}>Yazdır</Button>,
        <Button key="close" onClick={onClose}>Kapat</Button>
      ]}
    >
      <Descriptions size="small" column={1} bordered style={{ marginBottom: 16 }}>
        <Descriptions.Item label="İşlem Referans No">
          <Text strong>{transaction.transactionReference || '-'}</Text>
        </Descriptions.Item>
        <Descriptions.Item label="Durum">
          <Space>
            {getStatusTag(transaction.status)}
            <Divider type="vertical" />
            {getVadeDurumu(transaction.status)}
          </Space>
        </Descriptions.Item>
        <Descriptions.Item label="Ödeme Yöntemi">
          {method ? <Tag color="geekblue" icon={<FileTextOutlined />} >{method.name} ({method.code})</Tag> : <Text type="secondary">-</Text>}
        </Descriptions.Item>
        <Descriptions.Item label="İlişkili Fatura">
          {transaction.invoiceNumber ? (
            <Tag color="blue" icon={<FileTextOutlined />} >{transaction.invoiceNumber}</Tag>
          ) : transaction.invoiceId ? (
            <Tag color="default">{transaction.invoiceId.slice(0, 8)}...</Tag>
          ) : (
            <Text type="secondary">Fatura bağlantısı yok</Text>
          )}
        </Descriptions.Item>
        <Descriptions.Item label="Ödeyen Depo">
          {transaction.warehouseName ? (
            <Space>
              <InboxOutlined />
              <Text strong>{transaction.warehouseName}</Text>
            </Space>
          ) : <Text type="secondary">Bilinmeyen</Text>}
        </Descriptions.Item>
        <Descriptions.Item label="Ödeme Tarihi">
          {transaction.paymentDate ? dayjs(transaction.paymentDate).format('DD.MM.YYYY HH:mm') : '-'}
        </Descriptions.Item>
        <Descriptions.Item label="Tutar">
          <Text strong style={{ color: '#FF7A00', fontSize: 16 }}>
            {new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(transaction.amount)}
          </Text>
        </Descriptions.Item>
        <Descriptions.Item label="İşlem Ücreti">
          {transaction.feeAmount ? (
            <Text type="secondary">{new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(transaction.feeAmount)}</Text>
          ) : <Text type="secondary">-</Text>}
        </Descriptions.Item>
        <Descriptions.Item label="Net Tutar">
          {transaction.netAmount ? (
            <Text strong style={{ color: '#059669', fontSize: 16 }}>
              {new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(transaction.netAmount)}
            </Text>
          ) : <Text type="secondary">-</Text>}
        </Descriptions.Item>
        <Descriptions.Item label="Notlar">
          {transaction.notes || <Text type="secondary">-</Text>}
        </Descriptions.Item>
      </Descriptions>
    </Modal>
  );
}