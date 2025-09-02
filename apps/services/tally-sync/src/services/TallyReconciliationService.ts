import { v4 as uuidv4 } from 'uuid';
import {
  TallyConfig,
  LedgerSnapshot,
  LedgerEntry,
  BaseVoucher,
  ReconciliationResult,
  ReconciliationMismatch,
  ReconciliationSummary,
  MismatchType,
  MismatchSeverity,
  MismatchStatus
} from '../types';

// Temporary logger implementation until @apent/common is available
const logger = {
  info: (message: string, meta?: any) => console.log(`[INFO] ${message}`, meta || ''),
  debug: (message: string, meta?: any) => console.log(`[DEBUG] ${message}`, meta || ''),
  warn: (message: string, meta?: any) => console.warn(`[WARN] ${message}`, meta || ''),
  error: (message: string, meta?: any) => console.error(`[ERROR] ${message}`, meta || '')
};

/**
 * Service for reconciling data between APEnt and Tally ERP
 * Detects mismatches, generates reports, and suggests corrective actions
 */
export class TallyReconciliationService {
  constructor(private config: TallyConfig) {}

  // ============================================================================
  // MAIN RECONCILIATION METHODS
  // ============================================================================

  /**
   * Perform comprehensive reconciliation between APEnt and Tally data
   */
  async performReconciliation(
    apentVouchers: BaseVoucher[],
    tallyLedgerSnapshot: LedgerSnapshot
  ): Promise<ReconciliationResult> {
    logger.info('Starting reconciliation process', {
      apentVouchers: apentVouchers.length,
      tallyLedgers: tallyLedgerSnapshot.ledgers.length
    });

    const reconciliationId = uuidv4();
    const mismatches: ReconciliationMismatch[] = [];

    try {
      // 1. Voucher-level reconciliation
      const voucherMismatches = await this.reconcileVouchers(apentVouchers, tallyLedgerSnapshot);
      mismatches.push(...voucherMismatches);

      // 2. Ledger balance reconciliation
      const ledgerMismatches = await this.reconcileLedgerBalances(apentVouchers, tallyLedgerSnapshot);
      mismatches.push(...ledgerMismatches);

      // 3. Amount total reconciliation
      const amountMismatches = await this.reconcileAmountTotals(apentVouchers, tallyLedgerSnapshot);
      mismatches.push(...amountMismatches);

      // 4. Date consistency checks
      const dateMismatches = await this.reconcileDateConsistency(apentVouchers);
      mismatches.push(...dateMismatches);

      // 5. Auto-resolve minor mismatches
      const autoResolvedCount = await this.autoResolveMismatches(mismatches);

      // Generate summary
      const summary = this.generateReconciliationSummary(
        apentVouchers.length + tallyLedgerSnapshot.ledgers.length,
        mismatches
      );

      const result: ReconciliationResult = {
        id: reconciliationId,
        reconciliationDate: new Date(),
        mismatches,
        summary,
        autoResolvedCount,
        manualReviewCount: mismatches.filter(m => m.status === 'UNDER_REVIEW').length
      };

      logger.info('Reconciliation completed', {
        reconciliationId,
        totalMismatches: mismatches.length,
        autoResolved: autoResolvedCount,
        accuracy: summary.percentageAccuracy
      });

      return result;
    } catch (error) {
      logger.error('Reconciliation failed', {
        reconciliationId,
        error: error instanceof Error ? error.message : String(error)
      });
      throw error;
    }
  }

