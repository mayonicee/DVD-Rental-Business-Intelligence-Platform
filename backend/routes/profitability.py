from fastapi import APIRouter, Query
from typing import Optional
from backend.database import fetch_data

router = APIRouter()

MAIN_QUERY = """
SELECT
    f.title,
    c.name AS category,
    f.rental_rate AS price,
    COUNT(r.rental_id) AS rental_count,
    COUNT(r.rental_id) * f.rental_rate AS revenue,
    DATE_TRUNC('month', r.rental_date) AS month
FROM film f
JOIN inventory i ON f.film_id = i.film_id
JOIN rental r ON i.inventory_id = r.inventory_id
JOIN film_category fc ON f.film_id = fc.film_id
JOIN category c ON fc.category_id = c.category_id
GROUP BY f.title, c.name, f.rental_rate, month
ORDER BY month
"""

@router.get("/profitability/data")
def get_profitability_data(month: Optional[str] = Query(None)):
    df = fetch_data(MAIN_QUERY)
    df["month"] = df["month"].astype(str)
    if month and month != "All":
        df = df[df["month"] == month]
    return df.to_dict(orient="records")

@router.get("/profitability/months")
def get_months():
    df = fetch_data(MAIN_QUERY)
    df["month"] = df["month"].astype(str)
    months = sorted(df["month"].dropna().unique().tolist())
    return {"months": months}

@router.get("/profitability/kpi")
def get_kpi(month: Optional[str] = Query(None)):
    df = fetch_data(MAIN_QUERY)
    df["month"] = df["month"].astype(str)
    if month and month != "All":
        df = df[df["month"] == month]

    total_revenue = float(df["revenue"].sum())
    total_rentals = int(df["rental_count"].sum())
    avg_revenue = float(df["revenue"].mean())
    top_category = df.groupby("category")["revenue"].sum().idxmax()

    return {
        "total_revenue": total_revenue,
        "total_rentals": total_rentals,
        "avg_revenue": avg_revenue,
        "top_category": top_category
    }

@router.get("/profitability/revenue-by-category")
def get_revenue_by_category(month: Optional[str] = Query(None)):
    df = fetch_data(MAIN_QUERY)
    df["month"] = df["month"].astype(str)
    if month and month != "All":
        df = df[df["month"] == month]
    result = df.groupby("category")["revenue"].sum().reset_index()
    result = result.sort_values("revenue", ascending=False)
    return result.to_dict(orient="records")

@router.get("/profitability/rental-vs-revenue")
def get_rental_vs_revenue():
    df = fetch_data(MAIN_QUERY)
    film_agg = df.groupby("title").agg(
        rental_count=("rental_count", "sum"),
        revenue=("revenue", "sum"),
        price=("price", "mean")
    ).reset_index()
    return film_agg.to_dict(orient="records")

@router.get("/profitability/revenue-trend")
def get_revenue_trend():
    df = fetch_data(MAIN_QUERY)
    df["month"] = df["month"].astype(str)
    trend = df.groupby("month")["revenue"].sum().reset_index()
    trend = trend.sort_values("month")
    return trend.to_dict(orient="records")

@router.get("/profitability/price-vs-demand")
def get_price_vs_demand(month: Optional[str] = Query(None)):
    df = fetch_data(MAIN_QUERY)
    df["month"] = df["month"].astype(str)
    if month and month != "All":
        df = df[df["month"] == month]
    result = df[["price", "rental_count", "category", "title"]].copy()
    return result.to_dict(orient="records")

@router.get("/profitability/table")
def get_table(month: Optional[str] = Query(None)):
    df = fetch_data(MAIN_QUERY)
    df["month"] = df["month"].astype(str)
    if month and month != "All":
        df = df[df["month"] == month]
    result = df[["title", "category", "price", "rental_count", "revenue", "month"]].copy()
    result["revenue"] = result["revenue"].round(2)
    result["price"] = result["price"].round(2)
    return result.to_dict(orient="records")
