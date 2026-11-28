import React from 'react';
import type { ReactNode } from 'react';
import { Tag, Tooltip, Space } from 'antd';
import { ExclamationCircleOutlined, CheckCircleOutlined, ClockCircleOutlined, BankOutlined } from '@ant-design/icons';

interface InvoiceAgingBadgeProps {
  status: 'Overdue' | 'DueIn7Days' | 'Current' | 'Paid';
  amount: number;
  currency?: string;
  currencySymbol?: string;
}

export const InvoiceAgingBadge: React.FC<InvoiceAgingBadgeProps> = ({
  status,
  amount,
  currency = 'TL',
  currencySymbol = '₺',
}) => {
  const statusColors: Record<InvoiceAgingBadgeProps['status'], { color: string; text: string; icon: ReactNode }> = {
    Overdue: { color: 'red', text: 'Vadesi Geçti', icon: <ExclamationCircleOutlined /> },
    DueIn7Days: { color: 'orange', text: '7 Gün İçinde', icon: <ClockCircleOutlined /> },
    Current: { color: 'green', text: 'Güncel', icon: <CheckCircleOutlined /> },
    Paid: { color: 'blue', text: 'Ödendi', icon: <BankOutlined /> },
  };

  const { color, text, icon } = statusColors[status];

  return (
    <Tooltip title={text} placement="topLeft">
      <Tag color={color}>
        <Space size="small">
          <Space size="small" style={{ lineHeight: 1 }}>
            {icon}
            <span>{text}</span>
          </Space>
          <Space size="small" style={{ lineHeight: 1 }}>
            {currencySymbol}{amount.toLocaleString()}
          </Space>
        </Space>
      </Tag>
    </Tooltip>
  );
};

export default InvoiceAgingBadge;