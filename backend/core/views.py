from decimal import Decimal

from django.contrib.auth import authenticate, get_user_model
from django.db.models import Q, Sum
from rest_framework import viewsets
from rest_framework.authtoken.models import Token
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAdminUser, IsAuthenticated
from rest_framework.response import Response
from .models import Farmer, Land, CropRecord, FinanceEntry, MarketPrice, WeatherRecord
from .serializers import FarmerRegistrationSerializer, FarmerSerializer, LandSerializer, CropRecordSerializer, FinanceEntrySerializer, MarketPriceSerializer, WeatherRecordSerializer
from .services import recommend_crop


def farmer_for_user(user):
    try:
        return user.farmer_profile
    except Farmer.DoesNotExist:
        return None


def farmer_scoped_queryset(queryset, user):
    if user.is_staff:
        return queryset
    farmer = farmer_for_user(user)
    return queryset.filter(farmer=farmer) if farmer else queryset.none()


def auth_response(user, farmer, status=200):
    token, _ = Token.objects.get_or_create(user=user)
    identity = FarmerSerializer(farmer).data if farmer else {
        "full_name": user.get_full_name() or user.get_username(),
        "email": user.email,
        "phone": "",
        "village": "",
        "district": "",
        "state": "",
    }
    identity["is_staff"] = user.is_staff
    return Response({
        "token": token.key,
        "farmer": identity,
        "is_staff": user.is_staff,
    }, status=status)


@api_view(["POST"])
@permission_classes([AllowAny])
def register_farmer(request):
    serializer = FarmerRegistrationSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    farmer = serializer.save()
    return auth_response(farmer.user, farmer, status=201)


@api_view(["POST"])
@permission_classes([AllowAny])
def login_farmer(request):
    email = request.data.get("email", "")
    password = request.data.get("password", "")
    if not isinstance(email, str) or not isinstance(password, str) or not email or not password:
        return Response({"detail": "Enter your email or admin username and password."}, status=400)

    identifier = email.strip()
    user = authenticate(username=identifier.lower(), password=password)
    if user is None:
        accounts = list(get_user_model().objects.filter(email__iexact=identifier)[:2])
        if len(accounts) == 1:
            user = authenticate(username=accounts[0].get_username(), password=password)
    if user is None or not user.is_active:
        return Response({"detail": "Invalid email or password."}, status=401)

    farmer = farmer_for_user(user)
    if farmer is None and not user.is_staff:
        return Response({"detail": "This account has no farmer profile."}, status=403)
    return auth_response(user, farmer)


@api_view(["GET"])
def current_farmer(request):
    farmer = farmer_for_user(request.user)
    if farmer is None and not request.user.is_staff:
        return Response({"detail": "This account has no farmer profile."}, status=403)
    if farmer is None:
        identity = {
            "full_name": request.user.get_full_name() or request.user.get_username(),
            "email": request.user.email,
            "phone": "",
            "village": "",
            "district": "",
            "state": "",
            "is_staff": True,
        }
        return Response(identity)
    return Response({
        **FarmerSerializer(farmer).data,
        "is_staff": request.user.is_staff,
    })


@api_view(["POST"])
def logout_farmer(request):
    if request.auth:
        request.auth.delete()
    return Response(status=204)


class FarmerViewSet(viewsets.ModelViewSet):
    queryset = Farmer.objects.all().order_by("-created_at")
    serializer_class = FarmerSerializer

    def get_queryset(self):
        if self.request.user.is_staff:
            return self.queryset
        return self.queryset.filter(user=self.request.user)

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [IsAuthenticated()]
        return [IsAdminUser()]


class LandViewSet(viewsets.ModelViewSet):
    queryset = Land.objects.select_related("farmer").all()
    serializer_class = LandSerializer

    def get_queryset(self):
        return farmer_scoped_queryset(self.queryset, self.request.user)


class CropRecordViewSet(viewsets.ModelViewSet):
    queryset = CropRecord.objects.select_related("farmer", "land").all()
    serializer_class = CropRecordSerializer

    def get_queryset(self):
        return farmer_scoped_queryset(self.queryset, self.request.user)


