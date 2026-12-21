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


def analyze_leaf_image(image, crop_name):
    """Classify visible leaf color patterns; this is not a disease diagnosis."""
    try:
        from PIL import Image
    except ImportError as error:
        raise RuntimeError("Pillow is not installed.") from error

    with Image.open(image) as opened:
        opened.verify()

    image.seek(0)
    with Image.open(image).convert("RGB") as opened:
        opened.thumbnail((180, 180))
        pixels = list(opened.getdata())

    pattern_pixels = {"green": 0, "yellow": 0, "brown": 0, "dark": 0}
    for red, green, blue in pixels:
        if green > red * 1.12 and green > blue * 1.08:
            pattern_pixels["green"] += 1
        elif (
            red > 70
            and green > 60
            and blue < min(red, green) * 0.75
            and abs(red - green) < max(red, green) * 0.35
        ):
            pattern_pixels["yellow"] += 1
        elif red > green * 1.25 and red > blue * 1.3 and red < 210:
            pattern_pixels["brown"] += 1
        elif max(red, green, blue) < 70:
            pattern_pixels["dark"] += 1

    total = len(pixels)
    ratios = {name: count / total for name, count in pattern_pixels.items()} if total else {}
    visible_pattern, pattern_ratio = max(
        ((name, ratios.get(name, 0)) for name in ("yellow", "brown", "dark")),
        key=lambda item: item[1],
    )

    if pattern_ratio >= 0.055:
        findings = {
            "yellow": (
                "Leaf yellowing detected",
                "Yellow color is visible in the image. Yellowing can have several causes and is not specific to one disease.",
                [
                    "Check soil moisture and inspect the whole plant for pests or other symptoms.",
                    "Use a soil test before changing fertilizer.",
                    "Ask a local agricultural expert to identify the cause.",
                ],
            ),
            "brown": (
                "Possible brown leaf spots",
                "Brown-colored areas are visible. Color alone cannot confirm a fungal or other disease.",
                [
                    "Avoid overhead irrigation and remove severely damaged leaves.",
                    "Check whether spots are spreading to other leaves.",
                    "Ask a local agricultural expert before applying any pesticide.",
                ],
            ),
            "dark": (
                "Possible dark leaf lesions",
                "Dark areas are visible. Shadows, damage, or image conditions can produce a similar pattern.",
                [
                    "Retake the photo in even natural light and inspect the leaf closely.",
                    "Remove severely damaged leaves and avoid wetting foliage.",
                    "Seek expert confirmation if the symptoms are spreading.",
                ],
            ),
        }
        disease, description, treatment = findings[visible_pattern]
        status = "symptom"
    else:
        green_ratio = ratios.get("green", 0)
        if green_ratio >= 0.55:
            disease = "No obvious discoloration detected"
            description = "The image appears predominantly green. This does not rule out disease or subtle symptoms."
            treatment = [
                "Continue routine crop monitoring.",
                "Maintain balanced irrigation and nutrition.",
                "Consult an expert if symptoms develop or spread.",
            ]
            status = "healthy"
        else:
            disease = "Image unclear"
            description = "The image does not show a clear leaf color pattern for this basic visual screen."
            treatment = [
                "Capture one leaf close-up in even natural daylight.",
                "Keep the whole leaf in focus and use a plain background.",
                "Seek a local agricultural expert for disease identification.",
            ]
            status = "uncertain"
        pattern_ratio = green_ratio

    return {
        "crop": crop_name,
        "predicted_disease": disease,
        "visual_match_percent": round(pattern_ratio * 100),
        "status": status,
        "description": description,
        "treatment": treatment,
        "method": "prototype_color_pattern_screen",
        "warning": "Prototype visual screening only, not a trained AI model or diagnosis. Confirm the cause with an agricultural expert before treatment.",
    }


YIELD_PROFILES = {
    "rice": {"yield": 12, "temperature": (22, 32), "rainfall": (1000, 2500), "humidity": (60, 90), "ph": (5.5, 7.0)},
    "wheat": {"yield": 16, "temperature": (15, 25), "rainfall": (450, 900), "humidity": (40, 70), "ph": (6.0, 7.5)},
    "maize": {"yield": 18, "temperature": (18, 30), "rainfall": (500, 1000), "humidity": (45, 80), "ph": (5.5, 7.5)},
    "cotton": {"yield": 5, "temperature": (21, 32), "rainfall": (500, 1200), "humidity": (40, 75), "ph": (5.8, 8.0)},
    "sugarcane": {"yield": 150, "temperature": (20, 35), "rainfall": (1000, 2500), "humidity": (50, 85), "ph": (6.0, 7.5)},
    "tomato": {"yield": 100, "temperature": (18, 28), "rainfall": (400, 800), "humidity": (50, 75), "ph": (5.5, 7.0)},
    "potato": {"yield": 70, "temperature": (15, 25), "rainfall": (500, 1000), "humidity": (50, 80), "ph": (5.0, 6.5)},
    "groundnut": {"yield": 8, "temperature": (20, 30), "rainfall": (500, 1000), "humidity": (40, 70), "ph": (5.5, 7.0)},
}


