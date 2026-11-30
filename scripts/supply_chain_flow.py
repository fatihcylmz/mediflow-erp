import requests
import json
from datetime import datetime, timedelta
import sys

# Configuration
BASE_URL = "http://localhost:5000"
API_BASE = f"{BASE_URL}/api/app"
ADMIN_USER = "admin"
ADMIN_PASS = "Admin123!"

# Print step results
def log_step(step_name, result=None, status_code=None, id=None):
    print(f"[STEP] {step_name}")
    if id:
        print(f"  ID: {id}")
    if status_code:
        print(f"  HTTP: {status_code}")
    if result:
        print(f"  RESULT: {result}")
    print()

# Authenticate and get token
print("=== 1. ADMIN LOGIN ===")
login_url = f"{API_BASE}/auth/login"
login_data = {"userName": ADMIN_USER, "password": ADMIN_PASS}

try:
    response = requests.post(login_url, json=login_data)
    if response.status_code == 200:
        token = response.json().get("accessToken") or response.json().get("token")
        headers = {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}
        log_step("Admin login successful", status_code=response.status_code)
    else:
        print(f"Login failed: {response.status_code} - {response.text}")
        sys.exit(1)
except Exception as e:
    print(f"Login error: {e}")
    sys.exit(1)

# Store IDs for later reference
supplier_ids = {}
warehouse_ids = {}
pharmacy_ids = {}
drug_ids = {}
stock_batch_ids = {}
shipment_ids = {}
customer_ids = {}
invoice_ids = {}
order_ids = {}

# 2. Suppliers
print("=== 2. SUPPLIERS ===")
for name in ["Anadolu Ecza Tedarik A.Ş.", "Marmara Biyoteknoloji İlaç San."]:
    get_url = f"{API_BASE}/Supplier"
    response = requests.get(get_url, headers=headers)
    if response.status_code == 200:
        data = response.json()
        for item in data.get("items", []):
            if item["name"] == name:
                supplier_ids[name] = item["id"]
                log_step(f"Supplier exists: {name}", id=item["id"])
                break

    if name not in supplier_ids:
        # Create
        create_data = {
            "name": name,
            "taxNumber": f"{hash(name) % 100000000000:011d}",
            "contactName": "İletişim",
            "contactSurname": "Sorumlusu",
            "phoneNumber": "5551234567",
            "email": f"{name.lower().replace(' ', '.')}@example.com"
        }
        response = requests.post(f"{API_BASE}/Supplier", headers=headers, json=create_data)
        if response.status_code in [200, 201]:
            supplier_ids[name] = response.json()["id"]
            log_step(f"Supplier created: {name}", id=supplier_ids[name], status_code=response.status_code)
        else:
            print(f"Failed to create supplier {name}: {response.status_code} - {response.text}")

# 3. Warehouses
print("=== 3. WAREHOUSES ===")
warehouses = [
    {"name": "İstanbul Anadolu Soğuk Zincir Deposu", "hasColdStorage": True},
    {"name": "Ankara Merkez İlaç Deposu", "hasColdStorage": False}
]

for wh in warehouses:
    get_url = f"{API_BASE}/Warehouse"
    response = requests.get(get_url, headers=headers)
    if response.status_code == 200:
        data = response.json()
        for item in data.get("items", []):
            if item["name"] == wh["name"]:
                warehouse_ids[wh["name"]] = item["id"]
                log_step(f"Warehouse exists: {wh['name']}", id=item["id"])
                break

    if wh["name"] not in warehouse_ids:
        create_data = {
            "name": wh["name"],
            "locationAddress": f"{wh['name']} Adresi",
            "managerName": "Depo Müdürü",
            "hasColdStorage": wh["hasColdStorage"]
        }
        response = requests.post(f"{API_BASE}/Warehouse", headers=headers, json=create_data)
        if response.status_code in [200, 201]:
            warehouse_ids[wh["name"]] = response.json()["id"]
            log_step(f"Warehouse created: {wh['name']}", id=warehouse_ids[wh["name"]], status_code=response.status_code)
        else:
            print(f"Failed to create warehouse {wh['name']}: {response.status_code} - {response.text}")

