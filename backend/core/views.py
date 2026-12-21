from decimal import Decimal
import math

from django.contrib.auth import authenticate, get_user_model
from django.db.models import Count, Q, Sum
from rest_framework import viewsets
from rest_framework.authtoken.models import Token
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAdminUser, IsAuthenticated
from rest_framework.response import Response
from .models import Farmer, Land, CropRecord, FinanceEntry, MarketPrice, WeatherRecord, FarmingActivity, Notification
from .serializers import FarmerRegistrationSerializer, FarmerSerializer, LandSerializer, CropRecordSerializer, FinanceEntrySerializer, MarketPriceSerializer, WeatherRecordSerializer, FarmingActivitySerializer, NotificationSerializer
from .services import recommend_crop, analyze_leaf_image, predict_crop_yield, recommend_fertilizer
from .notification_services import generate_notifications_for_farmer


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


class FarmingActivityViewSet(viewsets.ModelViewSet):
    queryset = FarmingActivity.objects.select_related("farmer", "land", "crop").all()
    serializer_class = FarmingActivitySerializer

    def get_queryset(self):
        return farmer_scoped_queryset(self.queryset, self.request.user)

    def perform_create(self, serializer):
        serializer.save(farmer=serializer.validated_data["land"].farmer)

    def perform_update(self, serializer):
        land = serializer.validated_data.get("land", serializer.instance.land)
        serializer.save(farmer=land.farmer)


class NotificationViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Notification.objects.select_related("farmer").all()
    serializer_class = NotificationSerializer

    def get_queryset(self):
        if self.request.user.is_staff:
            return self.queryset
        farmer = farmer_for_user(self.request.user)
        return self.queryset.filter(farmer=farmer) if farmer else self.queryset.none()

    def list(self, request, *args, **kwargs):
        if request.user.is_staff:
            farmers = Farmer.objects.filter(user__is_active=True)
            for farmer in farmers.iterator():
                generate_notifications_for_farmer(farmer)
        else:
            farmer = farmer_for_user(request.user)
            if farmer:
                generate_notifications_for_farmer(farmer)
        return super().list(request, *args, **kwargs)

    @action(detail=True, methods=["post"], url_path="mark-read")
    def mark_read(self, request, pk=None):
        notification = self.get_object()
        if not notification.is_read:
            notification.is_read = True
            notification.save(update_fields=["is_read"])
        return Response(self.get_serializer(notification).data)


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
    weather = WeatherRecord.objects.all()
    if not request.user.is_staff:
        farmer = farmer_for_user(request.user)
        farmers = farmers.filter(pk=farmer.pk) if farmer else farmers.none()
        lands = lands.filter(farmer=farmer) if farmer else lands.none()
        crops = crops.filter(farmer=farmer) if farmer else crops.none()
        finance = finance.filter(farmer=farmer) if farmer else finance.none()
        weather = weather.filter(
            Q(location__iexact=farmer.village) | Q(district__iexact=farmer.district)
        ) if farmer else weather.none()
    expenses = finance.filter(entry_type="expense").aggregate(total=Sum("amount"))["total"] or 0
    income = finance.filter(entry_type="income").aggregate(total=Sum("amount"))["total"] or 0
    total_land_area = lands.aggregate(total=Sum("area_acres"))["total"] or Decimal("0.00")
    land_area_by_plot = [
        {
            "land": land["name"],
            "farmer": land["farmer__full_name"],
            "area_acres": str(land["area_acres"]),
        }
        for land in lands.select_related("farmer").order_by("name", "id").values(
            "name", "area_acres", "farmer__full_name"
        )
    ]
    crop_status = list(crops.values("status").annotate(count=Count("id")).order_by("status"))
    recent_weather = list(
        weather.order_by("-recorded_on", "-id").values(
            "recorded_on", "location", "temperature_c", "humidity_percent", "rainfall_mm"
        )[:7]
    )
    farmer_count = farmers.count()
    land_count = lands.count()
    crop_count = crops.count()
    return Response({"farmers": farmer_count, "lands": land_count, "crop_records": crop_count,
                     "total_expenses": expenses, "total_income": income,
                     "net_balance": income - expenses,
                     "total_land_area_acres": total_land_area,
                     "land_area_by_plot": land_area_by_plot,
                     "crop_status": crop_status,
                     "recent_weather": recent_weather})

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


