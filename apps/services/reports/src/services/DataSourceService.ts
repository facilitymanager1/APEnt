import { logger } from '@apent/common';
import { 
  DataSource, 
  ReportTemplate, 
  ReportParameters, 
  FieldDataType 
} from '../types';
import { DatabaseConnector } from '../connectors/DatabaseConnector';
import { ApiConnector } from '../connectors/ApiConnector';
import { FileConnector } from '../connectors/FileConnector';

export interface DataResult {
  data: any[];
  totalRows: number;
  columns: Array<{ name: string; type: FieldDataType }>;
}

export class DataSourceService {
  private databaseConnector: DatabaseConnector;
  private apiConnector: ApiConnector;
  private fileConnector: FileConnector;
  private transformers: Map<string, Function> = new Map();

  constructor() {
    this.databaseConnector = new DatabaseConnector();
    this.apiConnector = new ApiConnector();
    this.fileConnector = new FileConnector();
    this.loadTransformers();
  }

  async validateDataSource(dataSource: DataSource): Promise<void> {
    logger.info(`Validating data source: ${dataSource.type}`, { dataSource: dataSource.type });

    switch (dataSource.type) {
      case 'database':
        await this.validateDatabaseSource(dataSource);
        break;
      case 'api':
        await this.validateApiSource(dataSource);
        break;
      case 'file':
        await this.validateFileSource(dataSource);
        break;
      case 'custom':
        await this.validateCustomSource(dataSource);
        break;
      default:
        throw new Error(`Unsupported data source type: ${dataSource.type}`);
    }

    logger.info(`Data source validation successful: ${dataSource.type}`);
  }

  async getData(template: ReportTemplate, parameters: ReportParameters): Promise<DataResult> {
    logger.info(`Fetching data for template: ${template.id}`, { 
      templateId: template.id, 
      fieldsCount: template.fields.length 
    });

    // Group fields by data source
    const sourceGroups = this.groupFieldsBySource(template.fields);
    
    // Fetch data from each source
    const sourceResults = new Map<string, any[]>();
    
    for (const [sourceKey, fields] of sourceGroups.entries()) {
      const sourceData = await this.fetchFromSource(fields[0].source, fields, parameters, template);
      sourceResults.set(sourceKey, sourceData.data);
    }

    // Combine data from multiple sources if needed
    let combinedData = await this.combineSourceData(sourceResults, template);

    // Apply filters
    combinedData = this.applyFilters(combinedData, template.filters, parameters);

    // Apply grouping and aggregation
    if (template.grouping && template.grouping.length > 0) {
      combinedData = this.applyGrouping(combinedData, template.grouping, template.fields);
    }

    // Apply sorting
    if (template.sorting && template.sorting.length > 0) {
      combinedData = this.applySorting(combinedData, template.sorting);
    }

    // Calculate field values (formulas, aggregations)
    combinedData = this.calculateFieldValues(combinedData, template.fields);

    const result: DataResult = {
      data: combinedData,
      totalRows: combinedData.length,
      columns: template.fields.map(field => ({
        name: field.name,
        type: field.dataType
      }))
    };

    logger.info(`Data fetching completed: ${result.totalRows} rows`, { 
      templateId: template.id,
      totalRows: result.totalRows 
    });

    return result;
  }

  async getSampleData(
    template: ReportTemplate, 
    parameters: ReportParameters, 
    limit: number = 50
  ): Promise<DataResult> {
    logger.info(`Fetching sample data for template: ${template.id}`, { 
      templateId: template.id, 
      limit 
    });

    // Create a temporary template with limited fields for performance
    const sampleTemplate: ReportTemplate = {
      ...template,
      fields: template.fields.slice(0, 10), // Limit to first 10 fields
      grouping: [], // Skip grouping for sample data
      sorting: template.sorting.slice(0, 1) // Keep only primary sort
    };

    const result = await this.getData(sampleTemplate, parameters);
    
    // Limit the result data
    result.data = result.data.slice(0, limit);
    
    logger.info(`Sample data fetching completed: ${result.data.length} rows`, { 
      templateId: template.id,
      sampleRows: result.data.length 
    });

    return result;
  }

