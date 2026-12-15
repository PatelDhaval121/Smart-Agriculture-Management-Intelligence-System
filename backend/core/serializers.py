from rest_framework import serializers
from .models import Farmer, Land, CropRecord, FinanceEntry, MarketPrice, WeatherRecord, RecommendationLog

class FarmerSerializer(serializers.ModelSerializer):
    class Meta: model = Farmer; fields = "__all__"
class LandSerializer(serializers.ModelSerializer):
    farmer_name = serializers.CharField(source="farmer.full_name", read_only=True)
    class Meta: model = Land; fields = "__all__"
class CropRecordSerializer(serializers.ModelSerializer):
    farmer_name = serializers.CharField(source="farmer.full_name", read_only=True)
    class Meta: model = CropRecord; fields = "__all__"
    def validate(self, attrs):
        farmer = attrs.get("farmer", getattr(self.instance, "farmer", None))
        land = attrs.get("land", getattr(self.instance, "land", None))
        if farmer and land and land.farmer_id != farmer.id:
            raise serializers.ValidationError({"land": "Choose land owned by the selected farmer."})
        sowing_date = attrs.get("sowing_date", getattr(self.instance, "sowing_date", None))
        harvest_date = attrs.get("expected_harvest_date", getattr(self.instance, "expected_harvest_date", None))
        if sowing_date and harvest_date and harvest_date < sowing_date:
            raise serializers.ValidationError({"expected_harvest_date": "Harvest date must be on or after the sowing date."})
        return attrs
class FinanceEntrySerializer(serializers.ModelSerializer):
    class Meta: model = FinanceEntry; fields = "__all__"
class MarketPriceSerializer(serializers.ModelSerializer):
    class Meta: model = MarketPrice; fields = "__all__"
class WeatherRecordSerializer(serializers.ModelSerializer):
    class Meta: model = WeatherRecord; fields = "__all__"
class RecommendationLogSerializer(serializers.ModelSerializer):
    class Meta: model = RecommendationLog; fields = "__all__"
