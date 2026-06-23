import pandas as pd
import numpy as np
import pickle
import tensorflow as tf
from sklearn.preprocessing import MinMaxScaler
from tensorflow.keras.layers import LSTM, Dense, Dropout, BatchNormalization, LeakyReLU
from tensorflow.keras.callbacks import ReduceLROnPlateau
from sklearn.metrics import r2_score, mean_squared_error

# Read cholera csv file
df = pd.read_csv('Water Quality Dataset.csv') # using pandas to read the master dataset
# converting date to a readable python format
df['Date'] = pd.to_datetime(df['Date'])
# To months
df['Month'] = df['Date'].dt.month
#Transforming location into 3 columns of 1s and 0s
df = pd.get_dummies(df, columns=['Location'],prefix='Loc')


# A new month risk function
def get_month_risk(m):
    risks = {1:10, 2:9, 3:8, 4:5, 5:1, 6:1, 7:1, 8:1, 9:2, 10:4, 11:7, 12:10}
    return risks.get(m, 5)

df['Month_Risk'] = df['Month'].apply(get_month_risk)
df['Prod_Log'] = np.log10(df['Production_Volume_m3']+1)
df['Rainfall_mm'] = df['Rainfall_mm'] * 1.5 # adding weight to the rainfall clue

# tells the AI which column it should look at as clues
clues = ['Chlorine_mgL', 
         'Pumping_Hours',
         'Prod_Log',
         'Rainfall_mm',
         'Month_Risk',
         'Loc_Matero',
         'Loc_Chipata',
         'Loc_Chaisa']


# AI prediction results
answer = 'Daily_Cases'

# Brute force Cleaner for any unwanted spaces or texts within the dataset
# changes any 'empty space' to a numeric value
df['Daily_Cases'] = pd.to_numeric(df['Daily_Cases'], errors='coerce')
for col in clues:
    if col in df.columns:
        df[col] = pd.to_numeric(df[col], errors='coerce')

df = df.fillna(0)

# MinMaxScaler objects
scaler_clues = MinMaxScaler()
scaler_answer = MinMaxScaler()

#Translating objects
scaled_clues = scaler_clues.fit_transform(df[clues]) # fit converts and makes min and max values
scaled_answer = scaler_answer.fit_transform(df[['Daily_Cases']]) # transform converts the remaing values in the column to a specific range

# Empty arrays to hold data
x = [] # used to hole the 6 "day_lag" for the clues
y = [] # used to hold the 6 day answers after the window
window_size = 7 # AI remembers 7 days of history

for i in range(window_size, len(scaled_clues)) :
    #gets the clues from 6 days ago
    x.append(scaled_clues[i-window_size:i])

    # gets the cholera cases for today
    y.append(scaled_answer[i])

# transforms into numpy arrays
x = np.array(x)
y = np.array(y)


# creating the sequential model layer by layer
model = tf.keras.models.Sequential()


# AI Engine: Layers for each neuron
# layer 1: LSTM using 64 neurons, input_shape tells to look out for 7 days and 8 clues from each
# dropout layer...randomly ignores 20% of the neurons during training
model.add(tf.keras.layers.LSTM(64, input_shape=(x.shape[1], x.shape[2]), return_sequences=True))
model.add(LeakyReLU(alpha=0.1))
model.add(tf.keras.layers.Dropout(0.1))

# layer 2: for understanding the more complex relationships with an additional dropout layer
model.add(tf.keras.layers.LSTM(128))
model.add(LeakyReLU(alpha=0.1))
model.add(tf.keras.layers.Dropout(0.1))

# layer 3: output layer that
model.add(tf.keras.layers.Dense(1))

# Engine: learning rate
opt = tf.keras.optimizers.Adam(learning_rate=0.001)
model.compile(optimizer=opt, loss='mae')

# AI will read data 50 times 'epochs=50'....increased to 'epochs=100'
# validation_split leaves 20% of given data for self-testing the AI itself
print("Brain Surgery Ongoing....... Testing for Restability")


# Tweak Learning rate if it stops trying to learn
tweak_learning_rate = ReduceLROnPlateau(
    monitor='loss',
    factor=0.5, 
    patience=10, 
    min_lr=0.0001, 
    verbose=1
    )

model.fit(
    x, y, 
    epochs = 100, 
    batch_size = 8, 
    validation_split = 0.2,
    shuffle=True,
    callbacks=[tweak_learning_rate]
    )

#saves the trained AI data to a fie named 'Cholera_trainer'
model.save('Cholera_trainer')
print("AI Training complete. 'Cholera_trainer' is ready for the dashboard")




# saves translators so that they can be used by the dashboard
# --- FINAL STEP: FORCED SAVE ---

# 1. Save the Model (The Brain)
model_path = 'cholera_model.h5'
model.save(model_path)

# 2. Save the Translators (The Scalers)
with open('scaler_clues.pkl', 'wb') as f:
    pickle.dump(scaler_clues, f)

with open('scaler_answer.pkl', 'wb') as f:
    pickle.dump(scaler_answer, f)

import os
print("-" * 30)
print(f"SUCCESS! Files generated in: {os.getcwd()}")
print(f"1. {model_path}")
print(f"2. scaler_clues.pkl")
print(f"3. scaler_answer.pkl")
print("-" * 30)