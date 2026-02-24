import React, { useEffect, useState } from "react";
import {
  Cpu, Droplets, Heart, Brain, RefreshCw, CheckCircle, Trophy, Zap,
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, RadarChart,
  PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar, Legend,
} from "recharts";
import { fetchModelInfo, trainModel } from "../api";

const DISEASES = {
  diabetes:   { label: "Diabetes",      icon: Droplets, color: "#14b8a6", colorLight: "#5eead4", gradient: "from-teal-600 to-teal-700" },
  heart:      { label: "Heart Disease", icon: Heart,    color: "#3b82f6", colorLight: "#93c5fd", gradient: "from-blue-600 to-blue-700" },
  parkinsons: { label: "Parkinson's",   icon: Brain,    color: "#8b5cf6", colorLight: "#c4b5fd", gradient: "from-purple-600 to-purple-700" },
};

const chartTooltipStyle = {
  contentStyle: { background: "#1e293b", border: "1px solid #334155", borderRadius: "12px", color: "#e2e8f0" },
};

export default function Models() {
  const [info, setInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [training, setTraining] = useState({});

  useEffect(() => {
    fetchModelInfo()
      .then((r) => setInfo(r.data))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  async function handleTrain(disease) {
    setTraining((p) => ({ ...p, [disease]: true }));
    try {
      await trainModel(disease);
      const r = await fetchModelInfo();
      setInfo(r.data);
    } catch (err) {
      console.error(err);
    }
    setTraining((p) => ({ ...p, [disease]: false }));
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }
  if (!info) return <p className="text-gray-500">Failed to load model info.</p>;

  // Accuracy comparison chart
  const accuracyCompare = Object.entries(DISEASES).map(([key, cfg]) => ({
    name: cfg.label,
    accuracy: info[key]?.best_accuracy ? +(info[key].best_accuracy * 100).toFixed(1) : 0,
    fill: cfg.color,
  }));

  // Radar data for all models across diseases
  const radarMetrics = ["accuracy", "precision", "recall", "f1", "auc"];
  const radarData = radarMetrics.map((metric) => {
    const entry = { metric: metric.charAt(0).toUpperCase() + metric.slice(1) };
    Object.entries(DISEASES).forEach(([key, cfg]) => {
      const models = info[key]?.models || {};
      const best = info[key]?.best_model;
      if (best && models[best]) {
        entry[cfg.label] = +(models[best][metric] * 100).toFixed(1);
      } else {
        entry[cfg.label] = 0;
      }
    });
    return entry;
  });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-white">Model Performance</h2>
        <p className="text-gray-400 text-sm mt-1">ML model metrics and retraining controls</p>
      </div>

      {/* Accuracy comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-card p-6">
          <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <Trophy className="w-5 h-5 text-yellow-500" /> Best Model Accuracy
          </h3>
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={accuracyCompare} layout="vertical">
              <XAxis type="number" domain={[0, 100]} tick={{ fill: "#94a3b8", fontSize: 12 }} axisLine={false} />
              <YAxis type="category" dataKey="name" tick={{ fill: "#94a3b8", fontSize: 12 }} axisLine={false} width={110} />
              <Tooltip {...chartTooltipStyle} formatter={(v) => [`${v}%`, "Accuracy"]} />
              <Bar dataKey="accuracy" radius={[0, 8, 8, 0]} barSize={28}>
                {accuracyCompare.map((e, i) => <Cell key={i} fill={e.fill} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="glass-card p-6">
          <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <Zap className="w-5 h-5 text-yellow-500" /> Performance Radar
          </h3>
          <ResponsiveContainer width="100%" height={250}>
            <RadarChart data={radarData}>
              <PolarGrid stroke="#334155" />
              <PolarAngleAxis dataKey="metric" tick={{ fill: "#94a3b8", fontSize: 11 }} />
              <PolarRadiusAxis tick={{ fill: "#64748b", fontSize: 10 }} domain={[0, 100]} />
              {Object.entries(DISEASES).map(([key, cfg]) => (
                <Radar key={key} name={cfg.label} dataKey={cfg.label}
                  stroke={cfg.color} fill={cfg.color} fillOpacity={0.15} />
              ))}
              <Legend verticalAlign="bottom" iconType="circle" formatter={(v) => <span className="text-gray-300 text-sm">{v}</span>} />
              <Tooltip {...chartTooltipStyle} />
            </RadarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Per-disease model cards */}
      <div className="space-y-6">
        {Object.entries(DISEASES).map(([key, cfg]) => {
          const dInfo = info[key] || {};
          const models = dInfo.models || {};
          const Icon = cfg.icon;

          return (
            <div key={key} className="glass-card overflow-hidden">
              {/* Header */}
              <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800/60"
                style={{ background: `linear-gradient(135deg, ${cfg.color}11, transparent)` }}>
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl" style={{ backgroundColor: `${cfg.color}20` }}>
                    <Icon className="w-5 h-5" style={{ color: cfg.color }} />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-white">{cfg.label}</h3>
                    <p className="text-xs text-gray-500">
                      Best model: <span className="text-gray-300">{dInfo.best_model || "N/A"}</span>
                      {" | "}Features: <span className="text-gray-300">{dInfo.features?.length || 0}</span>
                    </p>
                  </div>
                </div>
                <button onClick={() => handleTrain(key)} disabled={training[key]}
                  className={`btn-primary bg-gradient-to-r ${cfg.gradient} flex items-center gap-2 text-sm`}>
                  {training[key] ? (
                    <><RefreshCw className="w-4 h-4 animate-spin" /> Training…</>
                  ) : (
                    <><RefreshCw className="w-4 h-4" /> Retrain</>
                  )}
                </button>
              </div>

              {/* Model metrics grid */}
              <div className="p-6">
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {Object.entries(models).map(([modelName, metrics]) => {
                    const isBest = modelName === dInfo.best_model;
                    return (
                      <div key={modelName}
                        className={`rounded-xl border p-4 transition-all ${
                          isBest ? "bg-slate-800/50 border-slate-600/50 shadow-lg" : "bg-slate-800/20 border-slate-800/40"
                        }`}
                      >
                        <div className="flex items-center gap-2 mb-3">
                          {isBest && <CheckCircle className="w-4 h-4 text-green-400" />}
                          <h4 className="text-sm font-semibold text-gray-200">{modelName}</h4>
                          {isBest && <span className="badge bg-green-500/20 text-green-400 ml-auto">Best</span>}
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <MetricItem label="Accuracy" value={metrics.accuracy} color={cfg.color} />
                          <MetricItem label="Precision" value={metrics.precision} color={cfg.color} />
                          <MetricItem label="Recall" value={metrics.recall} color={cfg.color} />
                          <MetricItem label="F1 Score" value={metrics.f1} color={cfg.color} />
                          <MetricItem label="AUC-ROC" value={metrics.auc} color={cfg.color} className="col-span-2" />
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Features list */}
                {dInfo.features && (
                  <div className="mt-5">
                    <h4 className="text-xs text-gray-500 uppercase tracking-wider mb-2">Input Features</h4>
                    <div className="flex flex-wrap gap-2">
                      {dInfo.features.map((f) => (
                        <span key={f} className="text-xs px-2.5 py-1 rounded-lg bg-slate-800/50 text-gray-400 border border-slate-700/40">
                          {f}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Training history */}
                {dInfo.history?.length > 0 && (
                  <div className="mt-5">
                    <h4 className="text-xs text-gray-500 uppercase tracking-wider mb-2">Recent Training History</h4>
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="text-gray-600">
                            <th className="text-left pb-2 font-medium">Model</th>
                            <th className="text-left pb-2 font-medium">Acc</th>
                            <th className="text-left pb-2 font-medium">F1</th>
                            <th className="text-left pb-2 font-medium">AUC</th>
                            <th className="text-left pb-2 font-medium">Trained</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/30">
                          {dInfo.history.slice(0, 6).map((h, i) => (
                            <tr key={i} className="text-gray-400">
                              <td className="py-1.5 text-gray-300">{h.model_name}</td>
                              <td className="py-1.5">{(h.accuracy * 100).toFixed(1)}%</td>
                              <td className="py-1.5">{(h.f1 * 100).toFixed(1)}%</td>
                              <td className="py-1.5">{(h.auc * 100).toFixed(1)}%</td>
                              <td className="py-1.5 text-gray-600">{h.trained_at?.slice(0, 16).replace("T", " ")}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function MetricItem({ label, value, color, className = "" }) {
  const pct = (value * 100).toFixed(1);
  return (
    <div className={className}>
      <p className="text-[10px] text-gray-500 mb-1">{label}</p>
      <div className="flex items-center gap-2">
        <div className="flex-1 h-1.5 bg-slate-700 rounded-full overflow-hidden">
          <div className="h-full rounded-full transition-all duration-500"
            style={{ width: `${pct}%`, backgroundColor: color }} />
        </div>
        <span className="text-xs font-mono text-gray-300">{pct}%</span>
      </div>
    </div>
  );
}
