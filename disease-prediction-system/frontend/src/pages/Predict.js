import React, { useState } from "react";
import {
  Droplets, Heart, Brain, AlertCircle, CheckCircle2, ArrowRight, Loader2,
  Gauge, ShieldAlert, Lightbulb, BarChart2,
} from "lucide-react";
import { predictDisease } from "../api";

/* ─── Disease configuration ─────────────────────────────────────────── */
const DISEASES = {
  diabetes: {
    label: "Diabetes", icon: Droplets, color: "#14b8a6",
    bgGrad: "from-teal-600 to-teal-700", ringColor: "focus:ring-teal-500",
    fields: [
      { name: "Pregnancies", label: "Pregnancies", type: "slider", min: 0, max: 17, step: 1, default: 1 },
      { name: "Glucose", label: "Glucose (mg/dL)", type: "slider", min: 0, max: 200, step: 1, default: 120, ranges: [
        { max: 100, label: "Normal", color: "text-green-400" },
        { max: 140, label: "Pre-diabetic", color: "text-yellow-400" },
        { max: 200, label: "Diabetic", color: "text-red-400" },
      ]},
      { name: "BloodPressure", label: "Blood Pressure (mmHg)", type: "slider", min: 0, max: 122, step: 1, default: 72, ranges: [
        { max: 80, label: "Normal", color: "text-green-400" },
        { max: 90, label: "Elevated", color: "text-yellow-400" },
        { max: 122, label: "High", color: "text-red-400" },
      ]},
      { name: "SkinThickness", label: "Skin Thickness (mm)", type: "slider", min: 0, max: 99, step: 1, default: 26 },
      { name: "Insulin", label: "Insulin (mu U/ml)", type: "slider", min: 0, max: 846, step: 1, default: 140, ranges: [
        { max: 166, label: "Normal", color: "text-green-400" },
        { max: 400, label: "Elevated", color: "text-yellow-400" },
        { max: 846, label: "High", color: "text-red-400" },
      ]},
      { name: "BMI", label: "BMI", type: "slider", min: 0, max: 67, step: 0.1, default: 32, ranges: [
        { max: 18.5, label: "Underweight", color: "text-blue-400" },
        { max: 25, label: "Normal", color: "text-green-400" },
        { max: 30, label: "Overweight", color: "text-yellow-400" },
        { max: 67, label: "Obese", color: "text-red-400" },
      ]},
      { name: "DiabetesPedigreeFunction", label: "Diabetes Pedigree", type: "slider", min: 0.08, max: 2.42, step: 0.01, default: 0.47 },
      { name: "Age", label: "Age", type: "slider", min: 21, max: 81, step: 1, default: 33 },
    ],
  },
  heart: {
    label: "Heart Disease", icon: Heart, color: "#3b82f6",
    bgGrad: "from-blue-600 to-blue-700", ringColor: "focus:ring-blue-500",
    fields: [
      { name: "Age", label: "Age", type: "slider", min: 20, max: 80, step: 1, default: 50 },
      { name: "Sex", label: "Sex", type: "select", options: [{ value: 1, label: "Male" }, { value: 0, label: "Female" }], default: 1 },
      { name: "ChestPainType", label: "Chest Pain Type", type: "select", options: [
        { value: 0, label: "Typical Angina" }, { value: 1, label: "Atypical Angina" },
        { value: 2, label: "Non-Anginal" }, { value: 3, label: "Asymptomatic" },
      ], default: 0 },
      { name: "RestingBP", label: "Resting BP (mmHg)", type: "slider", min: 90, max: 200, step: 1, default: 130, ranges: [
        { max: 120, label: "Normal", color: "text-green-400" },
        { max: 140, label: "Elevated", color: "text-yellow-400" },
        { max: 200, label: "Hypertension", color: "text-red-400" },
      ]},
      { name: "Cholesterol", label: "Cholesterol (mg/dL)", type: "slider", min: 100, max: 600, step: 1, default: 240, ranges: [
        { max: 200, label: "Desirable", color: "text-green-400" },
        { max: 240, label: "Borderline", color: "text-yellow-400" },
        { max: 600, label: "High", color: "text-red-400" },
      ]},
      { name: "FastingBS", label: "Fasting Blood Sugar > 120", type: "select", options: [{ value: 0, label: "No" }, { value: 1, label: "Yes" }], default: 0 },
      { name: "RestingECG", label: "Resting ECG", type: "select", options: [
        { value: 0, label: "Normal" }, { value: 1, label: "ST-T Abnormality" }, { value: 2, label: "LV Hypertrophy" },
      ], default: 0 },
      { name: "MaxHR", label: "Max Heart Rate", type: "slider", min: 60, max: 220, step: 1, default: 150 },
      { name: "ExerciseAngina", label: "Exercise Angina", type: "select", options: [{ value: 0, label: "No" }, { value: 1, label: "Yes" }], default: 0 },
      { name: "Oldpeak", label: "Oldpeak (ST depression)", type: "slider", min: 0, max: 6.2, step: 0.1, default: 1 },
      { name: "ST_Slope", label: "ST Slope", type: "select", options: [
        { value: 0, label: "Upsloping" }, { value: 1, label: "Flat" }, { value: 2, label: "Downsloping" },
      ], default: 1 },
    ],
  },
  parkinsons: {
    label: "Parkinson's", icon: Brain, color: "#8b5cf6",
    bgGrad: "from-purple-600 to-purple-700", ringColor: "focus:ring-purple-500",
    fields: [
      { name: "MDVP_Fo", label: "MDVP:Fo (Hz) — Avg Vocal Freq", type: "slider", min: 80, max: 270, step: 0.1, default: 150 },
      { name: "MDVP_Fhi", label: "MDVP:Fhi (Hz) — Max Vocal Freq", type: "slider", min: 100, max: 600, step: 0.1, default: 200 },
      { name: "MDVP_Flo", label: "MDVP:Flo (Hz) — Min Vocal Freq", type: "slider", min: 60, max: 240, step: 0.1, default: 110 },
      { name: "MDVP_Jitter", label: "MDVP:Jitter (%) — Vocal Jitter", type: "slider", min: 0.001, max: 0.1, step: 0.0001, default: 0.006 },
      { name: "MDVP_Shimmer", label: "MDVP:Shimmer — Vocal Shimmer", type: "slider", min: 0.005, max: 0.12, step: 0.001, default: 0.03 },
      { name: "NHR", label: "NHR — Noise-to-Harmonics", type: "slider", min: 0, max: 0.35, step: 0.001, default: 0.025 },
      { name: "HNR", label: "HNR — Harmonics-to-Noise (dB)", type: "slider", min: 8, max: 34, step: 0.1, default: 22 },
      { name: "RPDE", label: "RPDE", type: "slider", min: 0.25, max: 0.75, step: 0.001, default: 0.5 },
      { name: "DFA", label: "DFA", type: "slider", min: 0.55, max: 0.85, step: 0.001, default: 0.7 },
      { name: "spread1", label: "Spread1", type: "slider", min: -8, max: -2, step: 0.01, default: -5.5 },
      { name: "spread2", label: "Spread2", type: "slider", min: 0.05, max: 0.45, step: 0.001, default: 0.25 },
      { name: "D2", label: "D2", type: "slider", min: 1.5, max: 3.7, step: 0.01, default: 2.5 },
      { name: "PPE", label: "PPE", type: "slider", min: 0.04, max: 0.55, step: 0.001, default: 0.2 },
    ],
  },
};

