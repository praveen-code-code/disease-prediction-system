"""
MediPredict AI - Disease Prediction System Backend
Supports Diabetes, Heart Disease, and Parkinson's prediction using ensemble ML models.
"""

import os
import json
import sqlite3
import pickle
import warnings
from datetime import datetime, timedelta
import random

import numpy as np
import pandas as pd
from flask import Flask, request, jsonify, g
from flask_cors import CORS
from sklearn.ensemble import RandomForestClassifier, GradientBoostingClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.svm import SVC
from sklearn.model_selection import train_test_split, cross_val_score
from sklearn.preprocessing import StandardScaler
from sklearn.metrics import accuracy_score, precision_score, recall_score, f1_score, roc_auc_score

warnings.filterwarnings("ignore")

app = Flask(__name__)
CORS(app)

DATABASE = os.path.join(os.path.dirname(__file__), "medipredict.db")
MODELS_DIR = os.path.join(os.path.dirname(__file__), "models")
os.makedirs(MODELS_DIR, exist_ok=True)

# ─── Trained model / scaler cache ───────────────────────────────────────────
trained_models = {}
scalers = {}
model_metrics = {}

# ─── Feature definitions ────────────────────────────────────────────────────
DIABETES_FEATURES = [
    "Pregnancies", "Glucose", "BloodPressure", "SkinThickness",
    "Insulin", "BMI", "DiabetesPedigreeFunction", "Age",
]
HEART_FEATURES = [
    "Age", "Sex", "ChestPainType", "RestingBP", "Cholesterol",
    "FastingBS", "RestingECG", "MaxHR", "ExerciseAngina", "Oldpeak", "ST_Slope",
]
PARKINSONS_FEATURES = [
    "MDVP_Fo", "MDVP_Fhi", "MDVP_Flo", "MDVP_Jitter", "MDVP_Shimmer",
    "NHR", "HNR", "RPDE", "DFA", "spread1", "spread2", "D2", "PPE",
]


# ═══════════════════════════════════════════════════════════════════════════
# DATABASE HELPERS
# ═══════════════════════════════════════════════════════════════════════════
def get_db():
    if "db" not in g:
        g.db = sqlite3.connect(DATABASE)
        g.db.row_factory = sqlite3.Row
    return g.db


@app.teardown_appcontext
def close_db(exc):
    db = g.pop("db", None)
    if db is not None:
        db.close()


def init_db():
    conn = sqlite3.connect(DATABASE)
    c = conn.cursor()
    c.execute("""
        CREATE TABLE IF NOT EXISTS predictions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            patient_name TEXT NOT NULL,
            age INTEGER,
            gender TEXT,
            disease_type TEXT NOT NULL,
            input_features TEXT NOT NULL,
            prediction INTEGER NOT NULL,
            probability REAL,
            risk_level TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)
    c.execute("""
        CREATE TABLE IF NOT EXISTS model_history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            disease_type TEXT NOT NULL,
            model_name TEXT NOT NULL,
            accuracy REAL,
            precision_val REAL,
            recall REAL,
            f1 REAL,
            auc REAL,
            trained_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)
    conn.commit()
    conn.close()


# ═══════════════════════════════════════════════════════════════════════════
# SYNTHETIC DATA GENERATION
# ═══════════════════════════════════════════════════════════════════════════
def generate_diabetes_data(n=550):
    np.random.seed(42)
    data = {
        "Pregnancies": np.random.randint(0, 17, n),
        "Glucose": np.random.normal(120, 32, n).clip(0, 200).astype(int),
        "BloodPressure": np.random.normal(72, 12, n).clip(0, 122).astype(int),
        "SkinThickness": np.random.normal(26, 10, n).clip(0, 99).astype(int),
        "Insulin": np.random.normal(140, 80, n).clip(0, 846).astype(int),
        "BMI": np.round(np.random.normal(32, 8, n).clip(0, 67), 1),
        "DiabetesPedigreeFunction": np.round(np.random.exponential(0.47, n).clip(0.08, 2.42), 3),
        "Age": np.random.randint(21, 81, n),
    }
    df = pd.DataFrame(data)
    # Outcome logic: higher glucose, BMI, age → more likely positive
    prob = 1 / (1 + np.exp(-(
        0.03 * (df["Glucose"] - 120)
        + 0.05 * (df["BMI"] - 30)
        + 0.02 * (df["Age"] - 40)
        + 0.01 * (df["Insulin"] - 140)
        + 0.5 * (df["DiabetesPedigreeFunction"] - 0.5)
        - 0.3
    )))
    df["Outcome"] = (np.random.rand(n) < prob).astype(int)
    return df


