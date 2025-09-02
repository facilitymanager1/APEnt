import axios, { AxiosInstance, AxiosResponse } from 'axios';
import { 
  TallyConfig, 
  BaseVoucher, 
  SalesVoucher, 
  PurchaseVoucher, 
  PaymentVoucher,
  VoucherResponse 
} from '../types';

// Temporary logger implementation until @apent/common is available
const logger = {
  info: (message: string, meta?: any) => console.log(`[INFO] ${message}`, meta || ''),
  debug: (message: string, meta?: any) => console.log(`[DEBUG] ${message}`, meta || ''),
  warn: (message: string, meta?: any) => console.warn(`[WARN] ${message}`, meta || ''),
  error: (message: string, meta?: any) => console.error(`[ERROR] ${message}`, meta || '')
};

/**
 * Tally XML Service for pushing vouchers to Tally ERP via HTTP/XML
 * Handles voucher conversion, XML generation, and communication with Tally's XML gateway
 */
export class TallyXMLService {
  private httpClient: AxiosInstance;
  private config: TallyConfig;

  constructor(config: TallyConfig) {
    this.config = config;
    this.httpClient = axios.create({
      baseURL: config.xmlGatewayUrl,
      timeout: config.xmlTimeout,
      headers: {
        'Content-Type': 'application/xml',
        'User-Agent': 'APEnt-TallySync/1.0.0'
      }
    });
  }

  // ============================================================================
  // VOUCHER PUSH OPERATIONS
  // ============================================================================

  /**
   * Push a single sales voucher to Tally
   */
  async pushSalesVoucher(voucher: SalesVoucher): Promise<VoucherResponse> {
    logger.info('Pushing sales voucher to Tally', { voucherId: voucher.id });

    try {
      const xml = this.generateSalesVoucherXML(voucher);
      const response = await this.sendXMLRequest(xml);
      
      return this.parseVoucherResponse(response, voucher.id);
    } catch (error) {
      logger.error('Failed to push sales voucher', { 
        voucherId: voucher.id, 
        error: error instanceof Error ? error.message : String(error) 
      });
      throw error;
    }
  }

  /**
   * Push a single purchase voucher to Tally
   */
  async pushPurchaseVoucher(voucher: PurchaseVoucher): Promise<VoucherResponse> {
    logger.info('Pushing purchase voucher to Tally', { voucherId: voucher.id });

    try {
      const xml = this.generatePurchaseVoucherXML(voucher);
      const response = await this.sendXMLRequest(xml);
      
      return this.parseVoucherResponse(response, voucher.id);
    } catch (error) {
      logger.error('Failed to push purchase voucher', { 
        voucherId: voucher.id, 
        error: error instanceof Error ? error.message : String(error) 
      });
      throw error;
    }
  }

  /**
   * Push a single payment voucher to Tally
   */
  async pushPaymentVoucher(voucher: PaymentVoucher): Promise<VoucherResponse> {
    logger.info('Pushing payment voucher to Tally', { voucherId: voucher.id });

    try {
      const xml = this.generatePaymentVoucherXML(voucher);
      const response = await this.sendXMLRequest(xml);
      
      return this.parseVoucherResponse(response, voucher.id);
    } catch (error) {
      logger.error('Failed to push payment voucher', { 
        voucherId: voucher.id, 
        error: error instanceof Error ? error.message : String(error) 
      });
      throw error;
    }
  }

  /**
   * Push multiple vouchers in batch
   */
  async pushVouchersBatch(vouchers: BaseVoucher[]): Promise<Map<string, VoucherResponse | Error>> {
    logger.info('Pushing voucher batch to Tally', { count: vouchers.length });

    const results = new Map<string, VoucherResponse | Error>();
    const batchSize = this.config.batchSize;

    for (let i = 0; i < vouchers.length; i += batchSize) {
      const batch = vouchers.slice(i, i + batchSize);
      
      const batchPromises = batch.map(async (voucher) => {
        try {
          let result: VoucherResponse;
          
          switch (voucher.type) {
            case 'SALES':
              result = await this.pushSalesVoucher(voucher as SalesVoucher);
              break;
            case 'PURCHASE':
              result = await this.pushPurchaseVoucher(voucher as PurchaseVoucher);
              break;
            case 'PAYMENT':
              result = await this.pushPaymentVoucher(voucher as PaymentVoucher);
              break;
            default:
              throw new Error(`Unsupported voucher type: ${voucher.type}`);
          }
          
          results.set(voucher.id, result);
        } catch (error) {
          results.set(voucher.id, error as Error);
        }
      });

      await Promise.allSettled(batchPromises);
    }

    return results;
  }