  /**
   * Reconcile voucher data between systems
   */
  async reconcileVouchers(
    apentVouchers: BaseVoucher[],
    tallySnapshot: LedgerSnapshot
  ): Promise<ReconciliationMismatch[]> {
    logger.debug('Reconciling voucher data');

    const mismatches: ReconciliationMismatch[] = [];
    const tallyVoucherMap = this.buildTallyVoucherMap(tallySnapshot);

    for (const apentVoucher of apentVouchers) {
      const tallyEquivalent = this.findMatchingTallyVoucher(apentVoucher, tallyVoucherMap);

      if (!tallyEquivalent) {
        // Missing voucher in Tally
        mismatches.push(this.createMismatch({
          type: 'MISSING_VOUCHER',
          severity: 'HIGH',
          description: `Voucher ${apentVoucher.voucherNumber} exists in APEnt but not in Tally`,
          apentValue: apentVoucher,
          tallyValue: null,
          difference: apentVoucher.amount,
          suggestedAction: 'Push voucher to Tally or verify sync status'
        }));
        continue;
      }

      // Amount mismatch check
      if (Math.abs(apentVoucher.amount - tallyEquivalent.amount) > this.config.toleranceAmount) {
        mismatches.push(this.createMismatch({
          type: 'AMOUNT_DIFFERENCE',
          severity: this.categorizeAmountMismatch(Math.abs(apentVoucher.amount - tallyEquivalent.amount)),
          description: `Amount mismatch for voucher ${apentVoucher.voucherNumber}`,
          apentValue: apentVoucher.amount,
          tallyValue: tallyEquivalent.amount,
          difference: Math.abs(apentVoucher.amount - tallyEquivalent.amount),
          suggestedAction: 'Review voucher details and resync if necessary'
        }));
      }

      // Date mismatch check
      if (apentVoucher.date !== tallyEquivalent.date) {
        mismatches.push(this.createMismatch({
          type: 'DATE_MISMATCH',
          severity: 'MEDIUM',
          description: `Date mismatch for voucher ${apentVoucher.voucherNumber}`,
          apentValue: apentVoucher.date,
          tallyValue: tallyEquivalent.date,
          difference: 0,
          suggestedAction: 'Verify and correct voucher date'
        }));
      }
    }

    // Check for extra vouchers in Tally
    const extraTallyVouchers = this.findExtraTallyVouchers(apentVouchers, tallyVoucherMap);
    for (const extraVoucher of extraTallyVouchers) {
      mismatches.push(this.createMismatch({
        type: 'EXTRA_VOUCHER',
        severity: 'MEDIUM',
        description: `Voucher ${extraVoucher.voucherNumber} exists in Tally but not in APEnt`,
        apentValue: null,
        tallyValue: extraVoucher,
        difference: extraVoucher.amount,
        suggestedAction: 'Import voucher to APEnt or verify if it should be excluded'
      }));
    }

    return mismatches;
  }

  /**
   * Reconcile ledger balances between systems
   */
  async reconcileLedgerBalances(
    apentVouchers: BaseVoucher[],
    tallySnapshot: LedgerSnapshot
  ): Promise<ReconciliationMismatch[]> {
    logger.debug('Reconciling ledger balances');

    const mismatches: ReconciliationMismatch[] = [];
    const apentLedgerBalances = this.calculateAPEntLedgerBalances(apentVouchers);

    for (const tallyLedger of tallySnapshot.ledgers) {
      const apentBalance = apentLedgerBalances.get(tallyLedger.ledgerName) || 0;
      const difference = Math.abs(apentBalance - tallyLedger.closingBalance);

      if (difference > this.config.toleranceAmount) {
        mismatches.push(this.createMismatch({
          type: 'LEDGER_BALANCE',
          severity: this.categorizeAmountMismatch(difference),
          description: `Ledger balance mismatch for ${tallyLedger.ledgerName}`,
          apentValue: apentBalance,
          tallyValue: tallyLedger.closingBalance,
          difference,
          suggestedAction: 'Review all transactions affecting this ledger and resync'
        }));
      }
    }

    return mismatches;
  }

