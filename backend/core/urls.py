from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import FarmerViewSet, LandViewSet, CropRecordViewSet, FinanceEntryViewSet, MarketPriceViewSet, WeatherRecordViewSet, health, dashboard_summary, crop_recommendation, crop_finance_summary, register_farmer, login_farmer, current_farmer, logout_farmer

router = DefaultRouter()
router.register("farmers", FarmerViewSet)
router.register("lands", LandViewSet)
router.register("crops", CropRecordViewSet)
router.register("finance", FinanceEntryViewSet)
router.register("market-prices", MarketPriceViewSet)
router.register("weather-records", WeatherRecordViewSet)

urlpatterns = [
    path("auth/register/", register_farmer),
    path("auth/login/", login_farmer),
    path("auth/me/", current_farmer),
    path("auth/logout/", logout_farmer),
    path("finance/crop-summary/", crop_finance_summary),
    path("", include(router.urls)),
    path("health/", health),
    path("dashboard/", dashboard_summary),
    path("recommend-crop/", crop_recommendation),
]
