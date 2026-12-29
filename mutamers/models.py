
import os
import uuid

from django.conf import settings
from django.db import models


def passport_image_upload_path(instance, filename):
    extension = os.path.splitext(filename)[1].lower()
    return f"passports/{uuid.uuid4()}{extension}"


class UmrahGroup(models.Model):
    STATUS_CHOICES = [
        ("draft", "Draft"),
        ("active", "Active"),
        ("completed", "Completed"),
    ]

    name = models.CharField(max_length=150)
    departure_date = models.DateField()
    return_date = models.DateField()
    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default="draft",
    )
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="umrah_groups",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.name} ({self.status})"


class Mutamer(models.Model):
    SEX_CHOICES = [
        ("M", "Male"),
        ("F", "Female"),
        ("X", "Not specified"),
    ]

    # Existing fields
    full_name = models.CharField(max_length=150)
    passport_number = models.CharField(max_length=50, unique=True)
    nationality = models.CharField(max_length=100)
    date_of_birth = models.DateField()

    # New passport fields from MRZ
    surname = models.CharField(
        max_length=100,
        blank=True,
    )
    given_names = models.CharField(
        max_length=150,
        blank=True,
    )
    sex = models.CharField(
        max_length=1,
        choices=SEX_CHOICES,
        blank=True,
    )
    issuing_country = models.CharField(
        max_length=3,
        blank=True,
    )
    passport_expiry_date = models.DateField(
        blank=True,
        null=True,
    )
    personal_number = models.CharField(
        max_length=14,
        blank=True,
    )
    mrz_line1 = models.CharField(
        max_length=44,
        blank=True,
    )
    mrz_line2 = models.CharField(
        max_length=44,
        blank=True,
    )

    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="created_mutamers",
        null=True,
        blank=True,
    )

    group = models.ForeignKey(
        UmrahGroup,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="mutamers",
    )

    passport_image = models.ImageField(
        upload_to=passport_image_upload_path,
        blank=True,
        null=True,
    )

    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.full_name} ({self.passport_number})"

