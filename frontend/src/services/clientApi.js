import axios from "axios";

const clientApi = axios.create({
  baseURL: "http://localhost:5000/api"
});

clientApi.interceptors.request.use((config) => {
  const token = localStorage.getItem("clientToken");

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

clientApi.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem("clientToken");
      localStorage.removeItem("client");

      if (window.location.pathname !== "/login") {
        window.location.href = "/login";
      }
    }

    return Promise.reject(error);
  }
);

export default clientApi;