  private async validateDatabaseSource(dataSource: DataSource): Promise<void> {
    if (!dataSource.connection) {
      throw new Error('Database connection string is required');
    }

    if (!dataSource.query) {
      throw new Error('Database query is required');
    }

    // Test connection and query
    try {
      await this.databaseConnector.testConnection(dataSource.connection);
      await this.databaseConnector.validateQuery(dataSource.connection, dataSource.query);
    } catch (error) {
      throw new Error(`Database validation failed: ${error.message}`);
    }
  }

  private async validateApiSource(dataSource: DataSource): Promise<void> {
    if (!dataSource.endpoint) {
      throw new Error('API endpoint is required');
    }

    // Test API endpoint
    try {
      await this.apiConnector.testEndpoint(dataSource.endpoint, dataSource.parameters);
    } catch (error) {
      throw new Error(`API validation failed: ${error.message}`);
    }
  }

  private async validateFileSource(dataSource: DataSource): Promise<void> {
    if (!dataSource.connection) {
      throw new Error('File path is required');
    }

    // Test file access
    try {
      await this.fileConnector.testFile(dataSource.connection);
    } catch (error) {
      throw new Error(`File validation failed: ${error.message}`);
    }
  }

  private async validateCustomSource(dataSource: DataSource): Promise<void> {
    if (!dataSource.transformer) {
      throw new Error('Custom transformer is required');
    }

    if (!this.transformers.has(dataSource.transformer)) {
      throw new Error(`Custom transformer not found: ${dataSource.transformer}`);
    }
  }

  private groupFieldsBySource(fields: any[]): Map<string, any[]> {
    const groups = new Map<string, any[]>();

    for (const field of fields) {
      const sourceKey = this.getSourceKey(field.source);
      if (!groups.has(sourceKey)) {
        groups.set(sourceKey, []);
      }
      groups.get(sourceKey)!.push(field);
    }

    return groups;
  }

  private getSourceKey(source: DataSource): string {
    return `${source.type}:${source.connection || source.endpoint || 'default'}`;
  }

  private async fetchFromSource(
    dataSource: DataSource, 
    fields: any[], 
    parameters: ReportParameters,
    template: ReportTemplate
  ): Promise<DataResult> {
    switch (dataSource.type) {
      case 'database':
        return await this.fetchFromDatabase(dataSource, fields, parameters);
      case 'api':
        return await this.fetchFromApi(dataSource, fields, parameters);
      case 'file':
        return await this.fetchFromFile(dataSource, fields, parameters);
      case 'custom':
        return await this.fetchFromCustom(dataSource, fields, parameters, template);
      default:
        throw new Error(`Unsupported data source type: ${dataSource.type}`);
    }
  }

  private async fetchFromDatabase(
    dataSource: DataSource, 
    fields: any[], 
    parameters: ReportParameters
  ): Promise<DataResult> {
    logger.info('Fetching data from database', { connection: dataSource.connection });

    const fieldNames = fields.map(f => f.name);
    let query = dataSource.query!;

    // Replace parameters in query
    query = this.replaceQueryParameters(query, parameters);

    const result = await this.databaseConnector.executeQuery(dataSource.connection!, query);

    return {
      data: result.rows,
      totalRows: result.rowCount,
      columns: result.fields.map(field => ({
        name: field.name,
        type: this.mapDatabaseType(field.dataType)
      }))
    };
  }

  private async fetchFromApi(
    dataSource: DataSource, 
    fields: any[], 
    parameters: ReportParameters
  ): Promise<DataResult> {
    logger.info('Fetching data from API', { endpoint: dataSource.endpoint });

    const apiParameters = { ...dataSource.parameters, ...parameters.customParameters };
    const result = await this.apiConnector.fetchData(dataSource.endpoint!, apiParameters);

    // Transform API response to match expected format
    let data = result.data;
    if (dataSource.transformer) {
      const transformer = this.transformers.get(dataSource.transformer);
      if (transformer) {
        data = transformer(data, parameters);
      }
    }

    return {
      data: Array.isArray(data) ? data : [data],
      totalRows: Array.isArray(data) ? data.length : 1,
      columns: fields.map(field => ({
        name: field.name,
        type: field.dataType
      }))
    };
  }

