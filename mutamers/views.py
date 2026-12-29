
from io import BytesIO
import warnings
import calendar
from datetime import date

from .mrz import parse_mrz
from .countries import get_country_name
from PIL import Image, UnidentifiedImageError

from django.contrib import messages
from django.contrib.auth import authenticate
from django.contrib.auth.decorators import login_required
from django.core.paginator import Paginator
from django.db.models import Q, Count
from django.shortcuts import get_object_or_404, render, redirect
from django.utils import timezone

from rest_framework import status
from rest_framework.authtoken.models import Token
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle
from rest_framework.views import APIView

from .models import Mutamer, UmrahGroup
from .serializers import (
    LoginSerializer,
    MutamerSerializer,
    MutamerIDSerializer,
    RegisterSerializer,
    UmrahGroupSerializer,
    UmrahGroupListSerializer,
)


class LoginRateThrottle(AnonRateThrottle):
    scope = "login"


# --------------------------------------------------
# General helper functions
# --------------------------------------------------

def _is_admin(user):
    return bool(user and (user.is_staff or user.is_superuser))


def _get_user_group_queryset(user):
    qs = (
        UmrahGroup.objects
        .select_related("created_by")
        .annotate(mutamers_count=Count("mutamers"))
        .prefetch_related("mutamers")
    )

    if _is_admin(user):
        return qs

    return qs.filter(created_by=user)


def _filter_groups(queryset, status_value="", search_value=""):
    allowed_statuses = ["draft", "active", "completed"]

    if status_value and status_value not in allowed_statuses:
        return None, (
            "Invalid status. Allowed values are: "
            "draft, active, completed."
        )

    if status_value:
        queryset = queryset.filter(status=status_value)

    if search_value:
        queryset = queryset.filter(name__icontains=search_value)

    return queryset, None


def _get_accessible_mutamer(user, pk):
    qs = Mutamer.objects.select_related(
        "group",
        "group__created_by",
        "created_by",
    )

    if _is_admin(user):
        return qs.filter(pk=pk).first()

    return qs.filter(
        Q(created_by=user) |
        Q(group__created_by=user),
        pk=pk,
    ).first()


# --------------------------------------------------
# Passport image validation and file handling
# --------------------------------------------------

def _validate_passport_image(uploaded_file):

    if not uploaded_file:
        return "Please select a passport image."

    if uploaded_file.size > 2 * 1024 * 1024:
        return "Image size must not exceed 2MB."

    allowed_extensions = [".jpg", ".jpeg", ".png"]

    file_extension = (
        uploaded_file.name.lower().rsplit(".", 1)[-1]
        if "." in uploaded_file.name
        else ""
    )

    if f".{file_extension}" not in allowed_extensions:
        return "Only JPG and PNG images are allowed."

    expected_formats = {
        "jpg": "JPEG",
        "jpeg": "JPEG",
        "png": "PNG",
    }

    try:
        with warnings.catch_warnings():
            warnings.simplefilter(
                "error",
                Image.DecompressionBombWarning
            )

            image = Image.open(uploaded_file)

            if image.format != expected_formats[file_extension]:
                uploaded_file.seek(0)
                return (
                    "File extension does not match "
                    "the actual image format."
                )

            width, height = image.size

            if width * height > 25_000_000:
                uploaded_file.seek(0)
                return "Image dimensions are too large."

            if width < 300 or height < 200:
                uploaded_file.seek(0)
                return (
                    "Image dimensions must be at least "
                    "300x200 pixels."
                )

            image.verify()

        uploaded_file.seek(0)

    except (
        UnidentifiedImageError,
        Image.DecompressionBombError,
        Image.DecompressionBombWarning,
        OSError,
        ValueError,
        KeyError
    ):
        uploaded_file.seek(0)
        return (
            "Invalid or excessively large image. "
            "Please upload a valid JPG or PNG image."
        )

    return None


def _save_passport_image(mutamer, uploaded_file):

    old_image_name = None

    if mutamer.passport_image:
        old_image_name = mutamer.passport_image.name

    mutamer.passport_image.save(
        uploaded_file.name,
        uploaded_file,
        save=True
    )

    if old_image_name:
        mutamer.passport_image.storage.delete(old_image_name)


def _delete_passport_image(mutamer):

    if mutamer.passport_image:
        mutamer.passport_image.delete(save=False)
        mutamer.passport_image = None
        mutamer.save(update_fields=["passport_image"])


# --------------------------------------------------
# Date helper
# --------------------------------------------------

