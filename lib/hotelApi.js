import axios from "axios";
import { getHotelToken, clearHotelSession } from "./hotelAuth";

export const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  "https://college-crave-backend-224808412043.asia-south1.run.app"
).replace(/\/+$/, "");

export const hotelApi = axios.create({
  baseURL: `${API_BASE_URL}/api/hotel-pos`,
  timeout: 20000,
});

hotelApi.interceptors.request.use((config) => {
  const token = getHotelToken();
  if (token && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  config.headers["x-client-platform"] = "hotel-pos-web";
  config.headers["x-app-version"] = process.env.NEXT_PUBLIC_APP_VERSION || "1.0.0";
  return config;
});

hotelApi.interceptors.response.use(
  (res) => res,
  (err) => {
    const status = err?.response?.status;
    const code = err?.response?.data?.code || err?.response?.data?.error;
    if (typeof window !== "undefined") {
      if (status === 401 && !window.location.pathname.startsWith("/login")) {
        clearHotelSession();
        window.location.href = "/login";
      } else if (status === 403 && code === "WHATSAPP_VERIFICATION_REQUIRED" && !window.location.pathname.startsWith("/verify-whatsapp")) {
        window.location.href = "/verify-whatsapp";
      }
    }
    return Promise.reject(err);
  }
);
