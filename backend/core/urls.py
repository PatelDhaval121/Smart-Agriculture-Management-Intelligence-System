from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import FarmerViewSet, LandViewSet, CropRecordViewSet, FinanceEntryViewSet, MarketPriceViewSet, WeatherRecordViewSet, FarmingActivityViewSet, NotificationViewSet, health, dashboard_summary, crop_recommendation, crop_yield_prediction, fertilizer_recommendation, crop_finance_summary, detect_plant_disease, register_farmer, login_farmer, current_farmer, logout_farmer

router = DefaultRouter()
router.register("farmers", FarmerViewSet)
router.register("lands", LandViewSet)
router.register("crops", CropRecordViewSet)
router.register("finance", FinanceEntryViewSet)
router.register("market-prices", MarketPriceViewSet)
router.register("weather-records", WeatherRecordViewSet)
router.register("activities", FarmingActivityViewSet)
router.register("notifications", NotificationViewSet)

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
    path("predict-yield/", crop_yield_prediction),
    path("recommend-fertilizer/", fertilizer_recommendation),
    path("detect-disease/", detect_plant_disease),
]
