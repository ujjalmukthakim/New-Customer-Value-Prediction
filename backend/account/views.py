from rest_framework import generics,status
from decimal import Decimal
from collections import defaultdict
from django.db import transaction
from django.db.models import Sum,F,ExpressionWrapper,DecimalField
from django.utils import timezone
from rest_framework.permissions import AllowAny,IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework.exceptions import PermissionDenied, ValidationError

from .serializers import (
    RegistrationSerializer,
    LoginSerializer,
    BranchSerializer,
    CustomerListSerializer,
    PriceUpdateSerializer,
    ProductSerializer,
    CustomerMeSerializer,
    SaleCreateSerializer,
)

from .models import(
    Branch,
    BranchProductPrice,
    CustomerProfile,
    PriceChange,
    Product,
    Sale,
    SaleItem,
    User,
)

from .permissions import (
    IsDirector,
    IsEmployee,
    IsEmployeeOrManager,
    IsManager,
    IsStaff,
)

class RegisterView(generics.CreateAPIView):
    serializer_class=RegistrationSerializer
    permission_classes=[AllowAny]

    def create(self, request, *args, **kwargs):
        serializer=self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user=serializer.save()
        return Response(
            {
                "message":"Registration complete. Now wait for admin approval .",
                "email":user.email,
                "role":user.role,
                "is_active":user.is_active,
            },
            status=status.HTTP_201_CREATED,
        )

class LoginView(APIView):
    permission_classes=[AllowAny]

    def post(self,request):
        serializer=LoginSerializer(
            data=request.data,
            context={"request":request}

        )
        serializer.is_valid(raise_exception=True)
        user=serializer.validated_data["user"]
        refresh=RefreshToken.for_user(user)

        return Response(
            {
                "message":"Login Sucessful",
                "access":str(refresh.access_token),
                "refresh":str(refresh),
                "user":{
                    "id":user.id,
                    "first_name":user.first_name,
                    "last_name":user.last_name,
                    "email":user.email,
                    "role":user.role,
                    "brance":user.brance_id
                }
            },
            status=status.HTTP_200_OK
        )

class CustomerListCreateView(APIView):
    permission_classes=[IsAuthenticated,IsEmployee]

    def get(self,request):
        customers=CustomerProfile.objects.select_related("user").order_by("user__last_name")
        data=CustomerListSerializer(customers,many=True).data
        return Response(data)


    def post(self,request):
        serializer=RegistrationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user=serializer.save()
        return Response(
            CustomerListSerializer(user.customer_profile).data,
            status=status.HTTP_201_CREATED,
        )


class MyCustomerProfileView(generics.RetrieveAPIView):
    permission_classes=[IsAuthenticated]
    serializer_class=CustomerMeSerializer

    def get_object(self):
        if self.request.user.role !=User.Role.Customer:
            raise PermissionDenied("Customer Account Required .")
        return CustomerProfile.objects.get(user=self.request.user)
    

class ProductListView(generics.ListAPIView):
    permission_classes=[IsAuthenticated,IsStaff]
    serializer_class=ProductSerializer
    queryset=Product.objects.filter(is_active=True).order_by("name")


class SaleCreateView(APIView):
    permission_classes=[IsAuthenticated,IsEmployee]

    @transaction.atomic
    def post(self,request):
        serializer=SaleCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        customer=serializer.validated_data["customer"]
        items_data=serializer.validated_data["items"]

        employee=request.user
        branch=employee.brance
        if branch is None:
            return Response(
                {
                    "detail":"Your account is not assigned to a branch"
                },
                status=status.HTTP_400_BAD_REQUEST,
            )
        sale=Sale.objects.create(
            branch=branch,
            employee=employee,
            customer=customer,
        )

        for item in items_data:
            product=item["product"]
            try:
                price=BranchProductPrice.objects.get(branch=branch, product=product)
            except BranchProductPrice.DoesNotExist:
                raise ValidationError(
                    {
                        "items": (
                            f"No price is configured for {product.name} "
                            "at this branch."
                        )
                    }
                )
            SaleItem.objects.create(
                sale=sale,
                product=product,
                quantity=item["quantity"],
                buying_price_at_sale=price.buying_price,
                selling_price_at_sale=price.selling_price,
            )
        total=sum((item.total for item in sale.items.all()),Decimal("0.00"))
        customer.lifetime_spend+=total
        customer.rank=calculate_rank(customer.lifetime_spend)
        customer.save(update_fields=["lifetime_spend","rank"])

        return Response(
            {"id":sale.id,"created_at":sale.created_at,"total":total},
            status=status.HTTP_201_CREATED,
        )