@api_view(["POST"])
def crop_yield_prediction(request):
    crop_name = request.data.get("crop")
    if not isinstance(crop_name, str) or not crop_name.strip():
        return Response({"crop": ["Enter a crop name."]}, status=400)
    if len(crop_name.strip()) > 100:
        return Response({"crop": ["Crop name must be 100 characters or fewer."]}, status=400)

    ranges = {
        "area_acres": (0, 100000),
        "ph": (0, 14),
        "temperature": (-10, 60),
        "rainfall": (0, 10000),
        "humidity": (0, 100),
    }
    values = {"crop": crop_name.strip()}
    errors = {}
    for field, (minimum, maximum) in ranges.items():
        raw_value = request.data.get(field)
        try:
            if isinstance(raw_value, bool):
                raise ValueError
            value = float(raw_value)
        except (TypeError, ValueError):
            errors[field] = ["Enter a valid number."]
            continue
        if not math.isfinite(value):
            errors[field] = ["Enter a finite number."]
        elif field == "area_acres" and value <= minimum:
            errors[field] = ["Area must be greater than zero."]
        elif value < minimum or value > maximum:
            errors[field] = [f"Enter a value from {minimum} to {maximum}."]
        else:
            values[field] = value
    if errors:
        return Response(errors, status=400)

    return Response(predict_crop_yield(values))


@api_view(["POST"])
def fertilizer_recommendation(request):
    errors = {}
    selected_records = {}
    for field, queryset in (
        ("land", farmer_scoped_queryset(Land.objects.all(), request.user)),
        ("crop", farmer_scoped_queryset(CropRecord.objects.all(), request.user)),
    ):
        raw_id = request.data.get(field)
        if isinstance(raw_id, bool) or raw_id is None or not str(raw_id).strip().isdigit():
            errors[field] = ["Select a registered land and crop."]
            continue
        selected_records[field] = int(raw_id)

    land = None
    crop = None
    if "land" in selected_records:
        land = farmer_scoped_queryset(Land.objects.all(), request.user).filter(
            pk=selected_records["land"]
        ).first()
        if land is None:
            errors["land"] = ["Select a land record you can access."]
    if "crop" in selected_records and land is not None:
        crop = farmer_scoped_queryset(CropRecord.objects.all(), request.user).filter(
            pk=selected_records["crop"],
            land_id=land.pk,
        ).first()
        if crop is None:
            errors["crop"] = ["Select a crop recorded on the selected land."]

    values = {}
    for field, (minimum, maximum) in {
        "ph": (0, 14),
        "nitrogen": (0, 10000),
        "phosphorus": (0, 10000),
        "potassium": (0, 10000),
    }.items():
        raw_value = request.data.get(field)
        if field != "ph" and raw_value in (None, ""):
            values[field] = None
            continue
        try:
            if isinstance(raw_value, bool):
                raise ValueError
            value = float(raw_value)
        except (TypeError, ValueError):
            errors[field] = ["Enter a valid number."]
            continue
        if not math.isfinite(value):
            errors[field] = ["Enter a finite number."]
        elif value < minimum or value > maximum:
            errors[field] = [f"Enter a value from {minimum} to {maximum}."]
        else:
            values[field] = value

    if errors:
        return Response(errors, status=400)

    values.update({"crop": crop.crop_name, "land_name": land.name})
    return Response(recommend_fertilizer(values))


@api_view(["POST"])
def detect_plant_disease(request):
    crop_name = str(request.data.get("crop", "")).strip()
    image = request.FILES.get("image")
    if not crop_name:
        return Response({"error": "Select a crop.", "fields": ["crop"]}, status=400)
    if image is None:
        return Response({"error": "Upload a leaf photograph.", "fields": ["image"]}, status=400)
    if not getattr(image, "content_type", "").lower().startswith("image/"):
        return Response({"error": "The uploaded file must be an image."}, status=400)
    if image.size > 10 * 1024 * 1024:
        return Response({"error": "The image must be 10 MB or smaller."}, status=400)

    try:
        result = analyze_leaf_image(image, crop_name)
    except Exception as error:
        if "Pillow" in str(error):
            return Response({"error": "Image analysis support is not installed on the server."}, status=503)
        return Response({"error": "The image could not be read. Upload a valid JPG or PNG photograph."}, status=400)
    return Response(result)
