// UTF-8 (BOM'suz) - MediFlow Canlı Eko-sistem Tohumlama Betiği
// Türkçe karakterler: İ, ı, Ş, ş, Ğ, ğ, Ü, ü, Ö, ö, Ç, ç

const BASE = "http://localhost:5000";

let adminToken = null;

async function api(method, path, body, query) {
  const headers = { "Content-Type": "application/json; charset=utf-8" };
  if (adminToken) headers["Authorization"] = "Bearer " + adminToken;
  const url = new URL(BASE + path);
  if (query) {
    for (const [k, v] of Object.entries(query)) {
      url.searchParams.append(k, v);
    }
  }
  const init = { method, headers };
  if (body && !query) init.body = JSON.stringify(body);
  const res = await fetch(url.toString(), init);
  if (!res.ok) {
    const txt = await res.text().catch(() => "");
    throw new Error(method + " " + path + " HTTP " + res.status + (txt ? ": " + txt.slice(0, 300) : ""));
  }
  if (res.status === 204) return null;
  return await res.json();
}

async function login() {
  const r = await api("POST", "/api/app/Auth/login", { userName: "admin", password: "Admin123!" });
  adminToken = r.accessToken || r.token;
  console.log("Admin JWT alındı, token uzunluğu:", adminToken.length);
}

async function findSupplierByName(name) {
  const list = await api("GET", "/api/app/Supplier");
  return list.items.find(s => s.name === name) || null;
}

async function findWarehouseByName(name) {
  const list = await api("GET", "/api/app/Warehouse");
  return list.items.find(w => w.name === name) || null;
}

async function findPharmacyByName(name) {
  const list = await api("GET", "/api/app/Pharmacy");
  return list.items.find(p => p.name === name) || null;
}

async function findDrugByName(name) {
  const list = await api("GET", "/api/app/Drug");
  return list.items.find(d => d.name === name) || null;
}

function nextDateMonths(months) {
  const d = new Date();
  d.setMonth(d.getMonth() + months);
  return d.toISOString().split("T")[0];
}

function serialNumber() {
  const now = new Date();
  const yy = String(now.getFullYear()).slice(2);
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  const random = Math.floor(Math.random() * 900000) + 100000;
  return yy + mm + dd + random;
}

function dataMatrix(gtin, lot, serial, expYYMMDD) {
  return "(01)" + gtin + "(17)" + expYYMMDD + "(10)" + lot + "(21)" + serial;
}

