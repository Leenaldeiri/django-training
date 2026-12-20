
from django.contrib.auth import authenticate
from django.contrib.auth.decorators import login_required
from django.core.paginator import Paginator
from django.db.models import Q, Count
from django.shortcuts import get_object_or_404, render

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


@login_required
def groups_page(request):
    groups = _get_user_group_queryset(request.user)

    selected_status = (
        request.GET.get("status") or ""
    ).strip()

    selected_search = (
        request.GET.get("search") or ""
    ).strip()

    groups, error = _filter_groups(
        groups,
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
                "error": error,
            },
            status=400,
        )

    groups = groups.order_by("departure_date", "id")

    results_count = groups.count()

    return render(
        request,
        "groups/list.html",
        {
            "groups": groups,
            "selected_status": selected_status,
            "selected_search": selected_search,
            "results_count": results_count,
            "error": None,
        },
    )


@login_required
def group_detail_page(request, pk):
    group = get_object_or_404(
        _get_user_group_queryset(request.user),
        pk=pk
    )

    mutamers = group.mutamers.all().order_by("id")

    return render(
        request,
        "groups/detail.html",
        {"group": group, "mutamers": mutamers},
    )


@api_view(["GET", "POST"])
@permission_classes([IsAuthenticated])
def mutamer_list(request):

    if request.method == "GET":
        qs = Mutamer.objects.select_related("group").order_by(
            "-created_at", "-id"
        )

        search = (request.query_params.get("search") or "").strip()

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
                    {
                        "group": (
                            "Group ID must be a valid positive integer."
                        )
                    },
                    status=status.HTTP_400_BAD_REQUEST
                )

            qs = qs.filter(group_id=group_id)

        page_number = request.query_params.get("page", 1)

        paginator = Paginator(qs, 10)
        page_obj = paginator.get_page(page_number)

        serializer = MutamerSerializer(
            page_obj.object_list,
            many=True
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

    if request.method == "POST":
        serializer = MutamerSerializer(data=request.data)

        if serializer.is_valid():
            serializer.save()

            return Response(
                serializer.data,
                status=status.HTTP_201_CREATED
            )

        return Response(
            serializer.errors,
            status=status.HTTP_400_BAD_REQUEST
        )


@api_view(["GET", "PUT", "PATCH", "DELETE"])
@permission_classes([IsAuthenticated])
def mutamer_detail(request, pk):

    mutamer = Mutamer.objects.filter(pk=pk).first()

    if not mutamer:
        return Response(
            {"error": "Mutamer not found."},
            status=status.HTTP_404_NOT_FOUND,
        )

    if request.method == "GET":
        serializer = MutamerSerializer(mutamer)

        return Response(
            serializer.data,
            status=status.HTTP_200_OK
        )

    if request.method == "PUT":
        serializer = MutamerSerializer(
            mutamer,
            data=request.data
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

    if request.method == "PATCH":
        serializer = MutamerSerializer(
            mutamer,
            data=request.data,
            partial=True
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
        if not _is_admin(request.user):
            return Response(
                {
                    "detail": (
                        "Only admin users can delete a Mutamer."
                    )
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        mutamer.delete()

        return Response(
            status=status.HTTP_204_NO_CONTENT
        )


@api_view(["GET", "POST"])
@permission_classes([IsAuthenticated])
def group_list(request):

    if request.method == "GET":
        groups = _get_user_group_queryset(request.user)

        selected_status = (
            request.query_params.get("status") or ""
        ).strip()

        selected_search = (
            request.query_params.get("search") or ""
        ).strip()

        groups, error = _filter_groups(
            groups,
            selected_status,
            selected_search
        )

        if error:
            return Response(
                {"status": error},
                status=status.HTTP_400_BAD_REQUEST
            )

        groups = groups.order_by("departure_date", "id")

        serializer = UmrahGroupListSerializer(
            groups,
            many=True
        )

        return Response(
            serializer.data,
            status=status.HTTP_200_OK
        )

    if request.method == "POST":
        serializer = UmrahGroupSerializer(
            data=request.data
        )

        if serializer.is_valid():
            new_group = serializer.save(
                created_by=request.user
            )

            group = _get_user_group_queryset(
                request.user
            ).get(pk=new_group.pk)

            return Response(
                UmrahGroupSerializer(group).data,
                status=status.HTTP_201_CREATED
            )

        return Response(
            serializer.errors,
            status=status.HTTP_400_BAD_REQUEST
        )


@api_view(["GET", "PUT", "PATCH", "DELETE"])
@permission_classes([IsAuthenticated])
def group_detail(request, pk):

    group = _get_user_group_queryset(
        request.user
    ).filter(pk=pk).first()

    if not group:
        return Response(
            {"error": "Group not found."},
            status=status.HTTP_404_NOT_FOUND,
        )

    if request.method == "GET":
        serializer = UmrahGroupSerializer(group)

        return Response(
            serializer.data,
            status=status.HTTP_200_OK
        )

    if request.method == "PUT":
        serializer = UmrahGroupSerializer(
            group,
            data=request.data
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

    if request.method == "PATCH":
        serializer = UmrahGroupSerializer(
            group,
            data=request.data,
            partial=True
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

        return Response(
            status=status.HTTP_204_NO_CONTENT
        )


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def group_add_mutamer(request, pk):

    group = _get_user_group_queryset(
        request.user
    ).filter(pk=pk).first()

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
            {
                "detail": (
                    "Cannot add Mutamers to a completed group."
                )
            },
            status=status.HTTP_400_BAD_REQUEST,
        )

    mutamer = get_object_or_404(
        Mutamer,
        pk=mutamer_id
    )

    if mutamer.group_id and mutamer.group_id != group.id:
        return Response(
            {
                "detail": (
                    "Mutamer is already in another group."
                )
            },
            status=status.HTTP_400_BAD_REQUEST,
        )

    mutamer.group = group
    mutamer.save(update_fields=["group"])

    group = _get_user_group_queryset(
        request.user
    ).get(pk=pk)

    serializer = UmrahGroupSerializer(group)

    return Response(
        serializer.data,
        status=status.HTTP_200_OK
    )


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def group_remove_mutamer(request, pk):

    group = _get_user_group_queryset(
        request.user
    ).filter(pk=pk).first()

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

    mutamer = get_object_or_404(
        Mutamer,
        pk=mutamer_id
    )

    if mutamer.group_id == group.id:
        mutamer.group = None
        mutamer.save(update_fields=["group"])

    group = _get_user_group_queryset(
        request.user
    ).get(pk=pk)

    serializer = UmrahGroupSerializer(group)

    return Response(
        serializer.data,
        status=status.HTTP_200_OK
    )


class RegisterView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)

        if serializer.is_valid():
            user = serializer.save()

            token, _ = Token.objects.get_or_create(
                user=user
            )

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

        token, _ = Token.objects.get_or_create(
            user=user
        )

        return Response(
            {"token": token.key},
            status=status.HTTP_200_OK
        )


class LogoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        Token.objects.filter(
            user=request.user
        ).delete()

        return Response(
            {"message": "Logged out successfully"},
            status=status.HTTP_200_OK,
        )
