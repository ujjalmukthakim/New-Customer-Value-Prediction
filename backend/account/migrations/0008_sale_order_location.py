from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("account", "0007_user_city_user_country_user_latitude_user_longitude"),
    ]

    operations = [
        migrations.AddField(
            model_name="sale",
            name="order_address",
            field=models.TextField(blank=True),
        ),
        migrations.AddField(
            model_name="sale",
            name="order_city",
            field=models.CharField(blank=True, max_length=100),
        ),
        migrations.AddField(
            model_name="sale",
            name="order_country",
            field=models.CharField(blank=True, max_length=100),
        ),
        migrations.AddField(
            model_name="sale",
            name="order_latitude",
            field=models.DecimalField(blank=True, decimal_places=6, max_digits=9, null=True),
        ),
        migrations.AddField(
            model_name="sale",
            name="order_longitude",
            field=models.DecimalField(blank=True, decimal_places=6, max_digits=9, null=True),
        ),
    ]
