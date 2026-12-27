
import re
from datetime import date

from django.contrib.auth.models import User
from django.contrib.auth.password_validation import validate_password
from django.utils import timezone

from rest_framework import serializers

from .models import Mutamer, UmrahGroup
from .mrz import parse_mrz
from .countries import get_country_name


class MutamerSerializer(serializers.ModelSerializer):
    passport_image_url = serializers.SerializerMethodField()
    has_passport_image = serializers.SerializerMethodField()
    nationality_name = serializers.SerializerMethodField()
    age = serializers.SerializerMethodField()
    age_group = serializers.SerializerMethodField()

    # These fields can be extracted automatically from MRZ
    full_name = serializers.CharField(required=False)
    passport_number = serializers.CharField(required=False)
    nationality = serializers.CharField(required=False)
    date_of_birth = serializers.DateField(required=False)

    class Meta:
        model = Mutamer
        fields = [
            "id",
            "full_name",
            "passport_number",
            "nationality",
            "nationality_name",
            "date_of_birth",
            "age",
            "age_group",
            "surname",
            "given_names",
            "sex",
            "issuing_country",
            "passport_expiry_date",
            "personal_number",
            "mrz_line1",
            "mrz_line2",
            "group",
            "created_at",
            "passport_image_url",
            "has_passport_image",
        ]
        read_only_fields = [
            "id",
            "created_at",
            "group",
            "passport_image_url",
            "has_passport_image",
            "nationality_name",
            "age",
            "age_group",
        ]

    def get_passport_image_url(self, obj):
        if obj.passport_image:
            request = self.context.get("request")
            image_url = obj.passport_image.url

            if request:
                return request.build_absolute_uri(image_url)

            return image_url

        return None

    def get_has_passport_image(self, obj):
        return bool(obj.passport_image)

    def get_nationality_name(self, obj):
        return get_country_name(obj.nationality)

    def get_age(self, obj):
        if not obj.date_of_birth:
            return None

        today = timezone.localdate()
        birth_date = obj.date_of_birth

        age = today.year - birth_date.year

        if (today.month, today.day) < (
            birth_date.month,
            birth_date.day
        ):
            age -= 1

        return age

    def get_age_group(self, obj):
        age = self.get_age(obj)

        if age is None:
            return None
        if age < 12:
            return "child"
        if age < 65:
            return "adult"

        return "senior"

    def to_internal_value(self, data):
        if isinstance(data, dict):
            data = data.copy()

            for field in [
                "full_name",
                "passport_number",
                "nationality",
            ]:
                value = data.get(field)

                if isinstance(value, str):
                    data[field] = value.strip()

            passport = data.get("passport_number")

            if isinstance(passport, str):
                data["passport_number"] = passport.upper()

            for field in ["mrz_line1", "mrz_line2"]:
                value = data.get(field)

                if isinstance(value, str):
                    data[field] = value.strip().upper()

        return super().to_internal_value(data)

    def validate_full_name(self, value):
        if not value.strip():
            raise serializers.ValidationError(
                "Full name cannot be empty."
            )

        return value.strip()

    def validate_nationality(self, value):
        if not value.strip():
            raise serializers.ValidationError(
                "Nationality cannot be empty."
            )

        return value.strip()

    def validate_date_of_birth(self, value):
        if value and value > timezone.localdate():
            raise serializers.ValidationError(
                "Date of birth cannot be in the future."
            )

        return value

    def validate_passport_number(self, value):
        cleaned = (value or "").strip().upper()

        if not re.fullmatch(r"[A-Z0-9]+", cleaned):
            raise serializers.ValidationError(
                "Passport number must contain letters and numbers only."
            )

        return cleaned

    def validate(self, attrs):
        line1 = attrs.get("mrz_line1")
        line2 = attrs.get("mrz_line2")

        # Parse MRZ when the lines are provided
        if line1 or line2:
            if not line1 or not line2:
                raise serializers.ValidationError({
                    "mrz": ["Both MRZ lines are required."]
                })

            try:
                parsed_data = parse_mrz(line1, line2)

            except ValueError as error:
                raise serializers.ValidationError({
                    "mrz": str(error).splitlines()
                })

            expiry_date = date.fromisoformat(
                parsed_data["passport_expiry_date"]
            )

            if expiry_date < timezone.localdate():
                raise serializers.ValidationError({
                    "mrz": [
                        f"This passport expired on {expiry_date.isoformat()}."
                    ]
                })

            # Convert parsed date strings into Python date objects
            parsed_data["date_of_birth"] = date.fromisoformat(
                parsed_data["date_of_birth"]
            )

            parsed_data["passport_expiry_date"] = expiry_date

            # Normalize extracted values
            parsed_data["full_name"] = parsed_data["full_name"].strip()
            parsed_data["passport_number"] = (
                parsed_data["passport_number"].strip().upper()
            )
            parsed_data["nationality"] = (
                parsed_data["nationality"].strip()
            )

            # Validate extracted full name
            if not parsed_data["full_name"]:
                raise serializers.ValidationError({
                    "mrz": ["Full name cannot be empty."]
                })

            # Validate extracted nationality
            if not parsed_data["nationality"]:
                raise serializers.ValidationError({
                    "mrz": ["Nationality cannot be empty."]
                })

            # Validate extracted passport number
            if not re.fullmatch(
                r"[A-Z0-9]+",
                parsed_data["passport_number"]
            ):
                raise serializers.ValidationError({
                    "mrz": [
                        "Passport number must contain letters and numbers only."
                    ]
                })

            # Validate extracted date of birth
            if parsed_data["date_of_birth"] > timezone.localdate():
                raise serializers.ValidationError({
                    "mrz": ["Date of birth cannot be in the future."]
                })

            # Fill the fields using parsed MRZ data
            attrs.update(parsed_data)

        # Preserve required fields for manual creation
        # and full updates without MRZ
        if self.instance is None or (
            not self.partial and not (line1 and line2)
        ):
            required_fields = [
                "full_name",
                "passport_number",
                "nationality",
                "date_of_birth",
            ]

            missing_fields = {
                field: ["This field is required."]
                for field in required_fields
                if not attrs.get(field)
            }

            if missing_fields:
                raise serializers.ValidationError(missing_fields)

        # Check duplicate passport number
        passport = attrs.get("passport_number")

        if passport:
            existing = Mutamer.objects.filter(
                passport_number__iexact=passport
            )

            # Exclude the current Mutamer during updates
            if self.instance:
                existing = existing.exclude(pk=self.instance.pk)

            if existing.exists():
                raise serializers.ValidationError({
                    "passport_number": [
                        "A Mutamer with this passport number already exists."
                    ]
                })

        return attrs


