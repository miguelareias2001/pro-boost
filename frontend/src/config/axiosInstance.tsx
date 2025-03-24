import axios, { AxiosInstance } from 'axios';

const axiosInstance: AxiosInstance = axios.create({
  baseURL: process.env.REACT_APP_API_URL || 'http://localhost:3000/api',
  timeout: 60000, // Aumentado para 60 segundos
  headers: {
    'Content-Type': 'application/json',
  },
});

// Interceptor de request
axiosInstance.interceptors.request.use(
  (config) => {
    console.log('Request:', config); // Log para depuração
    return config;
  },
  (error) => Promise.reject(error)
);

// Interceptor de response
axiosInstance.interceptors.response.use(
  (response) => response,
  (error) => {
    console.error('Response Error:', error); // Log para depuração
    return Promise.reject(error);
  }
);

export default axiosInstance;