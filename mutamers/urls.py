from django.urls import path
from . import views

urlpatterns = [
    path("mutamers/", views.mutamer_list, name="mutamer-list"),
    path("mutamers/<int:pk>/", views.mutamer_detail, name="mutamer-detail"),
]