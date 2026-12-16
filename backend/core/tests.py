from datetime import date
from decimal import Decimal

from django.contrib.auth import get_user_model
from rest_framework.test import APITestCase

from .models import CropRecord, Farmer, FinanceEntry, Land, WeatherRecord


User = get_user_model()


class CropRecordValidationTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username="asha@example.com",
            email="asha@example.com",
            password="GreenFarm@2026",
        )
        self.farmer = Farmer.objects.create(user=self.user, full_name="Asha Patel", village="Vansda")
        self.other_farmer = Farmer.objects.create(full_name="Ravi Patel", village="Vansda")
        self.land = Land.objects.create(farmer=self.other_farmer, name="North Field", area_acres=2)
        self.own_land = Land.objects.create(farmer=self.farmer, name="South Field", area_acres=3)
        self.client.force_authenticate(user=self.user)

    def test_rejects_land_owned_by_another_farmer(self):
        response = self.client.post("/api/crops/", {
            "farmer": self.farmer.id,
            "land": self.land.id,
            "crop_name": "Rice",
        })

        self.assertEqual(response.status_code, 400)
        self.assertIn("land", response.data)

    def test_rejects_harvest_date_before_sowing_date(self):
        response = self.client.post("/api/crops/", {
            "farmer": self.farmer.id,
            "land": self.own_land.id,
            "crop_name": "Rice",
            "sowing_date": date(2026, 6, 10).isoformat(),
            "expected_harvest_date": date(2026, 5, 10).isoformat(),
        })

        self.assertEqual(response.status_code, 400)
        self.assertIn("expected_harvest_date", response.data)


class WeatherRecordApiTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username="admin@example.com",
            email="admin@example.com",
            password="GreenFarm@2026",
            is_staff=True,
        )
        self.client.force_authenticate(user=self.user)

    def test_creates_weather_observation(self):
        response = self.client.post("/api/weather-records/", {
            "location": "Navsari",
            "district": "Navsari",
            "recorded_on": "2026-12-15",
            "temperature_c": "28.50",
            "humidity_percent": "72.00",
            "rainfall_mm": "1.25",
            "source": "Manual",
        })

        self.assertEqual(response.status_code, 201)
        self.assertEqual(WeatherRecord.objects.count(), 1)

    def test_rejects_humidity_above_100_percent(self):
        response = self.client.post("/api/weather-records/", {
            "location": "Navsari",
            "recorded_on": "2026-12-15",
            "temperature_c": "28",
            "humidity_percent": "101",
            "rainfall_mm": "0",
        })

        self.assertEqual(response.status_code, 400)
        self.assertIn("humidity_percent", response.data)


class FinanceEntryApiTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username="asha@example.com",
            email="asha@example.com",
            password="GreenFarm@2026",
        )
        self.farmer = Farmer.objects.create(user=self.user, full_name="Asha Patel", village="Vansda")
        self.other_farmer = Farmer.objects.create(full_name="Ravi Patel", village="Vansda")
        self.land = Land.objects.create(farmer=self.farmer, name="North Field", area_acres=2)
        self.other_land = Land.objects.create(farmer=self.other_farmer, name="South Field", area_acres=3)
        self.crop = CropRecord.objects.create(farmer=self.farmer, land=self.land, crop_name="Rice")
        self.client.force_authenticate(user=self.user)

    def test_create_crop_linked_entry_sets_its_land(self):
        response = self.client.post("/api/finance/", {
            "farmer": self.farmer.id,
            "crop": self.crop.id,
            "entry_type": "expense",
            "category": "Seed",
            "amount": "250.00",
            "entry_date": "2026-06-01",
        })

        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["land"], self.land.id)
        self.assertEqual(response.data["crop"], self.crop.id)

    def test_rejects_land_or_crop_from_another_farmer(self):
        response = self.client.post("/api/finance/", {
            "farmer": self.farmer.id,
            "land": self.other_land.id,
            "crop": self.crop.id,
            "entry_type": "expense",
            "category": "Seed",
            "amount": "250.00",
            "entry_date": "2026-06-01",
        })

        self.assertEqual(response.status_code, 400)
        self.assertIn("land", response.data)

    def test_crop_summary_calculates_profit_and_roi_excluding_land_only_expenses(self):
        FinanceEntry.objects.create(
            farmer=self.farmer, land=self.land, crop=self.crop,
            entry_type="income", category="Harvest sale", amount="1000.00",
            entry_date="2026-12-01",
        )
        FinanceEntry.objects.create(
            farmer=self.farmer, land=self.land, crop=self.crop,
            entry_type="expense", category="Seed", amount="200.00",
            entry_date="2026-06-01",
        )
        FinanceEntry.objects.create(
            farmer=self.farmer, land=self.land,
            entry_type="expense", category="Land maintenance", amount="50.00",
            entry_date="2026-06-01",
        )

        response = self.client.get("/api/finance/crop-summary/")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data), 1)
        summary = response.data[0]
        self.assertEqual(summary["income"], "1000.00")
        self.assertEqual(summary["expenses"], "200.00")
        self.assertEqual(summary["profit_loss"], "800.00")
        self.assertEqual(summary["roi_percent"], "400.00")


class CropRecommendationApiTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username="asha@example.com",
            email="asha@example.com",
            password="GreenFarm@2026",
        )
        Farmer.objects.create(user=self.user, full_name="Asha Patel", village="Vansda")
        self.client.force_authenticate(user=self.user)

    def test_recommends_with_land_and_weather_values_without_unused_npk(self):
        response = self.client.post("/api/recommend-crop/", {
            "temperature": 25,
            "humidity": 80,
            "ph": 6.5,
            "rainfall": 200,
        })

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["recommended_crop"], "Rice")

    def test_requires_soil_ph_and_weather_values(self):
        response = self.client.post("/api/recommend-crop/", {
            "temperature": 25,
            "humidity": 80,
        })

        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.data["fields"], ["ph", "rainfall"])