  // ============================================================================
  // XML GENERATION
  // ============================================================================

  /**
   * Generate XML for sales voucher
   */
  private generateSalesVoucherXML(voucher: SalesVoucher): string {
    const itemsXML = voucher.items.map(item => `
      <ALLINVENTORYENTRIES.LIST>
        <STOCKITEMNAME>${this.escapeXML(item.name)}</STOCKITEMNAME>
        <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
        <ISLASTDEEMEDPOSITIVE>No</ISLASTDEEMEDPOSITIVE>
        <ISAUTONEGATE>No</ISAUTONEGATE>
        <ISCUSTOMSCLEARANCE>No</ISCUSTOMSCLEARANCE>
        <ISTRACKCOMPONENT>No</ISTRACKCOMPONENT>
        <ISTRACKPRODUCTION>No</ISTRACKPRODUCTION>
        <ISPRIMARYITEM>No</ISPRIMARYITEM>
        <ISSCRAP>No</ISSCRAP>
        <RATE>${item.rate.toFixed(2)}</RATE>
        <AMOUNT>-${item.amount.toFixed(2)}</AMOUNT>
        <ACTUALQTY>-${item.quantity}</ACTUALQTY>
        <BILLEDQTY>-${item.quantity}</BILLEDQTY>
      </ALLINVENTORYENTRIES.LIST>`).join('');

    const ledgerEntriesXML = `
      <ALLLEDGERENTRIES.LIST>
        <LEDGERNAME>${this.escapeXML(voucher.customer.name)}</LEDGERNAME>
        <GSTCLASS/>
        <ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE>
        <LEDGERFROMITEM>No</LEDGERFROMITEM>
        <REMOVEZEROENTRIES>No</REMOVEZEROENTRIES>
        <ISPARTYLEDGER>Yes</ISPARTYLEDGER>
        <ISLASTDEEMEDPOSITIVE>Yes</ISLASTDEEMEDPOSITIVE>
        <ISCAPVATTAXALTERED>No</ISCAPVATTAXALTERED>
        <ISCAPVATNOTCLAIMED>No</ISCAPVATNOTCLAIMED>
        <AMOUNT>${voucher.amount.toFixed(2)}</AMOUNT>
      </ALLLEDGERENTRIES.LIST>`;

    return `<?xml version="1.0" encoding="UTF-8"?>
<ENVELOPE>
  <HEADER>
    <TALLYREQUEST>Import Data</TALLYREQUEST>
  </HEADER>
  <BODY>
    <IMPORTDATA>
      <REQUESTDESC>
        <REPORTNAME>Vouchers</REPORTNAME>
        <STATICVARIABLES>
          <SVCURRENTCOMPANY>${this.escapeXML(this.config.tallyCompany)}</SVCURRENTCOMPANY>
        </STATICVARIABLES>
      </REQUESTDESC>
      <REQUESTDATA>
        <TALLYMESSAGE xmlns:UDF="TallyUDF">
          <VOUCHER REMOTEID="${voucher.id}" VCHTYPE="Sales" ACTION="Create">
            <DATE>${this.formatDate(voucher.date)}</DATE>
            <VOUCHERTYPENAME>Sales</VOUCHERTYPENAME>
            <VOUCHERNUMBER>${voucher.voucherNumber || ''}</VOUCHERNUMBER>
            <PARTYLEDGERNAME>${this.escapeXML(voucher.customer.name)}</PARTYLEDGERNAME>
            <CSTFORMISSUETYPE/>
            <CSTFORMRECVTYPE/>
            <FBTPAYMENTTYPE>Default</FBTPAYMENTTYPE>
            <PERSISTEDVIEW>Accounting Voucher View</PERSISTEDVIEW>
            <VCHGSTCLASS/>
            <ENTEREDBY>${voucher.enteredBy || 'APEnt'}</ENTEREDBY>
            <DIFFACTUALQTY>No</DIFFACTUALQTY>
            <ISMSTFROMSYNC>No</ISMSTFROMSYNC>
            <ASORIGINAL>No</ASORIGINAL>
            <AUDITED>No</AUDITED>
            <FORJOBCOSTING>No</FORJOBCOSTING>
            <ISOPTIONAL>No</ISOPTIONAL>
            <EFFECTIVEDATE>${this.formatDate(voucher.date)}</EFFECTIVEDATE>
            <USEFOREXCISE>No</USEFOREXCISE>
            <ISFORJOBWORKIN>No</ISFORJOBWORKIN>
            <ALLOWCONSUMPTION>No</ALLOWCONSUMPTION>
            <USEFORINTEREST>No</USEFORINTEREST>
            <USEFORGAINLOSS>No</USEFORGAINLOSS>
            <USEFORGODOWNTRANSFER>No</USEFORGODOWNTRANSFER>
            <USEFORCOMPOUND>No</USEFORCOMPOUND>
            <USEFORSERVICETAX>No</USEFORSERVICETAX>
            <ISEXCISEVOUCHER>No</ISEXCISEVOUCHER>
            <EXCISETAXOVERRIDE>No</EXCISETAXOVERRIDE>
            <USEFORTAXUNITTRANSFER>No</USEFORTAXUNITTRANSFER>
            <IGNOREPOSVALIDATION>No</IGNOREPOSVALIDATION>
            <EXCISEOPENING>No</EXCISEOPENING>
            <USEFORFINALPRODUCTION>No</USEFORFINALPRODUCTION>
            <ISTDSOVERRIDDEN>No</ISTDSOVERRIDDEN>
            <ISTCSOVERRIDDEN>No</ISTCSOVERRIDDEN>
            <ISTDSTCSCASHVCH>No</ISTDSTCSCASHVCH>
            <INCLUDEADVPYMTVCH>No</INCLUDEADVPYMTVCH>
            <ISSUBWORKSCONTRACT>No</ISSUBWORKSCONTRACT>
            <ISVATOVERRIDDEN>No</ISVATOVERRIDDEN>
            <IGNOREORIGVCHDATE>No</IGNOREORIGVCHDATE>
            <ISVATPAIDATCUSTOMS>No</ISVATPAIDATCUSTOMS>
            <ISDECLAREDTOCUSTOMS>No</ISDECLAREDTOCUSTOMS>
            <ISSERVICETAXOVERRIDDEN>No</ISSERVICETAXOVERRIDDEN>
            <ISISDVOUCHER>No</ISISDVOUCHER>
            <ISEXCISEOVERRIDDEN>No</ISEXCISEOVERRIDDEN>
            <ISEXCISESUPPLYVCH>No</ISEXCISESUPPLYVCH>
            <ISGSTOVERRIDDEN>No</ISGSTOVERRIDDEN>
            <GSTNOTEXPORTED>No</GSTNOTEXPORTED>
            <IGNOREGSTINVALIDATION>No</IGNOREGSTINVALIDATION>
            <ISGSTREFUND>No</ISGSTREFUND>
            <OVRDNEWAYBILLAPPLICABILITY>No</OVRDNEWAYBILLAPPLICABILITY>
            <ISGSTSECSEVENAPPLICABLE>No</ISGSTSECSEVENAPPLICABLE>
            <IGNOREEINVVALIDATION>No</IGNOREEINVVALIDATION>
            <CMPGSTREGISTRATIONTYPE>Regular</CMPGSTREGISTRATIONTYPE>
            <PARTYGSTREGISTRATIONTYPE>Regular</PARTYGSTREGISTRATIONTYPE>
            <IRNJSONEXPORTED>No</IRNJSONEXPORTED>
            <IRNCANCELLED>No</IRNCANCELLED>
            <IGNOREGSTCONFLICTINMIG>No</IGNOREGSTCONFLICTINMIG>
            <ISOPBALTRANSACTION>No</ISOPBALTRANSACTION>
            <IGNOREGSTFORMATVALIDATION>No</IGNOREGSTFORMATVALIDATION>
            <ISELIGIBLEFORITC>Yes</ISELIGIBLEFORITC>
            <UPDATESTKPRCFOROLDVCH>No</UPDATESTKPRCFOROLDVCH>
            <ISVATPRINCIPALACCOUNT>No</ISVATPRINCIPALACCOUNT>
            <VARCURRRATE>1</VARCURRRATE>
            <ALTERID>1</ALTERID>
            <MASTERID>1</MASTERID>
            <VOUCHERKEY>1</VOUCHERKEY>
            ${ledgerEntriesXML}
            ${itemsXML}
          </VOUCHER>
        </TALLYMESSAGE>
      </REQUESTDATA>
    </IMPORTDATA>
  </BODY>
</ENVELOPE>`;
  }

