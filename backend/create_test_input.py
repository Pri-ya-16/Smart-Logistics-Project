
import pandas as pd
import json

# Load your cleaned dataset
df = pd.read_csv("data/cleaned_logistics_data.csv", encoding="latin1")

# Features used by your trained ML model
FEATURE_COLUMNS = [
    'Type', 'Category Id', 'Category Name',
    'Customer City', 'Customer Country', 'Customer Segment',
    'Customer State', 'Department Id', 'Department Name',
    'Market', 'Order City', 'Order Country', 'Order Region',
    'Order State', 'Order Item Cardprod Id', 'Product Card Id',
    'Product Category Id', 'Product Name', 'Shipping Mode',
    'Days for shipment (scheduled)', 'Latitude', 'Longitude',
    'Order Item Discount', 'Order Item Discount Rate',
    'Order Item Product Price', 'Order Item Quantity',
    'Sales', 'Product Price', 'order_year', 'order_month',
    'order_day', 'order_dayofweek', 'order_hour'
]

# Select one actual dataset record
sample = df[FEATURE_COLUMNS].head(1)

# Convert it into JSON
sample_json = json.loads(sample.to_json(orient="records"))[0]

# Save the JSON input
with open("sample_prediction.json", "w") as file:
    json.dump(sample_json, file, indent=4)

print("Test input created successfully!")
print(json.dumps(sample_json, indent=4))
