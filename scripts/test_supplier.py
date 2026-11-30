import json
import requests

# Login
response = requests.post('http://localhost:5000/api/app/auth/login', json={'userName': 'tedarikci_mustafa', 'password': 'Supplier123!'})
token = response.json()['accessToken']
headers = {'Authorization': f'Bearer {token}'}

# Create order
order_data = {
    'pharmacyId': '00000000-0000-0000-0000-000000000000',
    'warehouseId': '3a25366b-1f5f-2350-8e31-52efe8f866a4',
    'supplierId': '3a25366a-44b8-d9f1-9db8-1f39bbeaec8e',
    'orderNumber': 'TEST-001',
    'orderDate': '2026-11-30T10:00:00Z',
    'status': 0,
    'direction': 1,
    'notes': 'Test order',
    'items': [{'drugId': '3a253972-9657-f52a-a7d9-b0af9ce241b1', 'requestedQuantity': 10, 'approvedQuantity': 10}]
}
response = requests.post('http://localhost:5000/api/app/order', json=order_data, headers=headers)
print(response.status_code, response.text)

# Get orders
response = requests.get('http://localhost:5000/api/app/order', headers=headers)
print(response.status_code, response.text)

# Get shipments
response = requests.get('http://localhost:5000/api/app/shipment', headers=headers)
print(response.status_code, response.text)

# Get invoices
response = requests.get('http://localhost:5000/api/app/invoice', headers=headers)
print(response.status_code, response.text)