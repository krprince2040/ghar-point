"""Ghar Point backend regression tests (pytest).

Covers:
- Config, properties (list/get/filter), auth (admin/OTP dev), users, interests, admin routes.
"""
import os
import time
import uuid
import requests
import pytest

BASE_URL = os.environ["EXPO_PUBLIC_BACKEND_URL"].rstrip("/") + "/api"

ADMIN_EMAIL = "admin@gharpoint.com"
ADMIN_PASSWORD = "Admin@12345"


# ---------- Fixtures ----------
@pytest.fixture(scope="session")
def api():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


@pytest.fixture(scope="session")
def admin_token(api):
    r = api.post(f"{BASE_URL}/auth/admin-login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
    assert r.status_code == 200, r.text
    data = r.json()
    assert "session_token" in data and data["user"]["role"] == "admin"
    return data["session_token"]


@pytest.fixture(scope="session")
def user_token(api):
    mobile = f"9{int(time.time()) % 1000000000:09d}"
    r = api.post(f"{BASE_URL}/auth/request-otp", json={"mobile": mobile})
    assert r.status_code == 200, r.text
    body = r.json()
    assert body.get("dev_mode") is True
    otp = body["dev_otp"]
    r2 = api.post(f"{BASE_URL}/auth/verify-otp", json={"mobile": mobile, "otp": otp})
    assert r2.status_code == 200, r2.text
    d = r2.json()
    assert d["user"]["role"] == "user"
    return d["session_token"]


def auth_h(tok):
    return {"Authorization": f"Bearer {tok}"}


# ---------- Config ----------
class TestConfig:
    def test_config(self, api):
        r = api.get(f"{BASE_URL}/config")
        assert r.status_code == 200
        j = r.json()
        assert j["whatsapp_number"]
        assert set(j["property_types"]) == {"PG", "FLAT", "LAND", "LAND_HOUSE"}
        assert set(j["property_status"]) == {"AVAILABLE", "SOLD", "RENTED", "INACTIVE"}
        assert j["otp_dev_mode"] is True


# ---------- Properties (public) ----------
class TestPropertiesPublic:
    def test_list_default_excludes_inactive(self, api):
        r = api.get(f"{BASE_URL}/properties")
        assert r.status_code == 200
        props = r.json()["properties"]
        assert len(props) >= 1
        for p in props:
            assert p["status"] != "INACTIVE"
            assert p.get("active", True) is True

    def test_filter_by_type(self, api):
        r = api.get(f"{BASE_URL}/properties", params={"type": "FLAT"})
        assert r.status_code == 200
        for p in r.json()["properties"]:
            assert p["type"] == "FLAT"

    def test_filter_by_city_q_and_price(self, api):
        r = api.get(f"{BASE_URL}/properties", params={"city": "Hyderabad"})
        assert r.status_code == 200
        assert len(r.json()["properties"]) >= 1
        r2 = api.get(f"{BASE_URL}/properties", params={"q": "Gachibowli"})
        assert r2.status_code == 200
        assert any("Gachibowli" in (p.get("locality") or p.get("location") or "")
                   for p in r2.json()["properties"])
        r3 = api.get(f"{BASE_URL}/properties", params={"min_price": 1000000, "max_price": 5000000})
        assert r3.status_code == 200
        for p in r3.json()["properties"]:
            assert 1000000 <= p["price"] <= 5000000

    def test_filter_bhk_and_status(self, api):
        r = api.get(f"{BASE_URL}/properties", params={"bhk": 2})
        assert r.status_code == 200
        for p in r.json()["properties"]:
            assert p.get("bhk") == 2
        r2 = api.get(f"{BASE_URL}/properties", params={"status": "RENTED"})
        assert r2.status_code == 200
        for p in r2.json()["properties"]:
            assert p["status"] == "RENTED"

    def test_get_by_id_and_404(self, api):
        listing = api.get(f"{BASE_URL}/properties").json()["properties"]
        pid = listing[0]["property_id"]
        r = api.get(f"{BASE_URL}/properties/{pid}")
        assert r.status_code == 200
        assert r.json()["property"]["property_id"] == pid
        r2 = api.get(f"{BASE_URL}/properties/nope_bad_id")
        assert r2.status_code == 404


# ---------- Auth ----------
class TestAuth:
    def test_admin_login_wrong_password(self, api):
        r = api.post(f"{BASE_URL}/auth/admin-login", json={"email": ADMIN_EMAIL, "password": "wrong"})
        assert r.status_code == 401

    def test_request_otp_invalid_mobile(self, api):
        r = api.post(f"{BASE_URL}/auth/request-otp", json={"mobile": "abc"})
        assert r.status_code == 422

    def test_verify_otp_wrong(self, api):
        mobile = f"9{int(time.time()) % 1000000000:09d}"
        r = api.post(f"{BASE_URL}/auth/request-otp", json={"mobile": mobile})
        assert r.status_code == 200
        # Wrong OTP
        r2 = api.post(f"{BASE_URL}/auth/verify-otp", json={"mobile": mobile, "otp": "000001"})
        assert r2.status_code == 401

    def test_me_requires_token(self, api):
        assert api.get(f"{BASE_URL}/auth/me").status_code == 401
        assert api.get(f"{BASE_URL}/auth/me", headers={"Authorization": "Bearer bogus"}).status_code == 401

    def test_me_with_user_token(self, api, user_token):
        r = api.get(f"{BASE_URL}/auth/me", headers=auth_h(user_token))
        assert r.status_code == 200
        assert r.json()["user"]["role"] == "user"


# ---------- Admin property CRUD ----------
class TestAdminPropertyCRUD:
    def _payload(self, title="TEST_PROP"):
        return {
            "title": title, "type": "FLAT", "description": "test",
            "price": 3500000, "city": "Hyderabad", "locality": "TestLoc",
            "pincode": "500001", "bhk": 2, "area": 1000,
            "status": "AVAILABLE", "featured": False,
            "images": ["https://example.com/x.jpg"],
        }

    def test_create_requires_admin(self, api, user_token):
        r = api.post(f"{BASE_URL}/properties", json=self._payload(), headers=auth_h(user_token))
        assert r.status_code == 403
        r2 = api.post(f"{BASE_URL}/properties", json=self._payload())
        assert r2.status_code == 401

    def test_full_crud_flow(self, api, admin_token):
        # Create
        p = self._payload(title=f"TEST_PROP_{uuid.uuid4().hex[:6]}")
        r = api.post(f"{BASE_URL}/properties", json=p, headers=auth_h(admin_token))
        assert r.status_code == 200, r.text
        prop = r.json()["property"]
        pid = prop["property_id"]
        assert prop["title"] == p["title"]
        assert prop["cover_image"] == p["images"][0]

        # Verify GET persistence
        r_get = api.get(f"{BASE_URL}/properties/{pid}")
        assert r_get.status_code == 200
        assert r_get.json()["property"]["title"] == p["title"]

        # Update
        p2 = dict(p, title=p["title"] + "_upd", price=4000000)
        r_upd = api.put(f"{BASE_URL}/properties/{pid}", json=p2, headers=auth_h(admin_token))
        assert r_upd.status_code == 200
        assert r_upd.json()["property"]["price"] == 4000000
        assert r_upd.json()["property"]["title"].endswith("_upd")

        # Patch status
        r_st = api.patch(f"{BASE_URL}/properties/{pid}/status", json={"status": "SOLD"}, headers=auth_h(admin_token))
        assert r_st.status_code == 200
        assert r_st.json()["property"]["status"] == "SOLD"

        # Delete (soft)
        r_del = api.delete(f"{BASE_URL}/properties/{pid}", headers=auth_h(admin_token))
        assert r_del.status_code == 200
        # Public GET should 404 (active=False)
        r_after = api.get(f"{BASE_URL}/properties/{pid}")
        assert r_after.status_code == 404

    def test_patch_status_404(self, api, admin_token):
        r = api.patch(f"{BASE_URL}/properties/nope/status", json={"status": "SOLD"}, headers=auth_h(admin_token))
        assert r.status_code == 404


# ---------- Interests ----------
class TestInterests:
    def test_interest_flow_and_duplicate(self, api, admin_token, user_token):
        # Create a property as admin
        payload = {
            "title": f"TEST_INT_{uuid.uuid4().hex[:6]}", "type": "PG",
            "description": "d", "price": 8000, "city": "Hyderabad",
            "locality": "Loc", "pincode": "500001", "status": "AVAILABLE",
            "images": ["https://example.com/x.jpg"],
        }
        pid = api.post(f"{BASE_URL}/properties", json=payload, headers=auth_h(admin_token)).json()["property"]["property_id"]

        # Guest not allowed
        r0 = api.post(f"{BASE_URL}/properties/{pid}/interest")
        assert r0.status_code == 401

        # User first time succeeds
        r1 = api.post(f"{BASE_URL}/properties/{pid}/interest", headers=auth_h(user_token))
        assert r1.status_code == 200
        assert "interest_id" in r1.json()

        # Duplicate = 409
        r2 = api.post(f"{BASE_URL}/properties/{pid}/interest", headers=auth_h(user_token))
        assert r2.status_code == 409

        # /users/me/interests contains it
        r3 = api.get(f"{BASE_URL}/users/me/interests", headers=auth_h(user_token))
        assert r3.status_code == 200
        ints = r3.json()["interests"]
        assert any(i["property"]["property_id"] == pid for i in ints)

        # Cleanup
        api.delete(f"{BASE_URL}/properties/{pid}", headers=auth_h(admin_token))


# ---------- Admin routes ----------
class TestAdminRoutes:
    def test_admin_stats_requires_admin(self, api, user_token):
        assert api.get(f"{BASE_URL}/admin/stats").status_code == 401
        assert api.get(f"{BASE_URL}/admin/stats", headers=auth_h(user_token)).status_code == 403

    def test_admin_stats_and_lists(self, api, admin_token):
        r = api.get(f"{BASE_URL}/admin/stats", headers=auth_h(admin_token))
        assert r.status_code == 200
        j = r.json()
        for k in ("total_properties", "available", "sold", "rented", "inactive",
                  "total_users", "total_interests"):
            assert k in j

        r2 = api.get(f"{BASE_URL}/admin/interests", headers=auth_h(admin_token))
        assert r2.status_code == 200
        assert "interests" in r2.json()

        r3 = api.get(f"{BASE_URL}/admin/properties", headers=auth_h(admin_token))
        assert r3.status_code == 200
        assert "properties" in r3.json()
        # Admin listing includes INACTIVE (unfiltered) — not asserted strictly
