from rest_framework import viewsets
from rest_framework.decorators import api_view
from rest_framework.response import Response
from django.db.models import Sum
from .models import Farmer, Land, CropRecord, FinanceEntry, MarketPrice, WeatherRecord
from .serializers import FarmerSerializer, LandSerializer, CropRecordSerializer, FinanceEntrySerializer, MarketPriceSerializer, WeatherRecordSerializer
from .services import recommend_crop

class FarmerViewSet(viewsets.ModelViewSet):
    queryset = Farmer.objects.all().order_by("-created_at")
    serializer_class = FarmerSerializer
class LandViewSet(viewsets.ModelViewSet):
    queryset = Land.objects.select_related("farmer").all()
    serializer_class = LandSerializer
class CropRecordViewSet(viewsets.ModelViewSet):
    queryset = CropRecord.objects.select_related("farmer", "land").all()
    serializer_class = CropRecordSerializer
class FinanceEntryViewSet(viewsets.ModelViewSet):
    queryset = FinanceEntry.objects.select_related("farmer").all().order_by("-entry_date")
    serializer_class = FinanceEntrySerializer
class MarketPriceViewSet(viewsets.ModelViewSet):
    queryset = MarketPrice.objects.all().order_by("-recorded_on")
    serializer_class = MarketPriceSerializer
class WeatherRecordViewSet(viewsets.ModelViewSet):
    queryset = WeatherRecord.objects.all().order_by("-recorded_on", "location")
    serializer_class = WeatherRecordSerializer

@api_view(["GET"])
def health(request):
    return Response({"status": "ok", "project": "SAMIS API"})

@api_view(["GET"])
def dashboard_summary(request):
    farmers = Farmer.objects.count()
    lands = Land.objects.count()
    crops = CropRecord.objects.count()
    expenses = FinanceEntry.objects.filter(entry_type="expense").aggregate(total=Sum("amount"))["total"] or 0
    income = FinanceEntry.objects.filter(entry_type="income").aggregate(total=Sum("amount"))["total"] or 0
    return Response({"farmers": farmers, "lands": lands, "crop_records": crops,
                     "total_expenses": expenses, "total_income": income,
                     "net_balance": income - expenses})

@api_view(["POST"])
def crop_recommendation(request):
    required = ["nitrogen", "phosphorus", "potassium", "temperature", "humidity", "ph", "rainfall"]
    missing = [key for key in required if key not in request.data]
    if missing:
        return Response({"error": "Missing fields", "fields": missing}, status=400)
    try:
        values = {key: float(request.data[key]) for key in required}
    except (TypeError, ValueError):
        return Response({"error": "All input values must be numeric."}, status=400)
    result = recommend_crop(values)
    return Response(result)
