from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from rest_framework import serializers
from .models import Farmer, Land, CropRecord, FinanceEntry, MarketPrice, WeatherRecord, RecommendationLog, FarmingActivity, Notification

User = get_user_model()


def validate_farmer_owner(serializer, farmer):
    request = serializer.context.get("request")
    if request and request.user.is_authenticated and not request.user.is_staff:
        if farmer is None or farmer.user_id != request.user.id:
            raise serializers.ValidationError({"farmer": "You can only manage your own farmer profile."})


class FarmerRegistrationSerializer(serializers.Serializer):
    full_name = serializers.CharField(max_length=150)
    email = serializers.EmailField(max_length=150)
    password = serializers.CharField(write_only=True, min_length=5, trim_whitespace=False)
    phone = serializers.CharField(max_length=20, required=False, allow_blank=True)
    village = serializers.CharField(max_length=120)
    district = serializers.CharField(max_length=120, required=False, default="Navsari")
    state = serializers.CharField(max_length=120, required=False, default="Gujarat")

    def validate_email(self, value):
        email = value.strip().lower()
        if User.objects.filter(email__iexact=email).exists() or User.objects.filter(username__iexact=email).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return email

    def validate(self, attrs):
        user = User(username=attrs["email"], email=attrs["email"], first_name=attrs["full_name"])
        try:
            validate_password(attrs["password"], user=user)
        except DjangoValidationError as error:
            raise serializers.ValidationError({"password": error.messages}) from error
        return attrs

    @transaction.atomic
    def create(self, validated_data):
        password = validated_data.pop("password")
        user = User.objects.create_user(
            username=validated_data["email"],
            email=validated_data["email"],
            first_name=validated_data["full_name"],
            password=password,
        )
        return Farmer.objects.create(user=user, email=user.email, **{
            key: value for key, value in validated_data.items() if key != "email"
        })


class FarmerSerializer(serializers.ModelSerializer):
    class Meta:
        model = Farmer
        exclude = ("user",)
class LandSerializer(serializers.ModelSerializer):
    farmer_name = serializers.CharField(source="farmer.full_name", read_only=True)

    class Meta:
        model = Land
        fields = "__all__"

    def validate(self, attrs):
        farmer = attrs.get("farmer", getattr(self.instance, "farmer", None))
        validate_farmer_owner(self, farmer)
        return attrs


class CropRecordSerializer(serializers.ModelSerializer):
    farmer_name = serializers.CharField(source="farmer.full_name", read_only=True)

    class Meta:
        model = CropRecord
        fields = "__all__"

    def validate(self, attrs):
        farmer = attrs.get("farmer", getattr(self.instance, "farmer", None))
        land = attrs.get("land", getattr(self.instance, "land", None))
        validate_farmer_owner(self, farmer)
        if farmer and land and land.farmer_id != farmer.id:
            raise serializers.ValidationError({"land": "Choose land owned by the selected farmer."})
        sowing_date = attrs.get("sowing_date", getattr(self.instance, "sowing_date", None))
        harvest_date = attrs.get("expected_harvest_date", getattr(self.instance, "expected_harvest_date", None))
        if sowing_date and harvest_date and harvest_date < sowing_date:
            raise serializers.ValidationError({"expected_harvest_date": "Harvest date must be on or after the sowing date."})
        return attrs
class FinanceEntrySerializer(serializers.ModelSerializer):
    farmer_name = serializers.CharField(source="farmer.full_name", read_only=True)
    land_name = serializers.CharField(source="land.name", read_only=True, allow_null=True)
    crop_name = serializers.CharField(source="crop.crop_name", read_only=True, allow_null=True)

    class Meta: model = FinanceEntry; fields = "__all__"

    def validate(self, attrs):
        farmer = attrs.get("farmer", getattr(self.instance, "farmer", None))
        land = attrs.get("land", getattr(self.instance, "land", None))
        crop = attrs.get("crop", getattr(self.instance, "crop", None))
        validate_farmer_owner(self, farmer)
        errors = {}

        if crop and land and crop.land_id != land.id:
            errors["crop"] = "Choose a crop grown on the selected land."
        elif crop and not land:
            land = crop.land
            attrs["land"] = land

        if farmer and land and land.farmer_id != farmer.id:
            errors["land"] = "Choose land owned by the selected farmer."
        if farmer and crop and crop.farmer_id != farmer.id:
            errors["crop"] = "Choose a crop owned by the selected farmer."
        if errors:
            raise serializers.ValidationError(errors)
        return attrs
class MarketPriceSerializer(serializers.ModelSerializer):
    class Meta: model = MarketPrice; fields = "__all__"
class WeatherRecordSerializer(serializers.ModelSerializer):
    class Meta: model = WeatherRecord; fields = "__all__"
class RecommendationLogSerializer(serializers.ModelSerializer):
    class Meta: model = RecommendationLog; fields = "__all__"


class FarmingActivitySerializer(serializers.ModelSerializer):
    farmer = serializers.PrimaryKeyRelatedField(read_only=True)
    farmer_name = serializers.CharField(source="farmer.full_name", read_only=True)
    land_name = serializers.CharField(source="land.name", read_only=True)
    crop_name = serializers.CharField(source="crop.crop_name", read_only=True)

    class Meta:
        model = FarmingActivity
        fields = (
            "id", "farmer", "farmer_name", "land", "land_name", "crop",
            "crop_name", "name", "scheduled_date", "scheduled_time",
            "description", "completed", "created_at",
        )
        read_only_fields = ("farmer", "created_at")

    def validate(self, attrs):
        land = attrs.get("land", getattr(self.instance, "land", None))
        crop = attrs.get("crop", getattr(self.instance, "crop", None))
        if land:
            validate_farmer_owner(self, land.farmer)
        if land and crop and crop.land_id != land.id:
            raise serializers.ValidationError({"crop": "Choose a crop recorded on the selected land."})
        return attrs


class NotificationSerializer(serializers.ModelSerializer):
    farmer_name = serializers.CharField(source="farmer.full_name", read_only=True)

    class Meta:
        model = Notification
        fields = (
            "id", "farmer", "farmer_name", "category", "title", "message",
            "is_read", "created_at",
        )
        read_only_fields = fields