  /**
   * Generate XML for purchase voucher
   */
  private generatePurchaseVoucherXML(voucher: PurchaseVoucher): string {
    const itemsXML = voucher.items.map(item => `
      <ALLINVENTORYENTRIES.LIST>
        <STOCKITEMNAME>${this.escapeXML(item.name)}</STOCKITEMNAME>
        <ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE>
        <ISLASTDEEMEDPOSITIVE>Yes</ISLASTDEEMEDPOSITIVE>
        <ISAUTONEGATE>No</ISAUTONEGATE>
        <RATE>${item.rate.toFixed(2)}</RATE>
        <AMOUNT>${item.amount.toFixed(2)}</AMOUNT>
        <ACTUALQTY>${item.quantity}</ACTUALQTY>
        <BILLEDQTY>${item.quantity}</BILLEDQTY>
      </ALLINVENTORYENTRIES.LIST>`).join('');

    const ledgerEntriesXML = `
      <ALLLEDGERENTRIES.LIST>
        <LEDGERNAME>${this.escapeXML(voucher.vendor.name)}</LEDGERNAME>
        <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
        <LEDGERFROMITEM>No</LEDGERFROMITEM>
        <ISPARTYLEDGER>Yes</ISPARTYLEDGER>
        <ISLASTDEEMEDPOSITIVE>No</ISLASTDEEMEDPOSITIVE>
        <AMOUNT>-${voucher.amount.toFixed(2)}</AMOUNT>
      </ALLLEDGERENTRIES.LIST>`;

    return `<?xml version="1.0" encoding="UTF-8"?>
<ENVELOPE>
  <HEADER>
    <TALLYREQUEST>Import Data</TALLYREQUEST>
  </HEADER>
  <BODY>
    <IMPORTDATA>
      <REQUESTDESC>
        <REPORTNAME>Vouchers</REPORTNAME>
        <STATICVARIABLES>
          <SVCURRENTCOMPANY>${this.escapeXML(this.config.tallyCompany)}</SVCURRENTCOMPANY>
        </STATICVARIABLES>
      </REQUESTDESC>
      <REQUESTDATA>
        <TALLYMESSAGE xmlns:UDF="TallyUDF">
          <VOUCHER REMOTEID="${voucher.id}" VCHTYPE="Purchase" ACTION="Create">
            <DATE>${this.formatDate(voucher.date)}</DATE>
            <VOUCHERTYPENAME>Purchase</VOUCHERTYPENAME>
            <VOUCHERNUMBER>${voucher.voucherNumber || ''}</VOUCHERNUMBER>
            <PARTYLEDGERNAME>${this.escapeXML(voucher.vendor.name)}</PARTYLEDGERNAME>
            <ENTEREDBY>${voucher.enteredBy || 'APEnt'}</ENTEREDBY>
            <EFFECTIVEDATE>${this.formatDate(voucher.date)}</EFFECTIVEDATE>
            <VARCURRRATE>1</VARCURRRATE>
            <ALTERID>1</ALTERID>
            <MASTERID>1</MASTERID>
            <VOUCHERKEY>1</VOUCHERKEY>
            ${ledgerEntriesXML}
            ${itemsXML}
          </VOUCHER>
        </TALLYMESSAGE>
      </REQUESTDATA>
    </IMPORTDATA>
  </BODY>
</ENVELOPE>`;
  }