  /**
   * Reconcile total amounts between systems
   */
  async reconcileAmountTotals(
    apentVouchers: BaseVoucher[],
    tallySnapshot: LedgerSnapshot
  ): Promise<ReconciliationMismatch[]> {
    logger.debug('Reconciling amount totals');

    const mismatches: ReconciliationMismatch[] = [];
    
    const apentTotalAmount = apentVouchers.reduce((sum, v) => sum + v.amount, 0);
    const tallyTotalDebits = tallySnapshot.totals.totalDebits;
    const tallyTotalCredits = tallySnapshot.totals.totalCredits;

    // Compare APEnt total with Tally debit total
    const debitDifference = Math.abs(apentTotalAmount - tallyTotalDebits);
    if (debitDifference > this.config.toleranceAmount) {
      mismatches.push(this.createMismatch({
        type: 'AMOUNT_DIFFERENCE',
        severity: this.categorizeAmountMismatch(debitDifference),
        description: 'Total amount mismatch between APEnt and Tally debits',
        apentValue: apentTotalAmount,
        tallyValue: tallyTotalDebits,
        difference: debitDifference,
        suggestedAction: 'Review all voucher amounts and ensure complete synchronization'
      }));
    }

    // Check if debits and credits balance in Tally
    const tallyBalanceDifference = Math.abs(tallyTotalDebits - tallyTotalCredits);
    if (tallyBalanceDifference > this.config.toleranceAmount) {
      mismatches.push(this.createMismatch({
        type: 'LEDGER_BALANCE',
        severity: 'HIGH',
        description: 'Tally books are not balanced (debits ≠ credits)',
        apentValue: tallyTotalDebits,
        tallyValue: tallyTotalCredits,
        difference: tallyBalanceDifference,
        suggestedAction: 'Review Tally data integrity and correct imbalanced entries'
      }));
    }

    return mismatches;
  }

  /**
   * Check date consistency within voucher data
   */
  async reconcileDateConsistency(apentVouchers: BaseVoucher[]): Promise<ReconciliationMismatch[]> {
    logger.debug('Checking date consistency');

    const mismatches: ReconciliationMismatch[] = [];
    const currentDate = new Date();

    for (const voucher of apentVouchers) {
      const voucherDate = new Date(voucher.date);

      // Check for future dates
      if (voucherDate > currentDate) {
        mismatches.push(this.createMismatch({
          type: 'DATE_MISMATCH',
          severity: 'MEDIUM',
          description: `Voucher ${voucher.voucherNumber} has future date`,
          apentValue: voucher.date,
          tallyValue: currentDate.toISOString().split('T')[0],
          difference: 0,
          suggestedAction: 'Verify voucher date and correct if necessary'
        }));
      }

      // Check for very old dates (more than 2 years)
      const twoYearsAgo = new Date();
      twoYearsAgo.setFullYear(currentDate.getFullYear() - 2);
      
      if (voucherDate < twoYearsAgo) {
        mismatches.push(this.createMismatch({
          type: 'DATE_MISMATCH',
          severity: 'LOW',
          description: `Voucher ${voucher.voucherNumber} has very old date`,
          apentValue: voucher.date,
          tallyValue: 'Current date range',
          difference: 0,
          suggestedAction: 'Verify if old voucher is still relevant for current sync'
        }));
      }
    }

    return mismatches;
  }

  // ============================================================================
  // AUTO-RESOLUTION METHODS
  // ============================================================================

  /**
   * Automatically resolve minor mismatches within tolerance
   */
  async autoResolveMismatches(mismatches: ReconciliationMismatch[]): Promise<number> {
    logger.debug('Auto-resolving minor mismatches');

    let resolvedCount = 0;

    for (const mismatch of mismatches) {
      if (this.canAutoResolve(mismatch)) {
        mismatch.status = 'RESOLVED';
        mismatch.resolvedBy = 'AUTO_SYSTEM';
        mismatch.resolvedAt = new Date();
        mismatch.resolution = this.generateAutoResolution(mismatch);
        resolvedCount++;
      }
    }

    logger.info('Auto-resolved mismatches', { count: resolvedCount });
    return resolvedCount;
  }

