from fastapi import APIRouter
from backend.database import fetch_data
import pandas as pd

router = APIRouter()

def get_store_kpi_df():
    rental = fetch_data("SELECT rental_id, customer_id, staff_id FROM rental")
    payment = fetch_data("SELECT payment_id, rental_id, amount FROM payment")
    staff = fetch_data("SELECT staff_id, store_id FROM staff")

    rental = rental.merge(staff, on="staff_id", how="left")
    rental["store_id"] = rental["store_id"].astype(int)
    payment["rental_id"] = payment["rental_id"].astype(int)

    pay_joined = payment.merge(rental[["rental_id", "store_id", "customer_id"]], on="rental_id", how="inner")

    base = rental.groupby("store_id").agg(
        total_rentals=("rental_id", "count"),
        active_customers=("customer_id", "nunique")
    ).reset_index()

    pay = pay_joined.groupby("store_id").agg(
        total_payments=("payment_id", "count"),
        total_revenue=("amount", "sum")
    ).reset_index()

    kpi = base.merge(pay, on="store_id", how="left").fillna({"total_payments": 0, "total_revenue": 0.0})
    kpi["rentals_per_customer"] = (kpi["total_rentals"] / kpi["active_customers"].replace(0, pd.NA)).fillna(0.0)
    kpi["rental_to_payment_rate"] = (kpi["total_payments"] / kpi["total_rentals"].replace(0, pd.NA)).fillna(0.0)
    kpi["avg_payment_value"] = (kpi["total_revenue"] / kpi["total_payments"].replace(0, pd.NA)).fillna(0.0)
    kpi = kpi.sort_values("store_id").reset_index(drop=True)
    return kpi

@router.get("/store/overview")
def get_overview():
    kpi = get_store_kpi_df()
    return {
        "total_rentals": int(kpi["total_rentals"].sum()),
        "total_payments": int(kpi["total_payments"].sum()),
        "total_active_customers": int(kpi["active_customers"].sum())
    }

@router.get("/store/kpi")
def get_store_kpi():
    kpi = get_store_kpi_df()
    result = []
    for _, row in kpi.iterrows():
        result.append({
            "store_id": int(row["store_id"]),
            "total_revenue": round(float(row["total_revenue"]), 2),
            "total_rentals": int(row["total_rentals"]),
            "active_customers": int(row["active_customers"]),
            "total_payments": int(row["total_payments"]),
            "rentals_per_customer": round(float(row["rentals_per_customer"]), 2),
            "rental_to_payment_rate": round(float(row["rental_to_payment_rate"]), 4),
            "avg_payment_value": round(float(row["avg_payment_value"]), 2)
        })
    return result

@router.get("/store/comparison-charts")
def get_comparison_charts():
    kpi = get_store_kpi_df()
    stores = []
    for _, row in kpi.iterrows():
        stores.append({
            "store_id": int(row["store_id"]),
            "total_revenue": round(float(row["total_revenue"]), 2),
            "total_rentals": int(row["total_rentals"]),
            "active_customers": int(row["active_customers"]),
            "rental_to_payment_rate": round(float(row["rental_to_payment_rate"]) * 100, 2)
        })
    return stores

@router.get("/store/transaction-flow")
def get_transaction_flow():
    kpi = get_store_kpi_df()
    flow = []
    for _, row in kpi.iterrows():
        sid = int(row["store_id"])
        flow.append({"store": f"Store #{sid}", "stage": "Customers", "count": int(row["active_customers"])})
        flow.append({"store": f"Store #{sid}", "stage": "Rentals",   "count": int(row["total_rentals"])})
        flow.append({"store": f"Store #{sid}", "stage": "Payments",  "count": int(row["total_payments"])})
    return flow

@router.get("/store/revenue-opportunity")
def get_revenue_opportunity():
    kpi = get_store_kpi_df()
    if len(kpi) < 2:
        return {"error": "Need at least 2 stores"}
    store1 = kpi.iloc[0]
    store2 = kpi.iloc[1]
    expected = float(store2["total_rentals"]) * float(store1["rental_to_payment_rate"]) * float(store2["avg_payment_value"])
    actual = float(store2["total_revenue"])
    return {
        "store1_id": int(store1["store_id"]),
        "store2_id": int(store2["store_id"]),
        "expected_revenue": round(expected, 2),
        "actual_revenue": round(actual, 2),
        "opportunity_gap": round(expected - actual, 2)
    }
