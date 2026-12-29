from django.urls import path
from .views import LoginView, LogoutView, RegisterView
from . import views

urlpatterns = [
    path("mutamers/", views.mutamer_list, name="mutamer-list"),
    path("mutamers/<int:pk>/", views.mutamer_detail, name="mutamer-detail"),
    path("groups/", views.group_list, name="group-list"),
    path("groups/<int:pk>/", views.group_detail, name="group-detail"),
    path("groups/<int:pk>/add-mutamer/", views.group_add_mutamer, name="group-add-mutamer"),
    path("groups/<int:pk>/remove-mutamer/", views.group_remove_mutamer, name="group-remove-mutamer"),
    path("auth/register/", RegisterView.as_view(), name="register"),
    path("auth/login/", LoginView.as_view(), name="login"),
    path("auth/logout/", LogoutView.as_view(), name="logout"),
    path("mutamers/<int:pk>/upload-passport/",
    views.upload_passport_image,
    name="upload-passport",),
    path("mutamers/<int:pk>/passport-image/",
    views.delete_passport_image,
    name="delete-passport-image",),
    path("auth/me/", views.current_user, name="current-user"),
    path("dashboard/", views.dashboard_stats, name="dashboard-stats"),
    path( "mutamers/parse-mrz/",
    views.parse_mrz_api,
    name="parse-mrz",),
     path(
    "groups/<int:pk>/import-mrz/",
    views.import_mrz,
    name="group-import-mrz",),
    path("mutamers/nationalities/",
    views.mutamer_nationalities,
    name="mutamer-nationalities",
),
]