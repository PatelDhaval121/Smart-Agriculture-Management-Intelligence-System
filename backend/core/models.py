from django.conf import settings
from django.db import models
from django.core.validators import MaxValueValidator, MinValueValidator

class Farmer(models.Model):
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True,
                                related_name="farmer_profile")
    full_name = models.CharField(max_length=150)
    phone = models.CharField(max_length=20, blank=True)
    email = models.EmailField(blank=True)
    village = models.CharField(max_length=120)
    district = models.CharField(max_length=120, default="Navsari")
    state = models.CharField(max_length=120, default="Gujarat")
    created_at = models.DateTimeField(auto_now_add=True)
    def __str__(self): return self.full_name

class Land(models.Model):
    farmer = models.ForeignKey(Farmer, on_delete=models.CASCADE, related_name="lands")
    name = models.CharField(max_length=120)
    area_acres = models.DecimalField(max_digits=8, decimal_places=2, validators=[MinValueValidator(0.01)])
    soil_type = models.CharField(max_length=80, blank=True)
    soil_ph = models.DecimalField(max_digits=4, decimal_places=2, null=True, blank=True,
                                  validators=[MinValueValidator(0), MaxValueValidator(14)])
    irrigation_source = models.CharField(max_length=100, blank=True)
    def __str__(self): return f"{self.name} ({self.farmer.full_name})"

class CropRecord(models.Model):
    STATUS = [("planned", "Planned"), ("growing", "Growing"), ("harvested", "Harvested")]
    farmer = models.ForeignKey(Farmer, on_delete=models.CASCADE, related_name="crop_records")
    land = models.ForeignKey(Land, on_delete=models.CASCADE, related_name="crop_records")
    crop_name = models.CharField(max_length=100)
    sowing_date = models.DateField(null=True, blank=True)
    expected_harvest_date = models.DateField(null=True, blank=True)
    status = models.CharField(max_length=20, choices=STATUS, default="planned")
    notes = models.TextField(blank=True)
    def __str__(self): return self.crop_name

class FinanceEntry(models.Model):
    TYPES = [("expense", "Expense"), ("income", "Income")]
    farmer = models.ForeignKey(Farmer, on_delete=models.CASCADE, related_name="finance_entries")
    land = models.ForeignKey(Land, on_delete=models.SET_NULL, related_name="finance_entries",
                              null=True, blank=True)
    crop = models.ForeignKey(CropRecord, on_delete=models.SET_NULL, related_name="finance_entries",
                             null=True, blank=True)
    entry_type = models.CharField(max_length=10, choices=TYPES)
    category = models.CharField(max_length=100)
    amount = models.DecimalField(max_digits=12, decimal_places=2, validators=[MinValueValidator(0.01)])
    entry_date = models.DateField()
    description = models.TextField(blank=True)
    def __str__(self): return f"{self.entry_type}: {self.amount}"

class MarketPrice(models.Model):
    crop_name = models.CharField(max_length=100)
    market_name = models.CharField(max_length=150)
    district = models.CharField(max_length=120, blank=True)
    price_per_quintal = models.DecimalField(max_digits=10, decimal_places=2, validators=[MinValueValidator(0.01)])
    recorded_on = models.DateField()
    source = models.CharField(max_length=200, blank=True)
    def __str__(self): return f"{self.crop_name} - {self.market_name}"

class WeatherRecord(models.Model):
    location = models.CharField(max_length=150)
    district = models.CharField(max_length=120, blank=True)
    recorded_on = models.DateField()
    temperature_c = models.DecimalField(max_digits=5, decimal_places=2,
                                        validators=[MinValueValidator(-100), MaxValueValidator(70)])
    humidity_percent = models.DecimalField(max_digits=5, decimal_places=2,
                                           validators=[MinValueValidator(0), MaxValueValidator(100)])
    rainfall_mm = models.DecimalField(max_digits=8, decimal_places=2, validators=[MinValueValidator(0)])
    source = models.CharField(max_length=200, blank=True)

    def __str__(self): return f"{self.location} - {self.recorded_on}"

class RecommendationLog(models.Model):
    farmer = models.ForeignKey(Farmer, on_delete=models.CASCADE, null=True, blank=True)
    nitrogen = models.FloatField()
    phosphorus = models.FloatField()
    potassium = models.FloatField()
    temperature = models.FloatField()
    humidity = models.FloatField()
    ph = models.FloatField()
    rainfall = models.FloatField()
    recommended_crop = models.CharField(max_length=100)
    explanation = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)


class FarmingActivity(models.Model):
    farmer = models.ForeignKey(Farmer, on_delete=models.CASCADE, related_name="farming_activities")
    land = models.ForeignKey(Land, on_delete=models.CASCADE, related_name="farming_activities")
    crop = models.ForeignKey(CropRecord, on_delete=models.CASCADE, related_name="farming_activities")
    name = models.CharField(max_length=150)
    scheduled_date = models.DateField()
    scheduled_time = models.TimeField()
    description = models.TextField(blank=True)
    completed = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ("scheduled_date", "scheduled_time", "id")

    def __str__(self):
        return f"{self.name} - {self.scheduled_date}"


class Notification(models.Model):
    CATEGORIES = [
        ("activity", "Farming activity"),
        ("weather", "Weather"),
    ]

    farmer = models.ForeignKey(Farmer, on_delete=models.CASCADE, related_name="notifications")
    category = models.CharField(max_length=20, choices=CATEGORIES)
    title = models.CharField(max_length=180)
    message = models.TextField()
    source_key = models.CharField(max_length=200)
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ("-created_at", "-id")
        constraints = [
            models.UniqueConstraint(
                fields=("farmer", "source_key"),
                name="unique_notification_source_per_farmer",
            ),
        ]

    def __str__(self):
        return f"{self.title} ({self.farmer.full_name})"
