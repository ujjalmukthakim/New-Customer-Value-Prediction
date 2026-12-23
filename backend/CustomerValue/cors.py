from django.conf import settings


class ConfigurableCorsMiddleware:
    """Small CORS handler for the JSON API's configured browser origins."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        origin = request.headers.get("Origin")
        if request.method == "OPTIONS" and origin in settings.CORS_ALLOWED_ORIGINS:
            from django.http import HttpResponse

            response = HttpResponse(status=204)
            response["Access-Control-Allow-Origin"] = origin
            response["Access-Control-Allow-Headers"] = request.headers.get(
                "Access-Control-Request-Headers", "Authorization, Content-Type"
            )
            response["Access-Control-Allow-Methods"] = request.headers.get(
                "Access-Control-Request-Method",
                "GET, POST, PUT, PATCH, DELETE, OPTIONS",
            )
            response["Access-Control-Max-Age"] = "86400"
            response["Vary"] = "Origin"
            return response

        response = self.get_response(request)
        if origin and origin in settings.CORS_ALLOWED_ORIGINS:
            response["Access-Control-Allow-Origin"] = origin
            response["Vary"] = "Origin"
            response["Access-Control-Allow-Headers"] = "Authorization, Content-Type"
            response["Access-Control-Allow-Methods"] = "GET, POST, PUT, PATCH, DELETE, OPTIONS"
        return response
