import axios from "axios";

const API = axios.create({ baseURL: "http://localhost:5008/api" });

export const fetchDashboard = () => API.get("/dashboard");
export const predictDisease = (disease, data) => API.post(`/predict/${disease}`, data);
export const fetchPredictions = (params) => API.get("/predictions", { params });
export const trainModel = (disease) => API.post(`/train/${disease}`);
export const fetchAnalytics = (disease) => API.get(`/analytics/${disease}`);
export const fetchModelInfo = () => API.get("/model-info");

export default API;
