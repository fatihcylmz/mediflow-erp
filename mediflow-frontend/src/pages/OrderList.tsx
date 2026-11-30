import { useEffect, useState, useCallback, useMemo } from 'react';
import {
  Table, Typography, message, Card, Button, Modal, Form, Input,
  Select, DatePicker, Tag, Space, Popconfirm, InputNumber, Row, Col,
  Drawer, Divider, Badge, Descriptions, Empty, Tooltip, Radio, Collapse
} from 'antd';
import {
  ShoppingOutlined, CheckCircleOutlined, SyncOutlined, CloseCircleOutlined,
  PlusOutlined, EditOutlined, DeleteOutlined, WarningOutlined, SaveOutlined,
  MinusCircleOutlined, CheckOutlined, InboxOutlined, ShoppingCartOutlined,
  CarOutlined, ClockCircleOutlined, FileTextOutlined, TruckOutlined,
  ShopOutlined, DatabaseOutlined, SafetyCertificateOutlined, UserOutlined,
  SearchOutlined, FilterOutlined, ReloadOutlined, BuildOutlined
} from '@ant-design/icons';
import dayjs from 'dayjs';
import api from '../services/api';
import { KPICard } from '../components/charts/DashboardCharts';
import { useNavigate } from 'react-router-dom';
import { OrderDetailModal } from '../components/Orders/OrderDetailModal';

const { Title, Text } = Typography;

interface Order {
  id: string;
  pharmacyId: string;
  pharmacyName?: string;
  warehouseId?: string;
  warehouseName?: string;
  supplierId?: string;
  supplierName?: string;
  orderNumber: string;
  orderDate: string;
  status: number;
  notes: string;
  totalAmount?: number;
  direction: string;
  pharmacistName?: string;
  managerName?: string;
}

interface OrderItem {
  id: string;
  orderId: string;
  drugId: string;
  requestedQuantity: number;
  approvedQuantity: number;
}

interface StockBatch {
  id: string;
  drugId: string;
  warehouseId: string;
  supplierId: string;
  lotNumber: string;
  expirationDate: string;
  quantity: number;
  reservedQuantity: number;
  shelfLocation: string;
  isQuarantined: boolean;
}

interface Pharmacy { id: string; name: string; pharmacistName?: string; }
interface Drug { id: string; name: string; }
interface Warehouse { id: string; name: string; locationAddress?: string; managerName?: string; }
interface Supplier { id: string; name: string; contactName?: string; contactSurname?: string; }

const isSupplier = () => localStorage.getItem('role') === 'supplier';
const isPharmacy = () => localStorage.getItem('role') === 'pharmacy';
const isWarehouse = () => localStorage.getItem('role') === 'warehouse';
const isAdmin = () => localStorage.getItem('role') === 'admin';
const role = localStorage.getItem('role') || '';

type OrderDirection = 'pharmacy-to-warehouse' | 'warehouse-to-supplier';

interface AdminFilterState {
  searchText: string;
  direction: string;
  pharmacyId: string;
  warehouseId: string;
  supplierId: string;
  status: string;
}