// 1. Eksik kurumları ve kullanıcıları oluştur
async function seedOrganizations() {
  console.log("\n=== 1. Kurumlar & Kullanıcılar ===");

  // Tedarikçiler
  const existingAnadolu = await findSupplierByName("Anadolu Ecza Tedarik A.Ş.");
  const anaId = existingAnadolu ? existingAnadolu.id : (await api("POST", "/api/app/Supplier", {
    name: "Anadolu Ecza Tedarik A.Ş.",
    taxNumber: "123456789012",
    contactName: "Mehmet",
    contactSurname: "Kaya",
    phoneNumber: "+90 212 555 01 00",
    email: "info@anadolucza.com",
  })).id;
  console.log("Tedarikçi Anadolu Ecza Tedarik A.Ş.:", anaId);

  const existingMarmara = await findSupplierByName("Marmara Biyoteknoloji İlaç San.");
  const marId = existingMarmara ? existingMarmara.id : (await api("POST", "/api/app/Supplier", {
    name: "Marmara Biyoteknoloji İlaç San.",
    taxNumber: "34567890123",
    contactName: "Ayşe",
    contactSurname: "Yılmaz",
    phoneNumber: "+90 216 555 02 00",
    email: "info@marmarabiyotek.com.tr",
  })).id;
  console.log("Tedarikçi Marmara Biyoteknoloji İlaç San.:", marId);

  // Depolar
  const existingIstSoguk = await findWarehouseByName("İstanbul Anadolu Soğuk Zincir Deposu");
  const istSogukId = existingIstSoguk ? existingIstSoguk.id : (await api("POST", "/api/app/Warehouse", {
    name: "İstanbul Anadolu Soğuk Zincir Deposu",
    locationAddress: "Tuzla OSB, İstanbul",
    managerName: "Mehmet Kaya",
    hasColdStorage: true,
  })).id;
  console.log("Depo İstanbul Anadolu Soğuk Zincir Deposu:", istSogukId);

  const existingAnkara = await findWarehouseByName("Ankara Merkez İlaç Deposu");
  const ankaraId = existingAnkara ? existingAnkara.id : (await api("POST", "/api/app/Warehouse", {
    name: "Ankara Merkez İlaç Deposu",
    locationAddress: "Ostim OSB, Ankara",
    managerName: "Selin Arslan",
    hasColdStorage: false,
  })).id;
  console.log("Depo Ankara Merkez İlaç Deposu:", ankaraId);

  // Eczaneler
  const existingKadikoy = await findPharmacyByName("Kadıköy Şifa Eczanesi");
  const kadikoyId = existingKadikoy ? existingKadikoy.id : (await api("POST", "/api/app/Pharmacy", {
    name: "Kadıköy Şifa Eczanesi",
    gln: "8690000000002",
    taxNumber: "12345678901",
    pharmacistName: "Zeynep Demir",
    pharmacistLicenseNumber: "34-54321",
    address: "Caferağa Mah. Moda Cad. No:15, Kadıköy/İstanbul",
    phoneNumber: "02165550303",
  })).id;
  console.log("Eczane Kadıköy Şifa Eczanesi:", kadikoyId);

  const existingBesiktas = await findPharmacyByName("Beşiktaş Hayat Eczanesi");
  const besiktasId = existingBesiktas ? existingBesiktas.id : (await api("POST", "/api/app/Pharmacy", {
    name: "Beşiktaş Hayat Eczanesi",
    gln: "8680001000013",
    taxNumber: "34567890123",
    pharmacistName: "Caner Yılmaz",
    pharmacistLicenseNumber: "34-12346",
    address: "Beşiktaş Mah. Barbaros Cad. No:5, Beşiktaş/İstanbul",
    phoneNumber: "02125550404",
  })).id;
  console.log("Eczane Beşiktaş Hayat Eczanesi:", besiktasId);

  // Kullanıcılar (şifre: Mediflow123!)
  const users = [
    { userName: "tedarikci_mehmet", email: "tedarikci@mediflow.local", password: "Mediflow123!", name: "Mehmet", surname: "Kaya", phoneNumber: "+90 532 111 2233", address: "Organize Sanayi Bölgesi, Ankara", roleName: "Supplier", supplierName: "Anadolu Ecza Tedarik A.Ş.", supplierTaxNumber: "123456789012" },
    { userName: "tedarikci_ayse", email: "tedarikci2@mediflow.local", password: "Mediflow123!", name: "Ayşe", surname: "Yılmaz", phoneNumber: "+90 216 555 02 00", address: "Gebze OSB, Kocaeli", roleName: "Supplier", supplierName: "Marmara Biyoteknoloji İlaç San.", supplierTaxNumber: "34567890123" },
    { userName: "depocu_mehmet", email: "depo@mediflow.local", password: "Mediflow123!", name: "Mehmet", surname: "Kaya", phoneNumber: "+90 212 555 01 00", address: "Tuzla OSB, İstanbul", roleName: "WarehouseAdmin", warehouseName: "İstanbul Anadolu Soğuk Zincir Deposu", warehouseLocation: "Tuzla OSB, İstanbul" },
    { userName: "depocu_selin", email: "depo2@mediflow.local", password: "Mediflow123!", name: "Selin", surname: "Arslan", phoneNumber: "+90 212 555 01 00", address: "Ostim OSB, Ankara", roleName: "WarehouseAdmin", warehouseName: "Ankara Merkez İlaç Deposu", warehouseLocation: "Ostim OSB, Ankara" },
    { userName: "eczaci_zeynep", email: "eczaci@mediflow.local", password: "Mediflow123!", name: "Zeynep", surname: "Demir", phoneNumber: "02165550303", address: "Caferağa Mah. Moda Cad. No:15, Kadıköy/İstanbul", roleName: "PharmacyAdmin", pharmacyName: "Kadıköy Şifa Eczanesi", pharmacyGln: "8690000000002" },
    { userName: "eczaci_caner", email: "eczaci2@mediflow.local", password: "Mediflow123!", name: "Caner", surname: "Yılmaz", phoneNumber: "02125550404", address: "Beşiktaş Mah. Barbaros Cad. No:5, Beşiktaş/İstanbul", roleName: "PharmacyAdmin", pharmacyName: "Beşiktaş Hayat Eczanesi", pharmacyGln: "8680001000013" },
  ];

  for (const u of users) {
    try {
      const r = await api("POST", "/api/app/UserManagement/create-user", u);
      console.log("Kullanıcı oluşturuldu:", u.userName, "->", r.id || r);
    } catch (e) {
      console.log("Kullanıcı atlandı (zaten var veya hata):", u.userName, e.message.slice(0, 120));
    }
  }

  return { anaId, marId, istSogukId, ankaraId, kadikoyId, besiktasId };
}