def generate_heart_data(n=550):
    np.random.seed(43)
    data = {
        "Age": np.random.randint(29, 77, n),
        "Sex": np.random.randint(0, 2, n),
        "ChestPainType": np.random.randint(0, 4, n),
        "RestingBP": np.random.normal(132, 18, n).clip(90, 200).astype(int),
        "Cholesterol": np.random.normal(246, 52, n).clip(100, 600).astype(int),
        "FastingBS": np.random.randint(0, 2, n),
        "RestingECG": np.random.randint(0, 3, n),
        "MaxHR": np.random.normal(150, 23, n).clip(60, 220).astype(int),
        "ExerciseAngina": np.random.randint(0, 2, n),
        "Oldpeak": np.round(np.random.exponential(1, n).clip(0, 6.2), 1),
        "ST_Slope": np.random.randint(0, 3, n),
    }
    df = pd.DataFrame(data)
    prob = 1 / (1 + np.exp(-(
        0.04 * (df["Age"] - 50)
        + 0.3 * df["Sex"]
        + 0.2 * df["ChestPainType"]
        - 0.01 * (df["MaxHR"] - 150)
        + 0.3 * df["ExerciseAngina"]
        + 0.2 * df["Oldpeak"]
        + 0.005 * (df["Cholesterol"] - 240)
        - 0.5
    )))
    df["Outcome"] = (np.random.rand(n) < prob).astype(int)
    return df


def generate_parkinsons_data(n=350):
    np.random.seed(44)
    # Voice measurement features inspired by real Parkinson's dataset ranges
    data = {
        "MDVP_Fo": np.round(np.random.normal(150, 40, n).clip(80, 270), 3),
        "MDVP_Fhi": np.round(np.random.normal(200, 60, n).clip(100, 600), 3),
        "MDVP_Flo": np.round(np.random.normal(110, 40, n).clip(60, 240), 3),
        "MDVP_Jitter": np.round(np.random.exponential(0.006, n).clip(0.001, 0.1), 6),
        "MDVP_Shimmer": np.round(np.random.exponential(0.03, n).clip(0.005, 0.12), 6),
        "NHR": np.round(np.random.exponential(0.025, n).clip(0.0, 0.35), 6),
        "HNR": np.round(np.random.normal(22, 5, n).clip(8, 34), 3),
        "RPDE": np.round(np.random.uniform(0.25, 0.75, n), 6),
        "DFA": np.round(np.random.uniform(0.55, 0.85, n), 6),
        "spread1": np.round(np.random.normal(-5.5, 1.2, n).clip(-8, -2), 6),
        "spread2": np.round(np.random.uniform(0.05, 0.45, n), 6),
        "D2": np.round(np.random.uniform(1.5, 3.7, n), 6),
        "PPE": np.round(np.random.uniform(0.04, 0.55, n), 6),
    }
    df = pd.DataFrame(data)
    prob = 1 / (1 + np.exp(-(
        100 * (df["MDVP_Jitter"] - 0.005)
        + 20 * (df["MDVP_Shimmer"] - 0.03)
        + 10 * (df["NHR"] - 0.02)
        - 0.1 * (df["HNR"] - 22)
        + 2 * (df["RPDE"] - 0.5)
        + 3 * (df["spread1"] + 5.5)
        + 3 * (df["PPE"] - 0.2)
        - 0.2
    )))
    df["Outcome"] = (np.random.rand(n) < prob).astype(int)
    return df


# ═══════════════════════════════════════════════════════════════════════════
# MODEL TRAINING
# ═══════════════════════════════════════════════════════════════════════════
def evaluate_model(model, X_test, y_test):
    preds = model.predict(X_test)
    proba = model.predict_proba(X_test)[:, 1] if hasattr(model, "predict_proba") else preds.astype(float)
    return {
        "accuracy": round(accuracy_score(y_test, preds), 4),
        "precision": round(precision_score(y_test, preds, zero_division=0), 4),
        "recall": round(recall_score(y_test, preds, zero_division=0), 4),
        "f1": round(f1_score(y_test, preds, zero_division=0), 4),
        "auc": round(roc_auc_score(y_test, proba), 4) if len(set(y_test)) > 1 else 0.0,
    }


