import os
import joblib
import numpy as np
import pandas as pd
from fastapi import APIRouter, Query
from typing import Optional
from dotenv import load_dotenv
from backend.database import fetch_data

load_dotenv()
router = APIRouter()

# ─── ML model paths ───────────────────────────────────────────────────────────
_HERE = os.path.dirname(__file__)
_ROOT = os.path.abspath(os.path.join(_HERE, "..", ".."))
_ML   = os.path.join(_ROOT, "ml_models")

# ─── SQL Queries (dari Streamlit temanmu) ─────────────────────────────────────
CUSTOMER_QUERY = """
SELECT
    c.customer_id,
    CONCAT(c.first_name, ' ', c.last_name) AS customer_name,
    c.store_id,
    MAX(p.payment_date) AS last_payment_date,
    COUNT(p.payment_id) AS payment_count,
    COALESCE(SUM(p.amount), 0) AS total_payment
FROM customer c
LEFT JOIN payment p ON c.customer_id = p.customer_id
GROUP BY c.customer_id, customer_name, c.store_id
"""

RENTAL_QUERY = """
SELECT DISTINCT
    r.customer_id,
    f.title,
    cat.name AS genre
FROM rental r
JOIN inventory i    ON r.inventory_id = i.inventory_id
JOIN film f         ON i.film_id = f.film_id
JOIN film_category fc ON f.film_id = fc.film_id
JOIN category cat   ON fc.category_id = cat.category_id
"""

ACTOR_QUERY = """
SELECT
    r.customer_id,
    CONCAT(a.first_name, ' ', a.last_name) AS actor_name
FROM rental r
JOIN inventory i  ON r.inventory_id = i.inventory_id
JOIN film f       ON i.film_id = f.film_id
JOIN film_actor fa ON f.film_id = fa.film_id
JOIN actor a      ON fa.actor_id = a.actor_id
"""

# ─── ML model cache ───────────────────────────────────────────────────────────
_cache: dict = {}

def _load_models():
    if "kmeans" not in _cache:
        _cache["kmeans"]      = joblib.load(os.path.join(_ML, "kmeans_customer_model.pkl"))
        _cache["scaler"]      = joblib.load(os.path.join(_ML, "scaler.pkl"))
        _cache["cluster_map"] = joblib.load(os.path.join(_ML, "cluster_map.pkl"))
    return _cache["kmeans"], _cache["scaler"], _cache["cluster_map"]

# ─── Data loaders ─────────────────────────────────────────────────────────────
def _load_customer_df() -> pd.DataFrame:
    df = fetch_data(CUSTOMER_QUERY)
    df["last_payment_date"] = pd.to_datetime(df["last_payment_date"])
    df["recency"]   = (pd.Timestamp("today") - df["last_payment_date"]).dt.days
    df["frequency"] = df["payment_count"]
    df["monetary"]  = df["total_payment"].astype(float)
    return df

def _load_rental_df() -> pd.DataFrame:
    return fetch_data(RENTAL_QUERY)

def _load_actor_df() -> pd.DataFrame:
    return fetch_data(ACTOR_QUERY)

def _get_segmented_df() -> pd.DataFrame:
    df = _load_customer_df()
    kmeans, scaler, cluster_map = _load_models()
    X = scaler.transform(df[["recency", "frequency", "monetary"]])
    df["cluster"] = kmeans.predict(X)
    df["segment"] = df["cluster"].map(cluster_map)
    return df

# ─── Endpoints ────────────────────────────────────────────────────────────────

@router.get("/customer/kpi")
def get_kpi(
    segments: Optional[str] = Query(None),
    min_monetary: float = Query(0)
):
    df = _get_segmented_df()
    seg_list = segments.split(",") if segments else ["High Value", "Mid Value", "Low Value"]
    df = df[df["segment"].isin(seg_list) & (df["monetary"] >= min_monetary)]
    return {
        "total_customers": len(df),
        "avg_monetary":  round(float(df["monetary"].mean()),  2) if len(df) else 0,
        "avg_frequency": round(float(df["frequency"].mean()), 2) if len(df) else 0,
    }


@router.get("/customer/segment-distribution")
def get_segment_distribution(
    segments: Optional[str] = Query(None),
    min_monetary: float = Query(0)
):
    df = _get_segmented_df()
    seg_list = segments.split(",") if segments else ["High Value", "Mid Value", "Low Value"]
    df = df[df["segment"].isin(seg_list) & (df["monetary"] >= min_monetary)]
    dist = df["segment"].value_counts().reset_index()
    dist.columns = ["segment", "count"]
    return dist.to_dict(orient="records")


@router.get("/customer/list")
def get_customer_list(
    segments: Optional[str] = Query(None),
    min_monetary: float = Query(0)
):
    df = _get_segmented_df()
    seg_list = segments.split(",") if segments else ["High Value", "Mid Value", "Low Value"]
    df = df[df["segment"].isin(seg_list) & (df["monetary"] >= min_monetary)]
    result = df[["customer_id", "customer_name", "recency", "frequency", "monetary", "segment"]].copy()
    result["monetary"] = result["monetary"].round(2)
    result["recency"]  = result["recency"].astype(int)
    return result.to_dict(orient="records")


