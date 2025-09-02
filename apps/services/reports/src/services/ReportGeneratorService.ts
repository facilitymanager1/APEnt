import { v4 as uuidv4 } from 'uuid';
import * as fs from 'fs-extra';
import * as path from 'path';
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import * as ExcelJS from 'exceljs';
import * as Handlebars from 'handlebars';
import { logger } from '@apent/common';
import {
  ReportTemplate,
  ReportResult,
  OutputFormat,
  ReportParameters,
  FieldDataType,
  ReportFormatting
} from '../types';
import { DataResult } from './DataSourceService';

export class ReportGeneratorService {
  private templatesDir: string;
  private outputDir: string;
  private handlebars: typeof Handlebars;

  constructor() {
    this.templatesDir = path.join(process.cwd(), 'templates');
    this.outputDir = path.join(process.cwd(), 'output');
    this.handlebars = Handlebars.create();
    this.initializeDirectories();
    this.registerHelpers();
  }

  async generateReport(
    template: ReportTemplate,
    data: DataResult,
    format: OutputFormat,
    parameters: ReportParameters
  ): Promise<ReportResult> {
    logger.info(`Generating ${format} report for template: ${template.id}`, {
      templateId: template.id,
      format,
      dataRows: data.totalRows
    });

    const executionId = uuidv4();
    const fileName = this.generateFileName(template.name, format, new Date());
    const filePath = path.join(this.outputDir, fileName);

    let fileSize = 0;

    try {
      switch (format) {
        case 'pdf':
          fileSize = await this.generatePDF(template, data, filePath, parameters);
          break;
        case 'excel':
          fileSize = await this.generateExcel(template, data, filePath, parameters);
          break;
        case 'csv':
          fileSize = await this.generateCSV(template, data, filePath, parameters);
          break;
        case 'json':
          fileSize = await this.generateJSON(template, data, filePath, parameters);
          break;
        case 'xml':
          fileSize = await this.generateXML(template, data, filePath, parameters);
          break;
        case 'html':
          fileSize = await this.generateHTML(template, data, filePath, parameters);
          break;
        default:
          throw new Error(`Unsupported output format: ${format}`);
      }

      const result: ReportResult = {
        id: uuidv4(),
        executionId,
        format,
        filePath,
        fileName,
        fileSize,
        generatedAt: new Date(),
        isArchived: false,
        deliveryStatus: 'pending'
      };

      logger.info(`${format} report generated successfully: ${fileName}`, {
        templateId: template.id,
        format,
        fileSize,
        filePath
      });

      return result;

    } catch (error) {
      logger.error(`Failed to generate ${format} report: ${error.message}`, {
        templateId: template.id,
        format,
        error: error.message
      });
      throw error;
    }
  }

  private async generatePDF(
    template: ReportTemplate,
    data: DataResult,
    filePath: string,
    parameters: ReportParameters
  ): Promise<number> {
    const pdfDoc = await PDFDocument.create();
    const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

    const formatting = template.formatting;
    const pageSize = this.getPageDimensions(formatting.pageSize);
    const margins = formatting.margins;

    let page = pdfDoc.addPage(pageSize);
    let yPosition = pageSize.height - margins.top;

    const fontSize = formatting.styling.fontSize || 10;
    const lineHeight = fontSize * 1.2;

    // Add header
    if (formatting.header.enabled) {
      yPosition = await this.addPDFHeader(page, formatting, template, parameters, yPosition, boldFont);
    }

    // Add title
    page.drawText(template.name, {
      x: margins.left,
      y: yPosition,
      size: fontSize + 4,
      font: boldFont,
      color: rgb(0, 0, 0)
    });
    yPosition -= lineHeight * 2;

    // Calculate column widths
    const availableWidth = pageSize.width - margins.left - margins.right;
    const columnWidths = this.calculateColumnWidths(template.fields, availableWidth);

    // Add table headers
    let xPosition = margins.left;
    for (let i = 0; i < template.fields.length; i++) {
      const field = template.fields[i];
      page.drawRectangle({
        x: xPosition,
        y: yPosition - lineHeight,
        width: columnWidths[i],
        height: lineHeight,
        color: rgb(0.9, 0.9, 0.9)
      });
      
      page.drawText(field.displayName, {
        x: xPosition + 5,
        y: yPosition - fontSize,
        size: fontSize,
        font: boldFont,
        color: rgb(0, 0, 0)
      });
      
      xPosition += columnWidths[i];
    }
    yPosition -= lineHeight * 2;

    // Add data rows
    for (const row of data.data) {
      // Check if we need a new page
      if (yPosition < margins.bottom + lineHeight * 2) {
        page = pdfDoc.addPage(pageSize);
        yPosition = pageSize.height - margins.top;
      }

      xPosition = margins.left;
      for (let i = 0; i < template.fields.length; i++) {
        const field = template.fields[i];
        const value = this.formatValue(row[field.name], field.dataType, field.formatting);
        
        page.drawText(String(value || ''), {
          x: xPosition + 5,
          y: yPosition,
          size: fontSize,
          font: font,
          color: rgb(0, 0, 0)
        });
        
        xPosition += columnWidths[i];
      }
      
      yPosition -= lineHeight;
    }

    // Add footer
    if (formatting.footer.enabled) {
      await this.addPDFFooter(pdfDoc, formatting, template, parameters, font);
    }

    const pdfBytes = await pdfDoc.save();
    await fs.writeFile(filePath, pdfBytes);
    
    return pdfBytes.length;
  }

