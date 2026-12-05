import logging

from django.core.cache import cache
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from .serializers import PlanRequestSerializer
from .services.clients import get_tomtom_client, get_weather_client
from .services.planner import PlanInput, build_plan

logger = logging.getLogger(__name__)

GEOCODE_CACHE_SECONDS = 24 * 3600
MIN_QUERY_LENGTH = 3


class HealthView(APIView):
    def get(self, request):
        return Response({"status": "ok"})


class GeocodeView(APIView):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "geocode"

    def get(self, request):
        query = " ".join(request.query_params.get("q", "").split())[:120]
        if len(query) < MIN_QUERY_LENGTH:
            return Response({"results": []})
        key = f"geocode:v1:{query.lower()}"
        results = cache.get(key)
        if results is None:
            results = get_tomtom_client().geocode(query)
            cache.set(key, results, GEOCODE_CACHE_SECONDS)
        return Response({"results": results})


class PlanView(APIView):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "plan"

    def post(self, request):
        serializer = PlanRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        plan_input = PlanInput(
            origin=(data["origin"]["lat"], data["origin"]["lon"]),
            origin_label=data["origin"]["label"],
            destination=(data["destination"]["lat"], data["destination"]["lon"]),
            destination_label=data["destination"]["label"],
            departure_at=data["departure_at"],
            load_weight_lb=data["load_weight_lb"],
            interval_miles=int(data["interval_miles"]),
            hos_enabled=data["hos_enabled"],
        )
        logger.info(
            "plan interval=%s load=%s hos=%s",
            plan_input.interval_miles,
            plan_input.load_weight_lb,
            plan_input.hos_enabled,
        )
        plan = build_plan(plan_input, get_tomtom_client(), get_weather_client())
        return Response(plan)
