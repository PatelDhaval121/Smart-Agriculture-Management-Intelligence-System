from datetime import date

from rest_framework.test import APITestCase

from .models import Farmer, Land, WeatherRecord


class CropRecordValidationTests(APITestCase):
    def setUp(self):
        self.farmer = Farmer.objects.create(full_name="Asha Patel", village="Vansda")
        self.other_farmer = Farmer.objects.create(full_name="Ravi Patel", village="Vansda")
        self.land = Land.objects.create(farmer=self.other_farmer, name="North Field", area_acres=2)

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
            "farmer": self.other_farmer.id,
            "land": self.land.id,
            "crop_name": "Rice",
            "sowing_date": date(2026, 6, 10).isoformat(),
            "expected_harvest_date": date(2026, 5, 10).isoformat(),
        })

        self.assertEqual(response.status_code, 400)
        self.assertIn("expected_harvest_date", response.data)


class WeatherRecordApiTests(APITestCase):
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
