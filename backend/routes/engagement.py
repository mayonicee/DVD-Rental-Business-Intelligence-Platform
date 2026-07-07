from fastapi import APIRouter
from backend.database import fetch_data

router = APIRouter()

@router.get("/engagement/kpi")
def get_kpi():
    query = """
    SELECT
        (SELECT COUNT(*) FROM customer) AS total_customer,
        (SELECT COUNT(*) FROM rental) AS total_rental,
        (SELECT SUM(amount) FROM payment) AS total_revenue,
        (SELECT COUNT(*) FROM customer WHERE activebool = true) AS active_customer,
        (SELECT COUNT(*) FROM customer WHERE activebool = false) AS inactive_customer
    """
    df = fetch_data(query)
    row = df.iloc[0]
    total_customer = int(row["total_customer"])
    active_customer = int(row["active_customer"])
    return {
        "total_customer": total_customer,
        "total_rental": int(row["total_rental"]),
        "total_revenue": float(row["total_revenue"]),
        "active_customer": active_customer,
        "inactive_customer": int(row["inactive_customer"]),
        "retention_rate": round(active_customer / total_customer * 100, 1) if total_customer > 0 else 0
    }

@router.get("/engagement/rental-by-day")
def get_rental_by_day():
    query = """
    SELECT
        TRIM(TO_CHAR(rental_date, 'Day')) AS day_name,
        EXTRACT(ISODOW FROM rental_date) AS day_num,
        COUNT(rental_id) AS total_rentals
    FROM rental
    GROUP BY day_name, day_num
    ORDER BY day_num
    """
    df = fetch_data(query)
    return df.to_dict(orient="records")

@router.get("/engagement/rental-by-hour")
def get_rental_by_hour():
    query = """
    SELECT
        EXTRACT(HOUR FROM rental_date) AS hour_of_day,
        COUNT(rental_id) AS total_rentals
    FROM rental
    GROUP BY hour_of_day
    ORDER BY hour_of_day
    """
    df = fetch_data(query)
    df["hour_of_day"] = df["hour_of_day"].astype(int)
    return df.to_dict(orient="records")

@router.get("/engagement/revenue-by-day")
def get_revenue_by_day():
    query = """
    SELECT
        TRIM(TO_CHAR(payment_date, 'Day')) AS day_name,
        EXTRACT(ISODOW FROM payment_date) AS day_num,
        SUM(amount) AS total_revenue
    FROM payment
    GROUP BY day_name, day_num
    ORDER BY day_num
    """
    df = fetch_data(query)
    df["total_revenue"] = df["total_revenue"].round(2)
    return df.to_dict(orient="records")

@router.get("/engagement/revenue-by-hour")
def get_revenue_by_hour():
    query = """
    SELECT
        EXTRACT(HOUR FROM payment_date) AS hour_of_day,
        SUM(amount) AS total_revenue
    FROM payment
    GROUP BY hour_of_day
    ORDER BY hour_of_day
    """
    df = fetch_data(query)
    df["hour_of_day"] = df["hour_of_day"].astype(int)
    df["total_revenue"] = df["total_revenue"].round(2)
    return df.to_dict(orient="records")

@router.get("/engagement/rental-revenue-comparison")
def get_rental_revenue_comparison():
    query = """
    SELECT
        TRIM(TO_CHAR(r.rental_date, 'Day')) AS day_name,
        EXTRACT(ISODOW FROM r.rental_date) AS day_num,
        COUNT(DISTINCT r.rental_id) AS total_rentals,
        ROUND(SUM(p.amount)::numeric, 2) AS total_revenue
    FROM rental r
    LEFT JOIN payment p ON r.rental_id = p.rental_id
    GROUP BY day_name, day_num
    ORDER BY day_num
    """
    df = fetch_data(query)
    return df.to_dict(orient="records")

@router.get("/engagement/weekday-weekend-pattern")
def get_weekday_weekend_pattern():
    query = """
    SELECT
        EXTRACT(HOUR FROM rental_date) AS hour_of_day,
        CASE WHEN EXTRACT(ISODOW FROM rental_date) IN (6, 7) THEN 'Weekend' ELSE 'Weekday' END AS day_type,
        COUNT(rental_id) AS total_rentals
    FROM rental
    GROUP BY hour_of_day, day_type
    ORDER BY hour_of_day, day_type
    """
    df = fetch_data(query)
    df["hour_of_day"] = df["hour_of_day"].astype(int)
    return df.to_dict(orient="records")