// 2. Etken maddeler, müstahzarlar ve GS1/İTS partiler
async function seedDrugsAndBatches(suppliers) {
  console.log("\n=== 2. İlaçlar & Partiler ===");

  const today = new Date();
  const expNear = nextDateMonths(3);    // Yakın SKT (FEFO) - 3 ay
  const expLong = nextDateMonths(24);   // Uzun SKT - 24 ay
  const expExpired = nextDateMonths(-2); // Süresi dolmuş - 2 ay önce

  const drugs = [
    {
      name: "Lantus SoloStar 100 U/ml Enjeksiyonluk Çözelti",
      activeIngredient: "İnsülin Glargin",
      atcCode: "A10AE04",
      gtin: "8699809950123",
      requiresColdChain: true,
      supplierId: suppliers.anaId,
      shelfLife: 18,
      unitsPerBox: 5,
      minStock: 50,
      dosage: 100,
      dosageUnit: "IU",
      prescriptionType: 1,
      form: 0,
      barcode: "8699809950123",
    },
    {
      name: "Humira 40 mg/0.4 ml Kullanıma Hazır Enjektör",
      activeIngredient: "Adalimumab",
      atcCode: "L04AB04",
      gtin: "8699548950412",
      requiresColdChain: true,
      supplierId: suppliers.anaId,
      shelfLife: 24,
      unitsPerBox: 2,
      minStock: 30,
      dosage: 40,
      dosageUnit: "mg",
      prescriptionType: 1,
      form: 0,
      barcode: "8699548950412",
    },
    {
      name: "Augmentin BID 1000 mg 14 Film Tablet",
      activeIngredient: "Amoksisilin + Klavulanik Asit",
      atcCode: "J01CR02",
      gtin: "8699522090184",
      requiresColdChain: false,
      supplierId: suppliers.marId,
      shelfLife: 24,
      unitsPerBox: 14,
      minStock: 100,
      dosage: 1000,
      dosageUnit: "mg",
      prescriptionType: 0,
      form: 0,
      barcode: "8699522090184",
    },
    {
      name: "Lipitor 20 mg 30 Film Tablet",
      activeIngredient: "Atorvastatin",
      atcCode: "C10AA05",
      gtin: "8699532090271",
      requiresColdChain: false,
      supplierId: suppliers.marId,
      shelfLife: 24,
      unitsPerBox: 30,
      minStock: 100,
      dosage: 20,
      dosageUnit: "mg",
      prescriptionType: 0,
      form: 0,
      barcode: "8699532090271",
    },
    {
      name: "Tamiflu 75 mg 10 Sert Kapsül",
      activeIngredient: "Oseltamivir",
      atcCode: "J05AH02",
      gtin: "8699505150339",
      requiresColdChain: false,
      supplierId: suppliers.anaId,
      shelfLife: 24,
      unitsPerBox: 10,
      minStock: 80,
      dosage: 75,
      dosageUnit: "mg",
      prescriptionType: 0,
      form: 0,
      barcode: "8699505150339",
    },
    {
      name: "Euthyrox 100 mcg 50 Tablet",
      activeIngredient: "Levotiroksin Sodyum",
      atcCode: "H03AA01",
      gtin: "8699575010198",
      requiresColdChain: false,
      supplierId: suppliers.marId,
      shelfLife: 24,
      unitsPerBox: 50,
      minStock: 120,
      dosage: 100,
      dosageUnit: "mcg",
      prescriptionType: 0,
      form: 0,
      barcode: "8699575010198",
    },
  ];

  const createdDrugs = {};

  for (const d of drugs) {
    const existing = await findDrugByName(d.name);
    if (existing) {
      createdDrugs[d.name] = existing;
      console.log("İlaç zaten mevcut:", d.name, existing.id);
      continue;
    }
    const created = await api("POST", "/api/app/Drug", null, {
      supplierId: d.supplierId,
      name: d.name,
      barcode: d.barcode,
      aTCCode: d.atcCode,
      form: d.form,
      dosage: d.dosage,
      dosageUnit: d.dosageUnit,
      prescriptionType: d.prescriptionType,
      requiresColdChain: d.requiresColdChain,
      shelfLifeInMonths: d.shelfLife,
      unitsPerBox: d.unitsPerBox,
      minimumStockLevel: d.minStock,
    });
    createdDrugs[d.name] = created;
    console.log("İlaç oluşturuldu:", d.name, created.id);
  }

  // Partiler oluştur - her ilaç için 3 parti (yakın SKT, uzun SKT, süresi dolmuş)
  const createdBatches = {};
  const batchMeta = {}; // batchId -> { label, drugId, drugName, warehouseId, lotNumber }

  for (const [name, drug] of Object.entries(createdDrugs)) {
    if (!drug) {
      console.log("Uyarı: Drug is undefined for", name);
      continue;
    }
    const supplierId = drug.supplierId;
    const warehouseId = drug.requiresColdChain ? suppliers.istSogukId : suppliers.ankaraId;

    // Yakın SKT (FEFO) parti
    const lotNear = "LOT-" + (drug.gtin || drug.barcode || "000").slice(-6) + "-NEAR";
    const batchNear = await api("POST", "/api/app/stock-batch", {
      drugId: drug.id,
      warehouseId,
      supplierId,
      lotNumber: lotNear,
      expirationDate: expNear,
      quantity: 100,
      reservedQuantity: 0,
      shelfLocation: "A-01-R1",
      isQuarantined: false,
      gtin: drug.gtin || drug.barcode,
      minimumStockLevel: drug.minimumStockLevel,
    });
    createdBatches[name + "_near"] = batchNear;
    batchMeta[batchNear.id] = { label: name + "_near", drugId: drug.id, drugName: drug.name, warehouseId, lotNumber: lotNear };
    console.log("Parti (yakın SKT):", lotNear, batchNear.id);

    // Uzun SKT parti
    const lotLong = "LOT-" + (drug.gtin || drug.barcode || "000").slice(-6) + "-LONG";
    const batchLong = await api("POST", "/api/app/stock-batch", {
      drugId: drug.id,
      warehouseId,
      supplierId,
      lotNumber: lotLong,
      expirationDate: expLong,
      quantity: 200,
      reservedQuantity: 0,
      shelfLocation: "A-01-R2",
      isQuarantined: false,
      gtin: drug.gtin || drug.barcode,
      minimumStockLevel: drug.minimumStockLevel,
    });
    createdBatches[name + "_long"] = batchLong;
    batchMeta[batchLong.id] = { label: name + "_long", drugId: drug.id, drugName: drug.name, warehouseId, lotNumber: lotLong };
    console.log("Parti (uzun SKT):", lotLong, batchLong.id);

    // Süresi dolmuş parti
    const lotExp = "LOT-" + (drug.gtin || drug.barcode || "000").slice(-6) + "-EXP";
    const batchExp = await api("POST", "/api/app/stock-batch", {
      drugId: drug.id,
      warehouseId,
      supplierId,
      lotNumber: lotExp,
      expirationDate: expExpired,
      quantity: 10,
      reservedQuantity: 0,
      shelfLocation: "A-01-R3",
      isQuarantined: true,
      gtin: drug.gtin || drug.barcode,
      minimumStockLevel: drug.minimumStockLevel,
    });
    createdBatches[name + "_exp"] = batchExp;
    batchMeta[batchExp.id] = { label: name + "_exp", drugId: drug.id, drugName: drug.name, warehouseId, lotNumber: lotExp };
    console.log("Parti (süresi dolmuş):", lotExp, batchExp.id);
  }

  return { drugs: createdDrugs, batches: createdBatches, batchMeta };
}

