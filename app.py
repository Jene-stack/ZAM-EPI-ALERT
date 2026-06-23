# Imports
import os
os.chdir(os.path.dirname(os.path.abspath(__file__)))

from flask import Flask, request, jsonify
from flask_cors import CORS

app = Flask(__name__)


# Explicit CORS — allows ALL origins including Live Server on port 5500
CORS(app, resources={
    r"/*": {
        "origins": "*",
        "methods": ["GET", "POST", "OPTIONS"],
        "allow_headers": ["Content-Type", "Authorization"]
    }
})

# Manual CORS headers on every response as belt-and-braces
@app.after_request
def add_cors_headers(response):
    response.headers['Access-Control-Allow-Origin']  = '*'
    response.headers['Access-Control-Allow-Headers'] = 'Content-Type'
    response.headers['Access-Control-Allow-Methods'] = 'GET, POST, OPTIONS'
    return response

# Handles  OPTIONS requests from browser
@app.route('/predict', methods=['OPTIONS'])
def predict_options():
    return '', 200

# Load model ONCE at startup — not on every request
print("Loading model...")
from Predict_api import get_prediction
print("Model ready.")

@app.route('/predict', methods=['POST'])
def predict():
    try:
        data = request.get_json(force=True)
        if not data:
            return jsonify({"error": "No JSON received"}), 400

        required = ['location', 'chlorine', 'rain',
                    'pumping', 'production', 'month']
        for field in required:
            if field not in data:
                return jsonify({"error": f"Missing: {field}"}), 400

        result = get_prediction(
            location   = str(data['location']),
            chlorine   = float(data['chlorine']),
            rain       = float(data['rain']),
            pumping    = float(data['pumping']),
            production = float(data['production']),
            month      = int(data['month'])
        )

        print(f"[PREDICT] {data['location']} → {result:.2f}")
        return jsonify({"predicted_cases": float(result)})

    except Exception as e:
        print(f"[ERROR] {e}")
        return jsonify({"error": str(e)}), 500


@app.route('/health', methods=['GET'])
def health():
    return jsonify({"status": "online", "model": "cholera_lstm"})


@app.route('/', methods=['GET'])
def index():
    return jsonify({"message": "ZAM-EPI-ALERT Flask API running"})


if __name__ == '__main__':
    print("=" * 40)
    print("ZAM-EPI-ALERT Flask API")
    print("Running on: http://127.0.0.1:5000")
    print("Test: http://127.0.0.1:5000/health")
    print("=" * 40)
    # debug=False prevents double-loading on the LSTM model
    app.run(debug=False, port=5000, host='127.0.0.1', use_reloader=False)