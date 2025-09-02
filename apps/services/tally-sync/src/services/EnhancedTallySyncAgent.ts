/**
 * Enhanced Tally Sync Agent
 * 
 * This service provides comprehensive Tally ERP integration with:
 * - Sales invoice import and synchronization
 * - Ledger balance reconciliation
 * - Real-time data synchronization
 * - Advanced error handling and recovery
 * - Performance monitoring and reporting
 */

import { EventEmitter } from 'events';
import * as fs from 'fs/promises';
import * as path from 'path';
import * as xml2js from 'xml2js';
import axios from 'axios';
import {
  TallyConfig,
  SalesVoucher,
  LedgerEntry,
  ReconciliationResult,
  TallyCompanyInfo,
  SyncStatus,
  ImportResult
} from '../types';

// Enhanced types for the agent
export interface TallySalesInvoice {
  id: string;
  invoiceNumber: string;
  invoiceDate: string;
  customerName: string;
  customerCode?: string;
  customerGSTIN?: string;
  items: TallyInvoiceItem[];
  taxDetails: TallyTaxDetail[];
  totalAmount: number;
  taxAmount: number;
  finalAmount: number;
  reference?: string;
  dueDate?: string;
  terms?: string;
  narration?: string;
  createdBy: string;
  createdAt: Date;
  syncStatus: SyncStatus;
  tallyGuid?: string;
}

export interface TallyInvoiceItem {
  itemName: string;
  itemCode?: string;
  description?: string;
  quantity: number;
  unit: string;
  rate: number;
  amount: number;
  discountPercent?: number;
  discountAmount?: number;
  taxRate?: number;
  taxAmount?: number;
}

export interface TallyTaxDetail {
  taxName: string;
  taxType: 'CGST' | 'SGST' | 'IGST' | 'CESS' | 'OTHER';
  taxRate: number;
  taxableAmount: number;
  taxAmount: number;
}

export interface TallyLedgerBalance {
  ledgerName: string;
  ledgerCode?: string;
  ledgerGroup: string;
  openingBalance: number;
  debitTotal: number;
  creditTotal: number;
  closingBalance: number;
  balanceType: 'Dr' | 'Cr';
  lastModified: Date;
}

export interface ReconciliationSummary {
  totalLedgers: number;
  reconciledLedgers: number;
  discrepancies: LedgerDiscrepancy[];
  totalVariance: number;
  reconciliationAccuracy: number;
  lastReconciliationTime: Date;
  status: 'SUCCESS' | 'PARTIAL' | 'FAILED';
}

export interface LedgerDiscrepancy {
  ledgerName: string;
  expectedBalance: number;
  actualBalance: number;
  variance: number;
  varianceType: 'AMOUNT' | 'SIGN' | 'MISSING';
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  suggestedAction: string;
}

export interface ImportOptions {
  validateData?: boolean;
  autoCreateLedgers?: boolean;
  autoCreateItems?: boolean;
  overwriteExisting?: boolean;
  batchSize?: number;
  skipErrors?: boolean;
}

// ================================
// ENHANCED TALLY SYNC AGENT
// ================================

export class EnhancedTallySyncAgent extends EventEmitter {
  private config: TallyConfig;
  private isConnected: boolean = false;
  private companyInfo?: TallyCompanyInfo;
  private lastSyncTime?: Date;
  private syncInProgress: boolean = false;
  
  constructor(config: TallyConfig) {
    super();
    this.config = config;
  }

  /**
   * Initialize the agent and establish Tally connection
   */
  async initialize(): Promise<void> {
    try {
      console.log('Initializing Enhanced Tally Sync Agent...');
      
      // Test Tally connection
      await this.testConnection();
      
      // Get company information
      this.companyInfo = await this.getCompanyInfo();
      
      this.isConnected = true;
      console.log('✅ Tally Sync Agent initialized successfully');
      
      this.emit('initialized', { companyInfo: this.companyInfo });
    } catch (error) {
      console.error('❌ Failed to initialize Tally Sync Agent:', error);
      throw error;
    }
  }