export default function Predict() {
  const [activeTab, setActiveTab] = useState("diabetes");
  const [formData, setFormData] = useState(() => buildDefaults("diabetes"));
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [patientName, setPatientName] = useState("");
  const [gender, setGender] = useState("Male");

  function buildDefaults(disease) {
    const d = {};
    DISEASES[disease].fields.forEach((f) => { d[f.name] = f.default; });
    return d;
  }

  function switchTab(tab) {
    setActiveTab(tab);
    setFormData(buildDefaults(tab));
    setResult(null);
  }

  function handleChange(name, value) {
    setFormData((prev) => ({ ...prev, [name]: parseFloat(value) }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setResult(null);
    try {
      const payload = { ...formData, patient_name: patientName || "Anonymous", gender };
      if (activeTab === "parkinsons") payload.age = 0;
      const res = await predictDisease(activeTab, payload);
      setResult(res.data);
    } catch (err) {
      console.error(err);
      setResult({ error: "Prediction failed. Check backend." });
    }
    setLoading(false);
  }

  const disease = DISEASES[activeTab];
  const Icon = disease.icon;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-white">Disease Prediction</h2>
        <p className="text-gray-400 text-sm mt-1">Enter patient data to predict disease risk</p>
      </div>

      {/* Disease tabs */}
      <div className="flex gap-2 flex-wrap">
        {Object.entries(DISEASES).map(([key, cfg]) => {
          const TabIcon = cfg.icon;
          return (
            <button key={key} onClick={() => switchTab(key)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-all
                ${activeTab === key
                  ? `bg-gradient-to-r ${cfg.bgGrad} text-white shadow-lg`
                  : "text-gray-400 hover:text-white bg-slate-800/40 hover:bg-slate-800/70"}`}
            >
              <TabIcon className="w-4 h-4" /> {cfg.label}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-5 gap-6">
        {/* Form */}
        <form onSubmit={handleSubmit} className="xl:col-span-3 space-y-5">
          {/* Patient info */}
          <div className="glass-card p-5 space-y-4">
            <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider">Patient Information</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-gray-500 mb-1">Patient Name</label>
                <input value={patientName} onChange={(e) => setPatientName(e.target.value)}
                  placeholder="Enter patient name" className={`input-field ${disease.ringColor}`} />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Gender</label>
                <select value={gender} onChange={(e) => setGender(e.target.value)}
                  className={`input-field ${disease.ringColor}`}>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                </select>
              </div>
            </div>
          </div>

          {/* Feature inputs */}
          <div className="glass-card p-5 space-y-5">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-gray-400 uppercase tracking-wider">
              <Icon className="w-4 h-4" style={{ color: disease.color }} />
              {disease.label} Features
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-5">
              {disease.fields.map((f) => (
                <FieldInput key={f.name} field={f} value={formData[f.name]} onChange={handleChange} disease={disease} />
              ))}
            </div>
          </div>

          <button type="submit" disabled={loading}
            className={`btn-primary bg-gradient-to-r ${disease.bgGrad} w-full flex items-center justify-center gap-2 py-3 text-base`}
          >
            {loading ? (
              <><Loader2 className="w-5 h-5 animate-spin" /> Analyzing…</>
            ) : (
              <>Predict {disease.label} <ArrowRight className="w-5 h-5" /></>
            )}
          </button>
        </form>

        {/* Result panel */}
        <div className="xl:col-span-2">
          {result ? (
            result.error ? (
              <div className="glass-card p-6 border border-red-500/30">
                <p className="text-red-400">{result.error}</p>
              </div>
            ) : (
              <ResultPanel result={result} disease={disease} />
            )
          ) : (
            <div className="glass-card p-8 flex flex-col items-center justify-center text-center min-h-[400px]">
              <div className="w-20 h-20 rounded-2xl bg-slate-800/50 flex items-center justify-center mb-4">
                <Icon className="w-10 h-10 text-gray-600" />
              </div>
              <p className="text-gray-500 text-lg font-medium">Enter patient data</p>
              <p className="text-gray-600 text-sm mt-1">Results will appear here after prediction</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ─── Sub-components ──────────────────────────────────────────────────── */

function FieldInput({ field, value, onChange, disease }) {
  if (field.type === "select") {
    return (
      <div>
        <label className="block text-xs text-gray-500 mb-1">{field.label}</label>
        <select value={value} onChange={(e) => onChange(field.name, e.target.value)}
          className={`input-field ${disease.ringColor}`}>
          {field.options.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      </div>
    );
  }

  // Slider
  const rangeLabel = field.ranges?.find((r) => value <= r.max);
  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <label className="text-xs text-gray-500">{field.label}</label>
        <div className="flex items-center gap-2">
          {rangeLabel && <span className={`text-[10px] font-medium ${rangeLabel.color}`}>{rangeLabel.label}</span>}
          <span className="text-xs font-mono text-gray-300 bg-slate-800/80 px-2 py-0.5 rounded">
            {Number(value).toFixed(field.step < 1 ? (field.step < 0.01 ? 4 : field.step < 0.1 ? 2 : 1) : 0)}
          </span>
        </div>
      </div>
      <input type="range" min={field.min} max={field.max} step={field.step} value={value}
        onChange={(e) => onChange(field.name, e.target.value)}
        className="w-full h-1.5 rounded-full appearance-none cursor-pointer accent-current"
        style={{ accentColor: disease.color }}
      />
      <div className="flex justify-between text-[10px] text-gray-600 mt-0.5">
        <span>{field.min}</span><span>{field.max}</span>
      </div>
    </div>
  );
}

function ResultPanel({ result, disease }) {
  const isPositive = result.prediction === 1;
  const prob = (result.probability * 100).toFixed(1);

  return (
    <div className="space-y-4">
      {/* Main result */}
      <div className={`glass-card p-6 border ${isPositive ? "border-red-500/30" : "border-green-500/30"}`}>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider">Prediction Result</h3>
          {isPositive
            ? <AlertCircle className="w-6 h-6 text-red-400" />
            : <CheckCircle2 className="w-6 h-6 text-green-400" />
          }
        </div>
        <div className={`text-center py-4 rounded-xl ${isPositive ? "bg-red-500/10" : "bg-green-500/10"}`}>
          <span className={`text-3xl font-bold ${isPositive ? "text-red-400" : "text-green-400"}`}>
            {result.result}
          </span>
          <p className="text-sm text-gray-500 mt-1">for {disease.label}</p>
        </div>
      </div>

      {/* Probability gauge */}
      <div className="glass-card p-5">
        <div className="flex items-center gap-2 mb-3">
          <Gauge className="w-4 h-4 text-gray-500" />
          <h4 className="text-sm font-semibold text-gray-400">Probability</h4>
        </div>
        <div className="relative w-full h-4 bg-slate-800 rounded-full overflow-hidden">
          <div
            className={`absolute inset-y-0 left-0 rounded-full transition-all duration-700 ${
              result.probability > 0.65 ? "bg-gradient-to-r from-red-500 to-red-400" :
              result.probability > 0.35 ? "bg-gradient-to-r from-yellow-500 to-yellow-400" :
              "bg-gradient-to-r from-green-500 to-green-400"
            }`}
            style={{ width: `${prob}%` }}
          />
        </div>
        <div className="flex justify-between mt-1.5">
          <span className="text-xs text-gray-600">0%</span>
          <span className="text-sm font-bold text-white">{prob}%</span>
          <span className="text-xs text-gray-600">100%</span>
        </div>
      </div>

      {/* Risk level */}
      <div className="glass-card p-5">
        <div className="flex items-center gap-2 mb-3">
          <ShieldAlert className="w-4 h-4 text-gray-500" />
          <h4 className="text-sm font-semibold text-gray-400">Risk Level</h4>
        </div>
        <div className="flex items-center gap-3">
          <span className={`text-xl font-bold ${
            result.risk_level === "High" ? "text-red-400" :
            result.risk_level === "Medium" ? "text-yellow-400" : "text-green-400"
          }`}>
            {result.risk_level}
          </span>
          <div className="flex gap-1">
            {["Low", "Medium", "High"].map((l) => (
              <div key={l} className={`w-8 h-2 rounded-full ${
                l === "Low" ? (result.risk_level === "Low" || result.risk_level === "Medium" || result.risk_level === "High" ? "bg-green-500" : "bg-slate-700") :
                l === "Medium" ? (result.risk_level === "Medium" || result.risk_level === "High" ? "bg-yellow-500" : "bg-slate-700") :
                (result.risk_level === "High" ? "bg-red-500" : "bg-slate-700")
              }`} />
            ))}
          </div>
        </div>
      </div>

      {/* Contributing factors */}
      {result.contributing_factors?.length > 0 && (
        <div className="glass-card p-5">
          <div className="flex items-center gap-2 mb-3">
            <BarChart2 className="w-4 h-4 text-gray-500" />
            <h4 className="text-sm font-semibold text-gray-400">Contributing Factors</h4>
          </div>
          <div className="space-y-2">
            {result.contributing_factors.map((f, i) => (
              <div key={i} className="flex items-center justify-between p-2.5 rounded-lg bg-slate-800/40">
                <div>
                  <span className="text-sm text-gray-200">{f.feature}</span>
                  <p className="text-xs text-gray-500">{f.detail}</p>
                </div>
                <span className={`badge ${
                  f.impact === "High" ? "bg-red-500/20 text-red-400" :
                  f.impact === "Medium" ? "bg-yellow-500/20 text-yellow-400" :
                  "bg-green-500/20 text-green-400"
                }`}>{f.impact}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recommendations */}
      {result.recommendations?.length > 0 && (
        <div className="glass-card p-5">
          <div className="flex items-center gap-2 mb-3">
            <Lightbulb className="w-4 h-4 text-yellow-500" />
            <h4 className="text-sm font-semibold text-gray-400">Recommendations</h4>
          </div>
          <ul className="space-y-2">
            {result.recommendations.map((r, i) => (
              <li key={i} className="flex items-start gap-2 text-sm text-gray-300">
                <span className="mt-0.5 w-1.5 h-1.5 rounded-full bg-gray-600 shrink-0" />
                {r}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
