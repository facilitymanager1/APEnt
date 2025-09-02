/**
 * File Connector Service
 * Handles file-based data sources (CSV, Excel, JSON, XML)
 */
import fs from 'fs-extra';
import path from 'path';
import { logger } from '@apent/common';
import { FileConfig, QueryParameters } from '../types';

export class FileConnector {
  
  public async readData(config: FileConfig, params: QueryParameters): Promise<any[]> {
    try {
      logger.info('Reading file data', { path: config.path, type: config.type });

      const filePath = config.path;
      if (!await fs.pathExists(filePath)) {
        throw new Error(`File not found: ${filePath}`);
      }

      const fileContent = await fs.readFile(filePath, 'utf8');
      
      switch (config.type) {
        case 'csv':
          return this.parseCsv(fileContent);
        case 'json':
          return this.parseJson(fileContent);
        case 'xml':
          return this.parseXml(fileContent);
        case 'excel':
          return this.parseExcel(filePath);
        default:
          throw new Error(`Unsupported file type: ${config.type}`);
      }
    } catch (error) {
      logger.error('File reading failed', error);
      throw error;
    }
  }

  private parseCsv(content: string): any[] {
    const lines = content.split('\n').filter(line => line.trim());
    if (lines.length === 0) return [];

    const headers = lines[0].split(',').map(h => h.trim().replace(/"/g, ''));
    const data: any[] = [];

    for (let i = 1; i < lines.length; i++) {
      const values = lines[i].split(',').map(v => v.trim().replace(/"/g, ''));
      const record: any = {};
      
      headers.forEach((header, index) => {
        let value: any = values[index] || '';
        
        // Try to parse numbers
        if (value && !isNaN(value)) {
          value = parseFloat(value);
        }
        
        record[header] = value;
      });
      
      data.push(record);
    }

    return data;
  }

  private parseJson(content: string): any[] {
    try {
      const parsed = JSON.parse(content);
      return Array.isArray(parsed) ? parsed : [parsed];
    } catch (error) {
      throw new Error(`Invalid JSON format: ${error}`);
    }
  }

  private parseXml(content: string): any[] {
    // Simple XML parsing - in production, use xml2js or similar library
    try {
      // Mock XML parsing - replace with actual XML parser
      return [
        { id: 1, name: 'Sample XML Data', type: 'xml', content: content.substring(0, 100) }
      ];
    } catch (error) {
      throw new Error(`XML parsing failed: ${error}`);
    }
  }

  private async parseExcel(filePath: string): Promise<any[]> {
    try {
      // Mock Excel parsing - in production, use exceljs or similar
      // This would require the exceljs library to read actual Excel files
      return [
        { sheet: 'Sheet1', row: 1, col_a: 'Sample', col_b: 'Excel', col_c: 'Data' },
        { sheet: 'Sheet1', row: 2, col_a: 'Another', col_b: 'Row', col_c: 'Here' }
      ];
    } catch (error) {
      throw new Error(`Excel parsing failed: ${error}`);
    }
  }

  public async validateFile(config: FileConfig): Promise<boolean> {
    try {
      const exists = await fs.pathExists(config.path);
      if (!exists) {
        return false;
      }

      const stats = await fs.stat(config.path);
      if (!stats.isFile()) {
        return false;
      }

      // Check file extension matches type
      const ext = path.extname(config.path).toLowerCase();
      const expectedExts: Record<string, string[]> = {
        'csv': ['.csv'],
        'json': ['.json'],
        'xml': ['.xml'],
        'excel': ['.xlsx', '.xls']
      };

      const validExts = expectedExts[config.type] || [];
      return validExts.includes(ext);
    } catch (error) {
      logger.error('File validation failed', error);
      return false;
    }
  }

  // Mock file data generators for demonstration
  public getMockCsvData(): any[] {
    return [
      { id: 1, product_name: 'Laptop', price: 50000, quantity: 10, category: 'Electronics' },
      { id: 2, product_name: 'Mobile', price: 20000, quantity: 25, category: 'Electronics' },
      { id: 3, product_name: 'Book', price: 500, quantity: 100, category: 'Education' },
      { id: 4, product_name: 'Desk Chair', price: 8000, quantity: 15, category: 'Furniture' }
    ];
  }

  public getMockJsonData(): any[] {
    return [
      {
        transaction_id: 'TXN001',
        amount: 15750,
        currency: 'INR',
        customer: {
          name: 'Rajesh Kumar',
          email: 'rajesh@example.com'
        },
        date: '2024-01-15T10:30:00Z',
        status: 'completed'
      },
      {
        transaction_id: 'TXN002',
        amount: 28900,
        currency: 'INR',
        customer: {
          name: 'Sunita Patel',
          email: 'sunita@example.com'
        },
        date: '2024-01-16T14:45:00Z',
        status: 'pending'
      }
    ];
  }

  public getMockExcelData(): any[] {
    return [
      { employee_id: 'EMP001', name: 'Arjun Singh', department: 'Engineering', salary: 85000, joining_date: '2023-01-15' },
      { employee_id: 'EMP002', name: 'Meera Joshi', department: 'Marketing', salary: 65000, joining_date: '2023-03-10' },
      { employee_id: 'EMP003', name: 'Vikram Gupta', department: 'Sales', salary: 70000, joining_date: '2023-02-20' },
      { employee_id: 'EMP004', name: 'Anita Sharma', department: 'HR', salary: 60000, joining_date: '2023-04-05' }
    ];
  }
}