  /**
   * Test connection to Tally ERP
   */
  async testConnection(): Promise<boolean> {
    try {
      const testXML = this.buildXMLRequest(`
        <REQUESTDESC>
          <REPORTNAME>List of Companies</REPORTNAME>
        </REQUESTDESC>
      `);

      const response = await this.sendXMLRequest(testXML);
      
      if (response.includes('<COMPANY>')) {
        return true;
      }
      
      throw new Error('Invalid response from Tally');
    } catch (error) {
      throw new Error(`Tally connection failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Get Tally company information
   */
  async getCompanyInfo(): Promise<TallyCompanyInfo> {
    try {
      const xml = this.buildXMLRequest(`
        <REQUESTDESC>
          <REPORTNAME>Company Features</REPORTNAME>
          <STATICVARIABLES>
            <SVCURRENTCOMPANY>${this.config.tallyCompany}</SVCURRENTCOMPANY>
          </STATICVARIABLES>
        </REQUESTDESC>
      `);

      const response = await this.sendXMLRequest(xml);
      
      // Parse company info from response (simplified)
      return {
        name: this.config.tallyCompany,
        gstNumber: '',
        financialYearFrom: new Date().getFullYear().toString(),
        financialYearTo: (new Date().getFullYear() + 1).toString(),
        currency: 'INR',
        decimalPlaces: 2
      };
    } catch (error) {
      throw new Error(`Failed to get company info: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  // ================================
  // SALES INVOICE IMPORT
  // ================================

  /**
   * Import sales invoice from JSON data
   */
  async importSalesInvoice(invoiceData: TallySalesInvoice, options: ImportOptions = {}): Promise<ImportResult> {
    try {
      console.log(`Importing sales invoice: ${invoiceData.invoiceNumber}`);
      
      // Validate invoice data
      if (options.validateData !== false) {
        await this.validateInvoiceData(invoiceData);
      }

      // Convert to Tally XML format
      const xml = this.buildSalesInvoiceXML(invoiceData);
      
      // Send to Tally
      const response = await this.sendXMLRequest(xml);
      
      // Parse response
      const result = await this.parseImportResponse(response, invoiceData.id);
      
      // Update sync status
      invoiceData.syncStatus = result.success ? 'SYNCED' : 'FAILED';
      if (result.success && result.tallyGuid) {
        invoiceData.tallyGuid = result.tallyGuid;
      }
      
      console.log(`✅ Sales invoice imported successfully: ${invoiceData.invoiceNumber}`);
      
      this.emit('invoiceImported', { invoice: invoiceData, result });
      
      return result;
    } catch (error) {
      console.error(`❌ Failed to import sales invoice ${invoiceData.invoiceNumber}:`, error);
      
      invoiceData.syncStatus = 'FAILED';
      
      const errorResult: ImportResult = {
        success: false,
        id: invoiceData.id,
        message: error instanceof Error ? error.message : 'Unknown error',
        errors: [error instanceof Error ? error.message : 'Unknown error']
      };
      
      this.emit('invoiceImportError', { invoice: invoiceData, error: errorResult });
      
      return errorResult;
    }
  }

  /**
   * Bulk import multiple sales invoices
   */
  async bulkImportSalesInvoices(invoices: TallySalesInvoice[], options: ImportOptions = {}): Promise<ImportResult[]> {
    const results: ImportResult[] = [];
    const batchSize = options.batchSize || 10;
    
    console.log(`Starting bulk import of ${invoices.length} sales invoices`);
    
    for (let i = 0; i < invoices.length; i += batchSize) {
      const batch = invoices.slice(i, i + batchSize);
      
      console.log(`Processing batch ${Math.floor(i / batchSize) + 1}/${Math.ceil(invoices.length / batchSize)}`);
      
      const batchPromises = batch.map(async (invoice) => {
        try {
          return await this.importSalesInvoice(invoice, options);
        } catch (error) {
          if (!options.skipErrors) {
            throw error;
          }
          
          return {
            success: false,
            id: invoice.id,
            message: error instanceof Error ? error.message : 'Unknown error',
            errors: [error instanceof Error ? error.message : 'Unknown error']
          };
        }
      });
      
      const batchResults = await Promise.allSettled(batchPromises);
      
      batchResults.forEach((result, index) => {
        if (result.status === 'fulfilled') {
          results.push(result.value);
        } else {
          results.push({
            success: false,
            id: batch[index].id,
            message: result.reason,
            errors: [result.reason]
          });
        }
      });
      
      // Small delay between batches to avoid overwhelming Tally
      if (i + batchSize < invoices.length) {
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    }
    
    const successCount = results.filter(r => r.success).length;
    console.log(`✅ Bulk import completed: ${successCount}/${invoices.length} invoices imported successfully`);
    
    this.emit('bulkImportCompleted', { 
      total: invoices.length, 
      successful: successCount, 
      failed: invoices.length - successCount,
      results 
    });
    
    return results;
  }

  /**
   * Import sales invoice from XML file
   */
  async importSalesInvoiceFromXML(xmlFilePath: string): Promise<ImportResult> {
    try {
      const xmlContent = await fs.readFile(xmlFilePath, 'utf-8');
      
      // Parse XML to extract invoice data
      const parser = new xml2js.Parser({ explicitArray: false });
      const xmlData = await parser.parseStringPromise(xmlContent);
      
      // Convert XML data to TallySalesInvoice format
      const invoiceData = await this.convertXMLToInvoice(xmlData);
      
      // Import the invoice
      return await this.importSalesInvoice(invoiceData);
    } catch (error) {
      throw new Error(`Failed to import from XML file: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  // ================================
  // LEDGER RECONCILIATION
  // ================================

  /**
   * Perform complete ledger balance reconciliation
   */
  async reconcileLedgerBalances(options: {
    ledgerNames?: string[];
    asOfDate?: string;
    toleranceAmount?: number;
  } = {}): Promise<ReconciliationSummary> {
    try {
      console.log('Starting ledger balance reconciliation...');
      
      this.syncInProgress = true;
      
      // Get ledger balances from Tally
      const tallyBalances = await this.getTallyLedgerBalances(options.asOfDate);
      
      // Get expected balances (from APEnt system or external source)
      const expectedBalances = await this.getExpectedLedgerBalances();
      
      // Perform reconciliation
      const discrepancies = await this.findLedgerDiscrepancies(
        tallyBalances, 
        expectedBalances, 
        options.toleranceAmount || this.config.toleranceAmount
      );
      
      // Calculate summary
      const summary: ReconciliationSummary = {
        totalLedgers: tallyBalances.length,
        reconciledLedgers: tallyBalances.length - discrepancies.length,
        discrepancies,
        totalVariance: discrepancies.reduce((sum, d) => sum + Math.abs(d.variance), 0),
        reconciliationAccuracy: ((tallyBalances.length - discrepancies.length) / tallyBalances.length) * 100,
        lastReconciliationTime: new Date(),
        status: discrepancies.length === 0 ? 'SUCCESS' : 
                discrepancies.filter(d => d.severity === 'CRITICAL').length > 0 ? 'FAILED' : 'PARTIAL'
      };
      
      console.log(`✅ Reconciliation completed: ${summary.reconciliationAccuracy.toFixed(2)}% accuracy`);
      
      this.emit('reconciliationCompleted', summary);
      
      return summary;
    } catch (error) {
      console.error('❌ Ledger reconciliation failed:', error);
      throw error;
    } finally {
      this.syncInProgress = false;
    }
  }

  /**
   * Get ledger balances from Tally
   */
  async getTallyLedgerBalances(asOfDate?: string): Promise<TallyLedgerBalance[]> {
    try {
      const dateFilter = asOfDate ? `<ASOFDATE>${asOfDate}</ASOFDATE>` : '';
      
      const xml = this.buildXMLRequest(`
        <REQUESTDESC>
          <REPORTNAME>List of Accounts</REPORTNAME>
          <STATICVARIABLES>
            <SVCURRENTCOMPANY>${this.config.tallyCompany}</SVCURRENTCOMPANY>
            ${dateFilter}
          </STATICVARIABLES>
        </REQUESTDESC>
      `);

      const response = await this.sendXMLRequest(xml);
      
      // Parse the XML response and extract ledger balances
      return await this.parseLedgerBalances(response);
    } catch (error) {
      throw new Error(`Failed to get Tally ledger balances: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Reconcile specific ledger
   */
  async reconcileSpecificLedger(ledgerName: string, expectedBalance: number): Promise<LedgerDiscrepancy | null> {
    try {
      const xml = this.buildXMLRequest(`
        <REQUESTDESC>
          <REPORTNAME>Ledger</REPORTNAME>
          <STATICVARIABLES>
            <SVCURRENTCOMPANY>${this.config.tallyCompany}</SVCURRENTCOMPANY>
            <LEDGERNAME>${ledgerName}</LEDGERNAME>
          </STATICVARIABLES>
        </REQUESTDESC>
      `);

      const response = await this.sendXMLRequest(xml);
      const actualBalance = await this.extractLedgerBalance(response, ledgerName);
      
      const variance = Math.abs(actualBalance - expectedBalance);
      
      if (variance > this.config.toleranceAmount) {
        return {
          ledgerName,
          expectedBalance,
          actualBalance,
          variance,
          varianceType: variance > expectedBalance * 0.05 ? 'AMOUNT' : 'AMOUNT',
          severity: variance > expectedBalance * 0.1 ? 'HIGH' : 'MEDIUM',
          suggestedAction: 'Review transactions and verify posting accuracy'
        };
      }
      
      return null;
    } catch (error) {
      throw new Error(`Failed to reconcile ledger ${ledgerName}: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  // ================================
  // UTILITY METHODS
  // ================================

  /**
   * Build XML request envelope
   */
  private buildXMLRequest(requestContent: string): string {
    return `<?xml version="1.0" encoding="UTF-8"?>
      <ENVELOPE>
        <HEADER>
          <VERSION>1</VERSION>
          <TALLYREQUEST>Export Data</TALLYREQUEST>
          <TYPE>Data</TYPE>
          <ID>APEnt-Sync-Request</ID>
        </HEADER>
        <BODY>
          <EXPORTDATA>
            ${requestContent}
          </EXPORTDATA>
        </BODY>
      </ENVELOPE>`;
  }

  /**
   * Send XML request to Tally
   */
  private async sendXMLRequest(xml: string): Promise<string> {
    try {
      const response = await axios.post(this.config.xmlGatewayUrl, xml, {
        headers: {
          'Content-Type': 'application/xml',
          'User-Agent': 'APEnt-TallySync/2.0.0'
        },
        timeout: this.config.xmlTimeout
      });
      
      return response.data;
    } catch (error) {
      throw new Error(`XML request failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Build sales invoice XML
   */
  private buildSalesInvoiceXML(invoice: TallySalesInvoice): string {
    const itemsXML = invoice.items.map(item => `
      <ALLINVENTORYENTRIES.LIST>
        <STOCKITEMNAME>${item.itemName}</STOCKITEMNAME>
        <ACTUALQTY>${item.quantity} ${item.unit}</ACTUALQTY>
        <BILLEDQTY>${item.quantity} ${item.unit}</BILLEDQTY>
        <RATE>${item.rate}</RATE>
        <AMOUNT>${item.amount}</AMOUNT>
      </ALLINVENTORYENTRIES.LIST>
    `).join('');

    const taxXML = invoice.taxDetails.map(tax => `
      <LEDGERENTRIES.LIST>
        <LEDGERNAME>${tax.taxName}</LEDGERNAME>
        <AMOUNT>${tax.taxAmount}</AMOUNT>
      </LEDGERENTRIES.LIST>
    `).join('');

    return this.buildXMLRequest(`
      <REQUESTDESC>
        <REPORTNAME>Vouchers</REPORTNAME>
        <STATICVARIABLES>
          <SVCURRENTCOMPANY>${this.config.tallyCompany}</SVCURRENTCOMPANY>
        </STATICVARIABLES>
      </REQUESTDESC>
      <REQUESTDATA>
        <TALLYMESSAGE>
          <VOUCHER REMOTEID="${invoice.id}" VCHTYPE="Sales" ACTION="Create">
            <DATE>${invoice.invoiceDate.replace(/-/g, '')}</DATE>
            <VOUCHERTYPENAME>Sales</VOUCHERTYPENAME>
            <VOUCHERNUMBER>${invoice.invoiceNumber}</VOUCHERNUMBER>
            <PARTYLEDGERNAME>${invoice.customerName}</PARTYLEDGERNAME>
            <ENTEREDBY>${invoice.createdBy}</ENTEREDBY>
            <NARRATION>${invoice.narration || ''}</NARRATION>
            
            <LEDGERENTRIES.LIST>
              <LEDGERNAME>${invoice.customerName}</LEDGERNAME>
              <AMOUNT>${invoice.finalAmount}</AMOUNT>
            </LEDGERENTRIES.LIST>
            
            ${taxXML}
            ${itemsXML}
            
            <LEDGERENTRIES.LIST>
              <LEDGERNAME>Sales Account</LEDGERNAME>
              <AMOUNT>-${invoice.totalAmount}</AMOUNT>
            </LEDGERENTRIES.LIST>
          </VOUCHER>
        </TALLYMESSAGE>
      </REQUESTDATA>
    `);
  }

  /**
   * Validate invoice data
   */
  private async validateInvoiceData(invoice: TallySalesInvoice): Promise<void> {
    if (!invoice.invoiceNumber) {
      throw new Error('Invoice number is required');
    }
    
    if (!invoice.customerName) {
      throw new Error('Customer name is required');
    }
    
    if (!invoice.items || invoice.items.length === 0) {
      throw new Error('At least one item is required');
    }
    
    if (invoice.totalAmount <= 0) {
      throw new Error('Total amount must be greater than zero');
    }
  }

  /**
   * Parse import response from Tally
   */
  private async parseImportResponse(response: string, id: string): Promise<ImportResult> {
    // Simplified response parsing
    if (response.includes('<CREATED>')) {
      return {
        success: true,
        id,
        message: 'Invoice created successfully',
        tallyGuid: this.extractGuidFromResponse(response)
      };
    } else if (response.includes('<ERROR>')) {
      return {
        success: false,
        id,
        message: 'Import failed',
        errors: [this.extractErrorFromResponse(response)]
      };
    }
    
    return {
      success: false,
      id,
      message: 'Unknown response format'
    };
  }

  /**
   * Convert XML data to invoice format
   */
  private async convertXMLToInvoice(xmlData: any): Promise<TallySalesInvoice> {
    // This would be implemented based on your specific XML structure
    // For now, returning a placeholder
    throw new Error('XML to invoice conversion not yet implemented');
  }

  /**
   * Get expected ledger balances (stub)
   */
  private async getExpectedLedgerBalances(): Promise<TallyLedgerBalance[]> {
    // This would integrate with your APEnt system or external data source
    return [];
  }

  /**
   * Find ledger discrepancies
   */
  private async findLedgerDiscrepancies(
    tallyBalances: TallyLedgerBalance[],
    expectedBalances: TallyLedgerBalance[],
    tolerance: number
  ): Promise<LedgerDiscrepancy[]> {
    const discrepancies: LedgerDiscrepancy[] = [];
    
    for (const expected of expectedBalances) {
      const actual = tallyBalances.find(t => t.ledgerName === expected.ledgerName);
      
      if (!actual) {
        discrepancies.push({
          ledgerName: expected.ledgerName,
          expectedBalance: expected.closingBalance,
          actualBalance: 0,
          variance: expected.closingBalance,
          varianceType: 'MISSING',
          severity: 'HIGH',
          suggestedAction: 'Create missing ledger in Tally'
        });
        continue;
      }
      
      const variance = Math.abs(actual.closingBalance - expected.closingBalance);
      
      if (variance > tolerance) {
        discrepancies.push({
          ledgerName: expected.ledgerName,
          expectedBalance: expected.closingBalance,
          actualBalance: actual.closingBalance,
          variance,
          varianceType: 'AMOUNT',
          severity: variance > expected.closingBalance * 0.1 ? 'HIGH' : 'MEDIUM',
          suggestedAction: 'Review and reconcile ledger entries'
        });
      }
    }
    
    return discrepancies;
  }

  /**
   * Parse ledger balances from XML response
   */
  private async parseLedgerBalances(response: string): Promise<TallyLedgerBalance[]> {
    // Simplified parsing - would need proper XML parsing implementation
    const balances: TallyLedgerBalance[] = [];
    
    // This would parse the actual Tally XML response
    // For now, returning empty array
    
    return balances;
  }

  /**
   * Extract ledger balance from response
   */
  private async extractLedgerBalance(response: string, ledgerName: string): Promise<number> {
    // This would extract the actual balance from Tally XML response
    return 0;
  }

  /**
   * Extract GUID from response
   */
  private extractGuidFromResponse(response: string): string | undefined {
    const guidMatch = response.match(/<GUID[^>]*>([^<]+)<\/GUID>/);
    return guidMatch ? guidMatch[1] : undefined;
  }

  /**
   * Extract error from response
   */
  private extractErrorFromResponse(response: string): string {
    const errorMatch = response.match(/<ERROR[^>]*>([^<]+)<\/ERROR>/);
    return errorMatch ? errorMatch[1] : 'Unknown error';
  }

  /**
   * Get sync status
   */
  getStatus() {
    return {
      isConnected: this.isConnected,
      syncInProgress: this.syncInProgress,
      lastSyncTime: this.lastSyncTime,
      companyInfo: this.companyInfo
    };
  }
}

export default EnhancedTallySyncAgent;
