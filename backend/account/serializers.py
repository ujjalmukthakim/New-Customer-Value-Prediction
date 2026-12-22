from rest_framework import serializers
from django.contrib.auth import authenticate
from django.db import transaction
from django.db.models import Sum



from .models import (
    User,
    Branch,
    BranchProductPrice,
    CustomerProfile,
    Product,
    Sale,
    SaleItem,
    
)


class RegistrationSerializer(serializers.ModelSerializer):

    password=serializers.CharField(write_only=True,min_length=8)

    brance=serializers.PrimaryKeyRelatedField(queryset=Branch.objects.filter(is_active=True),required=False,allow_null=True)

    class Meta:
        model = User
        fields= [
            "id",
            "email",
            "password",
            "first_name",
            "last_name",
            "phone_number",
            "address",
            "city",
            "country",
            "latitude",
            "longitude",
            "role",
            "brance"
        ]
        read_only_fields=["id"]

        
    @transaction.atomic
    def create(self,validated_data):
            password=validated_data.pop("password")

            user=User.objects.create_user(
                password=password,
                role=User.Role.Customer,
                is_active=True,
                **validated_data
            )
            # after creating user , instantly i create customer profile .
            CustomerProfile.objects.create(user=user)
            # i am returning user for save 
            return user


class StaffCreateCustomerSerializer(RegistrationSerializer):
     
     password=serializers.CharField(
          write_only=True,
          min_length=8,
          required=False,
     )




class LoginSerializer(serializers.Serializer):
    email=serializers.EmailField(trim_whitespace=True)
    password=serializers.CharField(write_only=True,trim_whitespace=False)

    def validate(self, data):
        request=self.context.get("request")
        data["email"] = data["email"].strip().lower()

        user=authenticate(
            request=request,
            email=data["email"],
            password=data["password"]
        )

        if user is None or not user.is_active:
            raise serializers.ValidationError(
                "Invalid User...or your account is not active"
            )
        data["user"]=user
        return data


class CustomerListSerializer(serializers.ModelSerializer):
     first_name=serializers.CharField(source="user.first_name",read_only=True)
     last_name=serializers.CharField(source="user.last_name",read_only=True)
     email=serializers.EmailField(source="user.email",read_only=True)
     city=serializers.CharField(source="user.city",read_only=True)
     country=serializers.CharField(source="user.country",read_only=True)

     class Meta :
          model = CustomerProfile
          fields=["id","first_name","last_name","email","rank","lifetime_spend","city","country"]


class CustomerMeSerializer(serializers.ModelSerializer):
     first_name=serializers.CharField(source="user.first_name",read_only=True)
     last_name=serializers.CharField(source="user.last_name",read_only=True)
     email=serializers.CharField(source="user.email",read_only=True)
     phone_number=serializers.CharField(source="user.phone_number",read_only=True)
     address=serializers.CharField(source="user.address",read_only=True,allow_blank=True)
     city=serializers.CharField(source="user.city",read_only=True,allow_blank=True)
     country=serializers.CharField(source="user.country",read_only=True,allow_blank=True)
     latitude=serializers.DecimalField(source="user.latitude",max_digits=9,decimal_places=6,read_only=True,allow_null=True)
     longitude=serializers.DecimalField(source="user.longitude",max_digits=9,decimal_places=6,read_only=True,allow_null=True)
     sales=serializers.SerializerMethodField()

     class Meta:
          model = CustomerProfile
          fields=[
               "id","first_name","last_name","email","phone_number","address","city","country","latitude","longitude","rank","lifetime_spend","sales",
          ]

     def get_sales(self,profile):
          return[
               {
                    "id":sale.id,
                    "created_at":sale.created_at,
                    "total":sum(item.total for item in sale.items.all()),
               }
               for sale in profile.sales.prefetch_related("items").order_by("-created_at")
          ]
     

