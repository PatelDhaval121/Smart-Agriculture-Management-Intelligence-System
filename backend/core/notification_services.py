from datetime import timedelta

from django.db.models import Q
from django.utils import timezone

from .models import FarmingActivity, Notification, WeatherRecord


def _create_notification(farmer, source_key, category, title, message):
    Notification.objects.get_or_create(
        farmer=farmer,
        source_key=source_key,
        defaults={
            "category": category,
            "title": title,
            "message": message,
        },
    )


def generate_notifications_for_farmer(farmer, today=None):
    today = today or timezone.localdate()
    tomorrow = today + timedelta(days=1)

    activities = FarmingActivity.objects.filter(
        farmer=farmer,
        completed=False,
        scheduled_date__range=(today, tomorrow),
    ).select_related("land", "crop")
    for activity in activities:
        day_label = "today" if activity.scheduled_date == today else "tomorrow"
        title = f"Farming activity {day_label}: {activity.name}"
        message = (
            f"{activity.crop.crop_name} on {activity.land.name} is scheduled for "
            f"{activity.scheduled_date:%d %b} at {activity.scheduled_time:%H:%M}."
        )
        if activity.description:
            message = f"{message} {activity.description}"
        source_key = f"activity:{activity.pk}:{activity.scheduled_date.isoformat()}"
        _create_notification(farmer, source_key, "activity", title, message)

    weather_records = WeatherRecord.objects.filter(recorded_on=today).filter(
        Q(location__iexact=farmer.village) | Q(district__iexact=farmer.district)
    )
    for observation in weather_records:
        location = observation.location
        if observation.temperature_c >= 40:
            _create_notification(
                farmer,
                f"weather:{observation.pk}:high-temperature",
                "weather",
                "High temperature observation",
                f"{location} recorded {observation.temperature_c} °C today. "
                "Monitor crops and follow local weather guidance.",
            )
        if observation.rainfall_mm >= 50:
            _create_notification(
                farmer,
                f"weather:{observation.pk}:heavy-rainfall",
                "weather",
                "Heavy rainfall observation",
                f"{location} recorded {observation.rainfall_mm} mm rainfall today. "
                "Check field drainage and follow local weather guidance.",
            )
