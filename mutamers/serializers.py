from rest_framework import serializers
from .models import Mutamer


class MutamerSerializer(serializers.ModelSerializer):
    class Meta:
        model = Mutamer
        fields = [
            "id",
            "full_name",
            "passport_number",
            "nationality",
            "date_of_birth",
            "created_at",
        ]
        read_only_fields = ["id", "created_at"]