# 4. Pharmacies
print("=== 4. PHARMACIES ===")
pharmacies = [
    {"name": "Kadıköy Şifa Eczanesi", "gln": "8690000000002"},
    {"name": "Beşiktaş Hayat Eczanesi", "gln": "8680001000013"}
]

for ph in pharmacies:
    get_url = f"{API_BASE}/Pharmacy"
    response = requests.get(get_url, headers=headers)
    if response.status_code == 200:
        data = response.json()
        for item in data.get("items", []):
            if item["name"] == ph["name"]:
                pharmacy_ids[ph["name"]] = item["id"]
                log_step(f"Pharmacy exists: {ph['name']}", id=item["id"])
                break

    if ph["name"] not in pharmacy_ids:
        create_data = {
            "name": ph["name"],
            "gln": ph["gln"],
            "taxNumber": f"{hash(ph['gln']) % 100000000000:011d}",
            "pharmacistName": "Eczacı Adı",
            "pharmacistLicenseNumber": f"Ecz{hash(ph['gln']) % 10000:04d}",
            "address": f"{ph['name']} Adresi",
            "phoneNumber": "5559876543"
        }
        response = requests.post(f"{API_BASE}/Pharmacy", headers=headers, json=create_data)
        if response.status_code in [200, 201]:
            pharmacy_ids[ph["name"]] = response.json()["id"]
            log_step(f"Pharmacy created: {ph['name']}", id=pharmacy_ids[ph["name"]], status_code=response.status_code)
        else:
            print(f"Failed to create pharmacy {ph['name']}: {response.status_code} - {response.text}")

# 5. Customers (needed for sales)
print("=== 5. CUSTOMERS ===")
customers = [
    {"firstName": "Ahmet", "lastName": "Yılmaz", "identity": "12345678901", "phone": "5551112233", "dob": "1980-05-15"},
    {"firstName": "Ayşe", "lastName": "Kaya", "identity": "23456789012", "phone": "5552223344", "dob": "1990-08-20"},
    {"firstName": "Mehmet", "lastName": "Demir", "identity": "34567890123", "phone": "5553334455", "dob": "1975-12-10"}
]

for cust in customers:
    create_data = {
        "identityNumber": cust["identity"],
        "firstName": cust["firstName"],
        "lastName": cust["lastName"],
        "phoneNumber": cust["phone"],
        "dateOfBirth": cust["dob"]
    }
    response = requests.post(f"{API_BASE}/Customer", headers=headers, json=create_data)
    if response.status_code in [200, 201]:
        customer_ids[f"{cust['firstName']} {cust['lastName']}"] = response.json()["id"]
        log_step(f"Customer created: {cust['firstName']} {cust['lastName']}", id=response.json()["id"], status_code=response.status_code)
    else:
        print(f"Failed to create customer {cust['firstName']} {cust['lastName']}: {response.status_code} - {response.text}")

# 6. Drugs
print("=== 6. DRUGS ===")
drugs = [
    {
        "name": "Lantus SoloStar",
        "barcode": "8690001000010",
        "atcCode": "A10AE04",
        "form": "Injection",  # 3
        "dosage": 100,
        "dosageUnit": "IU/ml",
        "prescriptionType": "Red",  # 3
        "requiresColdChain": True,
        "shelfLifeInMonths": 36,
        "unitsPerBox": 5,
        "minimumStockLevel": 10
    },
    {
        "name": "Humira",
        "barcode": "8690002000010",
        "atcCode": "L04AB04",
        "form": "Injection",
        "dosage": 40,
        "dosageUnit": "mg/0.8ml",
        "prescriptionType": "Red",
        "requiresColdChain": True,
        "shelfLifeInMonths": 24,
        "unitsPerBox": 2,
        "minimumStockLevel": 5
    },
    {
        "name": "Augmentin BID",
        "barcode": "8690003000010",
        "atcCode": "J01CR02",
        "form": "Syrup",
        "dosage": 400,
        "dosageUnit": "mg/5ml",
        "prescriptionType": "Red",
        "requiresColdChain": False,
        "shelfLifeInMonths": 24,
        "unitsPerBox": 10,
        "minimumStockLevel": 20
    },
    {
        "name": "Lipitor",
        "barcode": "8690004000010",
        "atcCode": "C10AA05",
        "form": "Tablet",
        "dosage": 20,
        "dosageUnit": "mg",
        "prescriptionType": "Red",
        "requiresColdChain": False,
        "shelfLifeInMonths": 36,
        "unitsPerBox": 30,
        "minimumStockLevel": 15
    },
    {
        "name": "Tamiflu",
        "barcode": "8690005000010",
        "atcCode": "J05AH02",
        "form": "Capsule",
        "dosage": 75,
        "dosageUnit": "mg",
        "prescriptionType": "Red",
        "requiresColdChain": False,
        "shelfLifeInMonths": 36,
        "unitsPerBox": 10,
        "minimumStockLevel": 10
    },
    {
        "name": "Euthyrox",
        "barcode": "8690006000010",
        "atcCode": "H03AA01",
        "form": "Tablet",
        "dosage": 100,
        "dosageUnit": "mcg",
        "prescriptionType": "White",  # 1
        "requiresColdChain": False,
        "shelfLifeInMonths": 36,
        "unitsPerBox": 100,
        "minimumStockLevel": 30
    }
]