  /**
   * Generate XML for payment voucher
   */
  private generatePaymentVoucherXML(voucher: PaymentVoucher): string {
    return `<?xml version="1.0" encoding="UTF-8"?>
<ENVELOPE>
  <HEADER>
    <TALLYREQUEST>Import Data</TALLYREQUEST>
  </HEADER>
  <BODY>
    <IMPORTDATA>
      <REQUESTDESC>
        <REPORTNAME>Vouchers</REPORTNAME>
        <STATICVARIABLES>
          <SVCURRENTCOMPANY>${this.escapeXML(this.config.tallyCompany)}</SVCURRENTCOMPANY>
        </STATICVARIABLES>
      </REQUESTDESC>
      <REQUESTDATA>
        <TALLYMESSAGE xmlns:UDF="TallyUDF">
          <VOUCHER REMOTEID="${voucher.id}" VCHTYPE="Payment" ACTION="Create">
            <DATE>${this.formatDate(voucher.date)}</DATE>
            <VOUCHERTYPENAME>Payment</VOUCHERTYPENAME>
            <VOUCHERNUMBER>${voucher.voucherNumber || ''}</VOUCHERNUMBER>
            <ENTEREDBY>${voucher.enteredBy || 'APEnt'}</ENTEREDBY>
            <EFFECTIVEDATE>${this.formatDate(voucher.date)}</EFFECTIVEDATE>
            <NARRATION>${this.escapeXML(voucher.narration || '')}</NARRATION>
            <VARCURRRATE>1</VARCURRRATE>
            <ALTERID>1</ALTERID>
            <MASTERID>1</MASTERID>
            <VOUCHERKEY>1</VOUCHERKEY>
            <ALLLEDGERENTRIES.LIST>
              <LEDGERNAME>${this.escapeXML(voucher.paymentMode)}</LEDGERNAME>
              <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
              <LEDGERFROMITEM>No</LEDGERFROMITEM>
              <ISPARTYLEDGER>No</ISPARTYLEDGER>
              <ISLASTDEEMEDPOSITIVE>No</ISLASTDEEMEDPOSITIVE>
              <AMOUNT>-${voucher.amount.toFixed(2)}</AMOUNT>
            </ALLLEDGERENTRIES.LIST>
            <ALLLEDGERENTRIES.LIST>
              <LEDGERNAME>${this.escapeXML(voucher.party.name)}</LEDGERNAME>
              <ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE>
              <LEDGERFROMITEM>No</LEDGERFROMITEM>
              <ISPARTYLEDGER>Yes</ISPARTYLEDGER>
              <ISLASTDEEMEDPOSITIVE>Yes</ISLASTDEEMEDPOSITIVE>
              <AMOUNT>${voucher.amount.toFixed(2)}</AMOUNT>
            </ALLLEDGERENTRIES.LIST>
          </VOUCHER>
        </TALLYMESSAGE>
      </REQUESTDATA>
    </IMPORTDATA>
  </BODY>
</ENVELOPE>`;
  }