export default function OrderList() {
  const navigate = useNavigate();
  const [orders, setOrders] = useState<Order[]>([]);
  const [allOrderItems, setAllOrderItems] = useState<OrderItem[]>([]);
  const [stockBatches, setStockBatches] = useState<StockBatch[]>([]);
  const [pharmacies, setPharmacies] = useState<Pharmacy[]>([]);
  const [drugs, setDrugs] = useState<Drug[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);

  const [isOrderModalVisible, setIsOrderModalVisible] = useState<boolean>(false);
  const [orderForm] = Form.useForm();
  const [editingOrderId, setEditingOrderId] = useState<string | null>(null);

  const [orderDirection, setOrderDirection] = useState<OrderDirection>('pharmacy-to-warehouse');
  const [selectedPharmacy, setSelectedPharmacy] = useState<Pharmacy | null>(null);
  const [selectedWarehouse, setSelectedWarehouse] = useState<Warehouse | null>(null);
  const [selectedSupplier, setSelectedSupplier] = useState<Supplier | null>(null);
  const [filteredDrugs, setFilteredDrugs] = useState<Drug[]>([]);

  // Admin Global Search & Filter State
  const [adminFilters, setAdminFilters] = useState<AdminFilterState>({
    searchText: '',
    direction: 'all',
    pharmacyId: 'all',
    warehouseId: 'all',
    supplierId: 'all',
    status: 'all'
  });

  const [showAdminFilters, setShowAdminFilters] = useState<boolean>(true);

  // Kullanıcının kendi eczane/depo bilgisini getir
  const fetchMyInstitution = useCallback(async () => {
    const userRole = localStorage.getItem('role');
    const token = localStorage.getItem('token');
    if (!token) return;

    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      const pharmacyName = payload['PharmacyName'] || payload['pharmacy_name'];
      const warehouseName = payload['WarehouseName'] || payload['warehouse_name'];

      if (userRole === 'pharmacy' && pharmacyName) {
        const myPharmacy = pharmacies.find(p => p.name === pharmacyName);
        if (myPharmacy) {
          setSelectedPharmacy(myPharmacy);
          orderForm.setFieldsValue({ pharmacyId: myPharmacy.id });
        }
      } else if (userRole === 'warehouse' && warehouseName) {
        const myWarehouse = warehouses.find(w => w.name === warehouseName);
        if (myWarehouse) {
          setSelectedWarehouse(myWarehouse);
          orderForm.setFieldsValue({ warehouseId: myWarehouse.id });
        }
      }
    } catch (error) {
      console.error('Kullanıcı kurumu bilgisi alınamadı:', error);
    }
  }, [pharmacies, warehouses, orderForm]);

  const handleOrderDirectionChange = useCallback((direction: OrderDirection) => {
    setOrderDirection(direction);

    orderForm.setFieldsValue({
      pharmacyId: undefined,
      warehouseId: undefined,
      supplierId: undefined,
      items: [{ drugId: undefined, requestedQuantity: 10 }]
    });

    setFilteredDrugs([]);

    if (role === 'pharmacy' && direction === 'warehouse-to-supplier') {
      message.warning('Eczacı rolü için "Depo → Tedarikçi" yönü kullanılamaz');
      setOrderDirection('pharmacy-to-warehouse');
      return;
    }
    if (role === 'warehouse' && direction === 'pharmacy-to-warehouse') {
      message.warning('Depocu rolü için "Eczane → Depo" yönü kullanılamaz');
      setOrderDirection('warehouse-to-supplier');
      return;
    }

    if (direction === 'pharmacy-to-warehouse') {
      if (role === 'pharmacy' && selectedPharmacy) {
        orderForm.setFieldsValue({ pharmacyId: selectedPharmacy.id });
      }
    } else if (direction === 'warehouse-to-supplier') {
      if (role === 'warehouse' && selectedWarehouse) {
        orderForm.setFieldsValue({ warehouseId: selectedWarehouse.id });
      }
    }
  }, [role, selectedPharmacy, selectedWarehouse, orderForm, message]);

  const handleWarehouseChange = useCallback(async (warehouseId: string) => {
    if (!warehouseId) {
      setFilteredDrugs([]);
      return;
    }

    try {
      const response = await api.get('/api/app/stock-batch');
      const allStock = response.data.items || [];
      const warehouseStock = allStock.filter((s: StockBatch) =>
        s.warehouseId === warehouseId &&
        s.quantity > s.reservedQuantity &&
        dayjs(s.expirationDate).isAfter(dayjs(), 'day') &&
        !s.isQuarantined
      );

      const drugIds = [...new Set(warehouseStock.map((s: StockBatch) => s.drugId))];
      const availableDrugs = drugs.filter(d => drugIds.includes(d.id));
      setFilteredDrugs(availableDrugs);
    } catch (error) {
      console.error('Depo stokları filtrelenemedi:', error);
      setFilteredDrugs([]);
    }
  }, [drugs]);

  const handleSupplierChange = useCallback(async (supplierId: string) => {
    if (!supplierId) {
      setFilteredDrugs([]);
      return;
    }

    try {
      const response = await api.get('/api/app/stock-batch');
      const allStock = response.data.items || [];
      const supplierStock = allStock.filter((s: StockBatch) =>
        s.supplierId === supplierId &&
        s.quantity > s.reservedQuantity &&
        dayjs(s.expirationDate).isAfter(dayjs(), 'day') &&
        !s.isQuarantined
      );

      const drugIds = [...new Set(supplierStock.map((s: StockBatch) => s.drugId))];
      const availableDrugs = drugs.filter(d => drugIds.includes(d.id));
      setFilteredDrugs(availableDrugs);
    } catch (error) {
      console.error('Tedarikçi stokları filtrelenemedi:', error);
      setFilteredDrugs([]);
    }
  }, [drugs]);

  useEffect(() => {
    if (isOrderModalVisible && !editingOrderId) {
      fetchMyInstitution();
    }
  }, [isOrderModalVisible, editingOrderId, fetchMyInstitution]);

  const [isDetailDrawerVisible, setIsDetailDrawerVisible] = useState<boolean>(false);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [orderItems, setOrderItems] = useState<OrderItem[]>([]);
  const [loadingItems, setLoadingItems] = useState<boolean>(false);
  const [itemForm] = Form.useForm();

  const [approvalQuantities, setApprovalQuantities] = useState<Record<string, number>>({});

  // OrderDetailModal state
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [detailModalOrderId, setDetailModalOrderId] = useState<string>('');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [orderRes, pharmRes, drugRes, itemsRes, stockRes, warehouseRes, supplierRes] = await Promise.all([
        api.get('/api/app/order'),
        api.get('/api/app/pharmacy').catch(() => ({ data: { items: [] } })),
        api.get('/api/app/drug').catch(() => ({ data: { items: [] } })),
        api.get('/api/app/order-item').catch(() => ({ data: { items: [] } })),
        api.get('/api/app/stock-batch').catch(() => ({ data: { items: [] } })),
        api.get('/api/app/warehouse').catch(() => ({ data: { items: [] } })),
        api.get('/api/app/supplier').catch(() => ({ data: { items: [] } }))
      ]);
      setOrders(orderRes.data.items || []);
      setPharmacies(pharmRes.data.items || []);
      setDrugs(drugRes.data.items || []);
      setAllOrderItems(itemsRes.data.items || []);
      setStockBatches(stockRes.data.items || []);
      setWarehouses(warehouseRes.data.items || []);
      setSuppliers(supplierRes.data.items || []);
    } catch (error: any) {
      const errorMsg = error.response?.data?.error?.message || 'Sipariş ve stok verileri yüklenirken bir hata oluştu.';
      message.error(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  const getAvailableStockForDrug = (drugId: string): number => {
    const now = dayjs();
    return stockBatches
      .filter(batch =>
        batch.drugId === drugId &&
        !batch.isQuarantined &&
        dayjs(batch.expirationDate).isAfter(now, 'day')
      )
      .reduce((total, batch) => {
        const netQty = Math.max(0, (batch.quantity || 0) - (batch.reservedQuantity || 0));
        return total + netQty;
      }, 0);
  };

  const updateOrderStatusBasedOnItems = async (order: Order, items: OrderItem[]) => {
    if (!order) return;
    let newStatus = order.status;
    if (order.status === 2 || order.status === 3) return;

    if (items.length === 0) {
      newStatus = 0;
    } else {
      let allApproved = true;
      let hasPartial = false;
      let allZero = true;

      items.forEach(item => {
        if (item.approvedQuantity > 0) allZero = false;
        if (item.approvedQuantity < item.requestedQuantity && item.approvedQuantity > 0) hasPartial = true;
        if (item.approvedQuantity !== item.requestedQuantity) allApproved = false;
      });

      if (allZero) {
        newStatus = 0;
      } else if (allApproved) {
        newStatus = 1;
      } else if (hasPartial || (!allApproved && !allZero)) {
        newStatus = 4;
      }
    }

    if (newStatus !== order.status) {
      // Send only fields expected by CreateUpdateOrderDto, excluding Items to avoid EF Core duplicate tracking
      const orderPayload: any = {
        pharmacyId: order.pharmacyId,
        warehouseId: order.warehouseId,
        supplierId: order.supplierId,
        orderNumber: order.orderNumber,
        orderDate: order.orderDate,
        status: newStatus,
        notes: order.notes,
      };
      await api.put(`/api/app/order/${order.id}`, orderPayload);
      setSelectedOrder({ ...order, status: newStatus });
      fetchData();
    }
  };

  const generateOrderNumber = () => {
    const randomNum = Math.floor(1000 + Math.random() * 9000);
    return `ORD-${dayjs().year()}-${randomNum}`;
  };

  const showAddOrderModal = () => {
    setEditingOrderId(null);
    orderForm.resetFields();
    orderForm.setFieldsValue({
      status: 0,
      orderDate: dayjs(),
      orderNumber: generateOrderNumber(),
      items: [{ drugId: undefined, requestedQuantity: 10 }]
    });
    setIsOrderModalVisible(true);
  };

  const showEditOrderModal = (record: Order) => {
    setEditingOrderId(record.id);
    orderForm.setFieldsValue({
      ...record,
      orderDate: record.orderDate ? dayjs(record.orderDate) : null
    });
    setIsOrderModalVisible(true);
  };

  const handleOrderSave = async (values: any) => {
    if (!values.items || values.items.length === 0 || values.items.every((item: any) => !item.drugId)) {
      message.error('Sipariş oluşturmak için en az bir ilaç kalemi eklemelisiniz.');
      return;
    }

    try {
      if (!selectedOrder) {
        await api.post('/api/app/order', values);
      } else {
        await api.put(`/api/app/order/${selectedOrder.id}`, values);
      }
      message.success('Sipariş kaydedildi.');
      setIsOrderModalVisible(false);
      orderForm.resetFields();
      fetchData();
    } catch (error: any) {
      const errorMsg = error.response?.data?.error?.message || 'Sipariş kaydedilemedi.';
      message.error(errorMsg);
    }
  };

  const handleOrderDelete = async (id: string) => {
    try {
      const relatedItems = allOrderItems.filter(i => i.orderId === id);
      for (const item of relatedItems) {
        await api.delete(`/api/app/order-item/${item.id}`);
      }
      await api.delete(`/api/app/order/${id}`);
      message.success('Sipariş silindi.');
      if (selectedOrder?.id === id) setIsDetailDrawerVisible(false);
      fetchData();
    } catch (error: any) {
      const errorMsg = error.response?.data?.error?.message || 'Silme işlemi başarısız.';
      message.error(errorMsg);
    }
  };

  const refreshOrderItems = async (order: Order) => {
    const [itemsRes, stockRes] = await Promise.all([
      api.get('/api/app/order-item'),
      api.get('/api/app/stock-batch')
    ]);
    const allItems: OrderItem[] = itemsRes.data.items || [];
    setAllOrderItems(allItems);
    setStockBatches(stockRes.data.items || []);

    const filteredItems = allItems.filter((item: OrderItem) => item.orderId === order.id);
    setOrderItems(filteredItems);

    const qtyMap: Record<string, number> = {};
    filteredItems.forEach(item => {
      qtyMap[item.id] = item.approvedQuantity;
    });
    setApprovalQuantities(qtyMap);
    await updateOrderStatusBasedOnItems(order, filteredItems);
  };

  const showOrderDetails = async (order: Order) => {
    setSelectedOrder(order);
    setIsDetailDrawerVisible(true);
    setLoadingItems(true);
    try {
      itemForm.resetFields();
    } catch {
      // itemForm not connected to a Form element yet, ignore
    }
    try {
      await refreshOrderItems(order);
    } catch (error: any) {
      message.error('Sipariş kalemleri yüklenemedi.');
    } finally {
      setLoadingItems(false);
    }
  };

  const handleAddItem = async (values: any) => {
    if (!selectedOrder) return;
    try {
      const payload = {
        orderId: selectedOrder.id,
        drugId: values.drugId,
        requestedQuantity: values.requestedQuantity,
        approvedQuantity: 0
      };
      await api.post('/api/app/order-item', payload);
      await refreshOrderItems(selectedOrder);
      message.success('İlaç kalemi siparişe eklendi.');
      itemForm.resetFields();
    } catch (error: any) {
      message.error('Kalem eklenemedi.');
    }
  };

  const handleRemoveItem = async (id: string) => {
    if (!selectedOrder) return;
    try {
      await api.delete(`/api/app/order-item/${id}`);
      await refreshOrderItems(selectedOrder);
      message.success('Kalem silindi.');
    } catch (error: any) {
      message.error('Silme başarısız.');
    }
  };

  const handleOrderAction = async (orderId: string, status: number) => {
    try {
      await api.put(`/api/app/order/${orderId}`, { status });
      message.success('Sipariş durumu güncellendi.');
      fetchData();
    } catch {
      message.error('İşlem başarısız.');
    }
  };

  const createShipmentForOrder = (orderId: string) => {
    navigate('/supplier/shipments');
  };

  const handleApproveItem = async (record: OrderItem, customQty?: number) => {
    if (!selectedOrder) return;
    const newApprovedQty = customQty !== undefined ? customQty : (approvalQuantities[record.id] ?? record.approvedQuantity);
    if (newApprovedQty === record.approvedQuantity) {
      message.info('Bu miktar zaten onaylanmış durumda.');
      return;
    }
    const availableStock = getAvailableStockForDrug(record.drugId);
    const maxAllowedForThisItem = availableStock + (record.approvedQuantity || 0);
    if (newApprovedQty > record.requestedQuantity) {
      message.error(`Talep edilenden fazla (${record.requestedQuantity} kutu) onaylanamaz!`);
      return;
    }
    if (newApprovedQty > maxAllowedForThisItem) {
      message.warning(`Depoda yeterli kullanılabilir stok yok! Maksimum onaylanabilir: ${maxAllowedForThisItem} Kutu.`);
      return;
    }
    try {
      setLoadingItems(true);
      await api.put(`/api/app/order-item/${record.id}`, {
        orderId: record.orderId,
        drugId: record.drugId,
        requestedQuantity: record.requestedQuantity,
        approvedQuantity: newApprovedQty
      });
      await refreshOrderItems(selectedOrder);
      message.success(`Başarıyla onaylandı! (Onay: ${newApprovedQty} Kutu)`);
    } catch (error: any) {
      message.error('Onaylama işlemi başarısız oldu.');
    } finally {
      setLoadingItems(false);
    }
  };

  const handleApproveAllItems = async () => {
    if (!selectedOrder || orderItems.length === 0) return;
    try {
      setLoadingItems(true);
      let stockShortageCount = 0;
      let updatedCount = 0;
      for (const item of orderItems) {
        const availableStock = getAvailableStockForDrug(item.drugId) + (item.approvedQuantity || 0);
        const safeApproveQty = Math.min(item.requestedQuantity, availableStock);
        if (safeApproveQty < item.requestedQuantity) stockShortageCount++;
        if (safeApproveQty === item.approvedQuantity) continue;
        await api.put(`/api/app/order-item/${item.id}`, {
          orderId: item.orderId,
          drugId: item.drugId,
          requestedQuantity: item.requestedQuantity,
          approvedQuantity: safeApproveQty
        });
        updatedCount++;
      }
      await refreshOrderItems(selectedOrder);
      if (stockShortageCount > 0) message.warning(`${stockShortageCount} kalemde depo stoğu yetersiz!`);
      else if (updatedCount > 0) message.success('Sipariş kalemleri onaylandı!');
      else message.info('Değişiklik bulunmuyor.');
    } catch (error) {
      message.error('Toplu onaylama hatası.');
    } finally {
      setLoadingItems(false);
    }
  };

  const getStatusTag = (status: number) => {
    switch (status) {
      case 0: return <Tag icon={<SyncOutlined spin />} color="processing">Bekliyor</Tag>;
      case 1: return <Tag icon={<CheckCircleOutlined />} color="success">Onaylandı</Tag>;
      case 2: return <Tag color="purple">Tamamlandı</Tag>;
      case 3: return <Tag icon={<CloseCircleOutlined />} color="error">İptal</Tag>;
      case 4: return <Tag icon={<WarningOutlined />} color="warning">Kısmi Onay</Tag>;
      default: return <Tag>Diğer</Tag>;
    }
  };

  const getCounterpartyName = (record: Order) => {
    if (isSupplier()) {
      return record.warehouseName || 'Bilinmeyen Depo';
    }
    return pharmacies.find(p => p.id === record.pharmacyId)?.name || 'Belirsiz';
  };

  const getOrderingInstitution = (record: Order) => {
    if (record.direction === 'PharmacyToWarehouse') {
      return pharmacies.find(p => p.id === record.pharmacyId)?.name || record.pharmacyName || 'Bilinmeyen Eczane';
    }
    return record.warehouseName || 'Bilinmeyen Depo';
  };

  const getTargetInstitution = (record: Order) => {
    if (record.direction === 'PharmacyToWarehouse') {
      return record.warehouseName || 'Bilinmeyen Depo';
    }
    return record.supplierName || 'Bilinmeyen Tedarikçi';
  };

  const renderDrugOptions = () => {
    const drugList = (!editingOrderId && filteredDrugs.length > 0) ? filteredDrugs : drugs;
    return drugList.map(d => {
      const availStock = getAvailableStockForDrug(d.id);
      return (
        <Select.Option key={d.id} value={d.id} label={d.name}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>{d.name}</span>
            <Tag color={availStock > 0 ? 'green' : 'red'}>Stok: {availStock}</Tag>
          </div>
        </Select.Option>
      );
    });
  };

  // Admin Filter Logic - Filter orders based on admin filter state
  const filteredOrders = useMemo(() => {
    if (!isAdmin()) return orders;

    return orders.filter(order => {
      // Text search
      if (adminFilters.searchText) {
        const search = adminFilters.searchText.toLowerCase();
        const drugNames = allOrderItems
          .filter(i => i.orderId === order.id)
          .map(i => drugs.find(d => d.id === i.drugId)?.name.toLowerCase() || '')
          .join(' ');

        const matchesSearch =
          order.orderNumber.toLowerCase().includes(search) ||
          drugNames.includes(search) ||
          (order.pharmacyName || '').toLowerCase().includes(search) ||
          (order.warehouseName || '').toLowerCase().includes(search) ||
          (order.supplierName || '').toLowerCase().includes(search);

        if (!matchesSearch) return false;
      }

      // Direction filter
      if (adminFilters.direction !== 'all' && order.direction !== adminFilters.direction) {
        return false;
      }

      // Pharmacy filter
      if (adminFilters.pharmacyId !== 'all' && order.pharmacyId !== adminFilters.pharmacyId) {
        return false;
      }

      // Warehouse filter
      if (adminFilters.warehouseId !== 'all' && order.warehouseId !== adminFilters.warehouseId) {
        return false;
      }

      // Supplier filter
      if (adminFilters.supplierId !== 'all' && order.supplierId !== adminFilters.supplierId) {
        return false;
      }

      // Status filter
      if (adminFilters.status !== 'all' && order.status !== parseInt(adminFilters.status)) {
        return false;
      }

      return true;
    });
  }, [orders, adminFilters, allOrderItems, drugs]);

  // Admin filter handlers
  const handleAdminFilterChange = (key: keyof AdminFilterState, value: string) => {
    setAdminFilters(prev => ({ ...prev, [key]: value }));
  };

  const clearAdminFilters = () => {
    setAdminFilters({
      searchText: '',
      direction: 'all',
      pharmacyId: 'all',
      warehouseId: 'all',
      supplierId: 'all',
      status: 'all'
    });
  };

  const hasActiveFilters = adminFilters.searchText ||
    adminFilters.direction !== 'all' ||
    adminFilters.pharmacyId !== 'all' ||
    adminFilters.warehouseId !== 'all' ||
    adminFilters.supplierId !== 'all' ||
    adminFilters.status !== 'all';

  const orderColumns = [
    { title: 'Sipariş No', dataIndex: 'orderNumber', key: 'orderNumber', width: 140, render: (text: string, record: Order) => <Button type="link" onClick={() => { if (isAdmin()) { setDetailModalOrderId(record.id); setDetailModalOpen(true); } else { showOrderDetails(record); } }}>{text}</Button> },
    { title: 'Sipariş Yönü', key: 'direction', width: 130, render: (_: any, r: Order) => (
      <Tag color={r.direction === 'PharmacyToWarehouse' ? 'orange' : 'blue'}>
        {r.direction === 'PharmacyToWarehouse' ? 'Eczane → Depo' : 'Depo → Tedarikçi'}
      </Tag>
    )},
    { title: 'Siparişi Veren (Eczane / Depo)', key: 'ordering', width: 200, render: (_: any, r: Order) => (
      <div>
        <Text strong>{getOrderingInstitution(r)}</Text>
        <div style={{ fontSize: 11, color: '#64748B' }}>
          {r.direction === 'PharmacyToWarehouse' && r.pharmacistName && (
            <span>Eczacı: {r.pharmacistName}</span>
          )}
          {r.direction === 'WarehouseToSupplier' && r.managerName && (
            <span>Müdür: {r.managerName}</span>
          )}
        </div>
      </div>
    )},
    { title: 'Karşı Kurum (Depo / Tedarikçi)', key: 'target', width: 200, render: (_: any, r: Order) => (
      <div>
        <Text strong>{getTargetInstitution(r)}</Text>
      </div>
    )},
    { title: 'Kalem', key: 'items', width: 70, render: (_: any, r: Order) => <Badge count={allOrderItems.filter(i => i.orderId === r.id).length} /> },
    { title: 'Tarih', dataIndex: 'orderDate', key: 'orderDate', width: 110, render: (d: string) => d ? new Date(d).toLocaleDateString('tr-TR') : '-' },
    { title: 'Durum', dataIndex: 'status', key: 'status', width: 120, render: (s: number) => getStatusTag(s) },
    { title: 'İşlemler', key: 'actions', width: 200, render: (_: any, r: Order) => (
      <Space>
        <Button type="primary" icon={<ShoppingOutlined />} size="small" onClick={() => { if (isAdmin()) { setDetailModalOrderId(r.id); setDetailModalOpen(true); } else { showOrderDetails(r); } }}>Detay</Button>
        {isSupplier() && r.status === 0 && (
          <>
            <Button size="small" type="primary" icon={<CheckCircleOutlined />} onClick={() => handleOrderAction(r.id, 1)}>Onayla</Button>
            <Button size="small" danger icon={<CloseCircleOutlined />} onClick={() => handleOrderAction(r.id, 3)}>Reddet</Button>
          </>
        )}
        {isSupplier() && r.status === 1 && (
          <Button size="small" type="primary" icon={<TruckOutlined />} onClick={() => createShipmentForOrder(r.id)}>Sevkiyat</Button>
        )}
        {!isSupplier() && !isAdmin() && (
          <>
            <Button size="small" icon={<EditOutlined />} onClick={() => showEditOrderModal(r)} />
            <Popconfirm title="Sil?" onConfirm={() => handleOrderDelete(r.id)}><Button size="small" danger icon={<DeleteOutlined />} /></Popconfirm>
          </>
        )}
        {isAdmin() && !isSupplier() && (
          <>
            <Button size="small" icon={<EditOutlined />} onClick={() => showEditOrderModal(r)} />
            <Popconfirm title="Sil?" onConfirm={() => handleOrderDelete(r.id)}><Button size="small" danger icon={<DeleteOutlined />} /></Popconfirm>
          </>
        )}
      </Space>
    )}
  ];

  const itemColumns = [
    { title: 'İlaç', key: 'drug', render: (_: any, r: OrderItem) => <Text strong>{drugs.find(d => d.id === r.drugId)?.name || '?'}</Text> },
    { title: 'Talep', dataIndex: 'requestedQuantity', key: 'req', render: (q: number) => <Tag color="blue">{q}</Tag> },
    { title: 'Onay', key: 'approve', render: (_: any, r: OrderItem) => (
      <Space>
        <InputNumber value={approvalQuantities[r.id] ?? r.approvedQuantity} onChange={(v) => setApprovalQuantities(prev => ({...prev, [r.id]: Number(v)}))} />
        <Button size="small" type="primary" icon={<SaveOutlined />} onClick={() => handleApproveItem(r)}>Onayla</Button>
      </Space>
    )}
  ];

  const supplierKpiCards = (
    <Row gutter={[16, 16]} className="mb-6">
      <Col xs={24} sm={12} lg={6}>
        <KPICard title="Toplam Sipariş" value={orders.length} subtitle="Kayıt" color="#FF7A00" icon={<ShoppingCartOutlined />} />
      </Col>
      <Col xs={24} sm={12} lg={6}>
        <KPICard title="Bekleyen" value={orders.filter((o) => o.status === 0).length} subtitle="onay bekliyor" color="#FAAD14" icon={<ClockCircleOutlined />} />
      </Col>
      <Col xs={24} sm={12} lg={6}>
        <KPICard title="Onaylanan" value={orders.filter((o) => o.status === 1).length} subtitle="onaylı sipariş" color="#1D4ED8" icon={<CheckCircleOutlined />} />
      </Col>
      <Col xs={24} sm={12} lg={6}>
        <KPICard title="Depoya Gönderildi" value={orders.filter((o) => o.status === 2).length} subtitle="sevk edildi" color="#7C3AED" icon={<InboxOutlined />} />
      </Col>
    </Row>
  );

  const defaultKpiCards = (
    <Row gutter={[16, 16]} className="mb-6">
      <Col xs={24} sm={12} lg={6}>
        <KPICard title="Toplam Sipariş" value={orders.length} subtitle="Kayıt" color="#FF7A00" icon={<ShoppingCartOutlined />} />
      </Col>
      <Col xs={24} sm={12} lg={6}>
        <KPICard title="Onay Bekleyen" value={orders.filter((o) => o.status === 0).length} subtitle="pending onay" color="#FAAD14" icon={<ClockCircleOutlined />} />
      </Col>
      <Col xs={24} sm={12} lg={6}>
        <KPICard title="Onaylanan" value={orders.filter((o) => o.status === 1).length} subtitle="onaylı sipariş" color="#1D4ED8" icon={<CheckCircleOutlined />} />
      </Col>
      <Col xs={24} sm={12} lg={6}>
        <KPICard title="Tamamlanan" value={orders.filter((o) => o.status === 2).length} subtitle="tamamlandı/sevk" color="#059669" icon={<CarOutlined />} />
      </Col>
    </Row>
  );

  // Admin Filter Panel (only visible to Admin role)
  const adminFilterPanel = isAdmin() ? (
    <Card
      className="shadow-sm rounded-xl overflow-hidden mb-5"
      styles={{ body: { padding: '16px 20px' } }}
      bordered={false}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <Space>
          <FilterOutlined style={{ color: '#FF7A00', fontSize: 18 }} />
          <Text strong style={{ fontSize: 16, color: '#0F172A' }}>Gelişmiş Arama ve Filtre Paneli (Admin)</Text>
        </Space>
        <Button
          type="text"
          icon={showAdminFilters ? <ReloadOutlined /> : <ReloadOutlined />}
          onClick={() => setShowAdminFilters(!showAdminFilters)}
          style={{ fontSize: 12 }}
        >
          {showAdminFilters ? 'Gizle' : 'Göster'}
        </Button>
      </div>

      {showAdminFilters && (
        <>
          <Row gutter={[16, 16]} style={{ marginBottom: 12 }}>
            <Col xs={24} sm={12} md={8} lg={6}>
              <Space direction="vertical" style={{ width: '100%' }}>
                <Text strong style={{ fontSize: 13 }}>Metin Arama</Text>
                <Input
                  placeholder="Sipariş No, İlaç veya İsim Ara..."
                  prefix={<SearchOutlined />}
                  value={adminFilters.searchText}
                  onChange={(e) => handleAdminFilterChange('searchText', e.target.value)}
                  allowClear
                  style={{ width: '100%' }}
                />
              </Space>
            </Col>

            <Col xs={24} sm={12} md={8} lg={4}>
              <Space direction="vertical" style={{ width: '100%' }}>
                <Text strong style={{ fontSize: 13 }}>Sipariş Yönü</Text>
                <Select
                  value={adminFilters.direction}
                  onChange={(v) => handleAdminFilterChange('direction', v)}
                  style={{ width: '100%' }}
                  allowClear
                  placeholder="Tümü"
                >
                  <Select.Option value="all">Tümü</Select.Option>
                  <Select.Option value="PharmacyToWarehouse">Eczane → Depo</Select.Option>
                  <Select.Option value="WarehouseToSupplier">Depo → Tedarikçi</Select.Option>
                </Select>
              </Space>
            </Col>

            <Col xs={24} sm={12} md={8} lg={5}>
              <Space direction="vertical" style={{ width: '100%' }}>
                <Text strong style={{ fontSize: 13 }}>Eczane / Eczacı</Text>
                <Select
                  value={adminFilters.pharmacyId}
                  onChange={(v) => handleAdminFilterChange('pharmacyId', v)}
                  style={{ width: '100%' }}
                  allowClear
                  placeholder="Tüm Eczaneler / Eczacılar"
                  showSearch
                  optionFilterProp="children"
                >
                  <Select.Option value="all">Tüm Eczaneler / Eczacılar</Select.Option>
                  {pharmacies.map(p => (
                    <Select.Option key={p.id} value={p.id}>
                      {p.name} {p.pharmacistName ? `(${p.pharmacistName})` : ''}
                    </Select.Option>
                  ))}
                </Select>
              </Space>
            </Col>

            <Col xs={24} sm={12} md={8} lg={5}>
              <Space direction="vertical" style={{ width: '100%' }}>
                <Text strong style={{ fontSize: 13 }}>Depo / Depocu</Text>
                <Select
                  value={adminFilters.warehouseId}
                  onChange={(v) => handleAdminFilterChange('warehouseId', v)}
                  style={{ width: '100%' }}
                  allowClear
                  placeholder="Tüm Depolar / Depocular"
                  showSearch
                  optionFilterProp="children"
                >
                  <Select.Option value="all">Tüm Depolar / Depocular</Select.Option>
                  {warehouses.map(w => (
                    <Select.Option key={w.id} value={w.id}>
                      {w.name} {w.managerName ? `(${w.managerName})` : ''}
                    </Select.Option>
                  ))}
                </Select>
              </Space>
            </Col>

            <Col xs={24} sm={12} md={8} lg={5}>
              <Space direction="vertical" style={{ width: '100%' }}>
                <Text strong style={{ fontSize: 13 }}>Tedarikçi</Text>
                <Select
                  value={adminFilters.supplierId}
                  onChange={(v) => handleAdminFilterChange('supplierId', v)}
                  style={{ width: '100%' }}
                  allowClear
                  placeholder="Tüm Tedarikçiler"
                  showSearch
                  optionFilterProp="children"
                >
                  <Select.Option value="all">Tüm Tedarikçiler</Select.Option>
                  {suppliers.map(s => (
                    <Select.Option key={s.id} value={s.id}>
                      {s.name} {s.contactName ? `(${s.contactName} ${s.contactSurname})` : ''}
                    </Select.Option>
                  ))}
                </Select>
              </Space>
            </Col>

            <Col xs={24} sm={12} md={8} lg={4}>
              <Space direction="vertical" style={{ width: '100%' }}>
                <Text strong style={{ fontSize: 13 }}>Durum</Text>
                <Select
                  value={adminFilters.status}
                  onChange={(v) => handleAdminFilterChange('status', v)}
                  style={{ width: '100%' }}
                  allowClear
                  placeholder="Tümü"
                >
                  <Select.Option value="all">Tümü</Select.Option>
                  <Select.Option value="0">Bekliyor</Select.Option>
                  <Select.Option value="1">Onaylandı</Select.Option>
                  <Select.Option value="2">Tamamlandı</Select.Option>
                  <Select.Option value="3">İptal</Select.Option>
                  <Select.Option value="4">Kısmi Onay</Select.Option>
                </Select>
              </Space>
            </Col>
          </Row>

          {hasActiveFilters && (
            <div style={{ textAlign: 'right', paddingTop: 8 }}>
              <Button
                type="text"
                danger
                icon={<CloseCircleOutlined />}
                onClick={clearAdminFilters}
                style={{ fontSize: 13 }}
              >
                Filtreleri Temizle
              </Button>
            </div>
          )}
        </>
      )}
    </Card>
  ) : null;

  return (
    <div className="p-6 space-y-5">
      {/* Page Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 style={{ color: '#0F172A', fontWeight: 700, margin: 0, fontSize: 22 }}>
            <ShoppingCartOutlined style={{ color: '#FF7A00', marginRight: 10, verticalAlign: 'middle' }} />
            {isSupplier() ? 'B2B Sipariş Yönetimi' : 'Sipariş Yönetimi'}
          </h2>
          <p style={{ color: '#64748B', margin: '4px 0 0', fontSize: 14 }}>
            {isSupplier() ? 'Depo siparişlerini görüntüleyin ve takip edin.' : 'Tüm tedarik siparişlerini görüntüleyin ve yönetin.'}
          </p>
        </div>
        {!isSupplier() && (
          <Button type="primary" icon={<PlusOutlined />} onClick={showAddOrderModal} size="large"
            style={{ background: '#FF7A00', borderColor: '#FF7A00', borderRadius: 10 }}>
            Yeni Sipariş
          </Button>
        )}
      </div>

      {/* KPI Cards - Modern White Surface */}
      {isSupplier() ? supplierKpiCards : defaultKpiCards}

      {/* Admin Global Search & Filter Panel */}
      {adminFilterPanel}

      {/* Table Card */}
      <Card
        className="shadow-sm rounded-xl overflow-hidden"
        styles={{ header: { borderBottom: '1px solid #F1F5F9', padding: '16px 20px' }, body: { padding: 0 } }}
        title={<span style={{ fontSize: 15, fontWeight: 600, color: '#0F172A' }}>{isSupplier() ? 'Depo Sipariş Listesi' : 'Sipariş Listesi'}</span>}
      >
        <Table dataSource={filteredOrders} columns={orderColumns} rowKey="id" loading={loading} bordered={false} size="middle" locale={{ emptyText: <Text type="secondary">Henüz sipariş kaydı bulunmuyor.</Text> }} />
      </Card>

      {/* DETAY DRAWER (tüm rolleri için - supplier dahil) */}
      <Drawer
        title={selectedOrder ? `${selectedOrder.orderNumber} - Sipariş ve Stok Onay Yönetimi` : 'Sipariş Detayları'}
        open={isDetailDrawerVisible}
        onClose={() => setIsDetailDrawerVisible(false)}
        width={880}
        extra={
          orderItems.length > 0 && (
            <Button
              type="primary"
              icon={<CheckOutlined />}
              loading={loadingItems}
              disabled={loadingItems}
              onClick={handleApproveAllItems}
              style={{ background: 'linear-gradient(135deg, #ff7a00, #ff9e4d)', borderColor: 'transparent', borderRadius: 10 }}
            >
              Stok Dahilinde Tümünü Onayla
            </Button>
          )
        }
      >
        {selectedOrder && (
          <>
            <Descriptions bordered size="small" column={2} style={{ marginBottom: 20 }}>
              <Descriptions.Item label={isSupplier() ? 'Sipariş Veren Depo' : 'Eczane'}>
                <Text strong>{getCounterpartyName(selectedOrder)}</Text>
              </Descriptions.Item>
              <Descriptions.Item label="Sipariş Durumu">
                {getStatusTag(selectedOrder.status)}
              </Descriptions.Item>
              <Descriptions.Item label="Sipariş Tarihi">
                {selectedOrder.orderDate ? new Date(selectedOrder.orderDate).toLocaleDateString('tr-TR') : '-'}
              </Descriptions.Item>
              <Descriptions.Item label="Notlar">
                {selectedOrder.notes || '-'}
              </Descriptions.Item>
            </Descriptions>

            <Card size="small" title="Siparişe Yeni İlaç Ekle" style={{ marginBottom: 16, background: '#fafafa' }}>
              <Form form={itemForm} layout="inline" onFinish={handleAddItem}>
                <Form.Item name="drugId" rules={[{ required: true, message: 'İlaç Seçin' }]} style={{ flex: 1 }}>
                  <Select placeholder="İlaç Seçin (Canlı Stok)" style={{ width: '100%' }} showSearch optionFilterProp="label">
                    {renderDrugOptions()}
                  </Select>
                </Form.Item>
                <Form.Item name="requestedQuantity" rules={[{ required: true, message: 'Miktar' }]}>
                  <InputNumber placeholder="Miktar" min={1} style={{ width: 140 }} suffix="Kutu" />
                </Form.Item>
                <Form.Item style={{ marginRight: 0 }}>
                  <Button type="primary" htmlType="submit" icon={<PlusOutlined />} disabled={loadingItems}>Ekle</Button>
                </Form.Item>
              </Form>
            </Card>

            <Table
              dataSource={orderItems}
              columns={itemColumns}
              rowKey="id"
              pagination={false}
              size="middle"
              loading={loadingItems}
              bordered
              locale={{ emptyText: <Empty description="Bu siparişte henüz ilaç kalemi bulunmuyor." /> }}
            />
          </>
        )}
      </Drawer>

      {/* NEW: OrderDetailModal for Admin (and all roles) */}
      <OrderDetailModal
        open={detailModalOpen}
        onClose={() => setDetailModalOpen(false)}
        orderId={detailModalOrderId}
        userRole={role}
      />

      {!isSupplier() && (
        <>
          {/* ANA SİPARİŞ MODALI */}
          <Modal
            title={editingOrderId ? "Sipariş Bilgilerini Düzenle" : "Yeni Sipariş ve İçerik Oluştur"}
            open={isOrderModalVisible}
            onCancel={() => setIsOrderModalVisible(false)}
            width={780}
            footer={null}
          >
            <Form form={orderForm} layout="vertical" onFinish={handleOrderSave}>
              {!editingOrderId && (
                <Card size="small" style={{ marginBottom: 16, borderColor: '#ffe0c2', background: '#fff9f5' }}>
                  <div style={{ marginBottom: 12 }}>
                    <Text strong style={{ color: '#1e293b', fontSize: 14 }}>Sipariş Yönü / Alıcı Tipi</Text>
                    <Text type="secondary" style={{ fontSize: 12, marginLeft: 8 }}>
                      Siparişin hangi yönünde gideceğini seçin. Bu seçim alıcı ve kaynak belirler.
                    </Text>
                  </div>
                  <Radio.Group
                    value={orderDirection}
                    onChange={(e) => handleOrderDirectionChange(e.target.value as OrderDirection)}
                    style={{ display: 'flex', gap: 24 }}
                  >
                    <Radio.Button value="pharmacy-to-warehouse" style={{
                      background: orderDirection === 'pharmacy-to-warehouse' ? '#ff7a00' : 'white',
                      borderColor: orderDirection === 'pharmacy-to-warehouse' ? '#ff7a00' : '#d9d9d9',
                      color: orderDirection === 'pharmacy-to-warehouse' ? 'white' : '#1e293b'
                    }}>
                      <Space>
                        <ShopOutlined />
                        <span>Eczane → Depo</span>
                      </Space>
                    </Radio.Button>
                    <Radio.Button value="warehouse-to-supplier" style={{
                      background: orderDirection === 'warehouse-to-supplier' ? '#1D4ED8' : 'white',
                      borderColor: orderDirection === 'warehouse-to-supplier' ? '#1D4ED8' : '#d9d9d9',
                      color: orderDirection === 'warehouse-to-supplier' ? 'white' : '#1e293b'
                    }}>
                      <Space>
                        <DatabaseOutlined />
                        <span>Depo → Tedarikçi</span>
                      </Space>
                    </Radio.Button>
                  </Radio.Group>

                  <div style={{ marginTop: 12, padding: 12, background: '#fafafa', borderRadius: 8, fontSize: 12, color: '#64748B' }}>
                    {orderDirection === 'pharmacy-to-warehouse' ? (
                      <>
                        <strong>Eczane → Depo:</strong> Eczane kendi stok ihtiyacı için depoya sipariş verir.
                        <br/>• Alıcı: Eczane (Sipariş veren)
                        <br/>• Hedef: Depo (Stok kaynağı)
                        <br/>• İlaç listesi: Seçilen depodaki mevcut stokla filtrelenir
                      </>
                    ) : (
                      <>
                        <strong>Depo → Tedarikçi:</strong> Depo kendi stok yenilemesi için tedarikçiye sipariş verir.
                        <br/>• Alıcı: Depo (Sipariş veren)
                        <br/>• Hedef: Tedarikçi (Stok kaynağı)
                        <br/>• İlaç listesi: Seçilen tedarikçinin stok/parti listesiyle filtrelenir
                      </>
                    )}
                  </div>
                </Card>
              )}

              <Row gutter={16}>
                {orderDirection === 'pharmacy-to-warehouse' && (
                  <>
                    {(role === 'admin' || role === 'pharmacy') && (
                      <Col span={role === 'pharmacy' ? 24 : 12}>
                        <Form.Item
                          name="pharmacyId"
                          label="Alıcı Eczane"
                          rules={[{ required: true, message: 'Eczane seçiniz' }]}
                        >
                          <Select
                            placeholder={role === 'pharmacy' ? 'Kendi eczaneniz otomatik seçildi' : 'Eczane Seçin'}
                            showSearch
                            optionFilterProp="children"
                            disabled={role === 'pharmacy'}
                          >
                            {pharmacies.map(p => <Select.Option key={p.id} value={p.id}>{p.name}</Select.Option>)}
                          </Select>
                        </Form.Item>
                      </Col>
                    )}
                    <Col span={role === 'pharmacy' ? 24 : 12}>
                      <Form.Item
                        name="warehouseId"
                        label="Hedef Depo"
                        rules={[{ required: true, message: 'Depo seçiniz' }]}
                      >
                        <Select
                          placeholder="Depo Seçin"
                          showSearch
                          optionFilterProp="children"
                          onChange={handleWarehouseChange}
                        >
                          {warehouses.map(w => <Select.Option key={w.id} value={w.id}>{w.name}</Select.Option>)}
                        </Select>
                      </Form.Item>
                    </Col>
                  </>
                )}

                {orderDirection === 'warehouse-to-supplier' && (
                  <>
                    {(role === 'admin' || role === 'warehouse') && (
                      <Col span={role === 'warehouse' ? 24 : 12}>
                        <Form.Item
                          name="warehouseId"
                          label="Alıcı Depo"
                          rules={[{ required: true, message: 'Depo seçiniz' }]}
                        >
                          <Select
                            placeholder={role === 'warehouse' ? 'Kendi deponuz otomatik seçildi' : 'Depo Seçin'}
                            showSearch
                            optionFilterProp="children"
                            disabled={role === 'warehouse'}
                          >
                            {warehouses.map(w => <Select.Option key={w.id} value={w.id}>{w.name}</Select.Option>)}
                          </Select>
                        </Form.Item>
                      </Col>
                    )}
                    <Col span={role === 'warehouse' ? 24 : 12}>
                      <Form.Item
                        name="supplierId"
                        label="Hedef Tedarikçi"
                        rules={[{ required: true, message: 'Tedarikçi seçiniz' }]}
                      >
                        <Select
                          placeholder="Tedarikçi Seçin"
                          showSearch
                          optionFilterProp="children"
                          onChange={handleSupplierChange}
                        >
                          {suppliers.map(s => <Select.Option key={s.id} value={s.id}>{s.name}</Select.Option>)}
                        </Select>
                      </Form.Item>
                    </Col>
                  </>
                )}

                <Col span={6}>
                  <Form.Item name="orderNumber" label="Sipariş Numarası" rules={[{ required: true, max: 50 }]}>
                    <Input placeholder="ORD-2026-001" />
                  </Form.Item>
                </Col>
                <Col span={6}>
                  <Form.Item name="orderDate" label="Sipariş Tarihi" rules={[{ required: true }]}>
                    <DatePicker format="DD/MM/YYYY" style={{ width: '100%' }} />
                  </Form.Item>
                </Col>
              </Row>

              <Row gutter={16}>
                {editingOrderId && (
                  <Col span={8}>
                    <Form.Item name="status" label="Sipariş Durumu">
                      <Select>
                        <Select.Option value={0}>Bekliyor</Select.Option>
                        <Select.Option value={1}>Onaylandı</Select.Option>
                        <Select.Option value={2}>Tamamlandı/Sevk Edildi</Select.Option>
                        <Select.Option value={3}>İptal Edildi</Select.Option>
                        <Select.Option value={4}>Kısmi Onaylandı</Select.Option>
                      </Select>
                    </Form.Item>
                  </Col>
                )}
                <Col span={editingOrderId ? 16 : 24}>
                  <Form.Item name="notes" label="Sipariş Notu">
                    <Input placeholder="Örn: Acil sevkiyat, soğuk zincir dikkat vb." />
                  </Form.Item>
                </Col>
              </Row>

              {!editingOrderId && (
                <>
                  <Divider style={{ margin: '12px 0' }}>Sipariş Edilecek İlaçlar (Canlı Depo Stoklu)</Divider>
                  <Form.List name="items">
                    {(fields, { add, remove }) => (
                      <>
                        {fields.map(({ key, name, ...restField }) => (
                          <Row key={key} gutter={12} align="middle" style={{ marginBottom: 8 }}>
                            <Col span={15}>
                              <Form.Item
                                {...restField}
                                name={[name, 'drugId']}
                                rules={[{ required: true, message: 'İlaç seçin' }]}
                                style={{ marginBottom: 0 }}
                              >
                                <Select
                                  placeholder="İlaç Seçin (Anlık Stok Gösterimli)"
                                  showSearch
                                  optionFilterProp="label"
                                >
                                  {renderDrugOptions()}
                                </Select>
                              </Form.Item>
                            </Col>
                            <Col span={7}>
                              <Form.Item
                                {...restField}
                                name={[name, 'requestedQuantity']}
                                rules={[{ required: true, message: 'Miktar girin' }]}
                                style={{ marginBottom: 0 }}
                              >
                                <InputNumber placeholder="Kutu Adedi" min={1} style={{ width: '100%' }} suffix="Kutu" />
                              </Form.Item>
                            </Col>
                            <Col span={2} style={{ textAlign: 'center' }}>
                              {fields.length > 1 && (
                                <MinusCircleOutlined
                                  onClick={() => remove(name)}
                                  style={{ color: '#ff4d4f', fontSize: 18, cursor: 'pointer' }}
                                />
                              )}
                            </Col>
                          </Row>
                        ))}
                        <Form.Item style={{ marginTop: 12 }}>
                          <Button type="dashed" onClick={() => add({ requestedQuantity: 10 })} block icon={<PlusOutlined />}>
                            Başka İlaç Satırı Ekle
                          </Button>
                        </Form.Item>
                      </>
                    )}
                  </Form.List>
                </>
              )}

              <Form.Item style={{ textAlign: 'right', margin: '16px 0 0 0' }}>
                <Button onClick={() => setIsOrderModalVisible(false)} style={{ marginRight: '8px' }}>İptal</Button>
                <Button type="primary" htmlType="submit" loading={submitting}>
                  {editingOrderId ? 'Güncelle' : 'Siparişi ve Kalemleri Oluştur'}
                </Button>
              </Form.Item>
            </Form>
          </Modal>

          {/* NEW: OrderDetailModal for Admin (and all roles) */}
          <OrderDetailModal
            open={detailModalOpen}
            onClose={() => setDetailModalOpen(false)}
            orderId={detailModalOrderId}
            userRole={role}
          />
        </>
      )}
    </div>
  );
}