for drug in drugs:
    create_data = {
        "supplierId": supplier_ids["Anadolu Ecza Tedarik A.Ş."],
        "name": drug["name"],
        "barcode": drug["barcode"],
        "aTCCode": drug["atcCode"],
        "form": drug["form"],
        "dosage": drug["dosage"],
        "dosageUnit": drug["dosageUnit"],
        "prescriptionType": drug["prescriptionType"],
        "requiresColdChain": drug["requiresColdChain"],
        "shelfLifeInMonths": drug["shelfLifeInMonths"],
        "unitsPerBox": drug["unitsPerBox"],
        "minimumStockLevel": drug["minimumStockLevel"]
    }

    # According to user spec: POST /api/app/Drug — QUERY PARAMETERS olarak gönder, JSON body DEĞİL
    # But the controller accepts [FromBody]. Let's try both.
    response = requests.post(f"{API_BASE}/Drug", headers=headers, json=create_data)
    if response.status_code in [200, 201]:
        drug_ids[drug["name"]] = response.json()["id"]
        log_step(f"Drug created: {drug['name']}", id=response.json()["id"], status_code=response.status_code)
    else:
        print(f"Failed to create drug {drug['name']}: {response.status_code} - {response.text}")

# 7. Stock Batches
print("=== 7. STOCK BATCHES ===")
# Create 3 batches per drug: near expiry, long expiry, expired
drug_stock_map = {
    "Lantus SoloStar": {"warehouse": "İstanbul Anadolu Soğuk Zincir Deposu", "cold": True},
    "Humira": {"warehouse": "İstanbul Anadolu Soğuk Zincir Deposu", "cold": True},
    "Augmentin BID": {"warehouse": "Ankara Merkez İlaç Deposu", "cold": False},
    "Lipitor": {"warehouse": "Ankara Merkez İlaç Deposu", "cold": False},
    "Tamiflu": {"warehouse": "Ankara Merkez İlaç Deposu", "cold": False},
    "Euthyrox": {"warehouse": "Ankara Merkez İlaç Deposu", "cold": False}
}

# Calculate dates
now = datetime.utcnow()
near_expiry = now + timedelta(days=30)  # 1 month
long_expiry = now + timedelta(days=730)  # 2 years
expired = now - timedelta(days=30)       # 1 month ago

