import React from 'react';
import { Button, Modal, Form, Input, Spin, message } from 'antd';
import { CloseOutlined, CheckCircleOutlined } from '@ant-design/icons';
import { useMutation } from '@tanstack/react-query';
import { api } from '@/services/api';

export const ColdChainResolveModal: React.FC<{
  visible: boolean;
  onClose: () => void;
  shipmentId: string;
  alertId: string;
  onResolve: () => void;
}> = ({ visible, onClose, shipmentId, alertId, onResolve }) => {
  const [resolutionNote, setResolutionNote] = React.useState<string>('');
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const resolveAlert = useMutation({
    mutationFn: (note: string) => api.post(`/api/app/cold-chain-alert/${alertId}/resolve`, { note }),
    onSuccess: () => {
      message.success('Soğuk zincir alarmı çözüldü');
      onResolve();
      onClose();
    },
    onError: (err: any) => message.error('Çözüm hatası: ' + err.message),
  });

  const handleResolve = () => {
    if (!resolutionNote.trim()) {
      message.warning('Çözüm notu giriniz');
      return;
    }
    setIsSubmitting(true);
    resolveAlert.mutate(resolutionNote);
  };

  return (
    <Modal title="Soğuk Zincir Alarmını Çöz" visible={visible} onCancel={onClose} footer={[
      <Button key="cancel" onClick={onClose}>Kapat</Button>,
      <Button key="resolve" type="primary" loading={isSubmitting} onClick={handleResolve}>
        Çözümle
      </Button>
    ]}>
      <Form layout="vertical">
        <Form.Item label="Çözüm Notu">
          <Input.TextArea
            value={resolutionNote}
            onChange={(e) => setResolutionNote(e.target.value)}
            rows={4}
            placeholder="Alarm çözüldüğüne dair detaylar..."
            disabled={isSubmitting}
          />
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default ColdChainResolveModal;