class FarmerAuthenticationTests(APITestCase):
    registration = {
        "full_name": "Asha Patel",
        "email": "asha@example.com",
        "password": "GreenFarm@2026",
        "phone": "1234567890",
        "village": "Vansda",
    }

    def test_registration_creates_farmer_profile_and_auth_token(self):
        response = self.client.post("/api/auth/register/", self.registration, format="json")

        self.assertEqual(response.status_code, 201)
        self.assertIn("token", response.data)
        farmer = Farmer.objects.get(user__email="asha@example.com")
        self.assertEqual(farmer.full_name, "Asha Patel")
        self.assertNotEqual(farmer.user.password, self.registration["password"])
        self.assertNotIn("user", response.data["farmer"])

    def test_password_must_be_more_than_four_characters(self):
        short_password = {**self.registration, "password": "Ab1!"}
        minimum_password = {**self.registration, "password": "Qz7!x"}

        rejected = self.client.post("/api/auth/register/", short_password, format="json")
        accepted = self.client.post("/api/auth/register/", minimum_password, format="json")

        self.assertEqual(rejected.status_code, 400)
        self.assertEqual(accepted.status_code, 201)

    def test_login_and_logout(self):
        register_response = self.client.post("/api/auth/register/", self.registration, format="json")
        response = self.client.post("/api/auth/login/", {
            "email": self.registration["email"],
            "password": self.registration["password"],
        }, format="json")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["token"], register_response.data["token"])
        self.client.credentials(HTTP_AUTHORIZATION=f'Token {response.data["token"]}')
        self.assertEqual(self.client.get("/api/auth/me/").status_code, 200)

        self.assertEqual(self.client.post("/api/auth/logout/").status_code, 204)
        self.assertEqual(self.client.get("/api/auth/me/").status_code, 401)

    def test_staff_admin_can_sign_into_dashboard_without_farmer_profile(self):
        admin = User.objects.create_superuser(
            username="admin",
            email="admin@example.com",
            password="AdminFarm@2026",
        )

        response = self.client.post("/api/auth/login/", {
            "email": admin.email,
            "password": "AdminFarm@2026",
        }, format="json")

        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.data["is_staff"])
        self.assertEqual(response.data["farmer"]["full_name"], "admin")
        self.client.credentials(HTTP_AUTHORIZATION=f'Token {response.data["token"]}')
        self.assertEqual(self.client.get("/api/auth/me/").status_code, 200)
        self.assertEqual(self.client.get("/api/dashboard/").status_code, 200)

    def test_rejects_duplicate_email_and_unauthenticated_data_access(self):
        self.client.post("/api/auth/register/", self.registration, format="json")
        duplicate = self.client.post("/api/auth/register/", self.registration, format="json")

        self.assertEqual(duplicate.status_code, 400)
        self.assertEqual(self.client.get("/api/finance/").status_code, 401)

    def test_farm_data_is_scoped_to_the_signed_in_farmer(self):
        response = self.client.post("/api/auth/register/", self.registration, format="json")
        own_farmer = Farmer.objects.get(user__email=self.registration["email"])
        another_user = User.objects.create_user(
            username="ravi@example.com",
            email="ravi@example.com",
            password="GreenFarm@2026",
        )
        other_farmer = Farmer.objects.create(user=another_user, full_name="Ravi Patel", village="Vansda")
        own_land = Land.objects.create(farmer=own_farmer, name="Asha field", area_acres=1)
        other_land = Land.objects.create(farmer=other_farmer, name="Ravi field", area_acres=2)
        own_crop = CropRecord.objects.create(farmer=own_farmer, land=own_land, crop_name="Rice")
        other_crop = CropRecord.objects.create(farmer=other_farmer, land=other_land, crop_name="Wheat")
        FinanceEntry.objects.create(
            farmer=own_farmer, land=own_land, crop=own_crop,
            entry_type="income", category="Sale", amount="100.00", entry_date="2026-12-01",
        )
        FinanceEntry.objects.create(
            farmer=other_farmer, land=other_land, crop=other_crop,
            entry_type="income", category="Sale", amount="999.00", entry_date="2026-12-01",
        )
        self.client.credentials(HTTP_AUTHORIZATION=f'Token {response.data["token"]}')

        farmers = self.client.get("/api/farmers/")
        lands = self.client.get("/api/lands/")
        crops = self.client.get("/api/crops/")
        finance = self.client.get("/api/finance/")
        crop_summary = self.client.get("/api/finance/crop-summary/")
        dashboard = self.client.get("/api/dashboard/")

        self.assertEqual([farmer["id"] for farmer in farmers.data], [own_farmer.id])
        self.assertEqual([land["name"] for land in lands.data], ["Asha field"])
        self.assertEqual([crop["crop_name"] for crop in crops.data], ["Rice"])
        self.assertEqual([entry["amount"] for entry in finance.data], ["100.00"])
        self.assertEqual([summary["crop_name"] for summary in crop_summary.data], ["Rice"])
        self.assertEqual(dashboard.data["farmers"], 1)
        self.assertEqual(dashboard.data["lands"], 1)
        self.assertEqual(Decimal(dashboard.data["total_income"]), Decimal("100.00"))

    def test_farmer_cannot_modify_shared_weather_data(self):
        registration = self.client.post("/api/auth/register/", self.registration, format="json")
        self.client.credentials(HTTP_AUTHORIZATION=f'Token {registration.data["token"]}')

        response = self.client.post("/api/weather-records/", {
            "location": "Vansda",
            "district": "Navsari",
            "recorded_on": "2026-12-15",
            "temperature_c": "28",
            "humidity_percent": "72",
            "rainfall_mm": "1",
        })

        self.assertEqual(response.status_code, 403)
