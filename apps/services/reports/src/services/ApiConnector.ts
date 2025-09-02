/**
 * API Connector Service
 * Handles external API integrations for data sources
 */
import axios, { AxiosRequestConfig } from 'axios';
import { logger } from '@apent/common';
import { ApiConfig, QueryParameters } from '../types';

export class ApiConnector {
  private axiosInstance = axios.create({
    timeout: 30000, // 30 seconds
    headers: {
      'User-Agent': 'APEnt-Reports-Service/1.0.0'
    }
  });

  public async fetchData(config: ApiConfig, params: QueryParameters): Promise<any[]> {
    try {
      logger.info('API data fetch started', { url: config.url, method: config.method });

      const requestConfig: AxiosRequestConfig = {
        url: this.buildUrl(config.url, params),
        method: config.method || 'GET',
        headers: this.buildHeaders(config),
        timeout: config.timeout || 30000
      };

      // Add request body for POST/PUT requests
      if (['POST', 'PUT', 'PATCH'].includes(requestConfig.method?.toUpperCase() || '')) {
        requestConfig.data = params;
      }

      const response = await this.axiosInstance(requestConfig);
      
      logger.info('API data fetch successful', { 
        url: config.url, 
        status: response.status,
        dataLength: Array.isArray(response.data) ? response.data.length : 1
      });

      // Handle different response structures
      if (Array.isArray(response.data)) {
        return response.data;
      } else if (response.data && typeof response.data === 'object') {
        // Check common patterns for array data in API responses
        if (response.data.data && Array.isArray(response.data.data)) {
          return response.data.data;
        } else if (response.data.results && Array.isArray(response.data.results)) {
          return response.data.results;
        } else if (response.data.items && Array.isArray(response.data.items)) {
          return response.data.items;
        } else {
          // Single object - wrap in array
          return [response.data];
        }
      }

      return [];
    } catch (error) {
      logger.error('API data fetch failed', error);
      throw error;
    }
  }

  private buildUrl(baseUrl: string, params: QueryParameters): string {
    try {
      const url = new URL(baseUrl);
      
      // Add query parameters
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          url.searchParams.append(key, String(value));
        }
      });

      return url.toString();
    } catch (error) {
      // If URL is invalid, try string replacement
      let processedUrl = baseUrl;
      Object.entries(params).forEach(([key, value]) => {
        const placeholder = `{${key}}`;
        if (processedUrl.includes(placeholder) && value !== undefined) {
          processedUrl = processedUrl.replace(placeholder, String(value));
        }
      });
      return processedUrl;
    }
  }

  private buildHeaders(config: ApiConfig): Record<string, string> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'Accept': 'application/json'
    };

    // Add authentication headers
    if (config.authentication) {
      const auth = config.authentication;
      switch (auth.type) {
        case 'bearer':
          headers.Authorization = `Bearer ${auth.token}`;
          break;
        case 'basic':
          if (auth.username && auth.password) {
            const credentials = Buffer.from(`${auth.username}:${auth.password}`).toString('base64');
            headers.Authorization = `Basic ${credentials}`;
          }
          break;
        case 'api_key':
          if (auth.apiKey && auth.apiKeyHeader) {
            headers[auth.apiKeyHeader] = auth.apiKey;
          }
          break;
        case 'custom':
          if (auth.customHeaders) {
            Object.assign(headers, auth.customHeaders);
          }
          break;
      }
    }

    // Add custom headers
    if (config.headers) {
      Object.assign(headers, config.headers);
    }

    return headers;
  }

  public async testConnection(config: ApiConfig): Promise<boolean> {
    try {
      logger.info('Testing API connection', { url: config.url });
      
      const testConfig: AxiosRequestConfig = {
        url: config.url,
        method: 'GET',
        headers: this.buildHeaders(config),
        timeout: 10000 // Shorter timeout for connection test
      };

      await this.axiosInstance(testConfig);
      return true;
    } catch (error: any) {
      logger.error('API connection test failed', { 
        url: config.url, 
        error: error.message,
        status: error.response?.status
      });
      return false;
    }
  }

  // Mock API endpoints for demonstration
  public getMockApiData(endpoint: string, params: QueryParameters): any[] {
    switch (endpoint) {
      case 'sales':
        return [
          { 
            sale_id: 1, 
            product_name: 'iPhone 14', 
            amount: 79900, 
            customer_name: 'Amit Patel',
            sale_date: '2024-01-15',
            region: 'Mumbai'
          },
          { 
            sale_id: 2, 
            product_name: 'MacBook Pro', 
            amount: 189900, 
            customer_name: 'Priya Singh',
            sale_date: '2024-01-16',
            region: 'Delhi'
          }
        ];
      case 'customers':
        return [
          {
            customer_id: 101,
            name: 'Rohit Sharma',
            email: 'rohit@example.com',
            phone: '+91-9876543210',
            city: 'Bangalore',
            registration_date: '2023-12-01'
          },
          {
            customer_id: 102,
            name: 'Kavya Reddy',
            email: 'kavya@example.com',
            phone: '+91-8765432109',
            city: 'Hyderabad',
            registration_date: '2023-11-15'
          }
        ];
      case 'orders':
        return [
          {
            order_id: 'ORD-2024-001',
            customer_id: 101,
            order_total: 15750,
            order_status: 'Delivered',
            order_date: '2024-01-10',
            items_count: 3
          },
          {
            order_id: 'ORD-2024-002',
            customer_id: 102,
            order_total: 8900,
            order_status: 'Processing',
            order_date: '2024-01-12',
            items_count: 2
          }
        ];
      default:
        return [];
    }
  }
}
