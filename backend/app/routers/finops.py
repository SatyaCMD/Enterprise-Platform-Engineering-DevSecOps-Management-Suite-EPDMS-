from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from typing import List, Dict
import numpy as np

from backend.app.database import get_db
from backend.app.models import CostForecast
from backend.app.schemas import CostForecastResponse
from backend.app.services.ml_models import aiops_engine

router = APIRouter(prefix="/finops", tags=["FinOps Cost Management"])

@router.get("/costs", response_model=List[CostForecastResponse])
def get_costs(db: Session = Depends(get_db)):
    return db.query(CostForecast).all()

@router.get("/forecast")
def get_cost_forecast(service_name: str = "payment-service", db: Session = Depends(get_db)):
    # Get historical costs sorted by month
    records = db.query(CostForecast)\
        .filter(CostForecast.service_name == service_name)\
        .order_by(CostForecast.date_str)\
        .all()
        
    if not records:
        return {"historical": [], "forecast": []}
        
    # Group costs by date
    grouped = {}
    for r in records:
        grouped[r.date_str] = grouped.get(r.date_str, 0.0) + r.cost
        
    sorted_dates = sorted(grouped.keys())
    historical_costs = [grouped[d] for d in sorted_dates]
    
    # Run Scikit-learn forecast
    forecast_values = aiops_engine.forecast_resource_cost(historical_costs)
    
    # Generate future dates
    last_date = datetime_from_str(sorted_dates[-1])
    forecast_dates = []
    current = last_date
    for _ in range(3):
        # Go to next month
        if current.month == 12:
            current = datetime_from_str(f"{current.year + 1}-01")
        else:
            current = datetime_from_str(f"{current.year}-{current.month + 1:02d}")
        forecast_dates.append(current.strftime("%Y-%m"))
        
    forecast_payload = [
        {"date_str": date, "cost": forecast_val}
        for date, forecast_val in zip(forecast_dates, forecast_values)
    ]
    
    historical_payload = [
        {"date_str": date, "cost": cost}
        for date, cost in zip(sorted_dates, historical_costs)
    ]
    
    return {
        "service_name": service_name,
        "historical": historical_payload,
        "forecast": forecast_payload
    }

def datetime_from_str(date_str: str):
    parts = date_str.split("-")
    return datetime_from_parts(int(parts[0]), int(parts[1]))

def datetime_from_parts(year: int, month: int):
    import datetime
    return datetime.datetime(year, month, 1)