def calculate_rank(lifetime_spend):
    if lifetime_spend>=Decimal("100000"):
        return "Platinum"
    if lifetime_spend>=Decimal("50000"):
        return "Gold"
    if lifetime_spend>=Decimal("10000"):
        return "Silver"
    return "Bronze"

class BranchListCreateView(generics.ListCreateAPIView):
    serializer_class = BranchSerializer
    permission_classes = [IsAuthenticated, IsManager]

    def get_queryset(self):
        # Current User model has one branch field, so manager access is branch scoped.
        return Branch.objects.filter(id=self.request.user.brance_id)

    def perform_create(self, serializer):
        # This minimal approach allows a manager to create a branch.
        # Define an explicit managed-branches relationship before deployment.
        serializer.save()


class BranchProductPriceView(APIView):
    permission_classes = [IsAuthenticated, IsManager]

    def put(self, request, branch_id, product_id):
        if request.user.brance_id != branch_id:
            from rest_framework.exceptions import PermissionDenied
            raise PermissionDenied("You can only update prices for your assigned branch.")

        price, _ = BranchProductPrice.objects.get_or_create(
            branch_id=branch_id,
            product_id=product_id,
            defaults={"buying_price": 0, "selling_price": 0},
        )
        serializer = PriceUpdateSerializer(price, data=request.data)
        serializer.is_valid(raise_exception=True)

        old_buying = price.buying_price
        old_selling = price.selling_price
        updated = serializer.save()

        if old_buying != updated.buying_price or old_selling != updated.selling_price:
            PriceChange.objects.create(
                branch_product_price=updated,
                buying_price=updated.buying_price,
                selling_price=updated.selling_price,
                changed_by=request.user,
            )

        return Response(serializer.data)


class ManagerReportView(APIView):
    permission_classes = [IsAuthenticated, IsManager]

    def get(self, request):
        today = timezone.localdate()
        sales = Sale.objects.filter(
            branch_id=request.user.brance_id,
            created_at__date=today,
        ).prefetch_related("items")

        total_profit = sum(
            (item.profit for sale in sales for item in sale.items.all()),
            Decimal("0.00"),
        )
        return Response({
            "branch_id": request.user.brance_id,
            "date": today,
            "daily_profit": total_profit,
            "sales_count": sales.count(),
        })


class DirectorReportView(APIView):
    permission_classes = [IsAuthenticated, IsDirector]

    def get(self, request):
        today = timezone.localdate()
        sales = Sale.objects.filter(created_at__date=today).prefetch_related(
            "items", "brance"
        )

        branch_profit = defaultdict(lambda: Decimal("0.00"))
        product_quantity = defaultdict(int)
        total_profit = Decimal("0.00")

        for sale in sales:
            for item in sale.items.all():
                branch_profit[sale.branch_id] += item.profit
                product_quantity[item.product_id] += item.quantity
                total_profit += item.profit

        branches = [
            {
                "branch_id": branch.id,
                "branch_name": branch.name,
                "daily_profit": branch_profit[branch.id],
            }
            for branch in Branch.objects.filter(is_active=True)
        ]

        top_products = [
            {
                "product_id": product.id,
                "name": product.name,
                "quantity_sold": product_quantity[product.id],
            }
            for product in Product.objects.filter(id__in=product_quantity)
        ]
        top_products.sort(key=lambda item: item["quantity_sold"], reverse=True)

        return Response({
            "date": today,
            "total_daily_profit": total_profit,
            "branches": branches,
            "top_products": top_products[:10],
        })