  // ============================================================================
  // HTTP COMMUNICATION
  // ============================================================================

  /**
   * Send XML request to Tally server
   */
  private async sendXMLRequest(xml: string): Promise<AxiosResponse<string>> {
    let lastError: Error | null = null;

    for (let attempt = 1; attempt <= this.config.xmlRetryAttempts; attempt++) {
      try {
        logger.debug(`Sending XML request to Tally (attempt ${attempt})`);
        
        const response = await this.httpClient.post('/', xml, {
          headers: {
            'Content-Type': 'application/xml',
            'Content-Length': Buffer.byteLength(xml, 'utf8').toString()
          }
        });

        logger.debug('Received response from Tally', { 
          status: response.status,
          contentLength: response.data?.length 
        });

        return response;

      } catch (error) {
        lastError = error as Error;
        logger.warn(`XML request attempt ${attempt} failed`, { 
          error: lastError.message,
          willRetry: attempt < this.config.xmlRetryAttempts
        });

        if (attempt < this.config.xmlRetryAttempts) {
          const delay = Math.pow(2, attempt - 1) * 1000; // Exponential backoff
          await new Promise(resolve => setTimeout(resolve, delay));
        }
      }
    }

    throw lastError || new Error('All XML request attempts failed');
  }

  /**
   * Parse voucher response from Tally
   */
  private parseVoucherResponse(response: AxiosResponse<string>, voucherId: string): VoucherResponse {
    try {
      const responseData = response.data;
      
      // Simple XML parsing for Tally response
      // In production, consider using a proper XML parser
      const isSuccess = !responseData.includes('<ERROR>') && 
                       !responseData.includes('LINEERROR') &&
                       response.status === 200;

      if (isSuccess) {
        return {
          success: true,
          voucherId,
          tallyVoucherNumber: this.extractVoucherNumber(responseData),
          message: 'Voucher created successfully'
        };
      } else {
        const errorMessage = this.extractErrorMessage(responseData);
        return {
          success: false,
          voucherId,
          message: errorMessage || 'Unknown error occurred'
        };
      }

    } catch (error) {
      logger.error('Failed to parse Tally response', { 
        voucherId,
        error: error instanceof Error ? error.message : String(error)
      });

      return {
        success: false,
        voucherId,
        message: 'Failed to parse Tally response'
      };
    }
  }