  private async fetchFromFile(
    dataSource: DataSource, 
    fields: any[], 
    parameters: ReportParameters
  ): Promise<DataResult> {
    logger.info('Fetching data from file', { filePath: dataSource.connection });

    const result = await this.fileConnector.readFile(dataSource.connection!, parameters);

    return {
      data: result.data,
      totalRows: result.data.length,
      columns: fields.map(field => ({
        name: field.name,
        type: field.dataType
      }))
    };
  }

  private async fetchFromCustom(
    dataSource: DataSource, 
    fields: any[], 
    parameters: ReportParameters,
    template: ReportTemplate
  ): Promise<DataResult> {
    logger.info('Fetching data from custom source', { transformer: dataSource.transformer });

    const transformer = this.transformers.get(dataSource.transformer!);
    if (!transformer) {
      throw new Error(`Custom transformer not found: ${dataSource.transformer}`);
    }

    const data = await transformer(parameters, template);

    return {
      data: Array.isArray(data) ? data : [data],
      totalRows: Array.isArray(data) ? data.length : 1,
      columns: fields.map(field => ({
        name: field.name,
        type: field.dataType
      }))
    };
  }

  private async combineSourceData(sourceResults: Map<string, any[]>, template: ReportTemplate): Promise<any[]> {
    // If only one source, return its data
    if (sourceResults.size === 1) {
      return Array.from(sourceResults.values())[0];
    }

    // For multiple sources, we need to join them
    // This is a simplified implementation - in practice, you'd need join keys
    const results = Array.from(sourceResults.values());
    const combinedData = results[0] || [];

    // Simple combination - merge objects by index
    // In a real implementation, you'd use proper join logic
    for (let i = 1; i < results.length; i++) {
      const sourceData = results[i];
      for (let j = 0; j < Math.min(combinedData.length, sourceData.length); j++) {
        combinedData[j] = { ...combinedData[j], ...sourceData[j] };
      }
    }

    return combinedData;
  }

  private applyFilters(data: any[], filters: any[], parameters: ReportParameters): any[] {
    if (!filters || filters.length === 0) {
      return data;
    }

    return data.filter(row => {
      return filters.every(filter => {
        const value = row[filter.field];
        const filterValue = parameters.filters[filter.field] || filter.value;

        return this.evaluateFilter(value, filter.operator, filterValue, filter.valueType);
      });
    });
  }

  private evaluateFilter(value: any, operator: string, filterValue: any, valueType: FieldDataType): boolean {
    // Convert values to appropriate types
    const convertedValue = this.convertValue(value, valueType);
    const convertedFilterValue = this.convertValue(filterValue, valueType);

    switch (operator) {
      case 'equals':
        return convertedValue === convertedFilterValue;
      case 'not_equals':
        return convertedValue !== convertedFilterValue;
      case 'contains':
        return String(convertedValue).toLowerCase().includes(String(convertedFilterValue).toLowerCase());
      case 'not_contains':
        return !String(convertedValue).toLowerCase().includes(String(convertedFilterValue).toLowerCase());
      case 'starts_with':
        return String(convertedValue).toLowerCase().startsWith(String(convertedFilterValue).toLowerCase());
      case 'ends_with':
        return String(convertedValue).toLowerCase().endsWith(String(convertedFilterValue).toLowerCase());
      case 'greater_than':
        return convertedValue > convertedFilterValue;
      case 'less_than':
        return convertedValue < convertedFilterValue;
      case 'greater_equal':
        return convertedValue >= convertedFilterValue;
      case 'less_equal':
        return convertedValue <= convertedFilterValue;
      case 'between':
        if (Array.isArray(convertedFilterValue) && convertedFilterValue.length === 2) {
          return convertedValue >= convertedFilterValue[0] && convertedValue <= convertedFilterValue[1];
        }
        return false;
      case 'in':
        return Array.isArray(convertedFilterValue) && convertedFilterValue.includes(convertedValue);
      case 'not_in':
        return Array.isArray(convertedFilterValue) && !convertedFilterValue.includes(convertedValue);
      case 'is_null':
        return convertedValue == null;
      case 'is_not_null':
        return convertedValue != null;
      default:
        return true;
    }
  }