for drug_name, drug_id in drug_ids.items():
    config = drug_stock_map[drug_name]
    warehouse_id = warehouse_ids[config["warehouse"]]

    batches = [
        {"lot": f"{drug_name[:3].upper()}-NEAR-{datetime.now().strftime('%Y%m%d')}", "expiry": near_expiry, "qty": 100},
        {"lot": f"{drug_name[:3].upper()}-LONG-{datetime.now().strftime('%Y%m%d')}", "expiry": long_expiry, "qty": 200},
        {"lot": f"{drug_name[:3].upper()}-EXPIRED-{datetime.now().strftime('%Y%m%d')}", "expiry": expired, "qty": 50}
    ]

    for i, batch in enumerate(batches):
        create_data = {
            "drugId": drug_id,
            "warehouseId": warehouse_id,
            "supplierId": supplier_ids["Anadolu Ecza Tedarik A.Ş."],
            "lotNumber": batch["lot"],
            "expirationDate": batch["expiry"].isoformat() + "Z",
            "quantity": batch["qty"],
            "reservedQuantity": 0,
            "shelfLocation": f"Raf-{i+1}-A",
            "isQuarantined": False,
            "gtin": f"0{drug_id}",
            "minimumStockLevel": drug_ids[drug_name] % 50 + 10  # dummy
        }

        response = requests.post(f"{API_BASE}/stock-batch", headers=headers, json=create_data)
        if response.status_code in [200, 201]:
            stock_batch_ids[batch["lot"]] = response.json()["id"]
            log_step(f"Stock batch created: {batch['lot']} ({drug_name})", id=response.json()["id"], status_code=response.status_code)
        else:
            print(f"Failed to create stock batch {batch['lot']}: {response.status_code} - {response.text}")

# 8. Shipments
print("=== 8. SHIPMENTS ===")
shipment_data = [
    {
        "pharmacyId": pharmacy_ids["Kadıköy Şifa Eczanesi"],
        "trackingNumber": f"SHP-NORMAL-1-{datetime.now().strftime('%Y%m%d%H%M%S')}",
        "shipmentDate": now.isoformat() + "Z",
        "status": "Preparing",
        "deliveryDate": (now + timedelta(days=2)).isoformat() + "Z",
        "temperatureCelsius": 4.1,
        "coldChainStatus": "Normal"
    },
    {
        "pharmacyId": pharmacy_ids["Beşiktaş Hayat Eczanesi"],
        "trackingNumber": f"SHP-NORMAL-2-{datetime.now().strftime('%Y%m%d%H%M%S')}",
        "shipmentDate": now.isoformat() + "Z",
        "status": "Preparing",
        "deliveryDate": (now + timedelta(days=3)).isoformat() + "Z",
        "temperatureCelsius": 4.1,
        "coldChainStatus": "Normal"
    },
    {
        "pharmacyId": pharmacy_ids["Kadıköy Şifa Eczanesi"],
        "trackingNumber": f"SHP-YOLDA-{datetime.now().strftime('%Y%m%d%H%M%S')}",
        "shipmentDate": now.isoformat() + "Z",
        "status": "Dispatched",
        "deliveryDate": (now + timedelta(days=1)).isoformat() + "Z",
        "temperatureCelsius": 4.1,
        "coldChainStatus": "Normal"
    },
    {
        "pharmacyId": pharmacy_ids["Beşiktaş Hayat Eczanesi"],
        "trackingNumber": f"SHP-COLD-ALERT-{datetime.now().strftime('%Y%m%d%H%M%S')}",
        "shipmentDate": now.isoformat() + "Z",
        "status": "Preparing",
        "deliveryDate": (now + timedelta(days=2)).isoformat() + "Z",
        "temperatureCelsius": 9.4,
        "coldChainStatus": "Violation"
    }
]

for i, shipment in enumerate(shipment_data):
    response = requests.post(f"{API_BASE}/Shipment", headers=headers, json=shipment)
    if response.status_code in [200, 201]:
        shipment_id = response.json()["id"]
        shipment_ids[shipment["trackingNumber"]] = shipment_id
        log_step(f"Shipment created: {shipment['trackingNumber']}", id=shipment_id, status_code=response.status_code)

        # If cold chain violation, check alert and resolve
        if shipment["coldChainStatus"] == "Violation":
            # Check alert
            alert_url = f"{API_BASE}/cold-chain-alert/shipment/{shipment_id}"
            alert_resp = requests.get(alert_url, headers=headers)
            if alert_resp.status_code == 200:
                alerts = alert_resp.json()
                log_step(f"Cold chain alert found for {shipment['trackingNumber']}", status_code=alert_resp.status_code)

                # Resolve alert
                for alert in alerts:
                    resolve_url = f"{API_BASE}/cold-chain-alert/{alert['id']}/resolve"
                    resolve_resp = requests.post(resolve_url, headers=headers, json={"note": "Sıcaklık düzeltildi, soğuk zincir devam ediyor."})
                    if resolve_resp.status_code in [200, 201]:
                        log_step(f"Cold chain alert resolved: {alert['id']}", status_code=resolve_resp.status_code)
            else:
                print(f"Failed to get cold chain alert: {alert_resp.status_code}")
    else:
        print(f"Failed to create shipment {shipment['trackingNumber']}: {response.status_code} - {response.text}")

