from datetime import date, timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from rest_framework.test import APITestCase
from django.core.files.uploadedfile import SimpleUploadedFile
from django.utils import timezone
from PIL import Image
from io import BytesIO

from .models import CropRecord, Farmer, FinanceEntry, FarmingActivity, Land, Notification, WeatherRecord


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

    def test_dashboard_returns_scoped_farm_analytics(self):
        crop = CropRecord.objects.create(
            farmer=self.farmer,
            land=self.own_land,
            crop_name="Rice",
            status="growing",
        )
        FinanceEntry.objects.create(
            farmer=self.farmer,
            land=self.own_land,
            crop=crop,
            entry_type="income",
            category="Harvest sale",
            amount="1000.00",
            entry_date=date(2026, 12, 1),
        )
        FinanceEntry.objects.create(
            farmer=self.farmer,
            land=self.own_land,
            crop=crop,
            entry_type="expense",
            category="Seed",
            amount="200.00",
            entry_date=date(2026, 6, 1),
        )
        WeatherRecord.objects.create(
            location="Vansda",
            district="Navsari",
            recorded_on=date(2026, 12, 15),
            temperature_c="28.50",
            humidity_percent="72.00",
            rainfall_mm="1.25",
        )
        WeatherRecord.objects.create(
            location="Surat",
            district="Surat",
            recorded_on=date(2026, 12, 16),
            temperature_c="30.00",
            humidity_percent="65.00",
            rainfall_mm="0.00",
        )

        response = self.client.get("/api/dashboard/")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(Decimal(response.data["total_income"]), Decimal("1000.00"))
        self.assertEqual(Decimal(response.data["total_expenses"]), Decimal("200.00"))
        self.assertEqual(Decimal(response.data["net_balance"]), Decimal("800.00"))
        self.assertEqual(Decimal(response.data["total_land_area_acres"]), Decimal("3.00"))
        self.assertEqual(response.data["land_area_by_plot"][0]["land"], "South Field")
        self.assertEqual(response.data["crop_status"], [{"status": "growing", "count": 1}])
        self.assertEqual(
            [record["location"] for record in response.data["recent_weather"]],
            ["Vansda"],
        )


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


class CropYieldPredictionApiTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username="asha@example.com",
            email="asha@example.com",
            password="GreenFarm@2026",
        )
        Farmer.objects.create(user=self.user, full_name="Asha Patel", village="Vansda")
        self.client.force_authenticate(user=self.user)

    def test_predicts_yield_and_total_production(self):
        response = self.client.post("/api/predict-yield/", {
            "crop": "Rice",
            "area_acres": 2,
            "ph": 6.5,
            "temperature": 27,
            "rainfall": 1500,
            "humidity": 75,
        }, format="json")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["yield_quintals_per_acre"], 12)
        self.assertEqual(response.data["expected_production_quintals"], 24)
        self.assertTrue(response.data["analysis"])
        self.assertEqual(response.data["method"], "rule_based_demo")

    def test_rejects_invalid_area_and_weather_values(self):
        response = self.client.post("/api/predict-yield/", {
            "crop": "Rice",
            "area_acres": 0,
            "ph": 15,
            "temperature": 27,
            "rainfall": 1500,
            "humidity": 101,
        }, format="json")

        self.assertEqual(response.status_code, 400)
        self.assertIn("area_acres", response.data)
        self.assertIn("ph", response.data)
        self.assertIn("humidity", response.data)

    def test_out_of_range_conditions_reduce_estimated_yield(self):
        response = self.client.post("/api/predict-yield/", {
            "crop": "Rice",
            "area_acres": 2,
            "ph": 4,
            "temperature": 40,
            "rainfall": 300,
            "humidity": 30,
        }, format="json")

        self.assertEqual(response.status_code, 200)
        self.assertLess(response.data["yield_quintals_per_acre"], 12)
        self.assertIn("outside the reference range", response.data["analysis"])


class FertilizerRecommendationApiTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username="asha@example.com",
            email="asha@example.com",
            password="GreenFarm@2026",
        )
        self.farmer = Farmer.objects.create(
            user=self.user, full_name="Asha Patel", village="Vansda"
        )
        self.land = Land.objects.create(
            farmer=self.farmer, name="North Field", area_acres=2, soil_ph="6.5"
        )
        self.crop = CropRecord.objects.create(
            farmer=self.farmer, land=self.land, crop_name="Rice"
        )
        self.client.force_authenticate(user=self.user)

    def test_recommends_from_registered_land_crop_and_low_npk_values(self):
        response = self.client.post("/api/recommend-fertilizer/", {
            "land": self.land.id,
            "crop": self.crop.id,
            "ph": 6.5,
            "nitrogen": 20,
            "phosphorus": 10,
            "potassium": 5,
        }, format="json")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["land"], self.land.name)
        self.assertEqual(response.data["crop"], self.crop.crop_name)
        self.assertEqual(
            [item["status"] for item in response.data["nutrient_status"]],
            ["below demo benchmark"] * 3,
        )
        self.assertEqual(len(response.data["recommendations"]), 3)

    def test_npk_values_are_optional_but_missing_nutrients_are_flagged(self):
        response = self.client.post("/api/recommend-fertilizer/", {
            "land": self.land.id,
            "crop": self.crop.id,
            "ph": 6.5,
        }, format="json")

        self.assertEqual(response.status_code, 200)
        self.assertTrue(all(
            item["status"] == "not provided"
            for item in response.data["nutrient_status"]
        ))
        self.assertIn("incomplete", response.data["recommendations"][0].lower())
        self.assertTrue(any("soil test" in item.lower() for item in response.data["recommendations"]))

    def test_rejects_crop_not_recorded_on_selected_land(self):
        other_land = Land.objects.create(
            farmer=self.farmer, name="South Field", area_acres=1
        )
        other_crop = CropRecord.objects.create(
            farmer=self.farmer, land=other_land, crop_name="Wheat"
        )

        response = self.client.post("/api/recommend-fertilizer/", {
            "land": self.land.id,
            "crop": other_crop.id,
            "ph": 6.5,
        }, format="json")

        self.assertEqual(response.status_code, 400)
        self.assertIn("crop", response.data)


class FarmingActivityApiTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username="asha@example.com",
            email="asha@example.com",
            password="GreenFarm@2026",
        )
        self.farmer = Farmer.objects.create(
            user=self.user, full_name="Asha Patel", village="Vansda"
        )
        self.land = Land.objects.create(
            farmer=self.farmer, name="North Field", area_acres=2
        )
        self.crop = CropRecord.objects.create(
            farmer=self.farmer, land=self.land, crop_name="Rice"
        )
        self.other_land = Land.objects.create(
            farmer=self.farmer, name="South Field", area_acres=1
        )
        self.other_crop = CropRecord.objects.create(
            farmer=self.farmer, land=self.other_land, crop_name="Wheat"
        )
        self.client.force_authenticate(user=self.user)

    def test_create_list_update_complete_and_delete_activity(self):
        response = self.client.post("/api/activities/", {
            "land": self.land.id,
            "crop": self.crop.id,
            "name": "Irrigate field",
            "scheduled_date": "2026-12-22",
            "scheduled_time": "06:30",
            "description": "Check soil moisture first.",
        }, format="json")

        self.assertEqual(response.status_code, 201)
        activity_id = response.data["id"]
        self.assertEqual(response.data["farmer"], self.farmer.id)
        self.assertEqual(response.data["land_name"], self.land.name)
        self.assertEqual(self.client.get("/api/activities/").data[0]["id"], activity_id)

        updated = self.client.patch(
            f"/api/activities/{activity_id}/",
            {"name": "Morning irrigation", "completed": True},
            format="json",
        )
        self.assertEqual(updated.status_code, 200)
        self.assertEqual(updated.data["name"], "Morning irrigation")
        self.assertTrue(updated.data["completed"])

        deleted = self.client.delete(f"/api/activities/{activity_id}/")
        self.assertEqual(deleted.status_code, 204)
        self.assertEqual(self.client.get("/api/activities/").data, [])

    def test_rejects_crop_from_a_different_land(self):
        response = self.client.post("/api/activities/", {
            "land": self.land.id,
            "crop": self.other_crop.id,
            "name": "Irrigate field",
            "scheduled_date": "2026-12-22",
            "scheduled_time": "06:30",
        }, format="json")

        self.assertEqual(response.status_code, 400)
        self.assertIn("crop", response.data)
        self.assertEqual(FarmingActivity.objects.count(), 0)

    def test_farmer_cannot_schedule_on_another_farmers_land(self):
        other_farmer = Farmer.objects.create(
            full_name="Ravi Patel", village="Vansda"
        )
        other_land = Land.objects.create(
            farmer=other_farmer, name="West Field", area_acres=1
        )
        other_crop = CropRecord.objects.create(
            farmer=other_farmer, land=other_land, crop_name="Maize"
        )

        response = self.client.post("/api/activities/", {
            "land": other_land.id,
            "crop": other_crop.id,
            "name": "Plant crop",
            "scheduled_date": "2026-12-22",
            "scheduled_time": "08:00",
        }, format="json")

        self.assertEqual(response.status_code, 400)
        self.assertIn("farmer", response.data)
        self.assertEqual(FarmingActivity.objects.count(), 0)


class NotificationApiTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username="asha@example.com",
            email="asha@example.com",
            password="GreenFarm@2026",
        )
        self.farmer = Farmer.objects.create(
            user=self.user, full_name="Asha Patel", village="Vansda", district="Navsari"
        )
        self.land = Land.objects.create(
            farmer=self.farmer, name="North Field", area_acres=2
        )
        self.crop = CropRecord.objects.create(
            farmer=self.farmer, land=self.land, crop_name="Rice"
        )
        self.client.force_authenticate(user=self.user)

    def test_generates_upcoming_activity_and_weather_notifications_once(self):
        today = timezone.localdate()
        FarmingActivity.objects.create(
            farmer=self.farmer,
            land=self.land,
            crop=self.crop,
            name="Irrigate field",
            scheduled_date=today + timedelta(days=1),
            scheduled_time="06:30",
        )
        WeatherRecord.objects.create(
            location="Vansda",
            district="Navsari",
            recorded_on=today,
            temperature_c=41,
            humidity_percent=75,
            rainfall_mm=60,
        )

        first_response = self.client.get("/api/notifications/")
        second_response = self.client.get("/api/notifications/")

        self.assertEqual(first_response.status_code, 200)
        self.assertEqual(len(first_response.data), 3)
        self.assertEqual(len(second_response.data), 3)
        self.assertEqual(Notification.objects.count(), 3)
        categories = {notification["category"] for notification in first_response.data}
        self.assertEqual(categories, {"activity", "weather"})

        activity_notice = next(
            notification for notification in first_response.data
            if notification["category"] == "activity"
        )
        read_response = self.client.post(
            f'/api/notifications/{activity_notice["id"]}/mark-read/'
        )
        self.assertEqual(read_response.status_code, 200)
        self.assertTrue(read_response.data["is_read"])

    def test_farmer_only_sees_their_own_notifications(self):
        other_farmer = Farmer.objects.create(
            full_name="Ravi Patel", village="Vansda"
        )
        Notification.objects.create(
            farmer=other_farmer,
            category="activity",
            title="Private reminder",
            message="Another farmer's activity.",
            source_key="activity:123:today",
        )

        response = self.client.get("/api/notifications/")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data, [])


class DiseaseDetectionApiTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username="asha@example.com",
            email="asha@example.com",
            password="GreenFarm@2026",
        )
        Farmer.objects.create(user=self.user, full_name="Asha Patel", village="Vansda")
        self.client.force_authenticate(user=self.user)

    def leaf_upload(self, color=(30, 160, 40), spot=None):
        image = Image.new("RGB", (100, 100), color)
        if spot:
            from PIL import ImageDraw
            ImageDraw.Draw(image).ellipse((20, 20, 80, 80), fill=spot)
        buffer = BytesIO()
        image.save(buffer, format="JPEG")
        return SimpleUploadedFile("leaf.jpg", buffer.getvalue(), content_type="image/jpeg")

    def test_requires_crop_and_image(self):
        response = self.client.post("/api/detect-disease/", {}, format="multipart")

        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.data["fields"], ["crop"])

    def test_rejects_non_image_upload(self):
        response = self.client.post("/api/detect-disease/", {
            "crop": "Tomato",
            "image": SimpleUploadedFile("leaf.txt", b"not an image", content_type="text/plain"),
        }, format="multipart")

        self.assertEqual(response.status_code, 400)
        self.assertIn("image", response.data["error"].lower())

    def test_classifies_brown_spots_and_yellowing_as_different_visual_patterns(self):
        brown = self.client.post("/api/detect-disease/", {
            "crop": "Tomato",
            "image": self.leaf_upload(spot=(160, 65, 35)),
        }, format="multipart")
        yellow = self.client.post("/api/detect-disease/", {
            "crop": "Tomato",
            "image": self.leaf_upload(color=(220, 210, 40)),
        }, format="multipart")

        self.assertEqual(brown.status_code, 200)
        self.assertEqual(yellow.status_code, 200)
        self.assertEqual(brown.data["predicted_disease"], "Possible brown leaf spots")
        self.assertEqual(yellow.data["predicted_disease"], "Leaf yellowing detected")
        self.assertNotEqual(brown.data["predicted_disease"], yellow.data["predicted_disease"])

    def test_analyzes_leaf_image_and_returns_treatment(self):
        response = self.client.post("/api/detect-disease/", {
            "crop": "Tomato",
            "image": self.leaf_upload(),
        }, format="multipart")

        self.assertEqual(response.status_code, 200)
        self.assertIn("predicted_disease", response.data)
        self.assertIn("treatment", response.data)
        self.assertIn("warning", response.data)
        self.assertIn("visual_match_percent", response.data)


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