def train_disease_model(disease_type):
    """Train ensemble models for a given disease and cache them."""
    if disease_type == "diabetes":
        df = generate_diabetes_data()
        features = DIABETES_FEATURES
        models_cfg = {
            "RandomForest": RandomForestClassifier(n_estimators=150, max_depth=10, random_state=42),
            "LogisticRegression": LogisticRegression(max_iter=1000, random_state=42),
            "SVM": SVC(kernel="rbf", probability=True, random_state=42),
        }
    elif disease_type == "heart":
        df = generate_heart_data()
        features = HEART_FEATURES
        models_cfg = {
            "RandomForest": RandomForestClassifier(n_estimators=150, max_depth=10, random_state=42),
            "GradientBoosting": GradientBoostingClassifier(n_estimators=150, max_depth=5, random_state=42),
        }
    elif disease_type == "parkinsons":
        df = generate_parkinsons_data()
        features = PARKINSONS_FEATURES
        models_cfg = {
            "SVM": SVC(kernel="rbf", probability=True, random_state=42),
            "RandomForest": RandomForestClassifier(n_estimators=150, max_depth=10, random_state=42),
        }
    else:
        raise ValueError(f"Unknown disease: {disease_type}")

    X = df[features].values
    y = df["Outcome"].values

    scaler = StandardScaler()
    X_scaled = scaler.fit_transform(X)
    X_train, X_test, y_train, y_test = train_test_split(X_scaled, y, test_size=0.2, random_state=42, stratify=y)

    best_model = None
    best_acc = -1
    all_metrics = {}

    conn = sqlite3.connect(DATABASE)
    c = conn.cursor()

    for name, model in models_cfg.items():
        model.fit(X_train, y_train)
        metrics = evaluate_model(model, X_test, y_test)
        all_metrics[name] = metrics

        c.execute("""
            INSERT INTO model_history (disease_type, model_name, accuracy, precision_val, recall, f1, auc)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        """, (disease_type, name, metrics["accuracy"], metrics["precision"],
              metrics["recall"], metrics["f1"], metrics["auc"]))

        if metrics["accuracy"] > best_acc:
            best_acc = metrics["accuracy"]
            best_model = model

    conn.commit()
    conn.close()

    # Cache best model + scaler
    trained_models[disease_type] = best_model
    scalers[disease_type] = scaler
    model_metrics[disease_type] = all_metrics

    # Persist to disk
    with open(os.path.join(MODELS_DIR, f"{disease_type}_model.pkl"), "wb") as f:
        pickle.dump(best_model, f)
    with open(os.path.join(MODELS_DIR, f"{disease_type}_scaler.pkl"), "wb") as f:
        pickle.dump(scaler, f)

    return all_metrics


def load_or_train_models():
    """Load cached models or train fresh ones on startup."""
    for disease in ["diabetes", "heart", "parkinsons"]:
        model_path = os.path.join(MODELS_DIR, f"{disease}_model.pkl")
        scaler_path = os.path.join(MODELS_DIR, f"{disease}_scaler.pkl")
        if os.path.exists(model_path) and os.path.exists(scaler_path):
            with open(model_path, "rb") as f:
                trained_models[disease] = pickle.load(f)
            with open(scaler_path, "rb") as f:
                scalers[disease] = pickle.load(f)
            # Retrain anyway to populate metrics
            train_disease_model(disease)
            print(f"  ✓ {disease.capitalize()} model loaded & metrics refreshed")
        else:
            train_disease_model(disease)
            print(f"  ✓ {disease.capitalize()} model trained from scratch")


