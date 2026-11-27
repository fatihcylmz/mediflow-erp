import dayjs from 'dayjs';

export interface ExpiryStatus {
  label: string;
  color: 'success' | 'warning' | 'error' | 'processing' | 'default';
  gun: number | null;
  expired: boolean;
}

// SKT durumunu hesaplar:
//  - Miadı Dolan (bugünden eski) -> kırmızı
//  - 0-30 gün -> 30 Gün Kritik (turuncu)
//  - 31-90 gün -> 90 Gün Yaklaşan (mavi)
//  - 90+ gün -> SKT Uygun (yeşil)
export function getExpiryStatus(expirationDate: string | null | undefined): ExpiryStatus {
  if (!expirationDate) {
    return { label: 'SKT Belirtilmemiş', color: 'default', gun: null, expired: false };
  }
  const exp = dayjs(expirationDate).startOf('day');
  const now = dayjs().startOf('day');
  if (exp.isBefore(now)) {
    return { label: 'Miadı Dolan', color: 'error', gun: exp.diff(now, 'day'), expired: true };
  }
  const gun = exp.diff(now, 'day');
  if (gun <= 30) {
    return { label: '30 Gün Kritik', color: 'warning', gun, expired: false };
  }
  if (gun <= 90) {
    return { label: '90 Gün Yaklaşan', color: 'processing', gun, expired: false };
  }
  return { label: 'SKT Uygun', color: 'success', gun, expired: false };
}

export function isExpired(expirationDate: string | null | undefined): boolean {
  if (!expirationDate) return false;
  return dayjs(expirationDate).startOf('day').isBefore(dayjs().startOf('day'));
}