  private applyGrouping(data: any[], grouping: any[], fields: any[]): any[] {
    if (!grouping || grouping.length === 0) {
      return data;
    }

    // Sort grouping by level
    const sortedGrouping = [...grouping].sort((a, b) => a.level - b.level);
    
    // Group data
    const grouped = this.groupBy(data, sortedGrouping.map(g => g.field));
    
    // Flatten grouped data with subtotals
    return this.flattenGroupedData(grouped, sortedGrouping, fields);
  }

  private groupBy(data: any[], keys: string[]): any {
    if (keys.length === 0) {
      return data;
    }

    const [key, ...restKeys] = keys;
    const grouped = data.reduce((acc, item) => {
      const groupValue = item[key];
      if (!acc[groupValue]) {
        acc[groupValue] = [];
      }
      acc[groupValue].push(item);
      return acc;
    }, {});

    if (restKeys.length > 0) {
      for (const groupValue in grouped) {
        grouped[groupValue] = this.groupBy(grouped[groupValue], restKeys);
      }
    }

    return grouped;
  }

  private flattenGroupedData(grouped: any, grouping: any[], fields: any[], level: number = 0): any[] {
    const result: any[] = [];

    if (Array.isArray(grouped)) {
      return grouped;
    }

    for (const [key, value] of Object.entries(grouped)) {
      // Add group header if needed
      if (level < grouping.length) {
        const groupConfig = grouping[level];
        result.push({
          [`__group_${level}`]: key,
          __isGroupHeader: true,
          __groupLevel: level
        });
      }

      // Recursively process nested groups
      if (level < grouping.length - 1) {
        result.push(...this.flattenGroupedData(value, grouping, fields, level + 1));
      } else {
        result.push(...(Array.isArray(value) ? value : [value]));
      }

      // Add subtotals if configured
      const groupConfig = grouping[level];
      if (groupConfig && groupConfig.showSubtotals && groupConfig.subtotalFields.length > 0) {
        const subtotalRow = this.calculateSubtotals(
          Array.isArray(value) ? value : this.flattenToArray(value),
          groupConfig.subtotalFields,
          fields
        );
        subtotalRow[`__subtotal_${level}`] = true;
        subtotalRow[`__groupLevel`] = level;
        result.push(subtotalRow);
      }
    }

    return result;
  }

  private flattenToArray(obj: any): any[] {
    if (Array.isArray(obj)) {
      return obj;
    }
    
    const result: any[] = [];
    for (const value of Object.values(obj)) {
      if (Array.isArray(value)) {
        result.push(...value);
      } else {
        result.push(...this.flattenToArray(value));
      }
    }
    return result;
  }

  private calculateSubtotals(data: any[], subtotalFields: string[], fields: any[]): any {
    const subtotal: any = {};

    for (const fieldName of subtotalFields) {
      const field = fields.find(f => f.name === fieldName);
      if (!field || !field.aggregation) {
        continue;
      }

      const values = data.map(row => row[fieldName]).filter(v => v != null);
      
      switch (field.aggregation) {
        case 'sum':
          subtotal[fieldName] = values.reduce((sum, val) => sum + Number(val), 0);
          break;
        case 'avg':
          subtotal[fieldName] = values.length > 0 ? 
            values.reduce((sum, val) => sum + Number(val), 0) / values.length : 0;
          break;
        case 'count':
          subtotal[fieldName] = values.length;
          break;
        case 'min':
          subtotal[fieldName] = values.length > 0 ? Math.min(...values.map(Number)) : null;
          break;
        case 'max':
          subtotal[fieldName] = values.length > 0 ? Math.max(...values.map(Number)) : null;
          break;
      }
    }

    return subtotal;
  }

  private applySorting(data: any[], sorting: any[]): any[] {
    if (!sorting || sorting.length === 0) {
      return data;
    }

    // Sort by priority (lower number = higher priority)
    const sortedSorting = [...sorting].sort((a, b) => a.priority - b.priority);

    return data.sort((a, b) => {
      for (const sort of sortedSorting) {
        const aVal = a[sort.field];
        const bVal = b[sort.field];
        
        let comparison = 0;
        if (aVal < bVal) comparison = -1;
        else if (aVal > bVal) comparison = 1;
        
        if (comparison !== 0) {
          return sort.order === 'desc' ? -comparison : comparison;
        }
      }
      return 0;
    });
  }

