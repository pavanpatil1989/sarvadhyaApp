"""
invoices.py  —  Lambda handler for Invoice CRUD
Routes (via API Gateway path + method):

  POST   /invoices          → create_invoice
  GET    /invoices          → list_invoices  (?username=demo)
  GET    /invoices/{id}     → get_invoice
  DELETE /invoices/{id}     → delete_invoice

DynamoDB table: sarvdnya_invoices
  PK  username   (String)   — partition key  (owner)
  SK  invoice_id (String)   — sort key       (INV-<timestamp>-<uuid4 short>)

GSI: date-index  →  PK=username, SK=date  (for date-range queries)
"""

import json
import os
import uuid
import hmac
import hashlib
import base64
from datetime import datetime, timezone
from decimal import Decimal

import boto3
from boto3.dynamodb.conditions import Key, Attr

# ── Config ───────────────────────────────────────────────────────────────────
TABLE_NAME = os.environ.get("INVOICES_TABLE", "sarvdnya_invoices")
REGION     = os.environ.get("AWS_REGION", "ap-south-1")

# Read SECRET lazily so it always reflects the actual env var value
def _get_secret() -> str:
    s = os.environ.get("JWT_SECRET", "")
    if not s:
        raise RuntimeError("JWT_SECRET environment variable is not set")
    return s

dynamodb = boto3.resource("dynamodb", region_name=REGION)
table    = dynamodb.Table(TABLE_NAME)


# ── Helpers ──────────────────────────────────────────────────────────────────

def _resp(status: int, body) -> dict:
    return {
        "statusCode": status,
        "headers": {
            "Content-Type": "application/json",
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Headers": "Content-Type,Authorization",
            "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS",
        },
        "body": json.dumps(body, default=_decimal_default),
    }


def _decimal_default(obj):
    """JSON serialiser that converts Decimal → float."""
    if isinstance(obj, Decimal):
        return float(obj)
    raise TypeError(f"Object of type {type(obj)} is not JSON serialisable")


def _verify_token(event: dict) -> str | None:
    """Extract and verify Bearer token; return username or None.
    HTTP API v2 (Serverless httpApi) sends headers in lowercase.
    REST API v1 sends them in their original case.
    We check both to be safe.
    """
    headers = event.get("headers") or {}
    # Try both cases — HTTP API v2 lowercases all headers
    auth = headers.get("Authorization") or headers.get("authorization") or ""
    if not auth.startswith("Bearer "):
        return None
    token = auth[7:]
    try:
        secret = _get_secret()
        raw = json.loads(base64.urlsafe_b64decode(token))
        sig = base64.b64decode(raw["s"])
        expected = hmac.new(secret.encode(), raw["d"].encode(), hashlib.sha256).digest()
        if not hmac.compare_digest(sig, expected):
            return None
        payload = json.loads(raw["d"])
        if datetime.fromisoformat(payload["exp"]) < datetime.now(timezone.utc):
            return None
        return payload["sub"]
    except Exception:
        return None


def _new_invoice_id() -> str:
    ts  = datetime.now(timezone.utc).strftime("%Y%m%d%H%M%S")
    uid = uuid.uuid4().hex[:6].upper()
    return f"INV-{ts}-{uid}"


def _to_decimal(val):
    """Convert float/int/str to Decimal for DynamoDB."""
    try:
        return Decimal(str(val))
    except Exception:
        return Decimal("0")


# ── Route handlers ────────────────────────────────────────────────────────────

def create_invoice(username: str, body: dict) -> dict:
    """POST /invoices"""
    customer_name  = (body.get("customer_name")  or "").strip()
    customer_phone = (body.get("customer_phone") or "").strip()
    date           = (body.get("date")           or "").strip()
    items          = body.get("items", [])

    if not customer_name:
        return _resp(400, {"error": "customer_name is required"})
    if not date:
        return _resp(400, {"error": "date is required"})
    if not isinstance(items, list) or not items:
        return _resp(400, {"error": "items must be a non-empty list"})

    # Validate & normalise items
    normalised = []
    grand_total = Decimal("0")
    for idx, item in enumerate(items):
        name  = (item.get("item") or item.get("name") or "").strip()
        qty   = _to_decimal(item.get("qty",  0))
        rate  = _to_decimal(item.get("rate", 0))
        total = qty * rate
        if not name:
            return _resp(400, {"error": f"Item {idx+1}: 'item' name is required"})
        normalised.append({
            "item":  name,
            "qty":   qty,
            "rate":  rate,
            "total": total,
        })
        grand_total += total

    invoice_id = _new_invoice_id()
    now_iso    = datetime.now(timezone.utc).isoformat()

    record = {
        "username":       username,          # PK
        "invoice_id":     invoice_id,        # SK
        "customer_name":  customer_name,
        "customer_phone": customer_phone,
        "date":           date,
        "items":          normalised,
        "total":          grand_total,
        "created_at":     now_iso,
        "updated_at":     now_iso,
    }

    table.put_item(Item=record)

    return _resp(201, {
        "message":    "Invoice created",
        "invoice_id": invoice_id,
        "total":      float(grand_total),
    })


