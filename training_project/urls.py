from django.contrib import admin
from django.contrib.auth import views as auth_views
from django.urls import include, path
from django.conf import settings
from django.conf.urls.static import static

from mutamers import views as mutamer_views

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/", include("mutamers.urls")),

    path(
        "login/",
        auth_views.LoginView.as_view(
            template_name="registration/login.html"
        ),
        name="login-page",
    ),
    path(
        "logout/",
        auth_views.LogoutView.as_view(),
        name="logout-page",
    ),

    # JavaScript Dashboard
    path(
        "app/",
        mutamer_views.dashboard_app,
        name="dashboard-app",
    ),

    # Groups pages
    path(
        "groups/",
        mutamer_views.groups_page,
        name="groups-page",
    ),
    path(
        "groups/<int:pk>/",
        mutamer_views.group_detail_page,
        name="group-detail-page",
    ),
    path(
        "app/groups/",
        mutamer_views.groups_app,
        name="groups-app",
    ),
    path(
        "app/groups/<int:pk>/",
        mutamer_views.group_detail_app,
        name="group-detail-app",
    ),

    # Mutamers page
    path(
        "app/mutamers/",
        mutamer_views.mutamers_app,
        name="mutamers-app",
    ),
]

# Serve uploaded media files during development
if settings.DEBUG:
    urlpatterns += static(
        settings.MEDIA_URL,
        document_root=settings.MEDIA_ROOT
    )