from rest_framework.parsers import MultiPartParser, FormParser
from pathlib import Path
from functools import lru_cache
import joblib
import pandas as pd

from django.conf import settings
from rest_framework.decorators import api_view
from rest_framework.response import Response

from django.shortcuts import render

@api_view(['GET'])
def home(request):
    return Response({
        "message": "Smart Logistics API is working!",
        "project": "Smart Logistics Analytics and Late Delivery Prediction",
        "status": "Success"
    })


import pandas as pd
from pathlib import Path
from django.conf import settings
from rest_framework.decorators import api_view
from rest_framework.response import Response


@api_view(['GET'])
def dashboard_stats(request):

    # Load cleaned logistics dataset
    file_path = (
        Path(settings.BASE_DIR)
        / 'data'
        / 'cleaned_logistics_data.csv'
    )

    df = pd.read_csv(file_path, encoding='latin1')

    # Calculate unique orders
    order_data = df.groupby('Order Id')['Late_delivery_risk'].max()

    total_orders = int(order_data.shape[0])

    late_deliveries = int((order_data == 1).sum())

    on_time_deliveries = int((order_data == 0).sum())

    late_percentage = (
        round((late_deliveries / total_orders) * 100, 2)
        if total_orders else 0
    )

    on_time_percentage = (
        round((on_time_deliveries / total_orders) * 100, 2)
        if total_orders else 0
    )

    return Response({
        'total_records': int(len(df)),
        'total_orders': total_orders,
        'late_deliveries': late_deliveries,
        'on_time_deliveries': on_time_deliveries,
        'late_delivery_percentage': late_percentage,
        'on_time_delivery_percentage': on_time_percentage
    })


@api_view(['GET'])
def delivery_analytics(request):

    file_path = (
        Path(settings.BASE_DIR)
        / 'data'
        / 'cleaned_logistics_data.csv'
    )

    df = pd.read_csv(file_path, encoding='latin1')

    # Count each order only once
    orders = (
        df.groupby('Order Id')
        .agg({
            'Late_delivery_risk': 'max',
            'Shipping Mode': 'first',
            'order_hour': 'first'
        })
        .reset_index()
    )

    # Analysis by shipping mode
    shipping_data = (
        orders.groupby('Shipping Mode')
        .agg(
            total_orders=('Order Id', 'count'),
            late_deliveries=('Late_delivery_risk', 'sum')
        )
        .reset_index()
    )

    shipping_data['late_percentage'] = (
        shipping_data['late_deliveries']
        / shipping_data['total_orders'] * 100
    ).round(2)

    # Analysis by order hour
    hourly_data = (
        orders.groupby('order_hour')
        .agg(
            total_orders=('Order Id', 'count'),
            late_deliveries=('Late_delivery_risk', 'sum')
        )
        .reset_index()
    )

    hourly_data['late_percentage'] = (
        hourly_data['late_deliveries']
        / hourly_data['total_orders'] * 100
    ).round(2)

    return Response({
        'shipping_mode_analysis':
            shipping_data.to_dict(orient='records'),

        'hourly_analysis':
            hourly_data.to_dict(orient='records')
    })



# The 33 features used when training the model
FEATURE_COLUMNS = [
    'Type',
    'Category Id',
    'Category Name',
    'Customer City',
    'Customer Country',
    'Customer Segment',
    'Customer State',
    'Department Id',
    'Department Name',
    'Market',
    'Order City',
    'Order Country',
    'Order Region',
    'Order State',
    'Order Item Cardprod Id',
    'Product Card Id',
    'Product Category Id',
    'Product Name',
    'Shipping Mode',
    'Days for shipment (scheduled)',
    'Latitude',
    'Longitude',
    'Order Item Discount',
    'Order Item Discount Rate',
    'Order Item Product Price',
    'Order Item Quantity',
    'Sales',
    'Product Price',
    'order_year',
    'order_month',
    'order_day',
    'order_dayofweek',
    'order_hour'
]

NUMERICAL_COLUMNS = [
    'Days for shipment (scheduled)',
    'Latitude',
    'Longitude',
    'Order Item Discount',
    'Order Item Discount Rate',
    'Order Item Product Price',
    'Order Item Quantity',
    'Sales',
    'Product Price',
    'order_year',
    'order_month',
    'order_day',
    'order_dayofweek',
    'order_hour'
]


# Load the trained model only once
@lru_cache(maxsize=1)
def load_logistics_model():
    model_path = (
        Path(settings.BASE_DIR)
        / 'ml_models'
        / 'best_logistics_model.joblib'
    )
    return joblib.load(model_path)


@api_view(['POST'])
def predict_delivery(request):

    try:
        # Get order details sent by the frontend
        order_data = request.data

        # Check whether all 33 features are provided
        missing_columns = [
            column for column in FEATURE_COLUMNS
            if column not in order_data
        ]

        if missing_columns:
            return Response({
                'error': 'Missing required input features.',
                'missing_features': missing_columns
            }, status=400)

        # Arrange the input features in the training order
        input_df = pd.DataFrame(
            [[order_data[column] for column in FEATURE_COLUMNS]],
            columns=FEATURE_COLUMNS
        )

        # Convert numerical features to numeric values
        for column in NUMERICAL_COLUMNS:
            input_df[column] = pd.to_numeric(
                input_df[column],
                errors='coerce'
            )

        if input_df[NUMERICAL_COLUMNS].isnull().any().any():
            return Response({
                'error': 'One or more numerical features are invalid.'
            }, status=400)

        # Load the complete trained pipeline
        model = load_logistics_model()

        # Make prediction
        prediction = int(model.predict(input_df)[0])

        # Get probability of late-delivery risk
        probabilities = model.predict_proba(input_df)[0]
        late_index = list(model.classes_).index(1)
        late_probability = float(probabilities[late_index])

        if prediction == 1:
            result = 'Late Delivery Risk'
        else:
            result = 'Low Late Delivery Risk'

        return Response({
            'prediction': prediction,
            'result': result,
            'late_delivery_probability': round(
                late_probability * 100, 2
            )
        })

    except FileNotFoundError:
        return Response({
            'error': 'Trained model file was not found.'
        }, status=500)

    except Exception as error:
        return Response({
            'error': str(error)
        }, status=500)