def list_invoices(username: str, query: dict) -> dict:
    """GET /invoices — returns all invoices for the user, newest first."""
    kwargs = {
        "KeyConditionExpression": Key("username").eq(username),
        "ScanIndexForward": False,  # descending by SK (invoice_id contains timestamp)
    }

    # Optional date filter  ?from=YYYY-MM-DD&to=YYYY-MM-DD
    date_from = query.get("from")
    date_to   = query.get("to")
    filters   = []
    if date_from:
        filters.append(Attr("date").gte(date_from))
    if date_to:
        filters.append(Attr("date").lte(date_to))
    if filters:
        expr = filters[0]
        for f in filters[1:]:
            expr = expr & f
        kwargs["FilterExpression"] = expr

    response = table.query(**kwargs)
    items    = response.get("Items", [])

    # Paginate if LastEvaluatedKey present (simple exhaustive loop for demo)
    while "LastEvaluatedKey" in response:
        kwargs["ExclusiveStartKey"] = response["LastEvaluatedKey"]
        response = table.query(**kwargs)
        items.extend(response.get("Items", []))

    return _resp(200, {
        "invoices": items,
        "count":    len(items),
    })


def update_invoice(username: str, invoice_id: str, body: dict) -> dict:
    """PUT /invoices/{id} — update customer info and items, keep same invoice_id"""
    # Check exists and belongs to this user
    response = table.get_item(Key={"username": username, "invoice_id": invoice_id})
    existing = response.get("Item")
    if not existing:
        return _resp(404, {"error": "Invoice not found"})

    customer_name  = (body.get("customer_name")  or "").strip()
    customer_phone = (body.get("customer_phone") or "").strip()
    date           = (body.get("date")           or "").strip()
    items          = body.get("items", [])

    if not customer_name:
        return _resp(400, {"error": "customer_name is required"})
    if not date:
        return _resp(400, {"error": "date is required"})
    if not isinstance(items, list) or not items:
        return _resp(400, {"error": "items must be a non-empty list"})

    normalised  = []
    grand_total = Decimal("0")
    for idx, item in enumerate(items):
        name  = (item.get("item") or item.get("name") or "").strip()
        qty   = _to_decimal(item.get("qty",  0))
        rate  = _to_decimal(item.get("rate", 0))
        total = qty * rate
        if not name:
            return _resp(400, {"error": f"Item {idx+1}: 'item' name is required"})
        normalised.append({"item": name, "qty": qty, "rate": rate, "total": total})
        grand_total += total

    now_iso = datetime.now(timezone.utc).isoformat()

    table.update_item(
        Key={"username": username, "invoice_id": invoice_id},
        UpdateExpression="""
            SET customer_name  = :cn,
                customer_phone = :cp,
                #dt            = :d,
                #it            = :it,
                #tot           = :tot,
                updated_at     = :ua
        """,
        ExpressionAttributeNames={
            "#dt":  "date",
            "#it":  "items",
            "#tot": "total",
        },
        ExpressionAttributeValues={
            ":cn":  customer_name,
            ":cp":  customer_phone,
            ":d":   date,
            ":it":  normalised,
            ":tot": grand_total,
            ":ua":  now_iso,
        },
    )

    return _resp(200, {
        "message":    "Invoice updated",
        "invoice_id": invoice_id,
        "total":      float(grand_total),
    })


def get_invoice(username: str, invoice_id: str) -> dict:
    """GET /invoices/{id}"""
    response = table.get_item(Key={"username": username, "invoice_id": invoice_id})
    item = response.get("Item")
    if not item:
        return _resp(404, {"error": "Invoice not found"})
    return _resp(200, {"invoice": item})


def delete_invoice(username: str, invoice_id: str) -> dict:
    """DELETE /invoices/{id}"""
    # Check exists first
    response = table.get_item(Key={"username": username, "invoice_id": invoice_id})
    if not response.get("Item"):
        return _resp(404, {"error": "Invoice not found"})

    table.delete_item(Key={"username": username, "invoice_id": invoice_id})
    return _resp(200, {"message": "Invoice deleted", "invoice_id": invoice_id})


# ── Main dispatcher ───────────────────────────────────────────────────────────

def lambda_handler(event, context):
    # Support both REST API (v1) and HTTP API (v2) event formats
    # Serverless Framework httpApi uses v2; SAM/REST API uses v1
    if "requestContext" in event and "http" in event.get("requestContext", {}):
        # HTTP API v2 format
        method = event["requestContext"]["http"]["method"]
        path   = event["requestContext"]["http"]["path"]
        params = event.get("pathParameters") or {}
        query  = event.get("queryStringParameters") or {}
    else:
        # REST API v1 format
        method = event.get("httpMethod", "")
        path   = event.get("path", "")
        params = event.get("pathParameters") or {}
        query  = event.get("queryStringParameters") or {}

    # CORS preflight
    if method == "OPTIONS":
        return _resp(200, {})

    # Auth
    username = _verify_token(event)
    if not username:
        return _resp(401, {"error": "Unauthorised — provide a valid Bearer token"})

    # Parse body
    body = {}
    if event.get("body"):
        try:
            body = json.loads(event["body"])
        except json.JSONDecodeError:
            return _resp(400, {"error": "Invalid JSON body"})

    invoice_id = params.get("id")

    # Route
    if method == "POST" and "/invoices" in path and not invoice_id:
        return create_invoice(username, body)

    elif method == "PUT" and invoice_id:
        return update_invoice(username, invoice_id, body)

    elif method == "GET" and invoice_id:
        return get_invoice(username, invoice_id)

    elif method == "GET":
        return list_invoices(username, query)

    elif method == "DELETE" and invoice_id:
        return delete_invoice(username, invoice_id)

    return _resp(404, {"error": "Route not found"})
