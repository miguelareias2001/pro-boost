import axios, { AxiosInstance } from 'axios';

const axiosInstance: AxiosInstance = axios.create({
    baseURL: process.env.REACT_APP_API_URL || 'http://localhost:3000/api',
    timeout: 30000,
    headers: {
        'Content-Type': 'application/json',
    },
});

// Interceptor de request
axiosInstance.interceptors.request.use(
    (config) => {
        // Aqui é possível adicionar tokens ou modificar a request conforme necessário.
        return config;
    },
    (error) => Promise.reject(error)
);

// Interceptor de response
axiosInstance.interceptors.response.use(
    (response) => response,
    (error) => {
        // Trate os erros de resposta se necessário
        return Promise.reject(error);
    }
);

export default axiosInstance;