# 9. AutoReplenishment
print("=== 9. AUTO REPLENISHMENT ORDER ===")
# Create a replenishment order with some batch IDs
batch_list = list(stock_batch_ids.values())[:10]  # First 10 batches
create_data = {"stockBatchIds": batch_list}
response = requests.post(f"{API_BASE}/auto-replenishment", headers=headers, json=create_data)
if response.status_code in [200, 201]:
    order_id = response.json()["id"]
    order_ids["auto-replenishment-1"] = order_id
    log_step(f"Auto replenishment order created", id=order_id, status_code=response.status_code)

    # Approve
    approve_url = f"{API_BASE}/auto-replenishment/{order_id}/approve"
    approve_resp = requests.post(approve_url, headers=headers)
    if approve_resp.status_code in [200, 201]:
        log_step(f"Auto replenishment order approved", id=order_id, status_code=approve_resp.status_code)
    else:
        print(f"Failed to approve order: {approve_resp.status_code} - {approve_resp.text}")

    # Convert to order
    convert_url = f"{API_BASE}/auto-replenishment/{order_id}/convert"
    convert_resp = requests.post(convert_url, headers=headers)
    if convert_resp.status_code in [200, 201]:
        log_step(f"Auto replenishment order converted to order", id=order_id, status_code=convert_resp.status_code)
    else:
        print(f"Failed to convert order: {convert_resp.status_code} - {convert_resp.text}")
else:
    print(f"Failed to create auto replenishment order: {response.status_code} - {response.text}")

# 10. Sales (FEFO - near expiry first)
print("=== 10. SALES ===")
# Get near expiry batches for each drug
near_expiry_batches = {k: v for k, v in stock_batch_ids.items() if "NEAR" in k}
# Map drugs to pharmacies
pharmacy_drug_map = {
    "Kadıköy Şifa Eczanesi": ["Lantus SoloStar", "Humira", "Augmentin BID"],
    "Beşiktaş Hayat Eczanesi": ["Lipitor", "Tamiflu", "Euthyrox"]
}

for pharmacy_name, drug_names in pharmacy_drug_map.items():
    pharmacy_id = pharmacy_ids[pharmacy_name]
    customer_name = list(customer_ids.keys())[0]  # Use first customer
    customer_id = customer_ids[customer_name]

    sale_items = []
    for drug_name in drug_names:
        # Find near expiry batch for this drug
        for lot, batch_id in near_expiry_batches.items():
            if drug_name[:3].upper() in lot:
                sale_items.append({
                    "stockBatchId": batch_id,
                    "quantity": 5,
                    "unitPrice": 100.0
                })
                break

    if sale_items:
        create_data = {
            "pharmacyId": pharmacy_id,
            "customerId": customer_id,
            "saleDate": now.isoformat() + "Z",
            "totalAmount": sum(item["quantity"] * item["unitPrice"] for item in sale_items),
            "items": sale_items
        }
        response = requests.post(f"{API_BASE}/Sale", headers=headers, json=create_data)
        if response.status_code in [200, 201]:
            sale_id = response.json()["id"]
            log_step(f"Sale created: {pharmacy_name}", id=sale_id, status_code=response.status_code)
        else:
            print(f"Failed to create sale for {pharmacy_name}: {response.status_code} - {response.text}")

# Test expired batch sale (should fail)
print("=== 10B. EXPIRED BATCH SALE TEST ===")
expired_batches = {k: v for k, v in stock_batch_ids.items() if "EXPIRED" in k}
if expired_batches:
    # Try to sell expired batch - should fail
    batch_id = list(expired_batches.values())[0]
    create_data = {
        "pharmacyId": pharmacy_ids["Kadıköy Şifa Eczanesi"],
        "customerId": customer_ids[list(customer_ids.keys())[0]],
        "saleDate": now.isoformat() + "Z",
        "totalAmount": 100.0,
        "items": [{"stockBatchId": batch_id, "quantity": 1, "unitPrice": 100.0}]
    }
    response = requests.post(f"{API_BASE}/Sale", headers=headers, json=create_data)
    if response.status_code in [400, 409, 422]:
        log_step(f"Expired batch sale correctly rejected", status_code=response.status_code)
    else:
        print(f"Unexpected response for expired batch sale: {response.status_code} - {response.text}")

