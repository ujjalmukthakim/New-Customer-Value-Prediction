import axios from "axios";
import { clearSession, getAccessToken, getRefreshToken, updateAccessToken } from "../utils/storage";

const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "/api/auth/",
  headers: {
    "Content-Type": "application/json",
  },
});

apiClient.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (config.skipAuth) delete config.headers.Authorization;
  else if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

let refreshRequest;
apiClient.interceptors.response.use((response) => response, async (error) => {
  const original = error.config;
  if (error.response?.status !== 401 || !original || original._retried || original.skipAuth) {
    return Promise.reject(error);
  }
  const refresh = getRefreshToken();
  if (!refresh) {
    clearSession();
    window.dispatchEvent(new Event("auth:expired"));
    return Promise.reject(error);
  }
  original._retried = true;
  try {
    refreshRequest ||= axios.post(`${apiClient.defaults.baseURL}token/refresh/`, { refresh });
    const result = await refreshRequest;
    updateAccessToken(result.data.access);
    original.headers.Authorization = `Bearer ${result.data.access}`;
    return apiClient(original);
  } catch (refreshError) {
    clearSession();
    window.dispatchEvent(new Event("auth:expired"));
    return Promise.reject(refreshError);
  } finally {
    refreshRequest = null;
  }
});

export default apiClient;
