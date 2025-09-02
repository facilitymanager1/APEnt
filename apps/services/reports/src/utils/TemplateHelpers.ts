import { ReportField, ReportFilter, FieldDataType, DataSource, FilterOperator, FieldDataType as FilterValueType, FilterCondition } from '../types';

// Helper function to create ReportField from simplified template format
export function createReportField(template: {
  name: string;
  label: string;
  type: string;
  required?: boolean;
  format?: string;
  precision?: number;
}): ReportField {
  return {
    id: `field_${template.name}`,
    name: template.name,
    displayName: template.label,
    label: template.label,
    dataType: mapTypeToDataType(template.type),
    source: {
      type: 'database',
      table: 'default',
      column: template.name,
      alias: template.name
    } as DataSource,
    aggregation: undefined,
    formula: undefined,
    formatting: template.format ? {
      format: template.format,
      precision: template.precision
    } : undefined,
    isRequired: template.required || false,
    required: template.required || false,
    order: 0,
    type: template.type,
    format: template.format,
    precision: template.precision
  };
}

// Helper function to create ReportFilter from simplified template format
export function createReportFilter(template: {
  field: string;
  operator: string;
  required?: boolean;
  label: string;
  defaultValue?: any;
  options?: Array<{ value: any; label: string; }>;
}): ReportFilter {
  return {
    id: `filter_${template.field}`,
    field: template.field,
    operator: template.operator as FilterOperator,
    value: template.defaultValue,
    valueType: 'string' as FilterValueType,
    condition: 'and' as FilterCondition,
    isUserConfigurable: true,
    displayName: template.label,
    label: template.label,
    required: template.required || false,
    defaultValue: template.defaultValue,
    options: template.options,
    order: 0
  };
}

// Map template type strings to proper FieldDataType
function mapTypeToDataType(type: string): FieldDataType {
  switch (type.toLowerCase()) {
    case 'currency':
      return 'currency';
    case 'date':
      return 'date';
    case 'datetime':
      return 'datetime';
    case 'number':
      return 'number';
    case 'boolean':
      return 'boolean';
    case 'percentage':
      return 'percentage';
    case 'string':
    default:
      return 'string';
  }
}