def add_months(value, months):
    month = value.month - 1 + months
    year = value.year + month // 12
    month = month % 12 + 1
    day = min(
        value.day,
        calendar.monthrange(year, month)[1]
    )

    return date(year, month, day)


# --------------------------------------------------
# Groups web pages
# --------------------------------------------------

@login_required
def groups_page(request):

    all_groups = _get_user_group_queryset(request.user)

    summary = all_groups.aggregate(
        total=Count("id", distinct=True),
        draft=Count("id", filter=Q(status="draft"), distinct=True),
        active=Count("id", filter=Q(status="active"), distinct=True),
        completed=Count("id", filter=Q(status="completed"), distinct=True),
    )

    selected_status = (
        request.GET.get("status") or ""
    ).strip()

    selected_search = (
        request.GET.get("search") or ""
    ).strip()

    groups, error = _filter_groups(
        all_groups,
        selected_status,
        selected_search
    )

    if error:
        return render(
            request,
            "groups/list.html",
            {
                "groups": [],
                "selected_status": selected_status,
                "selected_search": selected_search,
                "results_count": 0,
                "summary": summary,
                "error": error,
            },
            status=400,
        )

    groups = groups.order_by("departure_date", "id")

    return render(
        request,
        "groups/list.html",
        {
            "groups": groups,
            "selected_status": selected_status,
            "selected_search": selected_search,
            "results_count": groups.count(),
            "summary": summary,
            "error": None,
        },
    )


@login_required
def group_detail_page(request, pk):

    group = get_object_or_404(
        _get_user_group_queryset(request.user),
        pk=pk
    )

    if request.method == "POST":

        if request.POST.get("action") == "activate":

            if group.status != "draft":
                messages.error(
                    request,
                    "Only draft groups can be activated."
                )

                return redirect("group-detail-page", pk=group.pk)

            serializer = UmrahGroupSerializer(
                group,
                data={"status": "active"},
                partial=True
            )

            if serializer.is_valid():
                serializer.save()

                messages.success(
                    request,
                    "Group activated successfully."
                )

            else:
                activation_errors = serializer.errors.get(
                    "status",
                    ["Unable to activate this group."]
                )

                if isinstance(activation_errors, (list, tuple)):
                    error_message = " ".join(
                        str(error) for error in activation_errors
                    )
                else:
                    error_message = str(activation_errors)

                messages.error(request, error_message)

            return redirect("group-detail-page", pk=group.pk)

        mutamer_id = request.POST.get("mutamer_id")
        uploaded_file = request.FILES.get("passport_image")

        if not mutamer_id:
            messages.error(request, "Please select a Mutamer.")
            return redirect("group-detail-page", pk=group.pk)

        try:
            mutamer_id = int(mutamer_id)

            if mutamer_id < 1:
                raise ValueError

        except (TypeError, ValueError):
            messages.error(
                request,
                "Invalid Mutamer ID. Please select a valid Mutamer."
            )
            return redirect("group-detail-page", pk=group.pk)

        mutamer = get_object_or_404(
            Mutamer,
            pk=mutamer_id,
            group_id=group.pk
        )

        error = _validate_passport_image(uploaded_file)

        if error:
            messages.error(request, f"{mutamer.full_name}: {error}")
        else:
            _save_passport_image(mutamer, uploaded_file)

            messages.success(
                request,
                f"Passport image uploaded successfully for {mutamer.full_name}."
            )

        return redirect("group-detail-page", pk=group.pk)

    mutamers = Mutamer.objects.filter(
        group_id=group.pk
    ).order_by("id")

    total_mutamers = mutamers.count()

    uploaded_count = mutamers.exclude(
        passport_image=""
    ).exclude(
        passport_image__isnull=True
    ).count()

    return render(
        request,
        "groups/detail.html",
        {
            "group": group,
            "mutamers": mutamers,
            "total_mutamers": total_mutamers,
            "uploaded_count": uploaded_count,
        },
    )


# --------------------------------------------------
# Mutamer API
# --------------------------------------------------

