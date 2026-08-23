"""Ghar Point — Property Marketplace backend (FastAPI + MongoDB).

Layered so it can later be swapped for a Spring Boot service without touching
the Android/Expo client: all business logic lives here behind REST endpoints
prefixed with /api. MSG91 + Emergent secrets never leave this backend.
"""
import os
import uuid
import random
import hashlib
import logging
from pathlib import Path
from datetime import datetime, timezone, timedelta
from typing import List, Optional
from enum import Enum

import requests
from dotenv import load_dotenv
from fastapi import FastAPI, APIRouter, HTTPException, Depends, Header, UploadFile, File, Response
from fastapi.concurrency import run_in_threadpool
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# ---------------------------------------------------------------------------
# Config
# ---------------------------------------------------------------------------
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

JWT_EXPIRE_DAYS = int(os.environ.get('JWT_EXPIRE_DAYS', '7'))
MSG91_AUTHKEY = os.environ.get('MSG91_AUTHKEY', '')
MSG91_TEMPLATE_ID = os.environ.get('MSG91_TEMPLATE_ID', '')
ADMIN_EMAIL = os.environ.get('ADMIN_EMAIL', 'admin@gharpoint.com')
ADMIN_PASSWORD = os.environ.get('ADMIN_PASSWORD', 'Admin@12345')
DEFAULT_WHATSAPP_NUMBER = os.environ.get('DEFAULT_WHATSAPP_NUMBER', '916303766372')

MSG91_CONFIGURED = (
    bool(MSG91_AUTHKEY) and not MSG91_AUTHKEY.startswith('PLACEHOLDER')
    and bool(MSG91_TEMPLATE_ID) and not MSG91_TEMPLATE_ID.startswith('PLACEHOLDER')
)

EMERGENT_KEY = os.environ.get('EMERGENT_LLM_KEY')
STORAGE_BASE = (os.environ.get("INTEGRATION_PROXY_URL") or "").strip() or "https://integrations.emergentagent.com"
STORAGE_URL = STORAGE_BASE.rstrip("/") + "/objstore/api/v1/storage"
APP_NAME = "ghar-point"
_storage_key = None

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger("gharpoint")

app = FastAPI(title="Ghar Point API")
api_router = APIRouter(prefix="/api")


# ---------------------------------------------------------------------------
# Enums
# ---------------------------------------------------------------------------
class PropertyType(str, Enum):
    PG = "PG"
    FLAT = "FLAT"
    LAND = "LAND"
    LAND_HOUSE = "LAND_HOUSE"


class PropertyStatus(str, Enum):
    AVAILABLE = "AVAILABLE"
    SOLD = "SOLD"
    RENTED = "RENTED"
    INACTIVE = "INACTIVE"


class Furnishing(str, Enum):
    FURNISHED = "FURNISHED"
    SEMI_FURNISHED = "SEMI_FURNISHED"
    UNFURNISHED = "UNFURNISHED"


# ---------------------------------------------------------------------------
# Models / DTOs
# ---------------------------------------------------------------------------
def now_utc():
    return datetime.now(timezone.utc)


def iso(dt):
    if dt is None:
        return None
    if isinstance(dt, str):
        return dt
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.isoformat()


class RequestOtpIn(BaseModel):
    mobile: str


class VerifyOtpIn(BaseModel):
    mobile: str
    otp: str


class GoogleSessionIn(BaseModel):
    session_id: str


class AdminLoginIn(BaseModel):
    email: str
    password: str


class ProfileUpdateIn(BaseModel):
    name: Optional[str] = None
    email: Optional[str] = None


class PropertyIn(BaseModel):
    title: str
    type: PropertyType
    description: str = ""
    price: float = 0
    location: str = ""
    address: str = ""
    city: str = ""
    locality: str = ""
    pincode: str = ""
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    bhk: Optional[int] = None
    bedrooms: Optional[int] = None
    bathrooms: Optional[int] = None
    area: Optional[float] = None
    furnishing: Optional[Furnishing] = None
    floor: Optional[int] = None
    total_floors: Optional[int] = None
    parking: Optional[bool] = None
    property_age: Optional[str] = None
    images: List[str] = []
    cover_image: Optional[str] = None
    status: PropertyStatus = PropertyStatus.AVAILABLE
    featured: bool = False
    owner_name: Optional[str] = None
    owner_phone: Optional[str] = None
    owner_verified: bool = False