def seed_predictions():
    """Insert sample predictions so the dashboard isn't empty on first run."""
    conn = sqlite3.connect(DATABASE)
    c = conn.cursor()
    count = c.execute("SELECT COUNT(*) FROM predictions").fetchone()[0]
    if count > 0:
        conn.close()
        return

    names = ["Alice", "Bob", "Carol", "Dave", "Eve", "Frank", "Grace", "Hank",
             "Iris", "Jack", "Karen", "Leo", "Mona", "Nate", "Olivia", "Pete",
             "Quinn", "Rose", "Sam", "Tina", "Uma", "Vic", "Wendy", "Xander"]
    genders = ["Male", "Female"]
    diseases = ["diabetes", "heart", "parkinsons"]
    risk_levels = ["Low", "Medium", "High"]

    rng = random.Random(99)
    base = datetime.utcnow() - timedelta(days=30)

    for i in range(60):
        name = rng.choice(names)
        age = rng.randint(25, 75)
        gender = rng.choice(genders)
        disease = rng.choice(diseases)
        pred = rng.randint(0, 1)
        prob = round(rng.uniform(0.15, 0.95), 4)
        risk = risk_levels[0] if prob < 0.4 else risk_levels[1] if prob < 0.7 else risk_levels[2]
        created = (base + timedelta(days=rng.randint(0, 30), hours=rng.randint(0, 23))).isoformat()
        features = json.dumps({"seeded": True})

        c.execute("""
            INSERT INTO predictions (patient_name, age, gender, disease_type, input_features, prediction, probability, risk_level, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (name, age, gender, disease, features, pred, prob, risk, created))

    conn.commit()
    conn.close()


# ═══════════════════════════════════════════════════════════════════════════
# PREDICTION HELPERS
# ═══════════════════════════════════════════════════════════════════════════
def get_risk_level(probability):
    if probability < 0.35:
        return "Low"
    elif probability < 0.65:
        return "Medium"
    return "High"


def get_contributing_factors(features_dict, disease_type):
    """Return top contributing factors based on feature values."""
    factors = []
    if disease_type == "diabetes":
        if features_dict.get("Glucose", 0) > 140:
            factors.append({"feature": "Glucose", "impact": "High", "detail": "Elevated glucose level"})
        if features_dict.get("BMI", 0) > 30:
            factors.append({"feature": "BMI", "impact": "High", "detail": "Obesity range BMI"})
        if features_dict.get("Age", 0) > 50:
            factors.append({"feature": "Age", "impact": "Medium", "detail": "Age above 50 increases risk"})
        if features_dict.get("Insulin", 0) > 200:
            factors.append({"feature": "Insulin", "impact": "Medium", "detail": "High insulin levels"})
        if features_dict.get("BloodPressure", 0) > 90:
            factors.append({"feature": "BloodPressure", "impact": "Medium", "detail": "Elevated blood pressure"})
        if features_dict.get("DiabetesPedigreeFunction", 0) > 0.8:
            factors.append({"feature": "DiabetesPedigreeFunction", "impact": "High", "detail": "Strong family history"})
    elif disease_type == "heart":
        if features_dict.get("Age", 0) > 55:
            factors.append({"feature": "Age", "impact": "Medium", "detail": "Age above 55 increases risk"})
        if features_dict.get("Cholesterol", 0) > 250:
            factors.append({"feature": "Cholesterol", "impact": "High", "detail": "High cholesterol level"})
        if features_dict.get("RestingBP", 0) > 140:
            factors.append({"feature": "RestingBP", "impact": "High", "detail": "Hypertension detected"})
        if features_dict.get("MaxHR", 0) < 120:
            factors.append({"feature": "MaxHR", "impact": "Medium", "detail": "Low maximum heart rate"})
        if features_dict.get("ExerciseAngina", 0) == 1:
            factors.append({"feature": "ExerciseAngina", "impact": "High", "detail": "Exercise-induced angina present"})
        if features_dict.get("Oldpeak", 0) > 2:
            factors.append({"feature": "Oldpeak", "impact": "High", "detail": "Significant ST depression"})
    elif disease_type == "parkinsons":
        if features_dict.get("MDVP_Jitter", 0) > 0.01:
            factors.append({"feature": "MDVP_Jitter", "impact": "High", "detail": "Elevated vocal jitter"})
        if features_dict.get("MDVP_Shimmer", 0) > 0.05:
            factors.append({"feature": "MDVP_Shimmer", "impact": "High", "detail": "Elevated vocal shimmer"})
        if features_dict.get("HNR", 0) < 18:
            factors.append({"feature": "HNR", "impact": "Medium", "detail": "Low harmonics-to-noise ratio"})
        if features_dict.get("NHR", 0) > 0.05:
            factors.append({"feature": "NHR", "impact": "Medium", "detail": "High noise-to-harmonics ratio"})
        if features_dict.get("RPDE", 0) > 0.6:
            factors.append({"feature": "RPDE", "impact": "Medium", "detail": "High recurrence period density"})
        if features_dict.get("PPE", 0) > 0.3:
            factors.append({"feature": "PPE", "impact": "High", "detail": "Elevated pitch period entropy"})
    if not factors:
        factors.append({"feature": "Overall", "impact": "Low", "detail": "No single dominant risk factor identified"})
    return factors


def get_recommendations(disease_type, prediction, risk_level):
    recs = []
    if disease_type == "diabetes":
        if prediction == 1:
            recs = [
                "Consult an endocrinologist for comprehensive evaluation",
                "Monitor blood glucose levels regularly (fasting & post-meal)",
                "Adopt a low-glycemic-index diet rich in fiber",
                "Engage in at least 150 minutes of moderate exercise per week",
                "Maintain a healthy BMI below 25",
            ]
        else:
            recs = [
                "Continue a balanced diet with controlled sugar intake",
                "Maintain regular physical activity",
                "Schedule annual screening if you have family history",
            ]
    elif disease_type == "heart":
        if prediction == 1:
            recs = [
                "Seek immediate consultation with a cardiologist",
                "Monitor blood pressure and cholesterol regularly",
                "Reduce sodium and saturated fat intake",
                "Quit smoking and limit alcohol consumption",
                "Consider stress management techniques like meditation",
            ]
        else:
            recs = [
                "Maintain a heart-healthy diet rich in omega-3 fatty acids",
                "Regular cardiovascular exercise (30 min/day)",
                "Annual cardiac health checkup recommended",
            ]
    elif disease_type == "parkinsons":
        if prediction == 1:
            recs = [
                "Consult a neurologist for detailed assessment",
                "Consider speech therapy to address vocal changes",
                "Regular physical therapy to maintain motor function",
                "Join a Parkinson's support group",
                "Monitor symptoms progression with periodic evaluations",
            ]
        else:
            recs = [
                "Maintain an active lifestyle with regular exercise",
                "Stay socially engaged and mentally stimulated",
                "Follow up if you notice tremors or voice changes",
            ]
    if risk_level == "High":
        recs.insert(0, "⚠ HIGH RISK — Seek professional medical advice promptly")
    return recs


# ═══════════════════════════════════════════════════════════════════════════
# API ROUTES
# ═══════════════════════════════════════════════════════════════════════════

@app.route("/api/dashboard", methods=["GET"])
def dashboard():
    db = get_db()
    stats = {}
    for disease in ["diabetes", "heart", "parkinsons"]:
        total = db.execute("SELECT COUNT(*) FROM predictions WHERE disease_type=?", (disease,)).fetchone()[0]
        positive = db.execute("SELECT COUNT(*) FROM predictions WHERE disease_type=? AND prediction=1", (disease,)).fetchone()[0]
        positive_rate = round(positive / total * 100, 1) if total > 0 else 0
        # Best model accuracy from metrics cache
        best_acc = 0
        if disease in model_metrics:
            best_acc = max(m["accuracy"] for m in model_metrics[disease].values())
        stats[disease] = {
            "total_predictions": total,
            "positive_count": positive,
            "negative_count": total - positive,
            "positive_rate": positive_rate,
            "model_accuracy": round(best_acc * 100, 1),
        }

    # Recent predictions
    rows = db.execute("SELECT * FROM predictions ORDER BY created_at DESC LIMIT 10").fetchall()
    recent = [dict(r) for r in rows]

    # Risk distribution
    risk_dist = {}
    for disease in ["diabetes", "heart", "parkinsons"]:
        risk_dist[disease] = {}
        for level in ["Low", "Medium", "High"]:
            cnt = db.execute("SELECT COUNT(*) FROM predictions WHERE disease_type=? AND risk_level=?",
                             (disease, level)).fetchone()[0]
            risk_dist[disease][level] = cnt

    return jsonify({
        "stats": stats,
        "recent_predictions": recent,
        "risk_distribution": risk_dist,
    })


# ─── PREDICT ENDPOINTS ──────────────────────────────────────────────────
def make_prediction(disease_type, features_list, features_dict, patient_name, age, gender):
    if disease_type not in trained_models:
        return jsonify({"error": f"Model for {disease_type} not trained"}), 500

    X = np.array([features_list])
    X_scaled = scalers[disease_type].transform(X)
    model = trained_models[disease_type]

    prediction = int(model.predict(X_scaled)[0])
    probability = float(model.predict_proba(X_scaled)[0][1]) if hasattr(model, "predict_proba") else float(prediction)
    risk_level = get_risk_level(probability)
    factors = get_contributing_factors(features_dict, disease_type)
    recommendations = get_recommendations(disease_type, prediction, risk_level)

    # Save to DB
    db = get_db()
    db.execute("""
        INSERT INTO predictions (patient_name, age, gender, disease_type, input_features, prediction, probability, risk_level)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    """, (patient_name, age, gender, disease_type, json.dumps(features_dict), prediction, round(probability, 4), risk_level))
    db.commit()

    return jsonify({
        "prediction": prediction,
        "result": "Positive" if prediction == 1 else "Negative",
        "probability": round(probability, 4),
        "risk_level": risk_level,
        "contributing_factors": factors,
        "recommendations": recommendations,
    })


@app.route("/api/predict/diabetes", methods=["POST"])
def predict_diabetes():
    data = request.json
    features_dict = {f: float(data.get(f, 0)) for f in DIABETES_FEATURES}
    features_list = [features_dict[f] for f in DIABETES_FEATURES]
    return make_prediction(
        "diabetes", features_list, features_dict,
        data.get("patient_name", "Anonymous"),
        int(features_dict.get("Age", 0)),
        data.get("gender", "Unknown"),
    )


@app.route("/api/predict/heart", methods=["POST"])
def predict_heart():
    data = request.json
    features_dict = {f: float(data.get(f, 0)) for f in HEART_FEATURES}
    features_list = [features_dict[f] for f in HEART_FEATURES]
    return make_prediction(
        "heart", features_list, features_dict,
        data.get("patient_name", "Anonymous"),
        int(features_dict.get("Age", 0)),
        data.get("gender", "Unknown"),
    )


@app.route("/api/predict/parkinsons", methods=["POST"])
def predict_parkinsons():
    data = request.json
    features_dict = {f: float(data.get(f, 0)) for f in PARKINSONS_FEATURES}
    features_list = [features_dict[f] for f in PARKINSONS_FEATURES]
    return make_prediction(
        "parkinsons", features_list, features_dict,
        data.get("patient_name", "Anonymous"),
        int(data.get("age", 0)),
        data.get("gender", "Unknown"),
    )


# ─── PREDICTIONS HISTORY ────────────────────────────────────────────────
@app.route("/api/predictions", methods=["GET"])
def get_predictions():
    db = get_db()
    disease = request.args.get("disease_type")
    outcome = request.args.get("outcome")
    page = int(request.args.get("page", 1))
    per_page = int(request.args.get("per_page", 20))
    offset = (page - 1) * per_page

    query = "SELECT * FROM predictions WHERE 1=1"
    params = []
    if disease:
        query += " AND disease_type=?"
        params.append(disease)
    if outcome is not None and outcome != "":
        query += " AND prediction=?"
        params.append(int(outcome))

    total = db.execute(query.replace("SELECT *", "SELECT COUNT(*)"), params).fetchone()[0]
    query += " ORDER BY created_at DESC LIMIT ? OFFSET ?"
    params.extend([per_page, offset])
    rows = db.execute(query, params).fetchall()

    return jsonify({
        "predictions": [dict(r) for r in rows],
        "total": total,
        "page": page,
        "per_page": per_page,
    })


# ─── RETRAIN ─────────────────────────────────────────────────────────────
@app.route("/api/train/<disease>", methods=["POST"])
def retrain(disease):
    if disease not in ["diabetes", "heart", "parkinsons"]:
        return jsonify({"error": "Invalid disease type"}), 400
    metrics = train_disease_model(disease)
    return jsonify({"message": f"{disease.capitalize()} model retrained", "metrics": metrics})


# ─── ANALYTICS ───────────────────────────────────────────────────────────
@app.route("/api/analytics/<disease>", methods=["GET"])
def analytics(disease):
    if disease not in ["diabetes", "heart", "parkinsons"]:
        return jsonify({"error": "Invalid disease type"}), 400

    db = get_db()
    rows = db.execute("SELECT * FROM predictions WHERE disease_type=?", (disease,)).fetchall()
    preds = [dict(r) for r in rows]

    # Age group distribution
    age_groups = {"18-30": [0, 0], "31-40": [0, 0], "41-50": [0, 0], "51-60": [0, 0], "61-70": [0, 0], "71+": [0, 0]}
    for p in preds:
        a = p.get("age") or 0
        if a <= 30: grp = "18-30"
        elif a <= 40: grp = "31-40"
        elif a <= 50: grp = "41-50"
        elif a <= 60: grp = "51-60"
        elif a <= 70: grp = "61-70"
        else: grp = "71+"
        age_groups[grp][0] += 1  # total
        age_groups[grp][1] += p["prediction"]  # positive

    # Risk distribution
    risk_counts = {"Low": 0, "Medium": 0, "High": 0}
    for p in preds:
        rl = p.get("risk_level", "Low")
        if rl in risk_counts:
            risk_counts[rl] += 1

    # Prediction trend (last 30 days)
    trend = {}
    for p in preds:
        day = (p.get("created_at") or "")[:10]
        if day:
            trend.setdefault(day, {"total": 0, "positive": 0})
            trend[day]["total"] += 1
            trend[day]["positive"] += p["prediction"]
    trend_sorted = [{"date": k, **v} for k, v in sorted(trend.items())]

    # Gender distribution
    gender_dist = {}
    for p in preds:
        g = p.get("gender", "Unknown")
        gender_dist.setdefault(g, {"total": 0, "positive": 0})
        gender_dist[g]["total"] += 1
        gender_dist[g]["positive"] += p["prediction"]

    # Feature importance (from RF model if available)
    feature_importance = []
    if disease in model_metrics:
        feat_names = {"diabetes": DIABETES_FEATURES, "heart": HEART_FEATURES, "parkinsons": PARKINSONS_FEATURES}[disease]
        model = trained_models.get(disease)
        if hasattr(model, "feature_importances_"):
            importances = model.feature_importances_
            for fname, imp in sorted(zip(feat_names, importances), key=lambda x: -x[1]):
                feature_importance.append({"feature": fname, "importance": round(float(imp), 4)})

    return jsonify({
        "disease": disease,
        "total_predictions": len(preds),
        "age_groups": age_groups,
        "risk_distribution": risk_counts,
        "prediction_trend": trend_sorted,
        "gender_distribution": gender_dist,
        "feature_importance": feature_importance,
    })


# ─── MODEL INFO ──────────────────────────────────────────────────────────
@app.route("/api/model-info", methods=["GET"])
def model_info():
    info = {}
    for disease in ["diabetes", "heart", "parkinsons"]:
        disease_info = {
            "features": {"diabetes": DIABETES_FEATURES, "heart": HEART_FEATURES, "parkinsons": PARKINSONS_FEATURES}[disease],
            "models": {},
            "best_model": None,
            "best_accuracy": 0,
        }
        if disease in model_metrics:
            disease_info["models"] = model_metrics[disease]
            best = max(model_metrics[disease].items(), key=lambda x: x[1]["accuracy"])
            disease_info["best_model"] = best[0]
            disease_info["best_accuracy"] = best[1]["accuracy"]

        # Training history
        db_conn = sqlite3.connect(DATABASE)
        db_conn.row_factory = sqlite3.Row
        hist = db_conn.execute(
            "SELECT * FROM model_history WHERE disease_type=? ORDER BY trained_at DESC LIMIT 10", (disease,)
        ).fetchall()
        disease_info["history"] = [dict(h) for h in hist]
        db_conn.close()

        info[disease] = disease_info

    return jsonify(info)


# ═══════════════════════════════════════════════════════════════════════════
# STARTUP
# ═══════════════════════════════════════════════════════════════════════════
if __name__ == "__main__":
    print("\n🏥 MediPredict AI — Initializing…")
    init_db()
    print("📊 Training ML models…")
    load_or_train_models()
    seed_predictions()
    print("🚀 Server ready on http://localhost:5008\n")
    app.run(debug=False, port=5008)
