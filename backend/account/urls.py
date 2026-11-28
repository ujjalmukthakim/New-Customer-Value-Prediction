from django.urls import path
from .views import RegisterView,LoginView

from .views import (
    BranchListCreateView,
    BranchProductPriceView,
    CustomerListCreateView,
    DirectorReportView,
    LoginView,
    ManagerReportView,
    MyCustomerProfileView,
    ProductListView,
    RegisterView,
    SaleCreateView,
)

urlpatterns = [
    path("register/",RegisterView.as_view(),name="register"),
    path("login/",LoginView.as_view(),name="login"),
    path("customers/", CustomerListCreateView.as_view(), name="customers"),
    path("customers/me/", MyCustomerProfileView.as_view(), name="customer-me"),

    path("products/", ProductListView.as_view(), name="products"),
    path("sales/", SaleCreateView.as_view(), name="sales"),

    path("branches/", BranchListCreateView.as_view(), name="branches"),
    path(
        "branches/<int:branch_id>/products/<int:product_id>/price/",
        BranchProductPriceView.as_view(),
        name="branch-product-price",
    ),

    path("reports/manager/", ManagerReportView.as_view(), name="manager-report"),
    path("reports/director/", DirectorReportView.as_view(), name="director-report"),
]