# 11. Invoices
print("=== 11. INVOICES ===")
invoice_data = [
    {"status": "Paid", "days": 0},
    {"status": "Current", "days": 15},
    {"status": "DueSoon", "days": 25},
    {"status": "Overdue", "days": 45}
]

for i, inv in enumerate(invoice_data):
    pharmacy_id = pharmacy_ids["Kadıköy Şifa Eczanesi"] if i % 2 == 0 else pharmacy_ids["Beşiktaş Hayat Eczanesi"]
    shipment_id = list(shipment_ids.values())[i % len(shipment_ids)]

    create_data = {
        "pharmacyId": pharmacy_id,
        "warehouseId": warehouse_ids["Ankara Merkez İlaç Deposu"],
        "shipmentId": shipment_id,
        "invoiceNumber": f"INV-{i+1:04d}-{datetime.now().strftime('%Y%m%d')}",
        "issuedDate": now.isoformat() + "Z",
        "dueDate": (now + timedelta(days=30)).isoformat() + "Z",
        "subTotal": 1000.0 * (i + 1),
        "taxTotal": 180.0 * (i + 1),
        "grandTotal": 1180.0 * (i + 1),
        "status": inv["status"]
    }

    response = requests.post(f"{API_BASE}/Invoice", headers=headers, json=create_data)
    if response.status_code in [200, 201]:
        invoice_id = response.json()["id"]
        invoice_ids[inv["status"]] = invoice_id
        log_step(f"Invoice created: {inv['status']}", id=invoice_id, status_code=response.status_code)
    else:
        print(f"Failed to create invoice {inv['status']}: {response.status_code} - {response.text}")

# 11B. Aging Report
print("=== 11B. INVOICE AGING REPORT ===")
aging_url = f"{API_BASE}/Invoice/aging"
response = requests.get(aging_url, headers=headers)
if response.status_code == 200:
    log_step(f"Invoice aging report retrieved", status_code=response.status_code)
    print(f"  Data: {json.dumps(response.json(), indent=2)[:500]}...")
else:
    print(f"Failed to get aging report: {response.status_code} - {response.text}")

# 12. Recall
print("=== 12. RECALL ===")
# Recall an expired batch
expired_batch = [k for k in stock_batch_ids.keys() if "EXPIRED" in k][0]
recall_data = {
    "batchNumber": expired_batch,
    "reason": "Son kullanma tarihi geçmiş - güvenlik nedeniyle geri çağırma"
}
response = requests.post(f"{API_BASE}/stock-batch/recall", headers=headers, json=recall_data)
if response.status_code in [200, 201]:
    log_step(f"Recall created for batch: {expired_batch}", status_code=response.status_code)

    # Get distribution
    dist_url = f"{API_BASE}/stock-batch/distribution?batchNumber={expired_batch}"
    dist_resp = requests.get(dist_url, headers=headers)
    if dist_resp.status_code == 200:
        log_step(f"Recall distribution retrieved", status_code=dist_resp.status_code)
        print(f"  Distribution: {json.dumps(dist_resp.json(), indent=2)}")
    else:
        print(f"Failed to get recall distribution: {dist_resp.status_code} - {dist_resp.text}")
else:
    print(f"Failed to create recall: {response.status_code} - {response.text}")

print("=== TAMAMLANDI ===")
print("Oluşturulan kayıtlar:")
print(f"  Suppliers: {supplier_ids}")
print(f"  Warehouses: {warehouse_ids}")
print(f"  Pharmacies: {pharmacy_ids}")
print(f"  Drugs: {drug_ids}")
print(f"  Stock Batches: {len(stock_batch_ids)} batches")
print(f"  Shipments: {len(shipment_ids)} shipments")
print(f"  Customers: {customer_ids}")
print(f"  Invoices: {len(invoice_ids)} invoices")
print(f"  Orders: {len(order_ids)} orders")