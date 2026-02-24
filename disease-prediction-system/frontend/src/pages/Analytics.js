import React, { useEffect, useState } from "react";
import {
  Droplets, Heart, Brain, TrendingUp, Users, BarChart3,
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell,
  LineChart, Line, Legend, CartesianGrid, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar,
} from "recharts";
import { fetchAnalytics } from "../api";

const DISEASES = {
  diabetes:   { label: "Diabetes",    icon: Droplets, color: "#14b8a6", colorLight: "#5eead4" },
  heart:      { label: "Heart Disease", icon: Heart, color: "#3b82f6", colorLight: "#93c5fd" },
  parkinsons: { label: "Parkinson's", icon: Brain, color: "#8b5cf6", colorLight: "#c4b5fd" },
};

const RISK_COLORS = { Low: "#22c55e", Medium: "#eab308", High: "#ef4444" };

const chartTooltipStyle = {
  contentStyle: { background: "#1e293b", border: "1px solid #334155", borderRadius: "12px", color: "#e2e8f0" },
};

export default function Analytics() {
  const [activeDisease, setActiveDisease] = useState("diabetes");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetchAnalytics(activeDisease)
      .then((r) => setData(r.data))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [activeDisease]);

  const cfg = DISEASES[activeDisease];
  const Icon = cfg.icon;

  // Prepare chart data
  const ageGroupData = data?.age_groups
    ? Object.entries(data.age_groups).map(([grp, [total, pos]]) => ({
        name: grp, total, positive: pos, negative: total - pos,
      }))
    : [];

  const riskPieData = data?.risk_distribution
    ? Object.entries(data.risk_distribution).map(([level, count]) => ({ name: level, value: count }))
    : [];

  const trendData = data?.prediction_trend || [];

  const genderData = data?.gender_distribution
    ? Object.entries(data.gender_distribution).map(([g, v]) => ({
        name: g, total: v.total, positive: v.positive, negative: v.total - v.positive,
      }))
    : [];

  const featureData = (data?.feature_importance || []).slice(0, 8);
  const radarData = featureData.map((f) => ({ feature: f.feature, importance: +(f.importance * 100).toFixed(1) }));

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-white">Analytics</h2>
        <p className="text-gray-400 text-sm mt-1">Deep dive into prediction data per disease</p>
      </div>

      {/* Disease tabs */}
      <div className="flex gap-2 flex-wrap">
        {Object.entries(DISEASES).map(([key, d]) => {
          const TabIcon = d.icon;
          return (
            <button key={key} onClick={() => setActiveDisease(key)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-all
                ${activeDisease === key
                  ? "text-white shadow-lg border"
                  : "text-gray-400 hover:text-white bg-slate-800/40 hover:bg-slate-800/70 border border-transparent"}`}
              style={activeDisease === key ? { backgroundColor: `${d.color}22`, borderColor: `${d.color}44`, color: d.colorLight } : {}}
            >
              <TabIcon className="w-4 h-4" /> {d.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-64">
          <div className="w-10 h-10 border-4 border-t-transparent rounded-full animate-spin" style={{ borderColor: `${cfg.color} transparent ${cfg.color} ${cfg.color}` }} />
        </div>
      ) : !data ? (
        <p className="text-gray-500">Failed to load analytics.</p>
      ) : (
        <>
          {/* Summary bar */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatCard icon={BarChart3} label="Total Predictions" value={data.total_predictions} color={cfg.color} />
            <StatCard icon={TrendingUp} label="Positive Rate"
              value={`${data.total_predictions > 0 ? ((riskPieData.find(r=>r.name==="High")?.value||0)/data.total_predictions*100).toFixed(1) : 0}% High Risk`}
              color={cfg.color} />
            <StatCard icon={Users} label="Gender Split"
              value={genderData.map(g => `${g.name}: ${g.total}`).join(", ") || "—"}
              color={cfg.color} />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Age group analysis */}
            <div className="glass-card p-6">
              <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                <Users className="w-5 h-5" style={{ color: cfg.color }} />
                Age Group Analysis
              </h3>
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={ageGroupData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="name" tick={{ fill: "#94a3b8", fontSize: 12 }} axisLine={false} />
                  <YAxis tick={{ fill: "#94a3b8", fontSize: 12 }} axisLine={false} />
                  <Tooltip {...chartTooltipStyle} />
                  <Legend formatter={(v) => <span className="text-gray-300 text-sm">{v}</span>} />
                  <Bar dataKey="positive" name="Positive" fill={cfg.color} radius={[4, 4, 0, 0]} />
                  <Bar dataKey="negative" name="Negative" fill="#475569" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Risk distribution pie */}
            <div className="glass-card p-6">
              <h3 className="text-lg font-semibold text-white mb-4">Risk Distribution</h3>
              {riskPieData.reduce((s, d) => s + d.value, 0) === 0 ? (
                <p className="text-gray-500 text-center mt-20">No data yet</p>
              ) : (
                <ResponsiveContainer width="100%" height={280}>
                  <PieChart>
                    <Pie data={riskPieData} cx="50%" cy="50%" innerRadius={55} outerRadius={95} dataKey="value"
                      label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                    >
                      {riskPieData.map((entry) => (
                        <Cell key={entry.name} fill={RISK_COLORS[entry.name] || "#64748b"} />
                      ))}
                    </Pie>
                    <Legend verticalAlign="bottom" iconType="circle" formatter={(v) => <span className="text-gray-300 text-sm">{v}</span>} />
                    <Tooltip {...chartTooltipStyle} />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>

            {/* Prediction trend */}
            <div className="glass-card p-6">
              <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                <TrendingUp className="w-5 h-5" style={{ color: cfg.color }} />
                Prediction Trend
              </h3>
              {trendData.length === 0 ? (
                <p className="text-gray-500 text-center mt-20">No trend data</p>
              ) : (
                <ResponsiveContainer width="100%" height={280}>
                  <LineChart data={trendData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="date" tick={{ fill: "#94a3b8", fontSize: 10 }} axisLine={false} />
                    <YAxis tick={{ fill: "#94a3b8", fontSize: 12 }} axisLine={false} />
                    <Tooltip {...chartTooltipStyle} />
                    <Legend formatter={(v) => <span className="text-gray-300 text-sm">{v}</span>} />
                    <Line type="monotone" dataKey="total" name="Total" stroke={cfg.color} strokeWidth={2} dot={{ r: 3 }} />
                    <Line type="monotone" dataKey="positive" name="Positive" stroke="#ef4444" strokeWidth={2} dot={{ r: 3 }} />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </div>

            {/* Feature importance radar */}
            <div className="glass-card p-6">
              <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                <BarChart3 className="w-5 h-5" style={{ color: cfg.color }} />
                Feature Importance
              </h3>
              {radarData.length === 0 ? (
                <p className="text-gray-500 text-center mt-20">Feature data unavailable</p>
              ) : (
                <ResponsiveContainer width="100%" height={280}>
                  <RadarChart data={radarData}>
                    <PolarGrid stroke="#334155" />
                    <PolarAngleAxis dataKey="feature" tick={{ fill: "#94a3b8", fontSize: 10 }} />
                    <PolarRadiusAxis tick={{ fill: "#64748b", fontSize: 10 }} />
                    <Radar name="Importance %" dataKey="importance" stroke={cfg.color} fill={cfg.color} fillOpacity={0.25} />
                    <Tooltip {...chartTooltipStyle} />
                  </RadarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          {/* Feature importance table */}
          {featureData.length > 0 && (
            <div className="glass-card p-6">
              <h3 className="text-lg font-semibold text-white mb-4">Feature Correlation Ranking</h3>
              <div className="space-y-3">
                {featureData.map((f, i) => (
                  <div key={f.feature} className="flex items-center gap-4">
                    <span className="text-xs text-gray-600 w-6 text-right">{i + 1}</span>
                    <span className="text-sm text-gray-300 w-48 shrink-0">{f.feature}</span>
                    <div className="flex-1 h-3 bg-slate-800 rounded-full overflow-hidden">
                      <div className="h-full rounded-full transition-all duration-500"
                        style={{ width: `${(f.importance * 100)}%`, backgroundColor: cfg.color }}
                      />
                    </div>
                    <span className="text-sm text-gray-400 w-16 text-right">{(f.importance * 100).toFixed(1)}%</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function StatCard({ icon: Icon, label, value, color }) {
  return (
    <div className="glass-card p-5">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs text-gray-500">{label}</p>
          <p className="text-lg font-bold text-white mt-1">{value}</p>
        </div>
        <div className="p-2 rounded-xl bg-slate-800/50">
          <Icon className="w-5 h-5" style={{ color }} />
        </div>
      </div>
    </div>
  );
}
