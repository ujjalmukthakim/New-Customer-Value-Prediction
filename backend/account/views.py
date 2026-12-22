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
    CustomerLocationSerializer,
    SaleCreateSerializer,
    OnlineOrderCreateSerializer,
)

from .models import(
    Branch,
    BranchProductPrice,
    CustomerProfile,
    Inventory,
    PriceChange,
    Product,
    Sale,
    SaleItem,
    StockMovement,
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
                "message":"Registration complete. You can sign in now.",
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
        profile, _ = CustomerProfile.objects.get_or_create(user=self.request.user)
        return profile


class CustomerLocationUpdateView(APIView):
    permission_classes=[IsAuthenticated]

    def patch(self,request):
        if request.user.role != User.Role.Customer:
            raise PermissionDenied("Customer Account Required.")
        serializer=CustomerLocationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        for field,value in serializer.validated_data.items():
            setattr(request.user,field,value)
        request.user.save(update_fields=list(serializer.validated_data.keys()))
        profile,_=CustomerProfile.objects.get_or_create(user=request.user)
        return Response(CustomerMeSerializer(profile).data)
    

class ProductListView(generics.ListAPIView):
    permission_classes=[AllowAny]
    serializer_class=ProductSerializer

    def get_queryset(self):
        requested_branch=self.request.query_params.get("branch")
        if requested_branch:
            try:
                Branch.objects.get(pk=requested_branch,is_active=True)
            except (Branch.DoesNotExist,ValueError,TypeError):
                raise ValidationError({"branch":"Choose a valid active store."})
        qs=Product.objects.filter(is_active=True).order_by("name")
        if self.request.user.is_authenticated and self.request.user.role in (User.Role.Manager,User.Role.Employee):
            qs=qs.filter(inventory__branch_id=self.request.user.brance_id)
        return qs.distinct()

    def get_serializer_context(self):
        context=super().get_serializer_context()
        context["branch_id"]=self.request.query_params.get("branch")
        return context


class ProductCreateView(generics.CreateAPIView):
    permission_classes=[IsAuthenticated,IsDirector]
    serializer_class=ProductSerializer


class InventoryListView(APIView):
    permission_classes=[IsAuthenticated,IsStaff]

    def get(self,request):
        qs=Inventory.objects.select_related("product","branch")
        if request.user.role in (User.Role.Manager,User.Role.Employee):
            qs=qs.filter(branch_id=request.user.brance_id)
        return Response([{"id":i.id,"branch_id":i.branch_id,"branch":i.branch.name,"product_id":i.product_id,"product":i.product.name,"sku":i.product.sku,"quantity":i.quantity,"reorder_level":i.reorder_level,"selling_price":str(getattr(BranchProductPrice.objects.filter(branch=i.branch,product=i.product).first(),"selling_price",0))} for i in qs.order_by("branch__name","product__name")])


class InventoryAdjustView(APIView):
    permission_classes=[IsAuthenticated,IsStaff]

    @transaction.atomic
    def post(self,request):
        branch_id=request.data.get("branch")
        if branch_id:
            try: branch_id=int(branch_id)
            except (TypeError,ValueError): raise ValidationError({"branch":"Choose a valid branch."})
        product_id=request.data.get("product")
        delta=request.data.get("quantity_change")
        reason=request.data.get("reason","adjustment")
        if request.user.role in (User.Role.Manager,User.Role.Employee): branch_id=request.user.brance_id
        if branch_id is None or not Branch.objects.filter(pk=branch_id).exists():
            raise ValidationError("Choose a valid branch.")
        if not Product.objects.filter(pk=product_id,is_active=True).exists():
            raise ValidationError("Choose a valid active product.")
        if request.user.role in (User.Role.Manager,User.Role.Employee) and branch_id != request.user.brance_id:
            raise PermissionDenied("You can only manage your assigned branch.")
        try:
            delta=int(delta)
            if delta == 0: raise ValueError()
            inventory,_=Inventory.objects.select_for_update().get_or_create(branch_id=branch_id,product_id=product_id)
        except (TypeError,ValueError,Inventory.DoesNotExist):
            raise ValidationError("Choose a branch and product with a non-zero stock change.")
        if inventory.quantity+delta<0: raise ValidationError("Stock cannot become negative.")
        if reason not in ("restock","adjustment"): reason="adjustment"
        inventory.quantity+=delta
        inventory.save(update_fields=["quantity","updated_at"])
        StockMovement.objects.create(inventory=inventory,quantity_change=delta,reason=reason,note=str(request.data.get("note",""))[:255],changed_by=request.user)
        return Response({"quantity":inventory.quantity})


class OnlineOrderView(APIView):
    permission_classes=[IsAuthenticated]

    @transaction.atomic
    def post(self,request):
        if request.user.role != User.Role.Customer: raise PermissionDenied("Customer account required.")
        serializer=OnlineOrderCreateSerializer(data=request.data); serializer.is_valid(raise_exception=True)
        branch_id=request.data.get("branch")
        items_data=serializer.validated_data["items"]
        candidates=Inventory.objects.filter(product__in=[x["product"] for x in items_data],quantity__gt=0,branch__is_active=True).select_related("branch")
        if branch_id: candidates=candidates.filter(branch_id=branch_id)
        inventory_map={(i.branch_id,i.product_id):i for i in candidates}
        branch=None
        for candidate in Branch.objects.filter(is_active=True).order_by("id"):
            if branch_id and candidate.id!=int(branch_id): continue
            if all((candidate.id,x["product"].id) in inventory_map and inventory_map[(candidate.id,x["product"].id)].quantity>=x["quantity"] and BranchProductPrice.objects.filter(branch=candidate,product=x["product"]).exists() for x in items_data):
                branch=candidate; break
        if branch is None: raise ValidationError("No branch has enough stock for this order.")
        profile=request.user.customer_profile
        sale=Sale.objects.create(
            branch=branch,
            employee=None,
            customer=profile,
            channel="online",
            status="completed",
            order_address=serializer.validated_data.get("address", request.user.address or ""),
            order_city=serializer.validated_data.get("city", request.user.city or ""),
            order_country=serializer.validated_data.get("country", request.user.country or ""),
            order_latitude=serializer.validated_data.get("latitude", request.user.latitude),
            order_longitude=serializer.validated_data.get("longitude", request.user.longitude),
        )
        total=Decimal("0.00")
        for item in items_data:
            product=item["product"]; inventory=Inventory.objects.select_for_update().get(branch=branch,product=product)
            if inventory.quantity<item["quantity"]: raise ValidationError(f"Insufficient stock for {product.name}.")
            price=BranchProductPrice.objects.get(branch=branch,product=product)
            SaleItem.objects.create(sale=sale,product=product,quantity=item["quantity"],buying_price_at_sale=price.buying_price,selling_price_at_sale=price.selling_price)
            inventory.quantity-=item["quantity"]; inventory.save(update_fields=["quantity","updated_at"])
            StockMovement.objects.create(inventory=inventory,quantity_change=-item["quantity"],reason="online_order",note=f"Order #{sale.id}",changed_by=None)
            total+=price.selling_price*item["quantity"]
        profile.lifetime_spend+=total; profile.rank=calculate_rank(profile.lifetime_spend); profile.save(update_fields=["lifetime_spend","rank"])
        return Response({"id":sale.id,"branch":branch.name,"total":str(total),"created_at":sale.created_at},status=status.HTTP_201_CREATED)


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
            inventory=Inventory.objects.select_for_update().filter(branch=branch,product=product).first()
            if inventory is None or inventory.quantity<item["quantity"]:
                raise ValidationError({"items":f"Insufficient stock for {product.name}."})
            SaleItem.objects.create(
                sale=sale,
                product=product,
                quantity=item["quantity"],
                buying_price_at_sale=price.buying_price,
                selling_price_at_sale=price.selling_price,
            )
            inventory.quantity-=item["quantity"]
            inventory.save(update_fields=["quantity","updated_at"])
            StockMovement.objects.create(inventory=inventory,quantity_change=-item["quantity"],reason="branch_sale",note=f"Sale #{sale.id}",changed_by=employee)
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
    permission_classes = [IsAuthenticated, IsStaff]

    def get_queryset(self):
        if self.request.user.role == User.Role.Director:
            return Branch.objects.all().order_by("name")
        return Branch.objects.filter(id=self.request.user.brance_id)

    def perform_create(self, serializer):
        if self.request.user.role != User.Role.Director:
            raise PermissionDenied("Only directors can create branches.")
        serializer.save()


class StoreLocationListView(generics.ListAPIView):
    permission_classes=[AllowAny]
    serializer_class=BranchSerializer
    queryset=Branch.objects.filter(
        is_active=True,
        inventory__quantity__gt=0,
        inventory__product__branchproductprice__isnull=False,
    ).distinct().order_by("country","city","name")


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


class BranchProductSetupView(APIView):
    permission_classes=[IsAuthenticated,IsStaff]

    @transaction.atomic
    def post(self,request,branch_id):
        if request.user.role in (User.Role.Manager,User.Role.Employee) and request.user.brance_id != branch_id:
            raise PermissionDenied("You can only manage your assigned branch.")
        try:
            product=Product.objects.get(pk=request.data.get("product"),is_active=True)
            quantity=max(0,int(request.data.get("quantity",0)))
            reorder=max(0,int(request.data.get("reorder_level",5)))
            buying=Decimal(str(request.data.get("buying_price",0)))
            selling=Decimal(str(request.data.get("selling_price",0)))
            if selling<buying: raise ValueError()
        except (Product.DoesNotExist,ValueError,TypeError): raise ValidationError("Provide a valid product, stock, and prices.")
        price,_=BranchProductPrice.objects.update_or_create(branch_id=branch_id,product=product,defaults={"buying_price":buying,"selling_price":selling})
        inventory,created=Inventory.objects.get_or_create(branch_id=branch_id,product=product,defaults={"quantity":quantity,"reorder_level":reorder})
        inventory.reorder_level=reorder
        if created and quantity:
            StockMovement.objects.create(inventory=inventory,quantity_change=quantity,reason="restock",note="Initial branch stock",changed_by=request.user)
        inventory.save(update_fields=["reorder_level","updated_at"])
        return Response({"product":product.name,"quantity":inventory.quantity,"buying_price":price.buying_price,"selling_price":price.selling_price})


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
            "items", "branch"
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

        branch_lifetime=[]
        for branch in Branch.objects.filter(is_active=True):
            rows=SaleItem.objects.filter(sale__branch=branch)
            branch_lifetime.append({"branch_id":branch.id,"branch_name":branch.name,"city":branch.city,"country":branch.country,"orders":Sale.objects.filter(branch=branch).count(),"revenue":rows.aggregate(v=Sum(F("selling_price_at_sale")*F("quantity"),output_field=DecimalField()))["v"] or Decimal("0.00")})

        # Use coordinates supplied with actual orders. Grouping into 0.1-degree
        # cells provides area-level recommendations without exposing exact pins.
        markets={}
        geocoded_orders=Sale.objects.filter(
            channel="online",
            order_latitude__isnull=False,
            order_longitude__isnull=False,
        ).select_related("customer__user")
        for sale in geocoded_orders:
            lat=float(sale.order_latitude); lon=float(sale.order_longitude)
            cell=(round(lat,1),round(lon,1))
            market=markets.setdefault(cell,{"latitude_total":0.0,"longitude_total":0.0,"order_count":0,"customer_ids":set(),"revenue":Decimal("0.00"),"city_counts":defaultdict(int),"country_counts":defaultdict(int)})
            market["latitude_total"]+=lat; market["longitude_total"]+=lon
            market["order_count"]+=1
            market["customer_ids"].add(sale.customer_id)
            market["revenue"]+=sum((item.total for item in sale.items.all()),Decimal("0.00"))
            city=sale.order_city or sale.customer.user.city
            country=sale.order_country or sale.customer.user.country
            if city: market["city_counts"][city]+=1
            if country: market["country_counts"][country]+=1

        located_branches=[(branch,float(branch.latitude),float(branch.longitude)) for branch in Branch.objects.filter(is_active=True,latitude__isnull=False,longitude__isnull=False)]
        customer_markets=[]
        for cell,market in markets.items():
            order_count=market["order_count"]
            latitude=market["latitude_total"]/order_count; longitude=market["longitude_total"]/order_count
            nearest=min(((_distance_km(latitude,longitude,branch_lat,branch_lon),branch) for branch,branch_lat,branch_lon in located_branches),key=lambda value:value[0],default=(None,None))
            distance,nearest_branch=nearest
            customers=len(market["customer_ids"])
            customer_markets.append({"latitude":round(latitude,3),"longitude":round(longitude,3),"customer_count":customers,"order_count":order_count,"revenue":market["revenue"],"city":max(market["city_counts"],key=market["city_counts"].get,default="Customer market"),"country":max(market["country_counts"],key=market["country_counts"].get,default=""),"nearest_branch":nearest_branch.name if nearest_branch else None,"nearest_branch_distance_km":round(distance,1) if distance is not None else None})
        customer_markets.sort(key=lambda market:(market["revenue"],market["customer_count"]),reverse=True)
        branch_recommendations=[{**market,"recommendation":"Order demand is clustered here and the nearest branch is at least 5 km away.","demand_rank":index+1,"demand_score":round(min(100, market["order_count"]*8 + market["customer_count"]*12 + min(float(market["revenue"])/1000,20)),1)} for index,market in enumerate(customer_markets) if market["customer_count"]>=2 and (market["nearest_branch_distance_km"] is None or market["nearest_branch_distance_km"]>=5)][:10]

        # Explainable customer value score: spend, repeat orders, and recency.
        customer_rows=[]
        profiles=CustomerProfile.objects.select_related("user").prefetch_related("sales__items")
        for profile in profiles:
            customer_sales=list(profile.sales.all())
            order_count=len(customer_sales)
            spend=profile.lifetime_spend
            last_purchase=max((sale.created_at for sale in customer_sales),default=None)
            days_since=(timezone.now()-last_purchase).days if last_purchase else None
            spend_score=min(50.0,float(spend)/2000)
            repeat_score=min(30.0,max(0,order_count-1)*5)
            recency_score=20.0 if days_since is not None and days_since<=30 else 12.0 if days_since is not None and days_since<=90 else 5.0 if days_since is not None and days_since<=180 else 0.0
            score=round(spend_score+repeat_score+recency_score,1)
            user=profile.user
            customer_rows.append({"customer_id":profile.id,"name":user.get_full_name() or user.email,"city":user.city,"country":user.country,"lifetime_spend":str(spend),"order_count":order_count,"days_since_last_order":days_since,"value_score":score,"score_factors":{"spend":round(spend_score,1),"repeat_orders":round(repeat_score,1),"recency":recency_score}})
        customer_rows.sort(key=lambda row:(row["value_score"],float(row["lifetime_spend"])),reverse=True)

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
            "branch_performance":branch_lifetime,
            "low_stock":list(Inventory.objects.filter(quantity__lte=F("reorder_level")).values("branch__name","product__name","quantity","reorder_level")),
            "customer_markets":customer_markets,
            "branch_recommendations":branch_recommendations,
            "top_customers":customer_rows[:10],
            "unmapped_customer_count":CustomerProfile.objects.filter(sales__channel="online",sales__order_latitude__isnull=True).distinct().count(),
        })


def _distance_km(lat1,lon1,lat2,lon2):
    from math import asin,cos,radians,sin,sqrt
    lat1,lon1,lat2,lon2=map(radians,(lat1,lon1,lat2,lon2))
    dlat=lat2-lat1; dlon=lon2-lon1
    value=sin(dlat/2)**2+cos(lat1)*cos(lat2)*sin(dlon/2)**2
    return 6371*2*asin(sqrt(value))



