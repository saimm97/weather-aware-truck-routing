from datetime import UTC, datetime, timedelta

from rest_framework import serializers

from .domain.geo import haversine_miles
from .services.planning import PlanInput

MAX_DEPARTURE_DAYS_AHEAD = 7  # forecast skill drops quickly after a week
MAX_STRAIGHT_LINE_MILES = 2_500  # continental trips only
MAX_LOAD_LB = 80_000


class PlaceSerializer(serializers.Serializer):
    lat = serializers.FloatField(min_value=-90, max_value=90)
    lon = serializers.FloatField(min_value=-180, max_value=180)
    label = serializers.CharField(max_length=200, required=False, allow_blank=True, default="")


class PlanRequestSerializer(serializers.Serializer):
    origin = PlaceSerializer()
    destination = PlaceSerializer()
    departure_at = serializers.DateTimeField()
    load_weight_lb = serializers.IntegerField(min_value=0, max_value=MAX_LOAD_LB)
    interval_miles = serializers.ChoiceField(choices=[10, 25, 50], default=25)
    hos_enabled = serializers.BooleanField(default=False)

    def validate_departure_at(self, value: datetime) -> datetime:
        now = datetime.now(UTC)
        if value < now - timedelta(hours=1):
            raise serializers.ValidationError("Departure time cannot be in the past.")
        if value > now + timedelta(days=MAX_DEPARTURE_DAYS_AHEAD):
            raise serializers.ValidationError(
                f"Departure must be within the next {MAX_DEPARTURE_DAYS_AHEAD} days "
                "(forecast range)."
            )
        return max(value, now).astimezone(UTC)

    def validate(self, attrs: dict) -> dict:
        o, d = attrs["origin"], attrs["destination"]
        miles = haversine_miles((o["lat"], o["lon"]), (d["lat"], d["lon"]))
        if miles < 1:
            raise serializers.ValidationError(
                {"destination": "Origin and destination must be different places."}
            )
        if miles > MAX_STRAIGHT_LINE_MILES:
            raise serializers.ValidationError(
                {
                    "destination": f"Trips longer than {MAX_STRAIGHT_LINE_MILES:,} miles "
                    "are not supported."
                }
            )
        return attrs

    def to_plan_input(self) -> PlanInput:
        """The validated request as the planner's input. Call after is_valid()."""
        data = self.validated_data
        return PlanInput(
            origin=(data["origin"]["lat"], data["origin"]["lon"]),
            origin_label=data["origin"]["label"],
            destination=(data["destination"]["lat"], data["destination"]["lon"]),
            destination_label=data["destination"]["label"],
            departure_at=data["departure_at"],
            load_weight_lb=data["load_weight_lb"],
            interval_miles=int(data["interval_miles"]),
            hos_enabled=data["hos_enabled"],
        )
