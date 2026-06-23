# Import Libraries
import tensorflow as tf
import numpy as np
import pickle


# Loading the Trained model "cholera_model.h5" as the (Brain)
model = tf.keras.models.load_model('cholera_model.h5')

# Loading Translators (Scalers from LSTM_AI.py)
with open('scaler_clues.pkl', 'rb') as f:
    scaler_clues = pickle.load(f)

with open('scaler_answer.pkl', 'rb') as f:
    scaler_answer = pickle.load(f)

print("Brain and Translators loaded Successfully!")

# Location Risk profiler
location_profiles = {
    'Matero': {'multiplier': 1.0, 'index': 5, 'population': 200753},
    'Chipata': {'multiplier': 1.0, 'index': 7, 'population': 45763},
    'Chaisa': {'multiplier': 1.7, 'index': 6, 'population': 19858}
}

#
#
# A function that takes raw numbers (like Chlorine levels and Rainfall) and processes them so the AI can understand them
def get_prediction(location, chlorine, rain, pumping, production, month):

    # -------------------------------------------------------------------------
    # Translators for the Brain FEATURE ENGINEERING
    # -------------------------------------------------------------------------
    chlorine = float(chlorine)
    rain = float(rain)
    pumping = float(pumping)
    production = float(production)
    month = int(month)

    # The same month_risk scoring found in the LSTM for weighted month risks
    lstm_risks = {1:10, 2:10, 3:8, 4:5, 5:2, 6:1, 7:1, 8:1, 9:2, 10:4, 11:7, 12:9}
    month_risk_lstm = lstm_risks.get(month, 5)

    # Log transformations for those large production values
    prod_log = np.log10(production + 1)


    # -------------------------------------------------------------------------
    # INPUT ARRAY CONSTRUCTION (packing information)
    # -------------------------------------------------------------------------
    # Order: Chlorine, Rain, Pumping, Prod_Log, Month_Risk, Loc_Matero, Loc_Chipata, Loc_Chaisa
    input_data = np.zeros(8)
    input_data[0] = chlorine
    input_data[1] = rain
    input_data[2] = pumping
    input_data[3] = prod_log
    input_data[4] = month_risk_lstm

    # location mapping
    if location in location_profiles:
        loc_idx = location_profiles[location]['index']
        input_data[loc_idx] = 1

    # -------------------------------------------------------------------------
    # Asking the Brain[LSTM_AI.py] to make an EDUCATED GUESS
    # -------------------------------------------------------------------------
    window = np.array([input_data] * 7)
    window_scaled = scaler_clues.transform(window.reshape(-1, 8)).reshape(1, 7, 8)

    prediction_scaled = model.predict(window_scaled, verbose=0) 
    prediction_final = scaler_answer.inverse_transform(prediction_scaled)

    raw_val = float(prediction_final[0][0])

    
    # -------------------------------------------------------------------------
    # Applying VOLUME KNOBS (functions) that ensure a controlled output
    # -------------------------------------------------------------------------
    # Tames the high-case explosion
    signal = abs(raw_val)
    squashed_signal = np.log1p(signal * 10)
    base_cases = squashed_signal * 15.0 # base volume multiplier

    # Rain Categorization
    if rain < 5.8:
        rain_mult = 0.01 # Extremely Dry
    elif 5.8 <= rain <=17.0:
        rain_mult = 0.3 # Low Rainfall
    elif 17.0 < rain <= 31.0:
        rain_mult = 0.85 # Medium Rainfall
    elif 31.0 < rain <= 58.0:
        rain_mult = 1.94 # Heavy Rainfall
    else:
        rain_mult = 2.0 # Flood Conditions

    # Chlorine Safety Switch
    if chlorine < 0.4:
        chlorine_mult = 1.62 # Dangerously Low
    elif 0.4 <= chlorine  <= 0.6:
        chlorine_mult = 0.57 # Low Levels
    elif 0.6 < chlorine <=0.8:
        chlorine_mult = 0.18 # safe zone
    else :
        chlorine_mult = 0.1 #stable

    # Pumping Hours (Fewer Hours = Stagnant Water = Higher Risk)
    # pumping is 24 hours = 1.0, if pumping is 4.0 the mult will ~2.0
    pumping_mult = 1.0 + ((24.0 - pumping) * 0.05)
    # Targeted Chipata Pumping hours HOTFIX
    # When the AI outputs a massive danger signal for Chipata under 10 pumping hours
    if location == 'Chipata' and pumping < 10.0:
        # Force the multiplier to not exceed 1.15, stopping the high case count
        pumping_mult = min(pumping_mult, 0.5)

    # MONTH FILTER additional multiplier for seasonal months
    if month in [12, 1, 2]:
        month_mult = 1.57 # Peak wet season (Heavy Weight)
    elif month in [3, 10, 11]:
        month_mult = 0.96 # Transition Months
    elif month in [4, 5, 6, 7, 8, 9]:
        month_mult = 0.18 # Peak Dry Season

    # Production volume Filters
    if production <1000:
        production_mult = 1.34 # poor water supply volume
    elif 1000 <= production <2500:
        production_mult = 1.0
    else:
        production_mult= 1.1

    # -------------------------------------------------------------------------
    # FINAL CALCULATIONS
    # -------------------------------------------------------------------------
    # Multiplying the base calculation by all filters
    calculated_cases = base_cases * rain_mult * chlorine_mult * pumping_mult * month_mult * production_mult
    # Applying the final location profile vulnerabilites
    risk_multiplier = location_profiles[location]['multiplier']
    final_score = calculated_cases * risk_multiplier

    # Ensuring our output never goes negative or drops below 0.01
    return round(float(max(0.01, final_score)), 2)




# -------------------------------------------------------------------------
# TESTING THE ENGINE
# -------------------------------------------------------------------------
# test prediction for Matero
# Ensuring this code only runs when the play button is clicked
if __name__ == "__main__":
    # Let's try more "Normal" Zambian conditions:
    test_result = get_prediction(
        location='Chaisa', # Can be tested for 'Matero', 'Chipata', 'Chaisa'
        chlorine=0.0,    # Standard treatment
        rain=33.3,        # Light shower
        pumping=20.0,     # Normal hours
        production=2000, # Average volume
        month=1 # 'March=3'

        
    )
    print("-" * 30)
    print(f"TEST PREDICTION FOR MATERO")
    print(F"Predicted Daily Cases: {test_result}")
    print("-" * 30)