class StatusUpdateIn(BaseModel):
    status: PropertyStatus


# ---------------------------------------------------------------------------
# Auth helpers
# ---------------------------------------------------------------------------
def hash_value(v: str) -> str:
    return hashlib.sha256(v.encode()).hexdigest()


async def create_session(user_id: str) -> str:
    token = f"sess_{uuid.uuid4().hex}{uuid.uuid4().hex}"
    await db.user_sessions.insert_one({
        "session_token": token,
        "user_id": user_id,
        "created_at": now_utc(),
        "expires_at": now_utc() + timedelta(days=JWT_EXPIRE_DAYS),
    })
    return token


def public_user(u: dict) -> dict:
    if not u:
        return None
    return {
        "user_id": u.get("user_id"),
        "name": u.get("name"),
        "email": u.get("email"),
        "mobile": u.get("mobile"),
        "picture": u.get("picture"),
        "login_method": u.get("login_method"),
        "role": u.get("role", "user"),
        "created_at": iso(u.get("created_at")),
    }


async def get_current_user(authorization: Optional[str] = Header(None)) -> dict:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Not authenticated")
    token = authorization.split(" ", 1)[1].strip()
    session = await db.user_sessions.find_one({"session_token": token}, {"_id": 0})
    if not session:
        raise HTTPException(status_code=401, detail="Invalid session")
    expires = session.get("expires_at")
    if expires and expires.tzinfo is None:
        expires = expires.replace(tzinfo=timezone.utc)
    if expires and expires < now_utc():
        raise HTTPException(status_code=401, detail="Session expired")
    user = await db.users.find_one({"user_id": session["user_id"]}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return user


async def require_admin(user: dict = Depends(get_current_user)) -> dict:
    if user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    return user


async def upsert_google_user(email: str, name: str, picture: str) -> dict:
    existing = await db.users.find_one({"email": email}, {"_id": 0})
    if existing:
        await db.users.update_one({"user_id": existing["user_id"]},
                                  {"$set": {"name": name or existing.get("name"),
                                            "picture": picture or existing.get("picture")}})
        return await db.users.find_one({"user_id": existing["user_id"]}, {"_id": 0})
    role = "admin" if email == ADMIN_EMAIL else "user"
    doc = {
        "user_id": f"user_{uuid.uuid4().hex[:12]}",
        "name": name,
        "email": email,
        "mobile": None,
        "picture": picture,
        "login_method": "google",
        "role": role,
        "created_at": now_utc(),
    }
    await db.users.insert_one(dict(doc))
    return doc


# ---------------------------------------------------------------------------
# Object storage helpers
# ---------------------------------------------------------------------------
def _init_storage():
    global _storage_key
    if _storage_key:
        return _storage_key
    resp = requests.post(f"{STORAGE_URL}/init", json={"emergent_key": EMERGENT_KEY}, timeout=30)
    resp.raise_for_status()
    _storage_key = resp.json()["storage_key"]
    return _storage_key


def _put_object(path: str, data: bytes, content_type: str) -> dict:
    key = _init_storage()
    resp = requests.put(f"{STORAGE_URL}/objects/{path}",
                        headers={"X-Storage-Key": key, "Content-Type": content_type},
                        data=data, timeout=120)
    resp.raise_for_status()
    return resp.json()


def _get_object(path: str):
    global _storage_key
    key = _init_storage()
    resp = requests.get(f"{STORAGE_URL}/objects/{path}", headers={"X-Storage-Key": key}, timeout=60)
    if resp.status_code == 503:
        _storage_key = None
        key = _init_storage()
        resp = requests.get(f"{STORAGE_URL}/objects/{path}", headers={"X-Storage-Key": key}, timeout=60)
    resp.raise_for_status()
    return resp.content, resp.headers.get("Content-Type", "application/octet-stream")


# ---------------------------------------------------------------------------
# Auth routes
# ---------------------------------------------------------------------------
@api_router.post("/auth/session")
async def google_session(body: GoogleSessionIn):
    """Exchange Emergent Google session_id for our session token."""
    try:
        resp = await run_in_threadpool(
            lambda: requests.get(
                "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
                headers={"X-Session-ID": body.session_id}, timeout=30))
    except Exception:
        raise HTTPException(status_code=503, detail="Auth service unavailable")
    if resp.status_code != 200:
        raise HTTPException(status_code=401, detail="Invalid or expired session")
    data = resp.json()
    user = await upsert_google_user(data.get("email"), data.get("name"), data.get("picture"))
    token = await create_session(user["user_id"])
    return {"session_token": token, "user": public_user(user)}


@api_router.post("/auth/admin-login")
async def admin_login(body: AdminLoginIn):
    if body.email.strip().lower() != ADMIN_EMAIL.lower() or body.password != ADMIN_PASSWORD:
        raise HTTPException(status_code=401, detail="Invalid admin credentials")
    user = await db.users.find_one({"email": ADMIN_EMAIL}, {"_id": 0})
    if not user:
        user = {
            "user_id": f"user_{uuid.uuid4().hex[:12]}",
            "name": "Ghar Point Admin",
            "email": ADMIN_EMAIL,
            "mobile": None,
            "picture": None,
            "login_method": "admin",
            "role": "admin",
            "created_at": now_utc(),
        }
        await db.users.insert_one(dict(user))
    token = await create_session(user["user_id"])
    return {"session_token": token, "user": public_user(user)}


@api_router.post("/auth/request-otp")
async def request_otp(body: RequestOtpIn):
    mobile = body.mobile.strip().lstrip("+")
    if not mobile.isdigit() or len(mobile) < 8:
        raise HTTPException(status_code=422, detail="Enter a valid mobile number")

    if MSG91_CONFIGURED:
        def _send():
            return requests.post("https://control.msg91.com/api/v5/otp",
                                 params={"template_id": MSG91_TEMPLATE_ID, "mobile": mobile,
                                         "authkey": MSG91_AUTHKEY}, json={}, timeout=15)
        resp = await run_in_threadpool(_send)
        ok = resp.status_code < 400
        try:
            ok = ok and resp.json().get("type") == "success"
        except Exception:
            pass
        if not ok:
            raise HTTPException(status_code=502, detail="Could not send OTP, please try again")
        await db.otp_challenges.update_one({"mobile": mobile},
                                           {"$set": {"mobile": mobile, "provider": "msg91",
                                                     "created_at": now_utc()}}, upsert=True)
        return {"ok": True, "message": "OTP sent", "dev_mode": False}

    # ---- DEVELOPMENT / TEST OTP (no real SMS) ----
    # Fixed OTP for dev/testing. When MSG91 creds are added to .env, the block
    # above takes over automatically and this mock is bypassed — no flow changes.
    DEV_OTP = "123456"
    await db.otp_challenges.update_one({"mobile": mobile},
                                       {"$set": {"mobile": mobile, "provider": "dev",
                                                 "otp_hash": hash_value(DEV_OTP),
                                                 "expires_at": now_utc() + timedelta(minutes=10),
                                                 "attempts": 0, "created_at": now_utc()}}, upsert=True)
    logger.info("DEV/TEST OTP mode: fixed code for mobile ending %s", mobile[-4:])
    return {"ok": True, "message": "DEV/TEST mode: use OTP 123456", "dev_mode": True, "dev_otp": DEV_OTP}


@api_router.post("/auth/verify-otp")
async def verify_otp(body: VerifyOtpIn):
    mobile = body.mobile.strip().lstrip("+")
    otp = body.otp.strip()

    if MSG91_CONFIGURED:
        def _verify():
            return requests.get("https://control.msg91.com/api/v5/otp/verify",
                                params={"mobile": mobile, "otp": otp},
                                headers={"authkey": MSG91_AUTHKEY, "Accept": "application/json"},
                                timeout=15)
        resp = await run_in_threadpool(_verify)
        ok = resp.status_code < 400
        try:
            ok = ok and resp.json().get("type") == "success"
        except Exception:
            pass
        if not ok:
            raise HTTPException(status_code=401, detail="Invalid or expired OTP")
    else:
        challenge = await db.otp_challenges.find_one({"mobile": mobile}, {"_id": 0})
        if not challenge or challenge.get("provider") != "dev":
            raise HTTPException(status_code=401, detail="Please request an OTP first")
        exp = challenge.get("expires_at")
        if exp and exp.tzinfo is None:
            exp = exp.replace(tzinfo=timezone.utc)
        if exp and exp < now_utc():
            raise HTTPException(status_code=401, detail="OTP expired, request a new one")
        if challenge.get("attempts", 0) >= 5:
            raise HTTPException(status_code=429, detail="Too many attempts, request a new OTP")
        if challenge.get("otp_hash") != hash_value(otp):
            await db.otp_challenges.update_one({"mobile": mobile}, {"$inc": {"attempts": 1}})
            raise HTTPException(status_code=401, detail="Invalid OTP")

    await db.otp_challenges.delete_one({"mobile": mobile})

    user = await db.users.find_one({"mobile": mobile}, {"_id": 0})
    if not user:
        user = {
            "user_id": f"user_{uuid.uuid4().hex[:12]}",
            "name": f"User {mobile[-4:]}",
            "email": None,
            "mobile": mobile,
            "picture": None,
            "login_method": "mobile",
            "role": "user",
            "created_at": now_utc(),
        }
        await db.users.insert_one(dict(user))
    token = await create_session(user["user_id"])
    return {"session_token": token, "user": public_user(user)}


@api_router.get("/auth/me")
async def get_me(user: dict = Depends(get_current_user)):
    return {"user": public_user(user)}


@api_router.post("/auth/logout")
async def logout(authorization: Optional[str] = Header(None)):
    if authorization and authorization.startswith("Bearer "):
        token = authorization.split(" ", 1)[1].strip()
        await db.user_sessions.delete_one({"session_token": token})
    return {"ok": True}


# ---------------------------------------------------------------------------
# User routes
# ---------------------------------------------------------------------------
@api_router.put("/users/me")
async def update_profile(body: ProfileUpdateIn, user: dict = Depends(get_current_user)):
    updates = {}
    if body.name is not None:
        updates["name"] = body.name
    if body.email is not None:
        updates["email"] = body.email
    if updates:
        await db.users.update_one({"user_id": user["user_id"]}, {"$set": updates})
    fresh = await db.users.find_one({"user_id": user["user_id"]}, {"_id": 0})
    return {"user": public_user(fresh)}


@api_router.get("/users/me/interests")
async def my_interests(user: dict = Depends(get_current_user)):
    interests = await db.interests.find({"user_id": user["user_id"]}, {"_id": 0}) \
        .sort("created_at", -1).to_list(200)
    out = []
    for it in interests:
        prop = await db.properties.find_one({"property_id": it["property_id"]}, {"_id": 0})
        if not prop:
            continue
        out.append({
            "interest_id": it["interest_id"],
            "status": it.get("status", "PENDING"),
            "created_at": iso(it.get("created_at")),
            "property": serialize_property(prop),
        })
    return {"interests": out}


# ---------------------------------------------------------------------------
# Property routes
# ---------------------------------------------------------------------------
def serialize_property(p: dict) -> dict:
    p = dict(p)
    p.pop("_id", None)
    p["created_at"] = iso(p.get("created_at"))
    p["updated_at"] = iso(p.get("updated_at"))
    return p


@api_router.get("/properties")
async def list_properties(
    q: Optional[str] = None,
    type: Optional[PropertyType] = None,
    city: Optional[str] = None,
    locality: Optional[str] = None,
    pincode: Optional[str] = None,
    min_price: Optional[float] = None,
    max_price: Optional[float] = None,
    bhk: Optional[int] = None,
    furnishing: Optional[Furnishing] = None,
    min_area: Optional[float] = None,
    status: Optional[PropertyStatus] = None,
    featured: Optional[bool] = None,
    limit: int = 100,
):
    query: dict = {"active": True}
    if status:
        query["status"] = status.value
    else:
        query["status"] = {"$ne": PropertyStatus.INACTIVE.value}
    if type:
        query["type"] = type.value
    if city:
        query["city"] = {"$regex": city, "$options": "i"}
    if locality:
        query["locality"] = {"$regex": locality, "$options": "i"}
    if pincode:
        query["pincode"] = pincode
    if bhk is not None:
        query["bhk"] = bhk
    if furnishing:
        query["furnishing"] = furnishing.value
    if featured is not None:
        query["featured"] = featured
    if min_price is not None or max_price is not None:
        price_q = {}
        if min_price is not None:
            price_q["$gte"] = min_price
        if max_price is not None:
            price_q["$lte"] = max_price
        query["price"] = price_q
    if min_area is not None:
        query["area"] = {"$gte": min_area}
    if q:
        query["$or"] = [
            {"title": {"$regex": q, "$options": "i"}},
            {"city": {"$regex": q, "$options": "i"}},
            {"locality": {"$regex": q, "$options": "i"}},
            {"pincode": {"$regex": q, "$options": "i"}},
            {"location": {"$regex": q, "$options": "i"}},
        ]
    props = await db.properties.find(query, {"_id": 0}).sort("created_at", -1).to_list(limit)
    return {"properties": [serialize_property(p) for p in props]}


@api_router.get("/properties/{property_id}")
async def get_property(property_id: str):
    prop = await db.properties.find_one({"property_id": property_id, "active": True}, {"_id": 0})
    if not prop:
        raise HTTPException(status_code=404, detail="Property not found or no longer available")
    return {"property": serialize_property(prop)}


@api_router.post("/properties")
async def create_property(body: PropertyIn, admin: dict = Depends(require_admin)):
    data = body.model_dump()
    data["type"] = body.type.value
    data["status"] = body.status.value
    if body.furnishing:
        data["furnishing"] = body.furnishing.value
    if not data.get("cover_image") and data.get("images"):
        data["cover_image"] = data["images"][0]
    if not data.get("owner_phone"):
        data["owner_phone"] = DEFAULT_WHATSAPP_NUMBER
    else:
        data["owner_phone"] = "".join(ch for ch in str(data["owner_phone"]) if ch.isdigit())
    data["property_id"] = f"prop_{uuid.uuid4().hex[:12]}"
    data["owner_id"] = admin["user_id"]
    data["active"] = True
    data["created_at"] = now_utc()
    data["updated_at"] = now_utc()
    await db.properties.insert_one(dict(data))
    return {"property": serialize_property(data)}


@api_router.put("/properties/{property_id}")
async def update_property(property_id: str, body: PropertyIn, admin: dict = Depends(require_admin)):
    existing = await db.properties.find_one({"property_id": property_id}, {"_id": 0})
    if not existing:
        raise HTTPException(status_code=404, detail="Property not found")
    data = body.model_dump()
    data["type"] = body.type.value
    data["status"] = body.status.value
    if body.furnishing:
        data["furnishing"] = body.furnishing.value
    if not data.get("cover_image") and data.get("images"):
        data["cover_image"] = data["images"][0]
    if not data.get("owner_phone"):
        data["owner_phone"] = existing.get("owner_phone") or DEFAULT_WHATSAPP_NUMBER
    else:
        data["owner_phone"] = "".join(ch for ch in str(data["owner_phone"]) if ch.isdigit())
    data["updated_at"] = now_utc()
    await db.properties.update_one({"property_id": property_id}, {"$set": data})
    fresh = await db.properties.find_one({"property_id": property_id}, {"_id": 0})
    return {"property": serialize_property(fresh)}


@api_router.patch("/properties/{property_id}/status")
async def change_status(property_id: str, body: StatusUpdateIn, admin: dict = Depends(require_admin)):
    res = await db.properties.update_one({"property_id": property_id},
                                         {"$set": {"status": body.status.value, "updated_at": now_utc()}})
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Property not found")
    fresh = await db.properties.find_one({"property_id": property_id}, {"_id": 0})
    return {"property": serialize_property(fresh)}


@api_router.delete("/properties/{property_id}")
async def delete_property(property_id: str, admin: dict = Depends(require_admin)):
    # Soft delete / deactivate
    res = await db.properties.update_one(
        {"property_id": property_id},
        {"$set": {"active": False, "status": PropertyStatus.INACTIVE.value, "updated_at": now_utc()}})
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Property not found")
    return {"ok": True}


@api_router.post("/properties/{property_id}/interest")
async def show_interest(property_id: str, user: dict = Depends(get_current_user)):
    prop = await db.properties.find_one({"property_id": property_id, "active": True}, {"_id": 0})
    if not prop:
        raise HTTPException(status_code=404, detail="Property no longer available")
    existing = await db.interests.find_one({"property_id": property_id, "user_id": user["user_id"]}, {"_id": 0})
    if existing:
        raise HTTPException(status_code=409, detail="You have already shown interest in this property")
    interest = {
        "interest_id": f"int_{uuid.uuid4().hex[:12]}",
        "user_id": user["user_id"],
        "property_id": property_id,
        "owner_id": prop.get("owner_id"),
        "status": "PENDING",
        "created_at": now_utc(),
    }
    await db.interests.insert_one(dict(interest))
    # Owner notification (decoupled — stored for later FCM delivery)
    await db.notifications.insert_one({
        "notification_id": f"ntf_{uuid.uuid4().hex[:12]}",
        "owner_id": prop.get("owner_id"),
        "user_id": user["user_id"],
        "property_id": property_id,
        "title": "New interest received",
        "message": f"Someone is interested in your property: {prop.get('title')}",
        "read": False,
        "created_at": now_utc(),
    })
    return {"ok": True, "message": "Interest sent successfully. The owner has been notified.",
            "interest_id": interest["interest_id"]}


# ---------------------------------------------------------------------------
# Admin routes
# ---------------------------------------------------------------------------
@api_router.get("/admin/stats")
async def admin_stats(admin: dict = Depends(require_admin)):
    total = await db.properties.count_documents({"active": True})
    available = await db.properties.count_documents({"active": True, "status": PropertyStatus.AVAILABLE.value})
    sold = await db.properties.count_documents({"active": True, "status": PropertyStatus.SOLD.value})
    rented = await db.properties.count_documents({"active": True, "status": PropertyStatus.RENTED.value})
    inactive = await db.properties.count_documents({"status": PropertyStatus.INACTIVE.value})
    total_users = await db.users.count_documents({"role": "user"})
    total_interests = await db.interests.count_documents({})
    return {
        "total_properties": total,
        "available": available,
        "sold": sold,
        "rented": rented,
        "inactive": inactive,
        "total_users": total_users,
        "total_interests": total_interests,
    }


@api_router.get("/admin/interests")
async def admin_interests(admin: dict = Depends(require_admin)):
    interests = await db.interests.find({}, {"_id": 0}).sort("created_at", -1).to_list(200)
    out = []
    for it in interests:
        u = await db.users.find_one({"user_id": it["user_id"]}, {"_id": 0})
        prop = await db.properties.find_one({"property_id": it["property_id"]}, {"_id": 0})
        out.append({
            "interest_id": it["interest_id"],
            "status": it.get("status", "PENDING"),
            "created_at": iso(it.get("created_at")),
            "user_name": (u or {}).get("name"),
            "user_email": (u or {}).get("email"),
            "user_phone": (u or {}).get("mobile"),
            "property_title": (prop or {}).get("title"),
            "property_id": it["property_id"],
        })
    return {"interests": out}


@api_router.get("/admin/properties")
async def admin_properties(admin: dict = Depends(require_admin)):
    props = await db.properties.find({}, {"_id": 0}).sort("created_at", -1).to_list(500)
    return {"properties": [serialize_property(p) for p in props]}


@api_router.get("/admin/notifications")
async def admin_notifications(admin: dict = Depends(require_admin)):
    notes = await db.notifications.find({"owner_id": admin["user_id"]}, {"_id": 0}) \
        .sort("created_at", -1).to_list(100)
    for n in notes:
        n["created_at"] = iso(n.get("created_at"))
    return {"notifications": notes}


# ---------------------------------------------------------------------------
# Config + image upload
# ---------------------------------------------------------------------------
@api_router.get("/config")
async def get_config():
    return {
        "whatsapp_number": DEFAULT_WHATSAPP_NUMBER,
        "property_types": [t.value for t in PropertyType],
        "property_status": [s.value for s in PropertyStatus],
        "furnishing_options": [f.value for f in Furnishing],
        "otp_dev_mode": not MSG91_CONFIGURED,
    }


@api_router.post("/upload")
async def upload_image(file: UploadFile = File(...), admin: dict = Depends(require_admin)):
    content = await file.read()
    if len(content) > 10 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Image too large (max 10MB)")
    ext = (file.filename or "img.jpg").split(".")[-1].lower()
    if ext not in ("jpg", "jpeg", "png", "webp", "heic"):
        ext = "jpg"
    path = f"{APP_NAME}/uploads/{admin['user_id']}/{uuid.uuid4().hex}.{ext}"
    try:
        await run_in_threadpool(_put_object, path, content, file.content_type or "image/jpeg")
    except requests.HTTPError as e:
        code = e.response.status_code if e.response is not None else 500
        if code == 402:
            raise HTTPException(status_code=402, detail="Storage limit reached")
        raise HTTPException(status_code=502, detail="Image upload failed")
    except Exception:
        raise HTTPException(status_code=502, detail="Image upload failed")
    await db.uploads.insert_one({"path": path, "owner_id": admin["user_id"], "created_at": now_utc()})
    return {"path": path, "url": f"/api/files/{path}"}


@api_router.get("/files/{path:path}")
async def serve_file(path: str):
    try:
        content, ctype = await run_in_threadpool(_get_object, path)
    except Exception:
        raise HTTPException(status_code=404, detail="File not found")
    return Response(content=content, media_type=ctype,
                    headers={"Cache-Control": "public, max-age=31536000"})


@api_router.get("/")
async def root():
    return {"message": "Ghar Point API", "status": "ok"}


# ---------------------------------------------------------------------------
# Startup: indexes + seed
# ---------------------------------------------------------------------------
SEED_PROPERTIES = [
    {
        "title": "2 BHK Flat in Gachibowli", "type": "FLAT", "price": 4500000,
        "description": "Spacious 2 BHK apartment with modern amenities, 24x7 security, gym and clubhouse. Close to IT hubs and metro.",
        "city": "Hyderabad", "locality": "Gachibowli", "location": "Gachibowli, Hyderabad",
        "address": "Aparna Cyber Life, Gachibowli", "pincode": "500032",
        "latitude": 17.4401, "longitude": 78.3489,
        "bhk": 2, "bedrooms": 2, "bathrooms": 2, "area": 1250, "furnishing": "SEMI_FURNISHED",
        "floor": 8, "total_floors": 14, "parking": True, "property_age": "2 years",
        "status": "AVAILABLE", "featured": True,
        "images": ["https://images.pexels.com/photos/29012619/pexels-photo-29012619.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
                   "https://images.pexels.com/photos/14998334/pexels-photo-14998334.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940"],
    },
    {
        "title": "Premium PG for Men near HITEC City", "type": "PG", "price": 9500,
        "description": "Fully furnished PG with AC rooms, WiFi, laundry, and home-cooked meals. Walking distance to HITEC City.",
        "city": "Hyderabad", "locality": "Madhapur", "location": "Madhapur, Hyderabad",
        "address": "Image Gardens Road, Madhapur", "pincode": "500081",
        "latitude": 17.4483, "longitude": 78.3915,
        "bhk": 1, "bedrooms": 1, "bathrooms": 1, "area": 180, "furnishing": "FURNISHED",
        "parking": False, "property_age": "New", "status": "AVAILABLE", "featured": True,
        "images": ["https://images.pexels.com/photos/1918291/pexels-photo-1918291.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940"],
    },
    {
        "title": "Residential Land Plot in Shankarpally", "type": "LAND", "price": 3200000,
        "description": "HMDA approved open plot in a gated community layout. Clear title, ready for construction.",
        "city": "Hyderabad", "locality": "Shankarpally", "location": "Shankarpally, Hyderabad",
        "address": "Survey No 45, Shankarpally", "pincode": "501203",
        "latitude": 17.4001, "longitude": 78.1489,
        "area": 2400, "status": "AVAILABLE", "featured": False, "parking": True,
        "images": ["https://images.pexels.com/photos/11201060/pexels-photo-11201060.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940"],
    },
    {
        "title": "Independent House with Land in Kompally", "type": "LAND_HOUSE", "price": 8500000,
        "description": "3 BHK independent house on 250 sq yards plot. Vaastu compliant with car parking and garden.",
        "city": "Hyderabad", "locality": "Kompally", "location": "Kompally, Hyderabad",
        "address": "Sai Nagar, Kompally", "pincode": "500014",
        "latitude": 17.5401, "longitude": 78.4889,
        "bhk": 3, "bedrooms": 3, "bathrooms": 3, "area": 2250, "furnishing": "UNFURNISHED",
        "floor": 2, "total_floors": 2, "parking": True, "property_age": "5 years",
        "status": "AVAILABLE", "featured": True,
        "images": ["https://images.pexels.com/photos/1396122/pexels-photo-1396122.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940"],
    },
    {
        "title": "3 BHK Luxury Flat in Kondapur", "type": "FLAT", "price": 6800000,
        "description": "Semi furnished 3 BHK with balcony views, modular kitchen, and premium fittings in a gated society.",
        "city": "Hyderabad", "locality": "Kondapur", "location": "Kondapur, Hyderabad",
        "address": "Botanical Garden Road, Kondapur", "pincode": "500084",
        "latitude": 17.4615, "longitude": 78.3676,
        "bhk": 3, "bedrooms": 3, "bathrooms": 3, "area": 1650, "furnishing": "SEMI_FURNISHED",
        "floor": 11, "total_floors": 20, "parking": True, "property_age": "1 year",
        "status": "AVAILABLE", "featured": False,
        "images": ["https://images.pexels.com/photos/1571460/pexels-photo-1571460.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940"],
    },
    {
        "title": "1 BHK Flat in Miyapur", "type": "FLAT", "price": 12000,
        "description": "Compact 1 BHK for rent near Miyapur metro. Ideal for small families and working professionals.",
        "city": "Hyderabad", "locality": "Miyapur", "location": "Miyapur, Hyderabad",
        "address": "Alwyn Colony, Miyapur", "pincode": "500049",
        "latitude": 17.4968, "longitude": 78.3574,
        "bhk": 1, "bedrooms": 1, "bathrooms": 1, "area": 620, "furnishing": "UNFURNISHED",
        "floor": 3, "total_floors": 5, "parking": True, "property_age": "8 years",
        "status": "RENTED", "featured": False,
        "images": ["https://images.pexels.com/photos/2724749/pexels-photo-2724749.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940"],
    },
]


@app.on_event("startup")
async def on_startup():
    try:
        await db.users.create_index("user_id", unique=True)
        await db.user_sessions.create_index("session_token", unique=True)
        await db.user_sessions.create_index("expires_at", expireAfterSeconds=0)
        await db.properties.create_index("property_id", unique=True)
        await db.interests.create_index([("property_id", 1), ("user_id", 1)], unique=True)
    except Exception as e:
        logger.warning("Index creation issue: %s", e)

    # Backfill: existing listings created before verification flag are treated as verified.
    await db.properties.update_many({"owner_verified": {"$exists": False}},
                                    {"$set": {"owner_verified": True}})

    admin = await db.users.find_one({"email": ADMIN_EMAIL})
    if not admin:
        admin = {
            "user_id": f"user_{uuid.uuid4().hex[:12]}",
            "name": "Ghar Point Admin", "email": ADMIN_EMAIL, "mobile": None,
            "picture": None, "login_method": "admin", "role": "admin", "created_at": now_utc(),
        }
        await db.users.insert_one(dict(admin))
    admin_id = admin["user_id"]

    if await db.properties.count_documents({}) == 0:
        for sp in SEED_PROPERTIES:
            doc = dict(sp)
            doc["property_id"] = f"prop_{uuid.uuid4().hex[:12]}"
            doc["owner_id"] = admin_id
            doc["owner_name"] = "Ghar Point"
            doc["owner_phone"] = DEFAULT_WHATSAPP_NUMBER
            doc["owner_verified"] = True
            doc["cover_image"] = doc["images"][0] if doc.get("images") else None
            doc["active"] = True
            doc["created_at"] = now_utc()
            doc["updated_at"] = now_utc()
            await db.properties.insert_one(doc)
        logger.info("Seeded %d properties", len(SEED_PROPERTIES))


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()


app.include_router(api_router)
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)
