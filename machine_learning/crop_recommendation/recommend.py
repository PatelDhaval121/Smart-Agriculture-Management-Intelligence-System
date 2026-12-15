"""Educational baseline crop recommender. Not for real farming decisions."""
def recommend(values):
    rainfall = float(values["rainfall"])
    humidity = float(values["humidity"])
    temperature = float(values["temperature"])
    ph = float(values["ph"])
    if rainfall > 180 and humidity > 70:
        crop, reason = "Rice", "High rainfall and humidity demo rule."
    elif rainfall < 60 and temperature > 25:
        crop, reason = "Pearl millet (Bajra)", "Low rainfall and warm temperature demo rule."
    elif 6 <= ph <= 7.5 and 18 <= temperature <= 32:
        crop, reason = "Wheat", "pH and temperature demo rule."
    else:
        crop, reason = "Maize", "Fallback demo rule."
    return {"crop": crop, "reason": reason, "warning": "Not validated agronomic advice."}
