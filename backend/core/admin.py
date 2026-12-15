from django.contrib import admin
from .models import Farmer, Land, CropRecord, FinanceEntry, MarketPrice, WeatherRecord, RecommendationLog

admin.site.register([Farmer, Land, CropRecord, FinanceEntry, MarketPrice, WeatherRecord, RecommendationLog])