  // ============================================================================
  // UTILITY METHODS
  // ============================================================================

  /**
   * Extract voucher number from Tally response
   */
  private extractVoucherNumber(xmlResponse: string): string | undefined {
    const match = xmlResponse.match(/<VOUCHERNUMBER[^>]*>([^<]+)<\/VOUCHERNUMBER>/);
    return match ? match[1].trim() : undefined;
  }

  /**
   * Extract error message from Tally response
   */
  private extractErrorMessage(xmlResponse: string): string | undefined {
    // Try to extract error from various Tally error formats
    let match = xmlResponse.match(/<ERROR[^>]*>([^<]+)<\/ERROR>/);
    if (match) return match[1].trim();

    match = xmlResponse.match(/<LINEERROR[^>]*>([^<]+)<\/LINEERROR>/);
    if (match) return match[1].trim();

    match = xmlResponse.match(/<MESSAGE[^>]*>([^<]+)<\/MESSAGE>/);
    if (match) return match[1].trim();

    return undefined;
  }

  /**
   * Escape XML special characters
   */
  private escapeXML(text: string): string {
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /**
   * Format date for Tally XML (YYYYMMDD format)
   */
  private formatDate(date: string | Date): string {
    const d = typeof date === 'string' ? new Date(date) : date;
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}${month}${day}`;
  }

  // ============================================================================
  // HEALTH CHECK
  // ============================================================================

  /**
   * Check if Tally server is reachable and responsive
   */
  async checkTallyHealth(): Promise<boolean> {
    try {
      logger.debug('Performing Tally health check');

      const healthCheckXML = `<?xml version="1.0" encoding="UTF-8"?>
<ENVELOPE>
  <HEADER>
    <TALLYREQUEST>Export Data</TALLYREQUEST>
  </HEADER>
  <BODY>
    <EXPORTDATA>
      <REQUESTDESC>
        <REPORTNAME>Company</REPORTNAME>
        <STATICVARIABLES>
          <SVCURRENTCOMPANY>${this.escapeXML(this.config.tallyCompany)}</SVCURRENTCOMPANY>
        </STATICVARIABLES>
      </REQUESTDESC>
    </EXPORTDATA>
  </BODY>
</ENVELOPE>`;

      const response = await this.httpClient.post('/', healthCheckXML, {
        timeout: 5000 // Short timeout for health check
      });

      const isHealthy = response.status === 200 && 
                       !response.data.includes('<ERROR>');

      logger.debug('Tally health check completed', { 
        healthy: isHealthy,
        status: response.status 
      });

      return isHealthy;

    } catch (error) {
      logger.warn('Tally health check failed', { 
        error: error instanceof Error ? error.message : String(error) 
      });
      return false;
    }
  }
}