@api_view(["GET", "POST"])
@permission_classes([IsAuthenticated])
def mutamer_list(request):

    if request.method == "GET":

        qs = Mutamer.objects.select_related(
            "group",
            "group__created_by",
            "created_by",
        )

        if not _is_admin(request.user):
            qs = qs.filter(
                Q(created_by=request.user) |
                Q(group__created_by=request.user)
            )

        qs = qs.order_by("-created_at", "-id")

        search = (
            request.query_params.get("search") or ""
        ).strip()

        if search:
            qs = qs.filter(
                Q(full_name__icontains=search)
                | Q(passport_number__icontains=search)
            )

        nationality = (
            request.query_params.get("nationality") or ""
        ).strip()

        if nationality:
            qs = qs.filter(nationality__iexact=nationality)

        # Passport expiry filter - Task 14 Part 8
        expiry = request.query_params.get("expiry")

        if expiry is not None:
            expiry = expiry.strip().lower()

            if expiry not in ["expired", "soon", "valid"]:
                return Response(
                    {
                        "expiry": (
                            "Invalid value. Use expired, soon, or valid."
                        )
                    },
                    status=status.HTTP_400_BAD_REQUEST
                )

            today = timezone.localdate()
            six_months_later = add_months(today, 6)

            if expiry == "expired":
                qs = qs.filter(passport_expiry_date__lt=today)

            elif expiry == "soon":
                qs = qs.filter(
                    passport_expiry_date__gte=today,
                    passport_expiry_date__lte=six_months_later
                )

            elif expiry == "valid":
                qs = qs.filter(
                    passport_expiry_date__gt=six_months_later
                )

        group_id = (
            request.query_params.get("group") or ""
        ).strip()

        if group_id:
            try:
                group_id = int(group_id)

                if group_id < 1:
                    raise ValueError

            except (ValueError, TypeError):
                return Response(
                    {"group": "Group ID must be a valid positive integer."},
                    status=status.HTTP_400_BAD_REQUEST
                )

            qs = qs.filter(group_id=group_id)

        has_image = (
            request.query_params.get("has_image") or ""
        ).strip().lower()

        if has_image:
            if has_image == "true":
                qs = qs.exclude(
                    passport_image=""
                ).exclude(
                    passport_image__isnull=True
                )

            elif has_image == "false":
                qs = qs.filter(
                    Q(passport_image="")
                    | Q(passport_image__isnull=True)
                )

            else:
                return Response(
                    {"has_image": "Invalid value. Use true or false."},
                    status=status.HTTP_400_BAD_REQUEST
                )

        paginator = Paginator(qs, 10)
        page_obj = paginator.get_page(
            request.query_params.get("page", 1)
        )

        serializer = MutamerSerializer(
            page_obj.object_list,
            many=True,
            context={"request": request}
        )

        return Response(
            {
                "count": paginator.count,
                "num_pages": paginator.num_pages,
                "current_page": page_obj.number,
                "next": (
                    page_obj.next_page_number()
                    if page_obj.has_next()
                    else None
                ),
                "previous": (
                    page_obj.previous_page_number()
                    if page_obj.has_previous()
                    else None
                ),
                "results": serializer.data,
            },
            status=status.HTTP_200_OK,
        )

    serializer = MutamerSerializer(
        data=request.data,
        context={"request": request}
    )

    if serializer.is_valid():
        mutamer = serializer.save(
            created_by=request.user
        )

        return Response(
            MutamerSerializer(
                mutamer,
                context={"request": request}
            ).data,
            status=status.HTTP_201_CREATED
        )

    return Response(
        serializer.errors,
        status=status.HTTP_400_BAD_REQUEST
    )


# --------------------------------------------------
# Mutamer Nationalities API - Task 14 Part 7
# --------------------------------------------------

@api_view(["GET"])
@permission_classes([IsAuthenticated])
def mutamer_nationalities(request):

    qs = Mutamer.objects.all()

    if not _is_admin(request.user):
        qs = qs.filter(
            Q(created_by=request.user) |
            Q(group__created_by=request.user)
        )

    nationalities = (
        qs.exclude(nationality__isnull=True)
        .exclude(nationality__exact="")
        .values("nationality")
        .annotate(count=Count("id"))
        .order_by("nationality")
    )

    data = [
        {
            "code": item["nationality"],
            "name": get_country_name(item["nationality"]),
            "count": item["count"],
        }
        for item in nationalities
    ]

    return Response(
        data,
        status=status.HTTP_200_OK
    )


@api_view(["GET", "PUT", "PATCH", "DELETE"])
@permission_classes([IsAuthenticated])
def mutamer_detail(request, pk):

    if request.method == "DELETE" and not _is_admin(request.user):
        return Response(
            {"detail": "Only admin users can delete a Mutamer."},
            status=status.HTTP_403_FORBIDDEN,
        )

    mutamer = _get_accessible_mutamer(request.user, pk)

    if not mutamer:
        return Response(
            {"error": "Mutamer not found."},
            status=status.HTTP_404_NOT_FOUND,
        )

    if request.method == "GET":
        serializer = MutamerSerializer(
            mutamer,
            context={"request": request}
        )

        return Response(
            serializer.data,
            status=status.HTTP_200_OK
        )

    if request.method in ["PUT", "PATCH"]:

        serializer = MutamerSerializer(
            mutamer,
            data=request.data,
            partial=(request.method == "PATCH"),
            context={"request": request}
        )

        if serializer.is_valid():
            serializer.save()

            return Response(
                serializer.data,
                status=status.HTTP_200_OK
            )

        return Response(
            serializer.errors,
            status=status.HTTP_400_BAD_REQUEST
        )

    if request.method == "DELETE":
        mutamer.delete()

        return Response(
            status=status.HTTP_204_NO_CONTENT
        )


