
from django.urls import path
from . import views

urlpatterns = [
    path('', views.home, name='home'),
]


from django.urls import path
from . import views

urlpatterns = [
    path('', views.home, name='home'),
    path('dashboard/', views.dashboard_stats, name='dashboard'),
    path('analytics/', views.delivery_analytics, name='analytics'),
    path('predict/', views.predict_delivery, name='predict'),
    ]