  private async generateExcel(
    template: ReportTemplate,
    data: DataResult,
    filePath: string,
    parameters: ReportParameters
  ): Promise<number> {
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet(template.name);

    // Set up columns
    const columns = template.fields.map(field => ({
      header: field.displayName,
      key: field.name,
      width: this.calculateExcelColumnWidth(field.displayName, field.dataType)
    }));
    worksheet.columns = columns;

    // Style header
    const headerRow = worksheet.getRow(1);
    headerRow.font = { bold: true };
    headerRow.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFE0E0E0' }
    };

    // Add data
    for (let i = 0; i < data.data.length; i++) {
      const row = data.data[i];
      const worksheetRow = worksheet.addRow({});
      
      for (const field of template.fields) {
        const value = this.formatValue(row[field.name], field.dataType, field.formatting);
        const cell = worksheetRow.getCell(field.name);
        cell.value = value;
        
        // Apply cell formatting
        if (field.dataType === 'currency') {
          cell.numFmt = field.formatting?.currencySymbol ? 
            `"${field.formatting.currencySymbol}"#,##0.00` : 
            '₹#,##0.00';
        } else if (field.dataType === 'percentage') {
          cell.numFmt = '0.00%';
        } else if (field.dataType === 'date') {
          cell.numFmt = field.formatting?.dateFormat || 'dd/mm/yyyy';
        } else if (field.dataType === 'datetime') {
          cell.numFmt = field.formatting?.dateFormat || 'dd/mm/yyyy hh:mm';
        }
      }

      // Alternate row colors
      if (template.formatting.styling.alternatingRowColors && i % 2 === 1) {
        worksheetRow.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFF8F8F8' }
        };
      }
    }

    // Add borders if enabled
    if (template.formatting.styling.gridLines) {
      const dataRange = worksheet.getRows(1, data.data.length + 1);
      for (const row of dataRange || []) {
        for (const cell of row.values as any[]) {
          if (cell) {
            cell.border = {
              top: { style: 'thin' },
              left: { style: 'thin' },
              bottom: { style: 'thin' },
              right: { style: 'thin' }
            };
          }
        }
      }
    }

    // Auto-filter
    worksheet.autoFilter = {
      from: 'A1',
      to: worksheet.getCell(1, template.fields.length).address
    };

    await workbook.xlsx.writeFile(filePath);
    const stats = await fs.stat(filePath);
    return stats.size;
  }

  private async generateCSV(
    template: ReportTemplate,
    data: DataResult,
    filePath: string,
    parameters: ReportParameters
  ): Promise<number> {
    const lines: string[] = [];

    // Add header
    const headerRow = template.fields.map(field => `"${field.displayName}"`).join(',');
    lines.push(headerRow);

    // Add data
    for (const row of data.data) {
      const dataRow = template.fields.map(field => {
        const value = this.formatValue(row[field.name], field.dataType, field.formatting);
        return `"${String(value || '').replace(/"/g, '""')}"`;
      }).join(',');
      lines.push(dataRow);
    }

    const csvContent = lines.join('\n');
    await fs.writeFile(filePath, csvContent, 'utf8');
    
    return Buffer.byteLength(csvContent, 'utf8');
  }

  private async generateJSON(
    template: ReportTemplate,
    data: DataResult,
    filePath: string,
    parameters: ReportParameters
  ): Promise<number> {
    const reportData = {
      metadata: {
        templateId: template.id,
        templateName: template.name,
        generatedAt: new Date().toISOString(),
        totalRows: data.totalRows,
        parameters: parameters
      },
      fields: template.fields.map(field => ({
        name: field.name,
        displayName: field.displayName,
        dataType: field.dataType
      })),
      data: data.data.map(row => {
        const formattedRow: any = {};
        for (const field of template.fields) {
          formattedRow[field.name] = this.formatValue(
            row[field.name], 
            field.dataType, 
            field.formatting
          );
        }
        return formattedRow;
      })
    };

    const jsonContent = JSON.stringify(reportData, null, 2);
    await fs.writeFile(filePath, jsonContent, 'utf8');
    
    return Buffer.byteLength(jsonContent, 'utf8');
  }

  private async generateXML(
    template: ReportTemplate,
    data: DataResult,
    filePath: string,
    parameters: ReportParameters
  ): Promise<number> {
    const xmlBuilder = ['<?xml version="1.0" encoding="UTF-8"?>'];
    xmlBuilder.push(`<report>`);
    xmlBuilder.push(`  <metadata>`);
    xmlBuilder.push(`    <templateId>${template.id}</templateId>`);
    xmlBuilder.push(`    <templateName><![CDATA[${template.name}]]></templateName>`);
    xmlBuilder.push(`    <generatedAt>${new Date().toISOString()}</generatedAt>`);
    xmlBuilder.push(`    <totalRows>${data.totalRows}</totalRows>`);
    xmlBuilder.push(`  </metadata>`);
    xmlBuilder.push(`  <fields>`);
    
    for (const field of template.fields) {
      xmlBuilder.push(`    <field>`);
      xmlBuilder.push(`      <name>${field.name}</name>`);
      xmlBuilder.push(`      <displayName><![CDATA[${field.displayName}]]></displayName>`);
      xmlBuilder.push(`      <dataType>${field.dataType}</dataType>`);
      xmlBuilder.push(`    </field>`);
    }
    
    xmlBuilder.push(`  </fields>`);
    xmlBuilder.push(`  <data>`);
    
    for (const row of data.data) {
      xmlBuilder.push(`    <record>`);
      for (const field of template.fields) {
        const value = this.formatValue(row[field.name], field.dataType, field.formatting);
        xmlBuilder.push(`      <${field.name}><![CDATA[${value || ''}]]></${field.name}>`);
      }
      xmlBuilder.push(`    </record>`);
    }
    
    xmlBuilder.push(`  </data>`);
    xmlBuilder.push(`</report>`);

    const xmlContent = xmlBuilder.join('\n');
    await fs.writeFile(filePath, xmlContent, 'utf8');
    
    return Buffer.byteLength(xmlContent, 'utf8');
  }

  private async generateHTML(
    template: ReportTemplate,
    data: DataResult,
    filePath: string,
    parameters: ReportParameters
  ): Promise<number> {
    const templatePath = path.join(this.templatesDir, 'report.hbs');
    let htmlTemplate: string;

    try {
      htmlTemplate = await fs.readFile(templatePath, 'utf8');
    } catch (error) {
      // Use default template if file not found
      htmlTemplate = this.getDefaultHTMLTemplate();
    }

    const compiledTemplate = this.handlebars.compile(htmlTemplate);

    const templateData = {
      template: {
        name: template.name,
        description: template.description,
        generatedAt: new Date().toISOString()
      },
      parameters: parameters,
      fields: template.fields,
      data: data.data.map(row => {
        const formattedRow: any = {};
        for (const field of template.fields) {
          formattedRow[field.name] = {
            raw: row[field.name],
            formatted: this.formatValue(row[field.name], field.dataType, field.formatting)
          };
        }
        return formattedRow;
      }),
      totalRows: data.totalRows,
      styling: template.formatting.styling
    };

    const htmlContent = compiledTemplate(templateData);
    await fs.writeFile(filePath, htmlContent, 'utf8');
    
    return Buffer.byteLength(htmlContent, 'utf8');
  }

  private formatValue(value: any, dataType: FieldDataType, formatting?: any): any {
    if (value == null) {
      return '';
    }

    switch (dataType) {
      case 'currency':
        const currencySymbol = formatting?.currencySymbol || '₹';
        const decimalPlaces = formatting?.decimalPlaces ?? 2;
        const number = Number(value);
        if (isNaN(number)) return value;
        
        let formatted = number.toFixed(decimalPlaces);
        if (formatting?.thousandsSeparator !== false) {
          // Indian number formatting
          formatted = this.formatIndianCurrency(number, decimalPlaces);
        }
        return `${currencySymbol}${formatted}`;

      case 'percentage':
        const percentage = Number(value);
        if (isNaN(percentage)) return value;
        return `${(percentage * 100).toFixed(formatting?.decimalPlaces || 2)}%`;

      case 'number':
        const num = Number(value);
        if (isNaN(num)) return value;
        let numFormatted = num.toFixed(formatting?.decimalPlaces ?? 2);
        if (formatting?.thousandsSeparator !== false) {
          numFormatted = this.formatIndianNumber(num, formatting?.decimalPlaces ?? 2);
        }
        return formatting?.prefix ? 
          `${formatting.prefix}${numFormatted}${formatting.suffix || ''}` :
          `${numFormatted}${formatting.suffix || ''}`;

      case 'date':
        const date = new Date(value);
        if (isNaN(date.getTime())) return value;
        return date.toLocaleDateString('en-IN', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric'
        });

      case 'datetime':
        const datetime = new Date(value);
        if (isNaN(datetime.getTime())) return value;
        return datetime.toLocaleString('en-IN', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit'
        });

      case 'boolean':
        return value ? 'Yes' : 'No';

      default:
        return String(value);
    }
  }

  private formatIndianCurrency(amount: number, decimalPlaces: number = 2): string {
    const fixed = amount.toFixed(decimalPlaces);
    const [integer, decimal] = fixed.split('.');
    
    // Indian numbering system: separate last 3 digits, then every 2 digits
    const reversed = integer.split('').reverse();
    const formatted = [];
    
    for (let i = 0; i < reversed.length; i++) {
      if (i === 3 || (i > 3 && (i - 3) % 2 === 0)) {
        formatted.push(',');
      }
      formatted.push(reversed[i]);
    }
    
    const result = formatted.reverse().join('');
    return decimal ? `${result}.${decimal}` : result;
  }

  private formatIndianNumber(num: number, decimalPlaces: number = 2): string {
    return this.formatIndianCurrency(num, decimalPlaces);
  }

  private generateFileName(templateName: string, format: OutputFormat, date: Date): string {
    const sanitizedName = templateName.replace(/[^a-zA-Z0-9\s]/g, '').replace(/\s+/g, '_');
    const timestamp = date.toISOString().replace(/[:.]/g, '-').split('T')[0];
    return `${sanitizedName}_${timestamp}.${format}`;
  }

  private getPageDimensions(pageSize: string): { width: number; height: number } {
    switch (pageSize) {
      case 'A4':
        return { width: 595.28, height: 841.89 };
      case 'A3':
        return { width: 841.89, height: 1190.55 };
      case 'Letter':
        return { width: 612, height: 792 };
      case 'Legal':
        return { width: 612, height: 1008 };
      case 'Tabloid':
        return { width: 792, height: 1224 };
      default:
        return { width: 595.28, height: 841.89 }; // Default to A4
    }
  }

  private calculateColumnWidths(fields: any[], availableWidth: number): number[] {
    const totalFields = fields.length;
    const baseWidth = availableWidth / totalFields;
    
    // Simple equal distribution for now
    // In a real implementation, consider field types and content length
    return fields.map(() => baseWidth);
  }

  private calculateExcelColumnWidth(displayName: string, dataType: FieldDataType): number {
    const baseWidth = Math.max(displayName.length, 8);
    
    switch (dataType) {
      case 'currency':
      case 'number':
        return Math.max(baseWidth, 12);
      case 'date':
        return Math.max(baseWidth, 12);
      case 'datetime':
        return Math.max(baseWidth, 18);
      default:
        return Math.max(baseWidth, 15);
    }
  }

  private async addPDFHeader(
    page: any,
    formatting: ReportFormatting,
    template: ReportTemplate,
    parameters: ReportParameters,
    yPosition: number,
    font: any
  ): Promise<number> {
    const headerContent = formatting.header.content || template.name;
    page.drawText(headerContent, {
      x: formatting.margins.left,
      y: yPosition,
      size: 12,
      font: font,
      color: rgb(0, 0, 0)
    });

    if (formatting.header.showDate) {
      const dateText = new Date().toLocaleDateString('en-IN');
      page.drawText(dateText, {
        x: page.getWidth() - formatting.margins.right - 100,
        y: yPosition,
        size: 10,
        font: font,
        color: rgb(0, 0, 0)
      });
    }

    return yPosition - formatting.header.height - 10;
  }

  private async addPDFFooter(
    pdfDoc: any,
    formatting: ReportFormatting,
    template: ReportTemplate,
    parameters: ReportParameters,
    font: any
  ): Promise<void> {
    const pages = pdfDoc.getPages();
    
    for (let i = 0; i < pages.length; i++) {
      const page = pages[i];
      const { height, width } = page.getSize();
      const yPosition = formatting.margins.bottom;

      if (formatting.footer.content) {
        page.drawText(formatting.footer.content, {
          x: formatting.margins.left,
          y: yPosition,
          size: 10,
          font: font,
          color: rgb(0, 0, 0)
        });
      }

      if (formatting.footer.showPageNumber) {
        const pageText = `Page ${i + 1} of ${pages.length}`;
        page.drawText(pageText, {
          x: width - formatting.margins.right - 80,
          y: yPosition,
          size: 10,
          font: font,
          color: rgb(0, 0, 0)
        });
      }
    }
  }

  private getDefaultHTMLTemplate(): string {
    return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>{{template.name}}</title>
    <style>
        body {
            font-family: {{styling.fontFamily}};
            font-size: {{styling.fontSize}}px;
            color: {{styling.colors.text}};
            background-color: {{styling.colors.background}};
            margin: 20px;
        }
        .header {
            text-align: center;
            margin-bottom: 30px;
            padding-bottom: 20px;
            border-bottom: 2px solid {{styling.colors.primary}};
        }
        .header h1 {
            color: {{styling.colors.primary}};
            margin: 0;
        }
        .header .date {
            color: {{styling.colors.secondary}};
            font-size: 14px;
        }
        .table-container {
            overflow-x: auto;
        }
        table {
            width: 100%;
            border-collapse: collapse;
            margin: 20px 0;
        }
        th {
            background-color: {{styling.colors.primary}};
            color: white;
            padding: 12px;
            text-align: left;
            border: 1px solid #ddd;
        }
        td {
            padding: 10px;
            border: 1px solid #ddd;
        }
        {{#if styling.alternatingRowColors}}
        tr:nth-child(even) {
            background-color: #f9f9f9;
        }
        {{/if}}
        .footer {
            text-align: center;
            margin-top: 30px;
            padding-top: 20px;
            border-top: 1px solid #ddd;
            color: {{styling.colors.secondary}};
            font-size: 12px;
        }
    </style>
</head>
<body>
    <div class="header">
        <h1>{{template.name}}</h1>
        {{#if template.description}}<p>{{template.description}}</p>{{/if}}
        <div class="date">Generated on {{template.generatedAt}}</div>
    </div>
    
    <div class="table-container">
        <table>
            <thead>
                <tr>
                    {{#each fields}}
                    <th>{{displayName}}</th>
                    {{/each}}
                </tr>
            </thead>
            <tbody>
                {{#each data}}
                <tr>
                    {{#each ../fields}}
                    <td>{{lookup ../this name.formatted}}</td>
                    {{/each}}
                </tr>
                {{/each}}
            </tbody>
        </table>
    </div>
    
    <div class="footer">
        <p>Total Records: {{totalRows}}</p>
        <p>Report generated by APEnt Reports Service</p>
    </div>
</body>
</html>
    `;
  }

  private initializeDirectories(): void {
    fs.ensureDirSync(this.templatesDir);
    fs.ensureDirSync(this.outputDir);
    logger.info('Report generator directories initialized');
  }

  private registerHelpers(): void {
    this.handlebars.registerHelper('lookup', (obj: any, key: string) => {
      return obj && obj[key];
    });

    this.handlebars.registerHelper('formatCurrency', (value: number) => {
      return this.formatIndianCurrency(value);
    });

    this.handlebars.registerHelper('formatDate', (value: string) => {
      const date = new Date(value);
      return date.toLocaleDateString('en-IN');
    });

    this.handlebars.registerHelper('eq', (a: any, b: any) => {
      return a === b;
    });

    this.handlebars.registerHelper('gt', (a: any, b: any) => {
      return a > b;
    });

    logger.info('Handlebars helpers registered');
  }
}