  private calculateFieldValues(data: any[], fields: any[]): any[] {
    return data.map(row => {
      const calculatedRow = { ...row };

      for (const field of fields) {
        if (field.formula) {
          try {
            calculatedRow[field.name] = this.evaluateFormula(field.formula, row);
          } catch (error) {
            logger.warn(`Failed to evaluate formula for field ${field.name}: ${error.message}`);
            calculatedRow[field.name] = null;
          }
        }
      }

      return calculatedRow;
    });
  }

  private evaluateFormula(formula: string, data: any): any {
    // Simple formula evaluation - replace field references and evaluate
    // In a real implementation, use a proper expression parser/evaluator
    try {
      // Replace field references like {fieldName} with actual values
      let expression = formula.replace(/\{([^}]+)\}/g, (match, fieldName) => {
        const value = data[fieldName];
        return typeof value === 'number' ? value.toString() : `"${value}"`;
      });

      // Basic math operations evaluation (simplified)
      // In production, use a secure expression evaluator like mathjs
      if (/^[\d\s+\-*/.()]+$/.test(expression)) {
        return eval(expression);
      }

      return null;
    } catch (error) {
      throw new Error(`Formula evaluation failed: ${error.message}`);
    }
  }

  private replaceQueryParameters(query: string, parameters: ReportParameters): string {
    let processedQuery = query;

    // Replace date range parameters
    if (parameters.dateRange) {
      processedQuery = processedQuery
        .replace(/@startDate/g, parameters.dateRange.from.toISOString())
        .replace(/@endDate/g, parameters.dateRange.to.toISOString());
    }

    // Replace filter parameters
    if (parameters.filters) {
      for (const [key, value] of Object.entries(parameters.filters)) {
        const regex = new RegExp(`@${key}`, 'g');
        processedQuery = processedQuery.replace(regex, Array.isArray(value) ? 
          `(${value.map(v => `'${v}'`).join(',')})` : 
          `'${value}'`);
      }
    }

    // Replace custom parameters
    if (parameters.customParameters) {
      for (const [key, value] of Object.entries(parameters.customParameters)) {
        const regex = new RegExp(`@${key}`, 'g');
        processedQuery = processedQuery.replace(regex, `'${value}'`);
      }
    }

    return processedQuery;
  }

  private convertValue(value: any, type: FieldDataType): any {
    switch (type) {
      case 'number':
      case 'currency':
      case 'percentage':
        return Number(value);
      case 'date':
      case 'datetime':
        return new Date(value);
      case 'boolean':
        return Boolean(value);
      case 'string':
      default:
        return String(value);
    }
  }

  private mapDatabaseType(dbType: string): FieldDataType {
    const type = dbType.toLowerCase();
    
    if (type.includes('int') || type.includes('decimal') || type.includes('float') || type.includes('numeric')) {
      return 'number';
    }
    
    if (type.includes('date') || type.includes('time')) {
      return type.includes('time') ? 'datetime' : 'date';
    }
    
    if (type.includes('bool')) {
      return 'boolean';
    }
    
    return 'string';
  }

  private loadTransformers(): void {
    // Load built-in transformers
    this.transformers.set('identity', (data: any) => data);
    
    this.transformers.set('arrayFlattener', (data: any) => {
      if (Array.isArray(data)) {
        return data.flat();
      }
      return [data];
    });

    this.transformers.set('objectToArray', (data: any) => {
      if (typeof data === 'object' && !Array.isArray(data)) {
        return Object.entries(data).map(([key, value]) => ({ key, value }));
      }
      return data;
    });

    // Add more transformers as needed
    logger.info(`Loaded ${this.transformers.size} data transformers`);
  }

  // Public method to register custom transformers
  public registerTransformer(name: string, transformer: Function): void {
    this.transformers.set(name, transformer);
    logger.info(`Registered custom transformer: ${name}`);
  }
}