// 3. Sevkiyat, soğuk zincir alert, AutoReplenishment, satış, fatura, recall
async function seedLogisticsAndFlows(suppliers, drugs, batches, batchMeta) {
  console.log("\n=== 3. Sevkiyat, Soğuk Zincir, Akışlar ===");

  const istSogukId = suppliers.istSogukId;
  const ankaraId = suppliers.ankaraId;
  const kadikoyId = suppliers.kadikoyId;
  const besiktasId = suppliers.besiktasId;

  // ------------------------------------------------
  // 3a. Depolardan eczanelere çoklu sevkiyat
  // ------------------------------------------------
  const shipments = [];

  // Sevkiyat 1: İstanbul Anadolu Soğuk Zincir Deposu -> Kadıköy Şifa (normal sıcaklık 4.1°C)
  const ship1 = await api("POST", "/api/app/Shipment", {
    pharmacyId: kadikoyId,
    warehouseId: istSogukId,
    orderId: null,
    trackingNumber: "SHP-2026-001",
    shipmentDate: new Date().toISOString().split("T")[0],
    status: 2, // Teslim Edildi
    deliveryDate: new Date().toISOString().split("T")[0],
    temperatureCelsius: 4.1,
    coldChainStatus: 1, // Normal
  });
  shipments.push({ id: ship1.id, warehouse: "İstanbul Anadolu Soğuk Zincir Deposu", pharmacy: "Kadıköy Şifa", temp: 4.1 });

  // Sevkiyat 2: İstanbul Anadolu Soğuk Zincir Deposu -> Beşiktaş Hayat (normal sıcaklık 4.1°C)
  const ship2 = await api("POST", "/api/app/Shipment", {
    pharmacyId: besiktasId,
    warehouseId: istSogukId,
    orderId: null,
    trackingNumber: "SHP-2026-002",
    shipmentDate: new Date().toISOString().split("T")[0],
    status: 2,
    deliveryDate: new Date().toISOString().split("T")[0],
    temperatureCelsius: 4.1,
    coldChainStatus: 1, // Normal
  });
  shipments.push({ id: ship2.id, warehouse: "İstanbul Anadolu Soğuk Zincir Deposu", pharmacy: "Beşiktaş Hayat", temp: 4.1 });

  // Sevkiyat 3: Ankara Merkez İlaç Deposu -> Kadıköy Şifa ("Yolda")
  const ship3 = await api("POST", "/api/app/Shipment", {
    pharmacyId: kadikoyId,
    warehouseId: ankaraId,
    orderId: null,
    trackingNumber: "SHP-2026-003",
    shipmentDate: new Date().toISOString().split("T")[0],
    status: 1, // Yola Çıktı
    deliveryDate: null,
    temperatureCelsius: null,
    coldChainStatus: 0, // NotApplicable
  });
  shipments.push({ id: ship3.id, warehouse: "Ankara Merkez İlaç Deposu", pharmacy: "Kadıköy Şifa", temp: null, yolda: true });

  console.log("3 sevkiyat oluşturuldu:", shipments.map(s => s.id));

  // ------------------------------------------------
  // 3b. Soğuk zincir alert: Lantus/Humira sevkiyatında 9.4°C
  // ------------------------------------------------
  // Lantus (soğuk zincir) -> kadikoya 9.4°C ile gönder
  const shipCold = await api("POST", "/api/app/Shipment", {
    pharmacyId: kadikoyId,
    warehouseId: istSogukId,
    orderId: null,
    trackingNumber: "SHP-COLD-001",
    shipmentDate: new Date().toISOString().split("T")[0],
    status: 2,
    deliveryDate: new Date().toISOString().split("T")[0],
    temperatureCelsius: 9.4,
    coldChainStatus: 2, // ColdChainAlert - Violation
  });

  // ColdChainAlert tetiklenmiş - şiparişte alert var mı kontrol et
  await new Promise(resolve => setTimeout(resolve, 2000)); // Bekle 2 saniye
  const coldAlert = await api("GET", "/api/app/cold-chain-alert/shipment/" + shipCold.id);
  console.log("ColdChainAlert tetiklendi:", coldAlert ? coldAlert.id : "Bekleniyor");

  if (coldAlert && coldAlert.id) {
    // Alert'i çöz ve teslim et
    await api("POST", "/api/app/cold-chain-alert/" + coldAlert.id + "/resolve", {
      note: "Soğuk zincir tutanağı: 9.4°C ölçüldü, soğuk zincir bozulması tespit edildi, kargo üste alındı ve doğru depoya iade edildi. Teslim kilidi açıldı.",
    });
    console.log("ColdChainAlert çözüldü, not: Soğuk zincir tutanağı yazıldı.");
  } else {
    console.log("ColdChainAlert henüz tetiklenmedi, devam ediliyor...");
  }

  // ------------------------------------------------
  // 3c. AutoReplenishmentOrder: Kritik stoktan oluştur -> onayla -> siparişe dönüştür
  // ------------------------------------------------
  // Kadıköy Şifa için kritik stok olan ilaçları bul
  const nearExpiry = await api("GET", "/api/app/stock-batch/expiry-status");
  const expiring = nearExpiry.items.filter(b => b.drugId && b.expiryStatus !== "Safe");

  // En az 2 batch al ve ikmal siparişi oluştur
  const replenBatchIds = Object.entries(batchMeta)
    .filter(([id, m]) => m.label.includes("near") || m.label.includes("long"))
    .slice(0, 3)
    .map(([id]) => id);

  console.log("Replenishment batch IDs:", replenBatchIds);
  const replenOrder = await api("POST", "/api/app/auto-replenishment", { stockBatchIds: replenBatchIds });
  console.log("AutoReplenishmentOrder oluşturuldu:", replenOrder.id, replenOrder.orderNumber);

  // Onayla
  const approved = await api("POST", "/api/app/auto-replenishment/" + replenOrder.id + "/approve", null);
  console.log("AutoReplenishmentOrder onaylandı:", approved.status);

  // Siparişe dönüştür
  const converted = await api("POST", "/api/app/auto-replenishment/" + replenOrder.id + "/convert", null);
  console.log("AutoReplenishmentOrder siparişe dönüştürüldü:", converted.status);

  // ------------------------------------------------
  // 3d. FEFO POS satışları (her eczane için)
  // ------------------------------------------------
  // Yakın SKT batch'ini FEFO olarak sat
  const fefoEntry = Object.entries(batchMeta).find(([id, m]) => m.label.includes("near") && m.warehouseId === istSogukId);
  const fefobatch = fefoEntry ? createdBatches[fefoEntry[0]] : null;

  const sale1 = await api("POST", "/api/app/Sale", {
    pharmacyId: kadikoyId,
    customerId: null,
    prescriptionId: null,
    saleDate: new Date().toISOString(),
    totalAmount: 150.00,
    items: [{ stockBatchId: fefobatch.id, quantity: 2, unitPrice: 75.00 }],
  });
  console.log("FEFO POS satışı Kadıköy Şifa:", sale1.id);

  const fefoAnkara = Object.entries(batchMeta).find(([id, m]) => m.label.includes("near") && m.warehouseId === ankaraId);
  const sale2 = await api("POST", "/api/app/Sale", {
    pharmacyId: besiktasId,
    customerId: null,
    prescriptionId: null,
    saleDate: new Date().toISOString(),
    totalAmount: 200.00,
    items: [{ stockBatchId: fefoAnkara?.[0], quantity: 3, unitPrice: 66.67 }],
  });
  console.log("FEFO POS satışı Beşiktaş Hayat:", sale2.id);

  // Expired parti kilidi doğrula - satış yapmaya çalışıp hata almalı
  const expBatch = Object.entries(batchMeta).find(([id, m]) => m.label.includes("_exp"));
  try {
    await api("POST", "/api/app/Sale", {
      pharmacyId: kadikoyId,
      customerId: null,
      prescriptionId: null,
      saleDate: new Date().toISOString(),
      totalAmount: 10.00,
      items: [{ stockBatchId: expBatch?.[0], quantity: 1, unitPrice: 10.00 }],
    });
    console.log("Uyarı: Süresi dolmuş parti satışına izin verildi (kilit yok)");
  } catch (e) {
    console.log("Expired parti satışı engellendi (beklenen):", e.message.slice(0, 100));
  }

  // ------------------------------------------------
  // 3e. B2B aging faturaları (Paid, Current, DueSoon, Overdue)
  // ------------------------------------------------
  const now = new Date();
  const paidDue = new Date(now.getTime() - 10 * 86400000).toISOString().split("T")[0]; // 10 gün önce
  const currentDue = new Date(now.getTime() + 15 * 86400000).toISOString().split("T")[0]; // 15 gün sonra
  const dueSoon = new Date(now.getTime() + 5 * 86400000).toISOString().split("T")[0];   // 5 gün sonra
  const overdueDue = new Date(now.getTime() - 20 * 86400000).toISOString().split("T")[0]; // 20 gün önce

  // Fatura 1: Ödendi (Paid)
  const invPaid = await api("POST", "/api/app/Invoice", {
    pharmacyId: kadikoyId,
    warehouseId: istSogukId,
    shipmentId: ship1.id,
    invoiceNumber: "INV-2026-PAID-001",
    issuedDate: new Date().toISOString(),
    dueDate: paidDue,
    subTotal: 100.00,
    taxTotal: 10.00,
    grandTotal: 110.00,
    status: 3, // Paid
    items: [{ drugId: Object.values(drugs)[0].id, stockBatchId: fefobatch.id, quantity: 2, unitPrice: 50.00, taxRate: 10, lineTotal: 110.00 }],
  });
  console.log("Fatura Ödendi:", invPaid.id, invPaid.invoiceNumber);

  // Fatura 2: Güncel (Current)
  const invCurrent = await api("POST", "/api/app/Invoice", {
    pharmacyId: besiktasId,
    warehouseId: ankaraId,
    shipmentId: ship2.id,
    invoiceNumber: "INV-2026-CUR-001",
    issuedDate: new Date().toISOString(),
    dueDate: currentDue,
    subTotal: 200.00,
    taxTotal: 20.00,
    grandTotal: 220.00,
    status: 1, // Issued/Current
    items: [{ drugId: Object.values(drugs)[1].id, stockBatchId: fefoAnkara?.[0], quantity: 2, unitPrice: 100.00, taxRate: 10, lineTotal: 220.00 }],
  });
  console.log("Fatura Güncel:", invCurrent.id, invCurrent.invoiceNumber);

  // Fatura 3: 7 Gün İçinde (DueSoon)
  const invDueSoon = await api("POST", "/api/app/Invoice", {
    pharmacyId: kadikoyId,
    warehouseId: istSogukId,
    shipmentId: null,
    invoiceNumber: "INV-2026-DUE-001",
    issuedDate: new Date().toISOString(),
    dueDate: dueSoon,
    subTotal: 150.00,
    taxTotal: 15.00,
    grandTotal: 165.00,
    status: 1,
    items: [{ drugId: Object.values(drugs)[2].id, stockBatchId: Object.entries(batchMeta).find(([id, m]) => m.label.includes("near") && m.warehouseId === istSogukId)?.[0], quantity: 3, unitPrice: 50.00, taxRate: 10, lineTotal: 165.00 }],
  });
  console.log("Fatura 7 Gün İçinde:", invDueSoon.id, invDueSoon.invoiceNumber);

  // Fatura 4: Vadesi Geçmiş (Overdue)
  const invOverdue = await api("POST", "/api/app/Invoice", {
    pharmacyId: besiktasId,
    warehouseId: ankaraId,
    shipmentId: null,
    invoiceNumber: "INV-2026-OVD-001",
    issuedDate: new Date().toISOString(),
    dueDate: overdueDue,
    subTotal: 300.00,
    taxTotal: 30.00,
    grandTotal: 330.00,
    status: 1,
    items: [{ drugId: Object.values(drugs)[3].id, stockBatchId: Object.entries(batchMeta).find(([id, m]) => m.label.includes("near") && m.warehouseId === ankaraId)?.[0], quantity: 3, unitPrice: 100.00, taxRate: 10, lineTotal: 330.00 }],
  });
  console.log("Fatura Vadesi Geçmiş:", invOverdue.id, invOverdue.invoiceNumber);

  // Aging rozetini doğrula
  const aging = await api("GET", "/api/app/Invoice/aging");
  console.log("Invoice aging raporu:", aging.totalCount || aging.items?.length || aging, "kayıt");

  // ------------------------------------------------
  // 3f. Merkezi Recall başlat ve satışta blokla
  // ------------------------------------------------
  const expBatchForRecall = Object.entries(batchMeta).find(([id, m]) => m.label.includes("_exp"));
  const recall = await api("POST", "/api/app/stock-batch/recall", {
    batchNumber: expBatchForRecall[1].lotNumber,
    reason: "Üretim hatası: sterilizasyon eksikliği nedeniyle parti geri çağrıldı.",
  });
  console.log("Recall başlatıldı:", recall.batchNumber, recall.reason);

  // Dağıtım zincirini doğrula
  const dist = await api("GET", "/api/app/stock-batch/distribution?batchNumber=" + expBatchForRecall[1].lotNumber);
  console.log("Recall dağıtım zinciri:", JSON.stringify(dist).slice(0, 300));

  return { shipments, coldAlert, replenOrder, invoices: [invPaid, invCurrent, invDueSoon, invOverdue], recall };
}

async function main() {
  console.log("MediFlow Canlı Eko-sistem Tohumlama Başlatılıyor...");
  await login();

  const suppliers = await seedOrganizations();
  const { drugs, batches, batchMeta } = await seedDrugsAndBatches(suppliers);
  await seedLogisticsAndFlows(suppliers, drugs, batches, batchMeta);

  console.log("\n=== TAMAMLANDI ===");
  console.log("Tüm canlı kayıtlar oluşturuldu, silinmedi.");
}

main().catch(e => {
  console.error("HATA:", e.message);
  process.exit(1);
});
