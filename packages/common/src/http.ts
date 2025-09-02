import axios, { AxiosInstance, AxiosRequestConfig, AxiosResponse } from 'axios';
import { logger } from './logger';

/**
 * Create HTTP client with default configuration
 */
export const createHttpClient = (baseURL: string, config?: AxiosRequestConfig): AxiosInstance => {
  const client = axios.create({
    baseURL,
    timeout: 30000,
    headers: {
      'Content-Type': 'application/json',
    },
    ...config,
  });

  // Request interceptor
  client.interceptors.request.use(
    (config) => {
      logger.debug('HTTP Request', {
        method: config.method?.toUpperCase(),
        url: config.url,
        baseURL: config.baseURL,
      });
      return config;
    },
    (error) => {
      logger.error('HTTP Request Error', error);
      return Promise.reject(error);
    }
  );

  // Response interceptor
  client.interceptors.response.use(
    (response: AxiosResponse) => {
      logger.debug('HTTP Response', {
        status: response.status,
        url: response.config.url,
        method: response.config.method?.toUpperCase(),
      });
      return response;
    },
    (error) => {
      logger.error('HTTP Response Error', {
        status: error.response?.status,
        url: error.config?.url,
        method: error.config?.method?.toUpperCase(),
        message: error.message,
      });
      return Promise.reject(error);
    }
  );

  return client;
};

/**
 * Default API client
 */
export const apiClient = createHttpClient(process.env.API_BASE_URL || 'http://localhost:3000');

/**
 * Service communication client
 */
export class ServiceClient {
  private client: AxiosInstance;

  constructor(serviceName: string, baseURL?: string) {
    this.client = createHttpClient(
      baseURL || `http://localhost:${this.getServicePort(serviceName)}`,
      {
        headers: {
          'X-Service-Name': serviceName,
        },
      }
    );
  }

  async get<T = any>(url: string, config?: AxiosRequestConfig): Promise<T> {
    const response = await this.client.get(url, config);
    return response.data;
  }

  async post<T = any>(url: string, data?: any, config?: AxiosRequestConfig): Promise<T> {
    const response = await this.client.post(url, data, config);
    return response.data;
  }

  async put<T = any>(url: string, data?: any, config?: AxiosRequestConfig): Promise<T> {
    const response = await this.client.put(url, data, config);
    return response.data;
  }

  async delete<T = any>(url: string, config?: AxiosRequestConfig): Promise<T> {
    const response = await this.client.delete(url, config);
    return response.data;
  }

  private getServicePort(serviceName: string): number {
    const ports: Record<string, number> = {
      procurement: 3001,
      finance: 3002,
      crm: 3003,
      incentive: 3004,
      audit: 3005,
    };
    return ports[serviceName] || 3000;
  }
}
