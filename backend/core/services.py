def recommend_crop(x):
    """
    Transparent educational baseline only.
    Replace with a trained/evaluated model using a documented local dataset.
    This is NOT agronomic advice and should not guide real planting decisions.
    """
    rainfall = x["rainfall"]
    ph = x["ph"]
    temperature = x["temperature"]
    humidity = x["humidity"]
    if rainfall > 180 and humidity > 70:
        crop = "Rice"
        reason = "High rainfall and humidity matched the demo rule."
    elif rainfall < 60 and temperature > 25:
        crop = "Pearl millet (Bajra)"
        reason = "Lower rainfall and warmer temperature matched the demo rule."
    elif 6.0 <= ph <= 7.5 and 18 <= temperature <= 32:
        crop = "Wheat"
        reason = "The pH and temperature matched the demo rule."
    else:
        crop = "Maize"
        reason = "Fallback demo rule; more local soil and climate data are needed."
    return {
        "recommended_crop": crop,
        "method": "rule_based_demo",
        "explanation": reason,
        "warning": "Educational prototype only. Confirm soil tests and advice with a qualified agricultural expert."
    }
