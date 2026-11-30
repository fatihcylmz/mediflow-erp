import requests
import json

base_url = "http://localhost:5000"

def get_token():
    url = f"{base_url}/api/app/auth/login"
    payload = {"userName": "admin", "password": "Admin123!"}
    response = requests.post(url, json=payload)
    if response.status_code == 200:
        return response.json().get("accessToken")
    return None

token = get_token()
if token:
    headers = {"Authorization": f"Bearer {token}"}

    # 1. Tedarikçileri Getir
    suppliers = requests.get(f"{base_url}/api/app/supplier", headers=headers).json()
    print(f"Tedarikçiler: {json.dumps(suppliers, indent=2)}")

    # 2. Depoları Getir
    warehouses = requests.get(f"{base_url}/api/app/warehouse", headers=headers).json()
    print(f"Depolar: {json.dumps(warehouses, indent=2)}")

    # 3. Eczaneleri Getir
    pharmacies = requests.get(f"{base_url}/api/app/pharmacy", headers=headers).json()
    print(f"Eczaneler: {json.dumps(pharmacies, indent=2)}")

else:
    print("Login failed")