class FinanceEntryViewSet(viewsets.ModelViewSet):
    queryset = FinanceEntry.objects.select_related("farmer", "land", "crop").all().order_by("-entry_date")
    serializer_class = FinanceEntrySerializer


    def get_queryset(self):
        return farmer_scoped_queryset(self.queryset, self.request.user)


class SharedReferenceViewSet(viewsets.ModelViewSet):
    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [IsAuthenticated()]
        return [IsAdminUser()]


class MarketPriceViewSet(SharedReferenceViewSet):
    queryset = MarketPrice.objects.all().order_by("-recorded_on")
    serializer_class = MarketPriceSerializer


class WeatherRecordViewSet(SharedReferenceViewSet):
    queryset = WeatherRecord.objects.all().order_by("-recorded_on", "location")
    serializer_class = WeatherRecordSerializer


@api_view(["GET"])
@permission_classes([AllowAny])
def crop_finance_summary(request):
    crops = farmer_scoped_queryset(
        CropRecord.objects.select_related("farmer", "land"),
        request.user,
    ).annotate(
        crop_income=Sum(
            "finance_entries__amount",
            filter=Q(finance_entries__entry_type="income"),
        ),
        crop_expenses=Sum(
            "finance_entries__amount",
            filter=Q(finance_entries__entry_type="expense"),
        ),
    ).order_by("farmer__full_name", "crop_name", "id")

    results = []
    for crop in crops:
        income = (crop.crop_income or Decimal("0.00")).quantize(Decimal("0.01"))
        expenses = (crop.crop_expenses or Decimal("0.00")).quantize(Decimal("0.01"))
        profit_loss = (income - expenses).quantize(Decimal("0.01"))
        roi_percent = (
            (profit_loss / expenses * Decimal("100")).quantize(Decimal("0.01"))
            if expenses else None
        )
        results.append({
            "crop": crop.id,
            "crop_name": crop.crop_name,
            "farmer_name": crop.farmer.full_name,
            "land_name": crop.land.name,
            "income": str(income),
            "expenses": str(expenses),
            "profit_loss": str(profit_loss),
            "roi_percent": str(roi_percent) if roi_percent is not None else None,
        })
    return Response(results)

@api_view(["GET"])
def health(request):
    return Response({"status": "ok", "project": "SAMIS API"})

@api_view(["GET"])
def dashboard_summary(request):
    farmers = Farmer.objects.all()
    lands = Land.objects.all()
    crops = CropRecord.objects.all()
    finance = FinanceEntry.objects.all()
    if not request.user.is_staff:
        farmer = farmer_for_user(request.user)
        farmers = farmers.filter(pk=farmer.pk) if farmer else farmers.none()
        lands = lands.filter(farmer=farmer) if farmer else lands.none()
        crops = crops.filter(farmer=farmer) if farmer else crops.none()
        finance = finance.filter(farmer=farmer) if farmer else finance.none()
    expenses = finance.filter(entry_type="expense").aggregate(total=Sum("amount"))["total"] or 0
    income = finance.filter(entry_type="income").aggregate(total=Sum("amount"))["total"] or 0
    farmer_count = farmers.count()
    land_count = lands.count()
    crop_count = crops.count()
    return Response({"farmers": farmer_count, "lands": land_count, "crop_records": crop_count,
                     "total_expenses": expenses, "total_income": income,
                     "net_balance": income - expenses})

@api_view(["POST"])
def crop_recommendation(request):
    required = ["temperature", "humidity", "ph", "rainfall"]
    missing = [key for key in required if key not in request.data]
    if missing:
        return Response({"error": "Missing fields", "fields": missing}, status=400)
    try:
        values = {key: float(request.data[key]) for key in required}
    except (TypeError, ValueError):
        return Response({"error": "All input values must be numeric."}, status=400)
    result = recommend_crop(values)
    return Response(result)
