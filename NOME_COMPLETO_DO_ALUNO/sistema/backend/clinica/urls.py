from django.urls import path

from .views import (
    AgendamentoDetailView,
    AgendamentoListCreateView,
    AuthForgotPasswordView,
    AuthLoginView,
    AuthLogoutView,
    AuthMeView,
    AuthSetupView,
    AuthStatusView,
    DashboardView,
    HealthView,
    PetDetailView,
    PetListCreateView,
    TutorDetailView,
    TutorListCreateView,
    TutorRevealCpfView,
)

urlpatterns = [
    path("health", HealthView.as_view(), name="health"),
    path("auth/status", AuthStatusView.as_view(), name="auth-status"),
    path("auth/setup", AuthSetupView.as_view(), name="auth-setup"),
    path("auth/login", AuthLoginView.as_view(), name="auth-login"),
    path("auth/forgot-password", AuthForgotPasswordView.as_view(), name="auth-forgot"),
    path("auth/me", AuthMeView.as_view(), name="auth-me"),
    path("auth/logout", AuthLogoutView.as_view(), name="auth-logout"),
    path("dashboard", DashboardView.as_view(), name="dashboard"),
    path("tutores", TutorListCreateView.as_view(), name="tutores-list-create"),
    path("tutores/<int:pk>", TutorDetailView.as_view(), name="tutores-detail"),
    path("tutores/<int:pk>/cpf", TutorRevealCpfView.as_view(), name="tutores-reveal-cpf"),
    path("pets", PetListCreateView.as_view(), name="pets-list-create"),
    path("pets/<int:pk>", PetDetailView.as_view(), name="pets-detail"),
    path("agendamentos", AgendamentoListCreateView.as_view(), name="agendamentos-list-create"),
    path("agendamentos/<int:pk>", AgendamentoDetailView.as_view(), name="agendamentos-detail"),
]