@router.get("/customer/detail/{customer_id}")
def get_customer_detail(customer_id: int):
    df        = _get_segmented_df()
    rental_df = _load_rental_df()
    actor_df  = _load_actor_df()

    row = df[df["customer_id"] == customer_id]
    if row.empty:
        return {"error": "Customer not found"}
    row = row.iloc[0]

    avg_r = float(df["recency"].mean())
    avg_f = float(df["frequency"].mean())
    avg_m = float(df["monetary"].mean())

    cust_rentals = rental_df[rental_df["customer_id"] == customer_id]
    top_genres   = cust_rentals["genre"].value_counts().head(3).index.tolist() if not cust_rentals.empty else []

    cust_actors  = actor_df[actor_df["customer_id"] == customer_id]
    top_actors   = cust_actors["actor_name"].value_counts().head(3).index.tolist() if not cust_actors.empty else []

    return {
        "customer_id":   int(row["customer_id"]),
        "customer_name": str(row["customer_name"]),
        "recency":       int(row["recency"]),
        "frequency":     int(row["frequency"]),
        "monetary":      round(float(row["monetary"]), 2),
        "segment":       str(row["segment"]),
        "avg_recency":   round(avg_r, 2),
        "avg_frequency": round(avg_f, 2),
        "avg_monetary":  round(avg_m, 2),
        "top_genres":    top_genres,
        "top_actors":    top_actors,
        "insights": {
            "recency_status":   "above_avg" if int(row["recency"])    > avg_r else "below_avg",
            "frequency_status": "above_avg" if float(row["frequency"]) > avg_f else "below_avg",
            "monetary_status":  "above_avg" if float(row["monetary"])  > avg_m else "below_avg",
        }
    }


@router.get("/customer/recommendations/{customer_id}")
def get_recommendations(customer_id: int):
    rental_df = _load_rental_df()
    cust_rentals   = rental_df[rental_df["customer_id"] == customer_id]

    if cust_rentals.empty:
        popular = (
            rental_df.groupby(["title", "genre"]).size()
            .reset_index(name="count")
            .sort_values("count", ascending=False).head(5)
        )
        return [{"title": r["title"], "genre": r["genre"], "reason": "Popular movie"} for _, r in popular.iterrows()]

    fav_genres     = cust_rentals["genre"].value_counts().index.tolist()
    watched_titles = cust_rentals["title"].unique()

    recs = rental_df[
        rental_df["genre"].isin(fav_genres) &
        ~rental_df["title"].isin(watched_titles)
    ]
    if recs.empty:
        recs = rental_df[~rental_df["title"].isin(watched_titles)]
    if recs.empty:
        recs = rental_df.copy()

    recs = recs.drop_duplicates(subset=["title"]).sample(frac=1, random_state=42).head(5)
    return [{"title": r["title"], "genre": r["genre"], "reason": f"Based on interest in {r['genre']}"} for _, r in recs.iterrows()]


@router.get("/customer/global-insight")
def get_global_insight():
    rental_df = _load_rental_df()
    df        = _get_segmented_df()

    genre = rental_df["genre"].value_counts().reset_index()
    genre.columns = ["genre", "count"]
    top_genre = genre.iloc[0]

    top_customers = df.sort_values("monetary", ascending=False).head(10)
    total_revenue = float(df["monetary"].sum())
    top_revenue   = float(top_customers["monetary"].sum())

    store_customer = df.groupby("store_id")["customer_id"].nunique().reset_index()
    store_customer.columns = ["store_id", "total_customer"]

    store_val = df.groupby("store_id")["monetary"].mean().reset_index()
    store_val.columns = ["store_id", "avg_monetary"]

    return {
        "genre_distribution": genre.to_dict(orient="records"),
        "top_genre": {
            "name":       str(top_genre["genre"]),
            "count":      int(top_genre["count"]),
            "percentage": round(top_genre["count"] / genre["count"].sum() * 100, 2),
        },
        "top_customers": top_customers[["customer_id", "customer_name", "monetary"]].round(2).to_dict(orient="records"),
        "top10_revenue_share": round(top_revenue / total_revenue * 100, 2) if total_revenue > 0 else 0,
        "store_customer_count": store_customer.to_dict(orient="records"),
        "store_avg_revenue": store_val.round(2).to_dict(orient="records"),
    }


@router.post("/customer/predict")
def predict_segment(data: dict):
    kmeans, scaler, cluster_map = _load_models()
    df = _load_customer_df()

    r = float(data.get("recency",   0))
    f = float(data.get("frequency", 0))
    m = float(data.get("monetary",  0))

    X       = scaler.transform([[r, f, m]])
    cluster = int(kmeans.predict(X)[0])
    segment = cluster_map.get(cluster, "Unknown")

    avg_r = float(df["recency"].mean())
    avg_f = float(df["frequency"].mean())
    avg_m = float(df["monetary"].mean())

    return {
        "segment": segment,
        "cluster": cluster,
        "insights": {
            "recency_warning":   r > avg_r,
            "frequency_warning": f < avg_f,
            "monetary_positive": m > avg_m,
        },
        "averages": {
            "avg_recency":   round(avg_r, 2),
            "avg_frequency": round(avg_f, 2),
            "avg_monetary":  round(avg_m, 2),
        }
    }
