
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
        "surname",
        "given_names",
        "passport_number",
        "nationality",
        "sex",
        "issuing_country",
        "passport_expiry_date",
        "group",
        "created_at",
    )

    list_filter = (
        "group",
        "nationality",
        "sex",
        "issuing_country",
    )

    search_fields = (
        "full_name",
        "surname",
        "given_names",
        "passport_number",
        "personal_number",
    )

    fieldsets = (
        ("Personal Information", {
            "fields": (
                "full_name",
                "surname",
                "given_names",
                "sex",
                "nationality",
            )
        }),
        ("Passport Information", {
            "fields": (
                "passport_number",
                "issuing_country",
                "passport_expiry_date",
                "personal_number",
                "passport_image",
            )
        }),
        ("MRZ Information", {
            "fields": (
                "mrz_line1",
                "mrz_line2",
            )
        }),
        ("Group Information", {
            "fields": (
                "group",
                "created_by",
            )
        }),
    )
