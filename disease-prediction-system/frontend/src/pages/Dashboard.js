import React, { useEffect, useState } from "react";
import {
  Activity, TrendingUp, Users, AlertTriangle, Heart, Brain, Droplets,
  ArrowUpRight, ArrowDownRight,
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend,
} from "recharts";
import { fetchDashboard } from "../api";

const DISEASE_CONFIG = {
  diabetes: { label: "Diabetes", icon: Droplets, color: "#14b8a6", bgClass: "from-teal-500/20 to-teal-600/10", borderClass: "border-teal-500/20", textClass: "text-teal-400" },
  heart:    { label: "Heart Disease", icon: Heart, color: "#3b82f6", bgClass: "from-blue-500/20 to-blue-600/10", borderClass: "border-blue-500/20", textClass: "text-blue-400" },
  parkinsons:{ label: "Parkinson's", icon: Brain, color: "#8b5cf6", bgClass: "from-purple-500/20 to-purple-600/10", borderClass: "border-purple-500/20", textClass: "text-purple-400" },
};

const PIE_COLORS = ["#22d3ee", "#f59e0b", "#ef4444"];

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [activeDisease, setActiveDisease] = useState("diabetes");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboard()
      .then((r) => setData(r.data))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }
  if (!data) return <p className="text-gray-500">Failed to load dashboard.</p>;

  const stats = data.stats || {};
  const riskDist = data.risk_distribution || {};
  const recent = data.recent_predictions || [];

  // Accuracy bar chart data
  const accuracyData = Object.entries(stats).map(([key, val]) => ({
    name: DISEASE_CONFIG[key]?.label || key,
    accuracy: val.model_accuracy,
    fill: DISEASE_CONFIG[key]?.color,
  }));

  // Risk pie data for active disease
  const riskPieData = riskDist[activeDisease]
    ? Object.entries(riskDist[activeDisease]).map(([level, count]) => ({
        name: level,
        value: count,
      }))
    : [];

  const totalAll = Object.values(stats).reduce((s, v) => s + v.total_predictions, 0);
  const positiveAll = Object.values(stats).reduce((s, v) => s + v.positive_count, 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold text-white">Dashboard</h2>
        <p className="text-gray-400 text-sm mt-1">Overview of disease prediction analytics</p>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <SummaryCard icon={Users} label="Total Predictions" value={totalAll} sub="All diseases" color="text-blue-400" />
        <SummaryCard icon={AlertTriangle} label="Positive Cases" value={positiveAll} sub={`${totalAll > 0 ? ((positiveAll/totalAll)*100).toFixed(1) : 0}% overall`} color="text-red-400" />
        <SummaryCard icon={TrendingUp} label="Avg Accuracy" value={`${(Object.values(stats).reduce((s,v)=>s+v.model_accuracy,0) / 3).toFixed(1)}%`} sub="Across models" color="text-green-400" />
        <SummaryCard icon={Activity} label="Recent Today" value={recent.filter(r => r.created_at?.startsWith(new Date().toISOString().slice(0,10))).length} sub="Predictions today" color="text-yellow-400" />
      </div>

      {/* Disease tabs */}
      <div className="flex gap-2 flex-wrap">
        {Object.entries(DISEASE_CONFIG).map(([key, cfg]) => {
          const Icon = cfg.icon;
          return (
            <button
              key={key}
              onClick={() => setActiveDisease(key)}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all duration-200
                ${activeDisease === key
                  ? `bg-gradient-to-r ${cfg.bgClass} ${cfg.textClass} border ${cfg.borderClass} shadow-lg`
                  : "text-gray-400 hover:text-white hover:bg-slate-800/50 border border-transparent"
                }`}
            >
              <Icon className="w-4 h-4" />
              {cfg.label}
            </button>
          );
        })}
      </div>

      {/* Per-disease stats */}
      {stats[activeDisease] && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <DiseaseStatCard label="Total Predictions" value={stats[activeDisease].total_predictions} config={DISEASE_CONFIG[activeDisease]} />
          <DiseaseStatCard label="Positive Rate" value={`${stats[activeDisease].positive_rate}%`} config={DISEASE_CONFIG[activeDisease]} />
          <DiseaseStatCard label="Model Accuracy" value={`${stats[activeDisease].model_accuracy}%`} config={DISEASE_CONFIG[activeDisease]} />
        </div>
      )}

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Accuracy bar chart */}
        <div className="glass-card p-6">
          <h3 className="text-lg font-semibold text-white mb-4">Model Accuracy Comparison</h3>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={accuracyData}>
              <XAxis dataKey="name" tick={{ fill: "#94a3b8", fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis domain={[0, 100]} tick={{ fill: "#94a3b8", fontSize: 12 }} axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={{ background: "#1e293b", border: "1px solid #334155", borderRadius: "12px", color: "#e2e8f0" }}
                formatter={(v) => [`${v}%`, "Accuracy"]}
              />
              <Bar dataKey="accuracy" radius={[8, 8, 0, 0]}>
                {accuracyData.map((entry, i) => (
                  <Cell key={i} fill={entry.fill} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Risk pie */}
        <div className="glass-card p-6">
          <h3 className="text-lg font-semibold text-white mb-4">
            Risk Distribution — {DISEASE_CONFIG[activeDisease]?.label}
          </h3>
          {riskPieData.reduce((s, d) => s + d.value, 0) === 0 ? (
            <p className="text-gray-500 text-center mt-16">No data available</p>
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie data={riskPieData} cx="50%" cy="50%" innerRadius={60} outerRadius={100} dataKey="value" label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}>
                  {riskPieData.map((_, i) => (
                    <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Legend verticalAlign="bottom" iconType="circle" formatter={(v) => <span className="text-gray-300 text-sm">{v}</span>} />
                <Tooltip contentStyle={{ background: "#1e293b", border: "1px solid #334155", borderRadius: "12px", color: "#e2e8f0" }} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Recent predictions */}
      <div className="glass-card p-6">
        <h3 className="text-lg font-semibold text-white mb-4">Recent Predictions</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="text-gray-500 border-b border-slate-800">
                <th className="pb-3 font-medium">Patient</th>
                <th className="pb-3 font-medium">Disease</th>
                <th className="pb-3 font-medium">Result</th>
                <th className="pb-3 font-medium">Probability</th>
                <th className="pb-3 font-medium">Risk</th>
                <th className="pb-3 font-medium">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/50">
              {recent.map((p) => {
                const cfg = DISEASE_CONFIG[p.disease_type] || {};
                return (
                  <tr key={p.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="py-3 text-gray-200">{p.patient_name}</td>
                    <td className="py-3">
                      <span className={`badge bg-opacity-20 ${cfg.textClass}`} style={{ backgroundColor: `${cfg.color}20` }}>
                        {cfg.label || p.disease_type}
                      </span>
                    </td>
                    <td className="py-3">
                      {p.prediction === 1 ? (
                        <span className="flex items-center gap-1 text-red-400">
                          <ArrowUpRight className="w-3.5 h-3.5" /> Positive
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 text-green-400">
                          <ArrowDownRight className="w-3.5 h-3.5" /> Negative
                        </span>
                      )}
                    </td>
                    <td className="py-3 text-gray-300">{(p.probability * 100).toFixed(1)}%</td>
                    <td className="py-3">
                      <RiskBadge level={p.risk_level} />
                    </td>
                    <td className="py-3 text-gray-500">{p.created_at?.slice(0, 16).replace("T", " ")}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function SummaryCard({ icon: Icon, label, value, sub, color }) {
  return (
    <div className="glass-card-hover p-5">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs text-gray-500 uppercase tracking-wider">{label}</p>
          <p className="text-2xl font-bold text-white mt-1">{value}</p>
          <p className="text-xs text-gray-500 mt-1">{sub}</p>
        </div>
        <div className={`p-2.5 rounded-xl bg-slate-800/50 ${color}`}>
          <Icon className="w-5 h-5" />
        </div>
      </div>
    </div>
  );
}

function DiseaseStatCard({ label, value, config }) {
  return (
    <div className={`glass-card p-5 border ${config.borderClass}`}>
      <p className="text-xs text-gray-500">{label}</p>
      <p className={`text-2xl font-bold mt-1 ${config.textClass}`}>{value}</p>
    </div>
  );
}

export function RiskBadge({ level }) {
  const cls =
    level === "High" ? "bg-red-500/20 text-red-400" :
    level === "Medium" ? "bg-yellow-500/20 text-yellow-400" :
    "bg-green-500/20 text-green-400";
  return <span className={`badge ${cls}`}>{level}</span>;
}
