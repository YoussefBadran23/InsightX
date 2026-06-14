"""Customers router — paginated list, detail, and filtering."""

import io
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import StreamingResponse
from sqlalchemy import asc, desc, func
from sqlalchemy.orm import Session

from app.core.excel_export import XLSX_MEDIA_TYPE, build_table_xlsx
from app.database import get_db
from app.dependencies import get_current_user
from app.models.user import User
from app.models.customer import Customer
from app.schemas.api import CustomerOut, CustomerDetailOut, CustomerListOut, CustomerSummaryOut

router = APIRouter(prefix="/customers", tags=["Customers"])

_SORT_FIELDS = {
    "lifetime_value": Customer.lifetime_value,
    "total_orders": Customer.total_orders,
    "churn_risk_score": Customer.churn_risk_score,
    "clv_predicted": Customer.clv_predicted,
    "first_purchase_date": Customer.first_purchase_date,
    "last_active_at": Customer.last_active_at,
}


@router.get("", response_model=CustomerListOut, summary="List customers with filtering and sorting")
def list_customers(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=1, le=100),
    search: str | None = Query(default=None, description="Search by name, email, or external_id"),
    segment: str | None = Query(default=None, description="Filter by ai_segment"),
    region: str | None = Query(default=None, description="Filter by region"),
    sort_by: str = Query(default="lifetime_value", description="Sort field"),
    sort_dir: str = Query(default="desc", pattern="^(asc|desc)$"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Return paginated customer list. Supports search, segment filter, region filter, and sort."""
    query = db.query(Customer).filter(
        Customer.user_id == current_user.id,
        Customer.deleted_at.is_(None)
    )

    if search:
        search_term = f"%{search}%"
        query = query.filter(
            (Customer.full_name.ilike(search_term))
            | (Customer.email.ilike(search_term))
            | (Customer.external_id.ilike(search_term))
        )

    if segment:
        query = query.filter(Customer.ai_segment == segment)

    if region:
        query = query.filter(Customer.region == region)

    sort_col = _SORT_FIELDS.get(sort_by, Customer.lifetime_value)
    query = query.order_by(desc(sort_col) if sort_dir == "desc" else asc(sort_col))

    total = query.count()
    items = query.offset((page - 1) * page_size).limit(page_size).all()
    pages = max(1, (total + page_size - 1) // page_size)

    return CustomerListOut(
        total=total,
        page=page,
        page_size=page_size,
        pages=pages,
        items=[CustomerOut.model_validate(c) for c in items],
    )


@router.get("/summary", response_model=CustomerSummaryOut, summary="Get global customer statistics")
def get_customers_summary(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Return aggregated stats across the user's entire customer base."""
    base_query = db.query(Customer).filter(
        Customer.user_id == current_user.id,
        Customer.deleted_at.is_(None)
    )

    avg_ltv = db.query(func.avg(Customer.lifetime_value)).filter(
        Customer.user_id == current_user.id,
        Customer.deleted_at.is_(None)
    ).scalar() or 0.0

    vip_count = base_query.filter(Customer.ai_segment == 'vip_champion').count()
    at_risk_count = base_query.filter(Customer.ai_segment == 'at_risk').count()

    return CustomerSummaryOut(
        avg_ltv=float(avg_ltv),
        vip_count=vip_count,
        at_risk_count=at_risk_count
    )


@router.get("/export.xlsx", summary="Download the filtered customer list as a formatted Excel workbook")
def export_customers_xlsx(
    search: str | None = Query(default=None, description="Search by name, email, or external_id"),
    segment: str | None = Query(default=None, description="Filter by ai_segment"),
    region: str | None = Query(default=None, description="Filter by region"),
    sort_by: str = Query(default="lifetime_value", description="Sort field"),
    sort_dir: str = Query(default="desc", pattern="^(asc|desc)$"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Export every customer matching the current filters (no pagination) as a
    single-sheet .xlsx. Mirrors the list endpoint's filter/sort semantics."""
    query = db.query(Customer).filter(
        Customer.user_id == current_user.id,
        Customer.deleted_at.is_(None),
    )

    if search:
        search_term = f"%{search}%"
        query = query.filter(
            (Customer.full_name.ilike(search_term))
            | (Customer.email.ilike(search_term))
            | (Customer.external_id.ilike(search_term))
        )
    if segment:
        query = query.filter(Customer.ai_segment == segment)
    if region:
        query = query.filter(Customer.region == region)

    sort_col = _SORT_FIELDS.get(sort_by, Customer.lifetime_value)
    query = query.order_by(desc(sort_col) if sort_dir == "desc" else asc(sort_col))

    rows = [
        {
            "customer": c.full_name or c.external_id or c.email or "",
            "email": c.email,
            "region": c.region,
            "country": c.country,
            "first_purchase_date": (
                c.first_purchase_date.isoformat() if c.first_purchase_date else None
            ),
            "total_orders": c.total_orders,
            "lifetime_value": float(c.lifetime_value) if c.lifetime_value is not None else 0.0,
            "clv_predicted": float(c.clv_predicted) if c.clv_predicted is not None else None,
            "churn_risk_score": (
                float(c.churn_risk_score) if c.churn_risk_score is not None else None
            ),
            "segment": c.ai_segment,
        }
        for c in query.all()
    ]

    workbook = build_table_xlsx(rows, sheet_name="Customers")
    return StreamingResponse(
        io.BytesIO(workbook),
        media_type=XLSX_MEDIA_TYPE,
        headers={"Content-Disposition": 'attachment; filename="insightx_customers.xlsx"'},
    )


@router.get("/{customer_id}", response_model=CustomerDetailOut, summary="Get full customer profile")
def get_customer(
    customer_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Return full customer profile including all analytics fields."""
    customer = (
        db.query(Customer)
        .filter(
            Customer.id == customer_id,
            Customer.user_id == current_user.id,
            Customer.deleted_at.is_(None)
        )
        .first()
    )
    if not customer:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Customer not found")
    return CustomerDetailOut.model_validate(customer)