class UmrahGroupSerializer(serializers.ModelSerializer):
    mutamers_count = serializers.IntegerField(read_only=True)
    created_by = serializers.ReadOnlyField(source="created_by.username")
    mutamers = MutamerSerializer(many=True, read_only=True)

    class Meta:
        model = UmrahGroup
        fields = [
            "id",
            "name",
            "departure_date",
            "return_date",
            "status",
            "created_by",
            "mutamers_count",
            "mutamers",
            "created_at",
        ]
        read_only_fields = [
            "id",
            "created_by",
            "created_at",
        ]

    def validate(self, attrs):
        departure = attrs.get(
            "departure_date",
            getattr(self.instance, "departure_date", None)
        )

        return_date = attrs.get(
            "return_date",
            getattr(self.instance, "return_date", None)
        )

        if departure and return_date and return_date < departure:
            raise serializers.ValidationError({
                "return_date": "Return date cannot be before departure date."
            })

        new_status = attrs.get(
            "status",
            getattr(self.instance, "status", None)
        )

        if new_status == "active" and self.instance is None:
            raise serializers.ValidationError({
                "status": "A group cannot be created as active."
            })

        is_becoming_active = (
            self.instance is not None
            and self.instance.status != "active"
            and new_status == "active"
        )

        if is_becoming_active:
            mutamers = self.instance.mutamers.all()

            if not mutamers.exists():
                raise serializers.ValidationError({
                    "status": "An empty group cannot be activated."
                })

            missing_images = [
                mutamer.full_name
                for mutamer in mutamers
                if not mutamer.passport_image
            ]

            if missing_images:
                raise serializers.ValidationError({
                    "status": (
                        "Cannot activate group. Missing passport images for: "
                        + ", ".join(missing_images)
                    )
                })

        return attrs


class UmrahGroupListSerializer(serializers.ModelSerializer):
    mutamers_count = serializers.IntegerField(read_only=True)
    created_by = serializers.ReadOnlyField(source="created_by.username")

    class Meta:
        model = UmrahGroup
        fields = [
            "id",
            "name",
            "departure_date",
            "return_date",
            "status",
            "created_by",
            "mutamers_count",
            "created_at",
        ]


class LoginSerializer(serializers.Serializer):
    username = serializers.CharField(
        required=True,
        allow_blank=False
    )

    password = serializers.CharField(
        required=True,
        write_only=True
    )


class MutamerIDSerializer(serializers.Serializer):
    mutamer_id = serializers.IntegerField(min_value=1)


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True)

    class Meta:
        model = User
        fields = ["id", "username", "email", "password"]

    def validate_password(self, value):
        validate_password(value)
        return value

    def create(self, validated_data):
        return User.objects.create_user(
            username=validated_data["username"],
            email=validated_data.get("email", ""),
            password=validated_data["password"],
        )
