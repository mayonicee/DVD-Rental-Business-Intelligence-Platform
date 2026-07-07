# DVD Rental Analytics Dashboard

Project analytics dashboard untuk DVD Rental dengan AI Assistant (Online & Offline mode).

## Struktur Project

```
dvd-rental-dashboard/
├── backend/
│   ├── main.py              ← FastAPI app utama
│   ├── database.py          ← Koneksi PostgreSQL
│   ├── requirements.txt     ← Dependencies Python
│   ├── .env                 ← Konfigurasi database
│   └── routes/
│       ├── profitability.py ← API dashboard Profitability
│       ├── engagement.py    ← API dashboard Engagement
│       ├── store.py         ← API dashboard Store Performance
│       └── customer.py      ← API dashboard Customer Segmentation
├── frontend/
│   ├── index.html           ← Halaman utama / navigasi
│   ├── profitability.html
│   ├── engagement.html
│   ├── store.html
│   ├── customer.html
│   ├── css/
│   │   └── style.css
│   └── js/
│       ├── ai-assistant.js  ← AI layer (Online + Offline)
│       └── charts.js
├── data/
│   ├── customer_payment_dataset.csv
│   └── rental.csv
├── ml_models/               ← Salin file .pkl dari project Streamlit
│   ├── kmeans_customer_model.pkl
│   ├── scaler.pkl
│   └── cluster_map.pkl
└── start.bat                ← Jalankan dengan double-click
```

## Setup Awal (Lakukan Sekali)

### 1. Salin ML Models
Salin 3 file `.pkl` dari project Streamlit ke folder `ml_models/`:
```
kmeans_customer_model.pkl
scaler.pkl
cluster_map.pkl
```

### 2. Install Dependencies
Buka terminal di folder `dvd-rental-dashboard/` lalu jalankan:
```bash
pip install -r backend/requirements.txt
```

### 3. Pastikan PostgreSQL Berjalan
Pastikan PostgreSQL sudah aktif dengan database `dvdrental`.

## Menjalankan Project

### Cara 1: Double-click
Double-click file `start.bat`

### Cara 2: Terminal
```bash
cd dvd-rental-dashboard
python -m uvicorn backend.main:app --host 0.0.0.0 --port 8000 --reload
```

## Akses Dashboard

Setelah server berjalan, buka browser:
- **Dashboard**: http://localhost:8000
- **API Docs**: http://localhost:8000/docs

## API Endpoints

| Endpoint | Keterangan |
|---|---|
| GET /api/health | Cek status server & database |
| GET /api/profitability/kpi | KPI profitability |
| GET /api/profitability/revenue-by-category | Data chart bar |
| GET /api/profitability/revenue-trend | Data chart line |
| GET /api/engagement/kpi | KPI engagement |
| GET /api/engagement/rental-by-day | Rental per hari |
| GET /api/store/kpi | KPI per store |
| GET /api/store/transaction-flow | Data funnel |
| GET /api/customer/list | Daftar customer + segment |
| POST /api/customer/predict | Prediksi segment baru |
