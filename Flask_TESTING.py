import requests

response = requests.post(
    "http://127.0.0.1:5000/predict",
    json={
        "location":   "Matero",
        "chlorine":   0.7,
        "rain":       15.0,
        "pumping":    20,
        "production": 2000,
        "month":      2
    }
)
print(response.json())