class ProductSerializer(serializers.ModelSerializer):
     price=serializers.SerializerMethodField()
     stock=serializers.SerializerMethodField()
     class Meta:
          model=Product
          fields=["id","name","sku","image_url","is_active","price","stock"]
          extra_kwargs={"is_active":{"required":False}}

     def get_price(self,product):
          from .models import BranchProductPrice,Inventory
          branch_id=self.context.get("branch_id")
          prices=BranchProductPrice.objects.filter(product=product,branch__is_active=True)
          if branch_id: prices=prices.filter(branch_id=branch_id)
          prices=prices.order_by("selling_price")
          for price in prices:
               inv=Inventory.objects.filter(branch=price.branch,product=product).first()
               if inv and inv.quantity>0: return str(price.selling_price)
          return None

     def get_stock(self,product):
          from .models import Inventory,BranchProductPrice
          branch_id=self.context.get("branch_id")
          rows=Inventory.objects.filter(product=product,branch__is_active=True,quantity__gt=0)
          if branch_id: rows=rows.filter(branch_id=branch_id)
          priced_branches=BranchProductPrice.objects.filter(product=product).values_list("branch_id",flat=True)
          rows=rows.filter(branch_id__in=priced_branches)
          return rows.aggregate(total=Sum("quantity"))["total"] or 0


class SaleItemInputSerializer(serializers.Serializer):
     product=serializers.PrimaryKeyRelatedField(queryset=Product.objects.filter(is_active=True))
     quantity=serializers.IntegerField(min_value=1)


class SaleCreateSerializer(serializers.Serializer):
     customer=serializers.PrimaryKeyRelatedField(queryset=CustomerProfile.objects.all())
     items=SaleItemInputSerializer(many=True,allow_empty=False)


class OnlineOrderCreateSerializer(serializers.Serializer):
     items=SaleItemInputSerializer(many=True,allow_empty=False)
     address=serializers.CharField(max_length=500,required=False,allow_blank=True)
     city=serializers.CharField(max_length=100,required=False,allow_blank=True)
     country=serializers.CharField(max_length=100,required=False,allow_blank=True)
     latitude=serializers.DecimalField(max_digits=9,decimal_places=6,required=False,allow_null=True)
     longitude=serializers.DecimalField(max_digits=9,decimal_places=6,required=False,allow_null=True)

     def validate(self,attrs):
          latitude=attrs.get("latitude"); longitude=attrs.get("longitude")
          if (latitude is None) != (longitude is None):
               raise serializers.ValidationError("Provide both order map coordinates or leave both empty.")
          if latitude is not None and not (-90<=latitude<=90 and -180<=longitude<=180):
               raise serializers.ValidationError("Order coordinates are outside the valid range.")
          return attrs


class CustomerLocationSerializer(serializers.Serializer):
     address=serializers.CharField(max_length=500)
     city=serializers.CharField(max_length=100,allow_blank=True,required=False)
     country=serializers.CharField(max_length=100,allow_blank=True,required=False)
     latitude=serializers.DecimalField(max_digits=9,decimal_places=6,allow_null=True,required=False)
     longitude=serializers.DecimalField(max_digits=9,decimal_places=6,allow_null=True,required=False)

     def validate(self,attrs):
          latitude=attrs.get("latitude"); longitude=attrs.get("longitude")
          if (latitude is None) != (longitude is None):
               raise serializers.ValidationError("Provide both map coordinates or leave both empty.")
          if latitude is not None and not (-90<=latitude<=90 and -180<=longitude<=180):
               raise serializers.ValidationError("Map coordinates are outside the valid range.")
          return attrs


class BranchSerializer(serializers.ModelSerializer):
     class Meta:
          model=Branch
          fields=["id","name","address","city","country","latitude","longitude","is_active"]

class PriceUpdateSerializer(serializers.ModelSerializer):
     class Meta:
          model=BranchProductPrice
          fields=["buying_price","selling_price"]

     def validate(self,attrs):
          buying_price = attrs.get("buying_price", getattr(self.instance, "buying_price", None))
          selling_price = attrs.get("selling_price", getattr(self.instance, "selling_price", None))
          if buying_price is not None and selling_price is not None and selling_price < buying_price:
               raise serializers.ValidationError(
                    "Selling price is below buying price; confirm this is intentional ."
               )
          return attrs
