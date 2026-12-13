from django.urls import path
from .views import RegisterView,LoginView

from .views import (
    BranchListCreateView,
    BranchProductPriceView,
    CustomerListCreateView,
    DirectorReportView,
    InventoryAdjustView,
    InventoryListView,
    LoginView,
    ManagerReportView,
    MyCustomerProfileView,
    ProductListView,
    ProductCreateView,
    OnlineOrderView,
    BranchProductSetupView,
    StoreLocationListView,
    CustomerLocationUpdateView,
    RegisterView,
    SaleCreateView,
)

urlpatterns = [
    path("register/",RegisterView.as_view(),name="register"),
    path("login/",LoginView.as_view(),name="login"),
    path("customers/", CustomerListCreateView.as_view(), name="customers"),
    path("customers/me/", MyCustomerProfileView.as_view(), name="customer-me"),
    path("customers/location/", CustomerLocationUpdateView.as_view(), name="customer-location"),

    path("products/", ProductListView.as_view(), name="products"),
    path("products/manage/", ProductCreateView.as_view(), name="product-create"),
    path("inventory/", InventoryListView.as_view(), name="inventory"),
    path("inventory/adjust/", InventoryAdjustView.as_view(), name="inventory-adjust"),
    path("orders/", OnlineOrderView.as_view(), name="orders"),
    path("sales/", SaleCreateView.as_view(), name="sales"),

    path("branches/", BranchListCreateView.as_view(), name="branches"),
    path("store-locations/", StoreLocationListView.as_view(), name="store-locations"),
    path(
        "branches/<int:branch_id>/products/<int:product_id>/price/",
        BranchProductPriceView.as_view(),
        name="branch-product-price",
    ),
    path("branches/<int:branch_id>/catalog/", BranchProductSetupView.as_view(), name="branch-catalog-setup"),

    path("reports/manager/", ManagerReportView.as_view(), name="manager-report"),
    path("reports/director/", DirectorReportView.as_view(), name="director-report"),
]