  private canAutoResolve(mismatch: ReconciliationMismatch): boolean {
    // Auto-resolve criteria
    return (
      mismatch.severity === 'LOW' ||
      (mismatch.type === 'AMOUNT_DIFFERENCE' && mismatch.difference < this.config.toleranceAmount / 2) ||
      (mismatch.type === 'DATE_MISMATCH' && mismatch.severity !== 'CRITICAL')
    );
  }

  private generateAutoResolution(mismatch: ReconciliationMismatch): string {
    switch (mismatch.type) {
      case 'AMOUNT_DIFFERENCE':
        return `Minor amount difference (${mismatch.difference}) within acceptable tolerance`;
      case 'DATE_MISMATCH':
        return 'Historical date difference accepted for old records';
      default:
        return 'Automatically resolved based on system rules';
    }
  }

  // ============================================================================
  // HELPER METHODS
  // ============================================================================

  private buildTallyVoucherMap(snapshot: LedgerSnapshot): Map<string, any> {
    const voucherMap = new Map();
    
    // Extract voucher-like data from ledger transactions
    // This is a simplified mapping for the mock implementation
    snapshot.ledgers.forEach(ledger => {
      if (ledger.debitTotal > 0 || ledger.creditTotal > 0) {
        voucherMap.set(ledger.ledgerName, {
          voucherNumber: `TALLY_${ledger.ledgerCode}`,
          amount: Math.max(ledger.debitTotal, ledger.creditTotal),
          date: ledger.lastModified.toISOString().split('T')[0],
          ledgerName: ledger.ledgerName
        });
      }
    });

    return voucherMap;
  }

  private findMatchingTallyVoucher(apentVoucher: BaseVoucher, tallyMap: Map<string, any>): any | null {
    // Simple matching by voucher number or amount
    for (const [key, tallyVoucher] of tallyMap.entries()) {
      if (
        tallyVoucher.voucherNumber === apentVoucher.voucherNumber ||
        Math.abs(tallyVoucher.amount - apentVoucher.amount) < this.config.toleranceAmount
      ) {
        return tallyVoucher;
      }
    }
    return null;
  }

  private findExtraTallyVouchers(apentVouchers: BaseVoucher[], tallyMap: Map<string, any>): any[] {
    const matchedTallyVouchers = new Set();
    
    // Mark matched vouchers
    apentVouchers.forEach(apentVoucher => {
      const match = this.findMatchingTallyVoucher(apentVoucher, tallyMap);
      if (match) {
        matchedTallyVouchers.add(match.voucherNumber);
      }
    });

    // Return unmatched Tally vouchers
    return Array.from(tallyMap.values()).filter(
      tallyVoucher => !matchedTallyVouchers.has(tallyVoucher.voucherNumber)
    );
  }

  private calculateAPEntLedgerBalances(vouchers: BaseVoucher[]): Map<string, number> {
    const balances = new Map<string, number>();

    vouchers.forEach(voucher => {
      // Simplified ledger calculation
      const ledgerName = this.inferLedgerName(voucher);
      const currentBalance = balances.get(ledgerName) || 0;
      
      if (voucher.voucherType === 'SALES' || voucher.voucherType === 'RECEIPT') {
        balances.set(ledgerName, currentBalance + voucher.amount);
      } else {
        balances.set(ledgerName, currentBalance - voucher.amount);
      }
    });

    return balances;
  }

  private inferLedgerName(voucher: BaseVoucher): string {
    // Simplified ledger name inference
    switch (voucher.voucherType) {
      case 'SALES':
        return 'Sales Account';
      case 'PURCHASE':
        return 'Purchase Account';
      case 'PAYMENT':
      case 'RECEIPT':
        return 'Cash Account';
      default:
        return 'General Ledger';
    }
  }

  private categorizeAmountMismatch(difference: number): MismatchSeverity {
    if (difference > 10000) return 'CRITICAL';
    if (difference > 1000) return 'HIGH';
    if (difference > 100) return 'MEDIUM';
    return 'LOW';
  }