# --------------------------------------------------
# Passport image upload API
# --------------------------------------------------

@api_view(["POST"])
@permission_classes([IsAuthenticated])
def upload_passport_image(request, pk):

    mutamer = _get_accessible_mutamer(request.user, pk)

    if not mutamer:
        return Response(
            {"error": "Mutamer not found."},
            status=status.HTTP_404_NOT_FOUND
        )

    uploaded_file = request.FILES.get("passport_image")

    error = _validate_passport_image(uploaded_file)

    if error:
        return Response(
            {"error": error},
            status=status.HTTP_400_BAD_REQUEST
        )

    _save_passport_image(mutamer, uploaded_file)

    serializer = MutamerSerializer(
        mutamer,
        context={"request": request}
    )

    return Response(
        {
            "message": "Passport image uploaded successfully.",
            "mutamer": serializer.data,
        },
        status=status.HTTP_200_OK
    )


# --------------------------------------------------
# Passport image delete API
# --------------------------------------------------

@api_view(["DELETE"])
@permission_classes([IsAuthenticated])
def delete_passport_image(request, pk):

    mutamer = _get_accessible_mutamer(request.user, pk)

    if not mutamer:
        return Response(
            {"error": "Mutamer not found."},
            status=status.HTTP_404_NOT_FOUND
        )

    if not mutamer.passport_image:
        return Response(
            {"error": "Mutamer does not have a passport image."},
            status=status.HTTP_404_NOT_FOUND
        )

    if mutamer.group and mutamer.group.status == "active":
        return Response(
            {
                "error": (
                    "Cannot delete passport image of a Mutamer "
                    "in an active group."
                )
            },
            status=status.HTTP_400_BAD_REQUEST
        )

    _delete_passport_image(mutamer)

    return Response(
        {"message": "Passport image deleted successfully."},
        status=status.HTTP_200_OK
    )


# --------------------------------------------------
# Group API
# --------------------------------------------------

@api_view(["GET", "POST"])
@permission_classes([IsAuthenticated])
def group_list(request):

    if request.method == "GET":

        groups = _get_user_group_queryset(request.user)

        groups, error = _filter_groups(
            groups,
            (request.query_params.get("status") or "").strip(),
            (request.query_params.get("search") or "").strip()
        )

        if error:
            return Response(
                {"status": error},
                status=status.HTTP_400_BAD_REQUEST
            )

        groups = groups.order_by("departure_date", "id")

        serializer = UmrahGroupListSerializer(groups, many=True)

        return Response(serializer.data, status=status.HTTP_200_OK)

    serializer = UmrahGroupSerializer(
        data=request.data,
        context={"request": request}
    )

    if serializer.is_valid():
        new_group = serializer.save(created_by=request.user)

        group = _get_user_group_queryset(
            request.user
        ).get(pk=new_group.pk)

        return Response(
            UmrahGroupSerializer(
                group,
                context={"request": request}
            ).data,
            status=status.HTTP_201_CREATED
        )

    return Response(
        serializer.errors,
        status=status.HTTP_400_BAD_REQUEST
    )


@api_view(["GET", "PUT", "PATCH", "DELETE"])
@permission_classes([IsAuthenticated])
def group_detail(request, pk):

    group = _get_user_group_queryset(request.user).filter(pk=pk).first()

    if not group:
        return Response(
            {"error": "Group not found."},
            status=status.HTTP_404_NOT_FOUND,
        )

    if request.method == "GET":
        serializer = UmrahGroupSerializer(
            group,
            context={"request": request}
        )

        return Response(serializer.data, status=status.HTTP_200_OK)

    if request.method in ["PUT", "PATCH"]:

        serializer = UmrahGroupSerializer(
            group,
            data=request.data,
            partial=(request.method == "PATCH"),
            context={"request": request}
        )

        if serializer.is_valid():
            serializer.save()

            return Response(
                serializer.data,
                status=status.HTTP_200_OK
            )

        return Response(
            serializer.errors,
            status=status.HTTP_400_BAD_REQUEST
        )

    if request.method == "DELETE":
        group.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


