from django.contrib import admin
from .models import Mutamer


@admin.register(Mutamer)
class MutamerAdmin(admin.ModelAdmin):
    list_display = (
        "full_name",
        "passport_number",
        "nationality",
        "date_of_birth",
        "created_at",
    )
    search_fields = ("full_name", "passport_number")