  private createMismatch(params: {
    type: MismatchType;
    severity: MismatchSeverity;
    description: string;
    apentValue: any;
    tallyValue: any;
    difference: number;
    suggestedAction: string;
  }): ReconciliationMismatch {
    return {
      id: uuidv4(),
      type: params.type,
      severity: params.severity,
      description: params.description,
      apentValue: params.apentValue,
      tallyValue: params.tallyValue,
      difference: params.difference,
      suggestedAction: params.suggestedAction,
      status: 'IDENTIFIED'
    };
  }

  private generateReconciliationSummary(
    totalRecords: number,
    mismatches: ReconciliationMismatch[]
  ): ReconciliationSummary {
    const totalMismatches = mismatches.length;
    const amountDifference = mismatches.reduce((sum, m) => sum + m.difference, 0);
    const accuracy = totalRecords > 0 ? ((totalRecords - totalMismatches) / totalRecords) * 100 : 100;

    return {
      totalRecordsChecked: totalRecords,
      totalMismatches,
      amountDifference,
      percentageAccuracy: Math.round(accuracy * 100) / 100,
      lastReconciliation: new Date()
    };
  }

  // ============================================================================
  // REPORTING METHODS
  // ============================================================================

  /**
   * Generate detailed reconciliation report
   */
  generateReconciliationReport(result: ReconciliationResult): string {
    const report = `
# Tally Reconciliation Report

**Report ID:** ${result.id}
**Date:** ${result.reconciliationDate.toISOString()}

## Summary
- **Total Records Checked:** ${result.summary.totalRecordsChecked}
- **Total Mismatches Found:** ${result.summary.totalMismatches}
- **Auto-Resolved:** ${result.autoResolvedCount}
- **Requiring Manual Review:** ${result.manualReviewCount}
- **Accuracy Percentage:** ${result.summary.percentageAccuracy}%
- **Total Amount Difference:** ₹${result.summary.amountDifference.toFixed(2)}

## Mismatches by Severity
${this.groupMismatchesBySeverity(result.mismatches)}

## Detailed Mismatches
${result.mismatches.map((m, i) => `
### ${i + 1}. ${m.type} - ${m.severity}
**Description:** ${m.description}
**APEnt Value:** ${JSON.stringify(m.apentValue)}
**Tally Value:** ${JSON.stringify(m.tallyValue)}
**Difference:** ₹${m.difference.toFixed(2)}
**Suggested Action:** ${m.suggestedAction}
**Status:** ${m.status}
${m.resolution ? `**Resolution:** ${m.resolution}` : ''}
`).join('')}

## Recommendations
${this.generateRecommendations(result)}

---
*Generated by APEnt Tally Sync Agent*
    `.trim();

    return report;
  }

  private groupMismatchesBySeverity(mismatches: ReconciliationMismatch[]): string {
    const grouped = mismatches.reduce((acc, m) => {
      acc[m.severity] = (acc[m.severity] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    return Object.entries(grouped)
      .map(([severity, count]) => `- **${severity}:** ${count}`)
      .join('\n');
  }

  private generateRecommendations(result: ReconciliationResult): string {
    const recommendations = [];

    if (result.summary.percentageAccuracy < 95) {
      recommendations.push('- Consider reviewing sync configuration and increasing sync frequency');
    }

    if (result.summary.amountDifference > 10000) {
      recommendations.push('- High amount differences detected - perform manual audit of major transactions');
    }

    if (result.manualReviewCount > result.autoResolvedCount) {
      recommendations.push('- Many mismatches require manual intervention - consider improving auto-resolution rules');
    }

    const criticalMismatches = result.mismatches.filter(m => m.severity === 'CRITICAL').length;
    if (criticalMismatches > 0) {
      recommendations.push(`- ${criticalMismatches} critical mismatches found - immediate attention required`);
    }

    return recommendations.length > 0 ? recommendations.join('\n') : '- No specific recommendations at this time';
  }
}