def predict_crop_yield(values):
    """Return a transparent, educational yield estimate using crop reference ranges."""
    crop_name = values["crop"].strip()
    profile = YIELD_PROFILES.get(crop_name.lower(), {
        "yield": 10,
        "temperature": (18, 32),
        "rainfall": (500, 1200),
        "humidity": (40, 80),
        "ph": (5.5, 7.5),
    })
    factors = (
        ("temperature", values["temperature"], profile["temperature"], 0.025, 0.30),
        ("rainfall", values["rainfall"], profile["rainfall"], 0.0002, 0.35),
        ("humidity", values["humidity"], profile["humidity"], 0.003, 0.20),
        ("soil pH", values["ph"], profile["ph"], 0.08, 0.30),
    )
    penalties = []
    analysis = []
    for label, value, ideal_range, penalty_rate, maximum_penalty in factors:
        distance = max(ideal_range[0] - value, value - ideal_range[1], 0)
        if distance:
            penalty = min(distance * penalty_rate, maximum_penalty)
            penalties.append(penalty)
            analysis.append(f"{label} is outside the reference range ({ideal_range[0]}-{ideal_range[1]}).")

    adjustment = max(0.35, 1 - sum(penalties))
    estimated_yield = profile["yield"] * adjustment
    expected_production = estimated_yield * values["area_acres"]
    if not analysis:
        analysis.append("All supplied conditions are within the selected crop's reference ranges.")

    return {
        "crop": crop_name,
        "yield_quintals_per_acre": round(estimated_yield, 2),
        "expected_production_quintals": round(expected_production, 2),
        "analysis": " ".join(analysis),
        "method": "rule_based_demo",
        "warning": "Educational estimate based on generic reference ranges, not a trained or locally validated yield model. Actual yield depends on seed, soil, irrigation, pests, and farm practice.",
    }


FERTILIZER_PROFILES = {
    "rice": {"npk": (120, 60, 40), "ph": (5.5, 7.0)},
    "wheat": {"npk": (100, 50, 40), "ph": (6.0, 7.5)},
    "maize": {"npk": (120, 60, 40), "ph": (5.5, 7.5)},
    "cotton": {"npk": (100, 50, 50), "ph": (5.8, 8.0)},
    "tomato": {"npk": (100, 50, 60), "ph": (5.5, 7.0)},
    "potato": {"npk": (150, 75, 100), "ph": (5.0, 6.5)},
}


def recommend_fertilizer(values):
    """Provide non-prescriptive fertilizer guidance from illustrative nutrient benchmarks."""
    crop_name = values["crop"].strip()
    profile = FERTILIZER_PROFILES.get(crop_name.lower(), {
        "npk": (100, 50, 50),
        "ph": (5.5, 7.5),
    })
    nutrients = (
        ("nitrogen", "Nitrogen", "nitrogen-rich fertilizer such as urea"),
        ("phosphorus", "Phosphorus", "phosphorus fertilizer such as SSP or DAP"),
        ("potassium", "Potassium", "potassium fertilizer such as MOP"),
    )
    nutrient_status = []
    recommendations = []
    for (field, label, fertilizer), benchmark in zip(nutrients, profile["npk"]):
        measured = values[field]
        if measured is None:
            nutrient_status.append({"nutrient": label, "status": "not provided"})
        elif measured < benchmark * 0.75:
            nutrient_status.append({"nutrient": label, "status": "below demo benchmark"})
            recommendations.append(
                f"{label} is below the illustrative crop benchmark; discuss a suitable {fertilizer} with a local soil adviser."
            )
        elif measured > benchmark * 1.25:
            nutrient_status.append({"nutrient": label, "status": "above demo benchmark"})
            recommendations.append(
                f"{label} is above the illustrative crop benchmark; avoid adding more without a soil-test-based recommendation."
            )
        else:
            nutrient_status.append({"nutrient": label, "status": "within demo benchmark"})

    ph_min, ph_max = profile["ph"]
    if values["ph"] < ph_min or values["ph"] > ph_max:
        recommendations.append(
            f"Soil pH is outside the general {crop_name} range ({ph_min}-{ph_max}); ask an agricultural adviser to interpret a soil test before attempting pH correction."
        )
    missing_nutrients = any(values[field] is None for field, _, _ in nutrients)
    if not recommendations and missing_nutrients:
        recommendations.append("NPK values are incomplete; obtain a soil test before selecting a fertilizer.")
    elif not recommendations:
        recommendations.append(
            "The supplied values do not indicate a nutrient shortfall against these generic benchmarks; follow the soil test and local crop guidance."
        )
    elif missing_nutrients:
        recommendations.append("Some NPK values are missing; obtain a soil test for a more complete recommendation.")

    return {
        "crop": crop_name,
        "land": values["land_name"],
        "soil_ph": values["ph"],
        "nutrient_status": nutrient_status,
        "recommendations": recommendations,
        "method": "rule_based_demo",
        "warning": "Illustrative prototype only: these generic nutrient benchmarks are not a trained or locally validated model. Do not use them to set fertilizer rates; follow a current soil test and local agricultural advice.",
    }
