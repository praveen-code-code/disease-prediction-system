import React, { useEffect, useState, useCallback } from "react";
import { History, Search, ChevronLeft, ChevronRight, Droplets, Heart, Brain } from "lucide-react";
import { fetchPredictions } from "../api";
import { RiskBadge } from "./Dashboard";

const DISEASE_TABS = [
  { key: "", label: "All", icon: History },
  { key: "diabetes", label: "Diabetes", icon: Droplets, color: "#14b8a6" },
  { key: "heart", label: "Heart", icon: Heart, color: "#3b82f6" },
  { key: "parkinsons", label: "Parkinson's", icon: Brain, color: "#8b5cf6" },
];

const DISEASE_LABELS = { diabetes: "Diabetes", heart: "Heart Disease", parkinsons: "Parkinson's" };

export default function HistoryPage() {
  const [predictions, setPredictions] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [diseaseFilter, setDiseaseFilter] = useState("");
  const [outcomeFilter, setOutcomeFilter] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    setLoading(true);
    const params = { page, per_page: 15 };
    if (diseaseFilter) params.disease_type = diseaseFilter;
    if (outcomeFilter !== "") params.outcome = outcomeFilter;
    fetchPredictions(params)
      .then((r) => { setPredictions(r.data.predictions); setTotal(r.data.total); })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [page, diseaseFilter, outcomeFilter]);

  useEffect(() => { load(); }, [load]);

  function changeDisease(key) {
    setDiseaseFilter(key);
    setPage(1);
  }

  const totalPages = Math.ceil(total / 15) || 1;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-white">Prediction History</h2>
        <p className="text-gray-400 text-sm mt-1">Browse all past predictions</p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        {/* Disease tabs */}
        <div className="flex gap-1 bg-slate-900/60 p-1 rounded-xl border border-slate-800/60">
          {DISEASE_TABS.map((t) => {
            const Icon = t.icon;
            const active = diseaseFilter === t.key;
            return (
              <button key={t.key} onClick={() => changeDisease(t.key)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-all
                  ${active ? "bg-slate-700/60 text-white" : "text-gray-500 hover:text-gray-300"}`}
              >
                <Icon className="w-3.5 h-3.5" style={active && t.color ? { color: t.color } : {}} />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Outcome filter */}
        <select value={outcomeFilter} onChange={(e) => { setOutcomeFilter(e.target.value); setPage(1); }}
          className="input-field w-auto focus:ring-blue-500 text-sm py-1.5">
          <option value="">All Outcomes</option>
          <option value="1">Positive</option>
          <option value="0">Negative</option>
        </select>

        <span className="text-sm text-gray-500 ml-auto">{total} records</span>
      </div>

      {/* Table */}
      <div className="glass-card overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center h-48">
            <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : predictions.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-48 text-gray-500">
            <Search className="w-8 h-8 mb-2" />
            <p>No predictions found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="text-gray-500 bg-slate-800/30">
                  <th className="px-5 py-3 font-medium">#</th>
                  <th className="px-5 py-3 font-medium">Patient</th>
                  <th className="px-5 py-3 font-medium">Age</th>
                  <th className="px-5 py-3 font-medium">Gender</th>
                  <th className="px-5 py-3 font-medium">Disease</th>
                  <th className="px-5 py-3 font-medium">Result</th>
                  <th className="px-5 py-3 font-medium">Probability</th>
                  <th className="px-5 py-3 font-medium">Risk</th>
                  <th className="px-5 py-3 font-medium">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/50">
                {predictions.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="px-5 py-3 text-gray-600">{p.id}</td>
                    <td className="px-5 py-3 text-gray-200 font-medium">{p.patient_name}</td>
                    <td className="px-5 py-3 text-gray-400">{p.age || "—"}</td>
                    <td className="px-5 py-3 text-gray-400">{p.gender || "—"}</td>
                    <td className="px-5 py-3">
                      <span className={`badge ${
                        p.disease_type === "diabetes" ? "bg-teal-500/20 text-teal-400" :
                        p.disease_type === "heart" ? "bg-blue-500/20 text-blue-400" :
                        "bg-purple-500/20 text-purple-400"
                      }`}>
                        {DISEASE_LABELS[p.disease_type] || p.disease_type}
                      </span>
                    </td>
                    <td className="px-5 py-3">
                      <span className={p.prediction === 1 ? "text-red-400" : "text-green-400"}>
                        {p.prediction === 1 ? "Positive" : "Negative"}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-gray-300">{(p.probability * 100).toFixed(1)}%</td>
                    <td className="px-5 py-3"><RiskBadge level={p.risk_level} /></td>
                    <td className="px-5 py-3 text-gray-500 text-xs">{p.created_at?.slice(0, 16).replace("T", " ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-5 py-3 border-t border-slate-800/60">
            <span className="text-sm text-gray-500">Page {page} of {totalPages}</span>
            <div className="flex gap-2">
              <button onClick={() => setPage(Math.max(1, page - 1))} disabled={page === 1}
                className="p-1.5 rounded-lg bg-slate-800/50 text-gray-400 hover:text-white disabled:opacity-30 transition-all">
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button onClick={() => setPage(Math.min(totalPages, page + 1))} disabled={page === totalPages}
                className="p-1.5 rounded-lg bg-slate-800/50 text-gray-400 hover:text-white disabled:opacity-30 transition-all">
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
