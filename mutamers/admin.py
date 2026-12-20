from django.contrib import admin
from .models import Mutamer, UmrahGroup


@admin.register(UmrahGroup)
class UmrahGroupAdmin(admin.ModelAdmin):
    list_display = (
        "name",
        "departure_date",
        "return_date",
        "status",
        "created_by",
        "created_at",
    )
    list_filter = ("status",)
    search_fields = ("name",)


@admin.register(Mutamer)
class MutamerAdmin(admin.ModelAdmin):
    list_display = (
        "full_name",
        "passport_number",
        "nationality",
        "date_of_birth",
        "group",
        "created_at",
    )
    list_filter = ("group", "nationality")
    search_fields = ("full_name", "passport_number")