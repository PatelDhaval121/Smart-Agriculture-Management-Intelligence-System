from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import FarmerViewSet, LandViewSet, CropRecordViewSet, FinanceEntryViewSet, MarketPriceViewSet, WeatherRecordViewSet, health, dashboard_summary, crop_recommendation

router = DefaultRouter()
router.register("farmers", FarmerViewSet)
router.register("lands", LandViewSet)
router.register("crops", CropRecordViewSet)
router.register("finance", FinanceEntryViewSet)
router.register("market-prices", MarketPriceViewSet)
router.register("weather-records", WeatherRecordViewSet)

urlpatterns = [
    path("", include(router.urls)),
    path("health/", health),
    path("dashboard/", dashboard_summary),
    path("recommend-crop/", crop_recommendation),
]