# --------------------------------------------------
# Add Mutamer to group
# --------------------------------------------------

@api_view(["POST"])
@permission_classes([IsAuthenticated])
def group_add_mutamer(request, pk):

    group = _get_user_group_queryset(request.user).filter(pk=pk).first()

    if not group:
        return Response(
            {"error": "Group not found."},
            status=status.HTTP_404_NOT_FOUND
        )

    id_serializer = MutamerIDSerializer(data=request.data)

    if not id_serializer.is_valid():
        return Response(
            id_serializer.errors,
            status=status.HTTP_400_BAD_REQUEST
        )

    mutamer_id = id_serializer.validated_data["mutamer_id"]

    if group.status == "completed":
        return Response(
            {"detail": "Cannot add Mutamers to a completed group."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    mutamer = Mutamer.objects.select_related(
        "group",
        "group__created_by",
        "created_by",
    ).filter(pk=mutamer_id).first()

    if not mutamer:
        return Response(
            {"error": "Mutamer not found."},
            status=status.HTTP_404_NOT_FOUND
        )

    if not _is_admin(request.user):
        if mutamer.created_by_id != request.user.id:
            if (
                not mutamer.group_id
                or mutamer.group.created_by_id != request.user.id
            ):
                return Response(
                    {"error": "Mutamer not found."},
                    status=status.HTTP_404_NOT_FOUND
                )

    if group.status == "active" and not mutamer.passport_image:
        return Response(
            {
                "detail": (
                    "Cannot add a Mutamer without a passport image "
                    "to an active group."
                )
            },
            status=status.HTTP_400_BAD_REQUEST,
        )

    if mutamer.group_id and mutamer.group_id != group.id:
        return Response(
            {"detail": "Mutamer is already in another group."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    if mutamer.passport_expiry_date:
        minimum_expiry_date = add_months(group.departure_date, 6)

        if mutamer.passport_expiry_date < minimum_expiry_date:
            return Response(
                {
                    "passport_expiry_date": [
                        f"Passport must be valid until at least "
                        f"{minimum_expiry_date.isoformat()}."
                    ]
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

    mutamer.group = group
    mutamer.save(update_fields=["group"])

    group = _get_user_group_queryset(request.user).get(pk=pk)

    serializer = UmrahGroupSerializer(
        group,
        context={"request": request}
    )

    return Response(serializer.data, status=status.HTTP_200_OK)


# --------------------------------------------------
# Remove Mutamer from group
# --------------------------------------------------

@api_view(["POST"])
@permission_classes([IsAuthenticated])
def group_remove_mutamer(request, pk):

    group = _get_user_group_queryset(request.user).filter(pk=pk).first()

    if not group:
        return Response(
            {"error": "Group not found."},
            status=status.HTTP_404_NOT_FOUND
        )

    id_serializer = MutamerIDSerializer(data=request.data)

    if not id_serializer.is_valid():
        return Response(
            id_serializer.errors,
            status=status.HTTP_400_BAD_REQUEST
        )

    mutamer_id = id_serializer.validated_data["mutamer_id"]

    mutamer = Mutamer.objects.filter(
        pk=mutamer_id,
        group_id=group.id
    ).first()

    if not mutamer:
        return Response(
            {"error": "Mutamer not found in this group."},
            status=status.HTTP_404_NOT_FOUND
        )

    mutamer.group = None
    mutamer.save(update_fields=["group"])

    group = _get_user_group_queryset(request.user).get(pk=pk)

    serializer = UmrahGroupSerializer(
        group,
        context={"request": request}
    )

    return Response(serializer.data, status=status.HTTP_200_OK)


# --------------------------------------------------
# Registration
# --------------------------------------------------

class RegisterView(APIView):

    authentication_classes = []
    permission_classes = [AllowAny]

    def post(self, request):

        serializer = RegisterSerializer(data=request.data)

        if serializer.is_valid():
            user = serializer.save()

            token, _ = Token.objects.get_or_create(user=user)

            return Response(
                {
                    "message": "Registered successfully",
                    "user": {
                        "id": user.id,
                        "username": user.username,
                        "email": user.email,
                    },
                    "token": token.key,
                },
                status=status.HTTP_201_CREATED,
            )

        return Response(
            serializer.errors,
            status=status.HTTP_400_BAD_REQUEST
        )


# --------------------------------------------------
# Login
# --------------------------------------------------

class LoginView(APIView):

    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [LoginRateThrottle]

    def post(self, request):

        serializer = LoginSerializer(data=request.data)

        if not serializer.is_valid():
            return Response(
                serializer.errors,
                status=status.HTTP_400_BAD_REQUEST
            )

        username = serializer.validated_data["username"]
        password = serializer.validated_data["password"]

        user = authenticate(
            request,
            username=username,
            password=password
        )

        if user is None:
            return Response(
                {"detail": "Invalid credentials"},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        token, _ = Token.objects.get_or_create(user=user)

        return Response(
            {"token": token.key},
            status=status.HTTP_200_OK
        )


# --------------------------------------------------
# Logout
# --------------------------------------------------

class LogoutView(APIView):

    permission_classes = [IsAuthenticated]

    def post(self, request):

        Token.objects.filter(user=request.user).delete()

        return Response(
            {"message": "Logged out successfully"},
            status=status.HTTP_200_OK,
        )


# --------------------------------------------------
# Current User API
# --------------------------------------------------

@api_view(["GET"])
@permission_classes([IsAuthenticated])
def current_user(request):

    return Response(
        {
            "id": request.user.id,
            "username": request.user.username,
            "is_admin": _is_admin(request.user),
        },
        status=status.HTTP_200_OK
    )


# --------------------------------------------------
# Dashboard Statistics API
# --------------------------------------------------

@api_view(["GET"])
@permission_classes([IsAuthenticated])
def dashboard_stats(request):

    groups = _get_user_group_queryset(request.user)

    mutamers = Mutamer.objects.select_related(
        "group",
        "created_by"
    )

    if not _is_admin(request.user):
        mutamers = mutamers.filter(
            Q(created_by=request.user) |
            Q(group__created_by=request.user)
        )

    total_groups = groups.count()

    groups_by_status = {
        "draft": groups.filter(status="draft").count(),
        "active": groups.filter(status="active").count(),
        "completed": groups.filter(status="completed").count(),
    }

    active_groups = groups_by_status["active"]

    total_mutamers = mutamers.count()

    # Passport expiry statistics - Task 14 Part 8
    today = timezone.localdate()
    six_months_later = add_months(today, 6)

    expiring_passports = mutamers.filter(
        passport_expiry_date__gte=today,
        passport_expiry_date__lte=six_months_later
    ).count()

    expired_passports = mutamers.filter(
        passport_expiry_date__lt=today
    ).count()

    # Mutamers by nationality - Top 5 + Other
    nationality_counts = list(
        mutamers.exclude(nationality__isnull=True)
        .exclude(nationality__exact="")
        .values("nationality")
        .annotate(count=Count("id"))
        .order_by("-count", "nationality")
    )

    top_nationalities = nationality_counts[:5]

    other_count = sum(
        item["count"]
        for item in nationality_counts[5:]
    )

    mutamers_by_nationality = [
        {
            "name": get_country_name(item["nationality"]),
            "count": item["count"],
        }
        for item in top_nationalities
    ]

    if other_count:
        mutamers_by_nationality.append({
            "name": "Other",
            "count": other_count,
        })

    missing_passports = mutamers.filter(
        Q(passport_image="")
        | Q(passport_image__isnull=True)
    ).count()

    uploaded_passports = total_mutamers - missing_passports

    next_30_days = today + timezone.timedelta(days=30)

    attention_groups = groups.filter(
        departure_date__gte=today,
        departure_date__lte=next_30_days,
    ).prefetch_related("mutamers").order_by("departure_date")

    attention_data = []

    for group in attention_groups:
        group_mutamers = group.mutamers.all()

        missing_mutamers = list(
            group_mutamers.filter(
                Q(passport_image="")
                | Q(passport_image__isnull=True)
            ).values("id", "full_name")
        )

        minimum_expiry_date = add_months(group.departure_date, 6)

        expiry_issue_mutamers = list(
            group_mutamers.filter(
                Q(passport_expiry_date__isnull=True)
                | Q(passport_expiry_date__lt=minimum_expiry_date)
            ).values("id", "full_name", "passport_expiry_date")
        )

        if missing_mutamers or expiry_issue_mutamers:
            attention_data.append({
                "id": group.id,
                "name": group.name,
                "departure_date": group.departure_date,
                "missing_passports_count": len(missing_mutamers),
                "missing_mutamers": missing_mutamers,
                "expiry_issue_count": len(expiry_issue_mutamers),
                "expiry_issue_mutamers": expiry_issue_mutamers,
                "minimum_expiry_date": minimum_expiry_date,
            })

    return Response(
        {
            "total_groups": total_groups,
            "active_groups": active_groups,
            "total_mutamers": total_mutamers,
            "uploaded_passports": uploaded_passports,
            "missing_passports": missing_passports,
            "expiring_passports": expiring_passports,
            "expired_passports": expired_passports,
            "groups_by_status": groups_by_status,
            "mutamers_by_nationality": mutamers_by_nationality,
            "attention_groups": attention_data,
        },
        status=status.HTTP_200_OK
    )


# --------------------------------------------------
# JavaScript Dashboard page
# --------------------------------------------------

def dashboard_app(request):
    return render(request, "app/index.html")


# --------------------------------------------------
# JavaScript Groups page
# --------------------------------------------------

def groups_app(request):
    return render(request, "app/groups.html")


# --------------------------------------------------
# JavaScript Group Details page
# --------------------------------------------------

def group_detail_app(request, pk):
    return render(request, "app/group_detail.html")


# --------------------------------------------------
# JavaScript Mutamers page
# --------------------------------------------------

def mutamers_app(request):
    return render(request, "app/mutamers.html")


# --------------------------------------------------
# Parse Passport MRZ API - Task 14 Part 6
# --------------------------------------------------

@api_view(["POST"])
@permission_classes([IsAuthenticated])
def parse_mrz_api(request):

    line1 = request.data.get("line1")
    line2 = request.data.get("line2")

    if not isinstance(line1, str) or not isinstance(line2, str):
        return Response(
            {"mrz": ["Both MRZ lines are required."]},
            status=status.HTTP_400_BAD_REQUEST
        )

    line1 = line1.strip().upper()
    line2 = line2.strip().upper()

    if not line1 or not line2:
        return Response(
            {"mrz": ["Both MRZ lines are required."]},
            status=status.HTTP_400_BAD_REQUEST
        )

    # Each MRZ line must contain exactly 44 characters.
    if len(line1) != 44 or len(line2) != 44:
        return Response(
            {
                "mrz": [
                    "Each MRZ line must contain exactly 44 characters."
                ]
            },
            status=status.HTTP_400_BAD_REQUEST
        )

    try:
        parsed_data = parse_mrz(line1, line2)

        passport_number = parsed_data.get("passport_number")

        if not passport_number:
            return Response(
                {"mrz": ["Could not extract passport number."]},
                status=status.HTTP_400_BAD_REQUEST
            )

        response_data = {
            **parsed_data,
            "is_expired": False,
            "expiry_message": None,
        }

        existing_mutamer = (
            Mutamer.objects
            .select_related("group", "created_by")
            .filter(passport_number=passport_number)
            .first()
        )

        if existing_mutamer:

            accessible_mutamer = _get_accessible_mutamer(
                request.user,
                existing_mutamer.id
            )

            if not accessible_mutamer:
                return Response(
                    {
                        "detail": "This passport is already registered."
                    },
                    status=status.HTTP_400_BAD_REQUEST
                )

            response_data["existing_mutamer"] = {
                "id": accessible_mutamer.id,
                "full_name": accessible_mutamer.full_name,
            }

        expiry_date = date.fromisoformat(
            parsed_data["passport_expiry_date"]
        )

        is_expired = expiry_date < timezone.localdate()

        response_data["is_expired"] = is_expired

        if is_expired:
            response_data["expiry_message"] = (
                f"This passport expired on {expiry_date.isoformat()}."
            )

        return Response(
            response_data,
            status=status.HTTP_200_OK
        )

    except ValueError as error:
        # Return each validation error as a separate list item.
        errors = [
            message.strip()
            for message in str(error).splitlines()
            if message.strip()
        ]

        return Response(
            {"mrz": errors},
            status=status.HTTP_400_BAD_REQUEST
        )


# --------------------------------------------------
# Bulk MRZ Import API - Task 14 Part 5 & 6
# --------------------------------------------------

@api_view(["POST"])
@permission_classes([IsAuthenticated])
def import_mrz(request, pk):

    group = _get_user_group_queryset(
        request.user
    ).filter(pk=pk).first()

    if not group:
        return Response(
            {"detail": "Group not found."},
            status=status.HTTP_404_NOT_FOUND
        )

    if group.status == "completed":
        return Response(
            {"detail": "Cannot import Mutamers into a completed group."},
            status=status.HTTP_400_BAD_REQUEST
        )

    mrz_text = request.data.get(
        "mrz_text",
        request.data.get("text", "")
    )

    if not isinstance(mrz_text, str) or not mrz_text.strip():
        return Response(
            {"detail": "MRZ text is required."},
            status=status.HTTP_400_BAD_REQUEST
        )

    # Ignore titles, descriptions, and empty lines.
    # Only accept MRZ lines containing exactly 44 characters.
    lines = [
        (number, line.strip().upper())
        for number, line in enumerate(
            mrz_text.splitlines(),
            start=1
        )
        if len(line.strip()) == 44
    ]

    if not lines:
        return Response(
            {
                "detail": (
                    "No valid MRZ lines found. "
                    "Each MRZ line must contain exactly 44 characters."
                )
            },
            status=status.HTTP_400_BAD_REQUEST
        )

    # Each passport consists of two MRZ lines.
    passport_count = (len(lines) + 1) // 2

    if passport_count > 50:
        return Response(
            {
                "detail": (
                    "You can import a maximum of "
                    "50 passports at once."
                )
            },
            status=status.HTTP_400_BAD_REQUEST
        )

    results = []
    created = 0
    updated = 0
    failed = 0

    for index in range(0, len(lines), 2):

        line_number, line1 = lines[index]

        passport_number = None
        full_name = None

        if index + 1 >= len(lines):

            results.append({
                "line": line_number,
                "status": "failed",
                "passport_number": None,
                "name": None,
                "errors": [
                    "The second MRZ line is missing."
                ]
            })

            failed += 1
            continue

        _, line2 = lines[index + 1]

        try:
            parsed_data = parse_mrz(line1, line2)

            passport_number = (
                parsed_data.get("passport_number") or ""
            ).strip().upper()

            full_name = parsed_data.get("full_name")

            if not passport_number:
                raise ValueError(
                    "Could not extract passport number."
                )

            expiry_date = date.fromisoformat(
                parsed_data["passport_expiry_date"]
            )

            minimum_expiry_date = add_months(
                group.departure_date,
                6
            )

            if expiry_date < minimum_expiry_date:
                raise ValueError(
                    "Passport must be valid until at least "
                    f"{minimum_expiry_date.isoformat()}."
                )

            existing_mutamer = Mutamer.objects.filter(
                passport_number__iexact=passport_number
            ).first()

            if existing_mutamer:

                existing_mutamer = _get_accessible_mutamer(
                    request.user,
                    existing_mutamer.id
                )

                if not existing_mutamer:
                    raise ValueError(
                        "This passport is already registered."
                    )

                if (
                    existing_mutamer.group_id
                    and existing_mutamer.group_id != group.id
                ):
                    raise ValueError(
                        "Mutamer is already in another group."
                    )

                if (
                    group.status == "active"
                    and not existing_mutamer.passport_image
                ):
                    raise ValueError(
                        "Cannot update a Mutamer without "
                        "a passport image in an active group."
                    )

                serializer = MutamerSerializer(
                    existing_mutamer,
                    data={
                        "mrz_line1": line1,
                        "mrz_line2": line2,
                    },
                    partial=True,
                    context={"request": request}
                )

                serializer.is_valid(raise_exception=True)
                serializer.save(group=group)

                updated += 1

                results.append({
                    "line": line_number,
                    "status": "updated",
                    "passport_number": passport_number,
                    "name": full_name,
                    "errors": []
                })

            else:

                if group.status == "active":
                    raise ValueError(
                        "Cannot import a Mutamer without "
                        "a passport image into an active group."
                    )

                serializer = MutamerSerializer(
                    data={
                        "mrz_line1": line1,
                        "mrz_line2": line2,
                    },
                    context={"request": request}
                )

                serializer.is_valid(raise_exception=True)

                serializer.save(
                    created_by=request.user,
                    group=group
                )

                created += 1

                results.append({
                    "line": line_number,
                    "status": "created",
                    "passport_number": passport_number,
                    "name": full_name,
                    "errors": []
                })

        except Exception as error:

            failed += 1
            errors = []

            if hasattr(error, "detail"):

                def collect_errors(value):
                    if isinstance(value, dict):
                        for item in value.values():
                            collect_errors(item)

                    elif isinstance(value, (list, tuple)):
                        for item in value:
                            collect_errors(item)

                    else:
                        errors.append(str(value))

                collect_errors(error.detail)

            else:
                errors = [
                    message.strip()
                    for message in str(error).splitlines()
                    if message.strip()
                ]

            results.append({
                "line": line_number,
                "status": "failed",
                "passport_number": passport_number,
                "name": full_name,
                "errors": errors
            })

    return Response(
        {
            "created": created,
            "updated": updated,
            "failed": failed,
            "results": results,
        },
        status=status.HTTP_200_OK
    )
