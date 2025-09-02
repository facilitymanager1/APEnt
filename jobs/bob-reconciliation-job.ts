/**
 * Bank of Baroda Reconciliation Job
 * 
 * Comprehensive reconciliation system that compares Bank of Baroda statements
 * with internal ledgers and flags discrepancies for investigation.
 * 
 * Features:
 * - Automated bank statement parsing and validation
 * - Multi-dimensional matching (amount, date, reference, UTR)
 * - Advanced discrepancy detection and categorization
 * - Risk-based prioritization and alert system
 * - Comprehensive reporting and audit trails
 */

import { Pool } from 'pg';
import { EventEmitter } from 'events';
import { logger } from '@apent/common';
import { 
  BankStatement, 
  InternalTransaction, 
  ReconciliationMatch, 
  ReconciliationDiscrepancy,
  ReconciliationReport,
  ReconciliationConfig,
  MatchingCriteria,
  DiscrepancyType,
  RiskLevel
} from './types/reconciliation';

export class BobReconciliationJob extends EventEmitter {
  private db: Pool;
  private config: ReconciliationConfig;
  private jobId: string;
  private startTime: Date;

  constructor(db: Pool, config: ReconciliationConfig) {
    super();
    this.db = db;
    this.config = config;
    this.jobId = `BOB_RECON_${Date.now()}`;
    this.startTime = new Date();
  }

  /**
   * Main reconciliation process orchestrator
   */
  async executeReconciliation(
    statementDate: string, 
    options: {
      forceRerun?: boolean;
      includeManualEntries?: boolean;
      toleranceAmount?: number;
    } = {}
  ): Promise<ReconciliationReport> {
    try {
      logger.info(`Starting BOB reconciliation for ${statementDate}`, {
        jobId: this.jobId,
        options
      });

      this.emit('reconciliation:started', { jobId: this.jobId, statementDate });

      // Step 1: Load and validate bank statements
      const bankStatements = await this.loadBankStatements(statementDate);
      this.emit('reconciliation:statements_loaded', { count: bankStatements.length });

      // Step 2: Load internal transactions
      const internalTransactions = await this.loadInternalTransactions(statementDate, options);
      this.emit('reconciliation:transactions_loaded', { count: internalTransactions.length });

      // Step 3: Perform reconciliation matching
      const matchingResults = await this.performReconciliation(
        bankStatements, 
        internalTransactions, 
        options.toleranceAmount || this.config.defaultTolerance
      );

      // Step 4: Analyze and categorize discrepancies
      const discrepancies = await this.analyzeDiscrepancies(
        matchingResults.unmatched,
        bankStatements,
        internalTransactions
      );

      // Step 5: Generate comprehensive report
      const report = await this.generateReconciliationReport(
        matchingResults,
        discrepancies,
        statementDate
      );

      // Step 6: Save results and trigger alerts
      await this.saveReconciliationResults(report);
      await this.processAlertsAndNotifications(report);

      this.emit('reconciliation:completed', { 
        jobId: this.jobId, 
        duration: Date.now() - this.startTime.getTime(),
        report 
      });

      logger.info(`BOB reconciliation completed successfully`, {
        jobId: this.jobId,
        totalMatches: matchingResults.matches.length,
        totalDiscrepancies: discrepancies.length,
        duration: Date.now() - this.startTime.getTime()
      });

      return report;

    } catch (error) {
      logger.error(`BOB reconciliation failed`, {
        jobId: this.jobId,
        error: error.message,
        stack: error.stack
      });

      this.emit('reconciliation:failed', { jobId: this.jobId, error });
      throw error;
    }
  }

  /**
   * Load and validate Bank of Baroda statements
   */
  private async loadBankStatements(statementDate: string): Promise<BankStatement[]> {
    try {
      // Query for BOB statement data (from webhooks, API, or file uploads)
      const result = await this.db.query(`
        SELECT 
          bs.*,
          bst.txn_type,
          bst.debit_amount,
          bst.credit_amount,
          bst.balance,
          bst.value_date,
          bst.transaction_date,
          bst.description,
          bst.reference_number,
          bst.utr_number,
          bst.cheque_number,
          bst.branch_code
        FROM bank_statements bs
        JOIN bank_statement_transactions bst ON bs.id = bst.statement_id
        WHERE bs.bank_code = 'BOB'
          AND bs.account_number = $1
          AND DATE(bs.statement_date) = $2
          AND bs.status = 'PROCESSED'
        ORDER BY bst.transaction_date, bst.created_at
      `, [this.config.bobAccountNumber, statementDate]);

      const statements: BankStatement[] = result.rows.map(row => ({
        id: row.id,
        transactionId: row.transaction_id,
        statementDate: row.statement_date,
        transactionDate: row.transaction_date,
        valueDate: row.value_date,
        description: row.description,
        transactionType: row.txn_type,
        debitAmount: row.debit_amount ? parseFloat(row.debit_amount) : 0,
        creditAmount: row.credit_amount ? parseFloat(row.credit_amount) : 0,
        balance: parseFloat(row.balance),
        referenceNumber: row.reference_number,
        utrNumber: row.utr_number,
        chequeNumber: row.cheque_number,
        branchCode: row.branch_code,
        currency: row.currency || 'INR',
        metadata: row.metadata || {},
        isReconciled: false,
        reconciliationStatus: 'PENDING'
      }));

      // Validate statements for completeness and consistency
      await this.validateBankStatements(statements);

      return statements;

    } catch (error) {
      logger.error('Failed to load bank statements', {
        jobId: this.jobId,
        statementDate,
        error: error.message
      });
      throw new Error(`Failed to load bank statements: ${error.message}`);
    }
  }

  /**
   * Load internal transactions for reconciliation
   */
  private async loadInternalTransactions(
    statementDate: string, 
    options: { includeManualEntries?: boolean }
  ): Promise<InternalTransaction[]> {
    try {
      // Build dynamic query based on options
      let baseQuery = `
        SELECT 
          p.*,
          po.order_number,
          inv.invoice_number,
          c.name as customer_name,
          v.name as vendor_name,
          pa.allocated_amount,
          pa.allocation_date,
          COALESCE(p.reference_number, po.order_number, inv.invoice_number) as internal_reference
        FROM payments p
        LEFT JOIN payment_allocations pa ON p.id = pa.payment_id
        LEFT JOIN invoices inv ON pa.invoice_id = inv.id
        LEFT JOIN purchase_orders po ON inv.purchase_order_id = po.id
        LEFT JOIN customers c ON p.payer_id = c.id AND p.payer_type = 'customer'
        LEFT JOIN vendors v ON p.payee_id = v.id AND p.payee_type = 'vendor'
        WHERE DATE(p.payment_date) = $1
          AND p.payment_method IN ('bank_transfer', 'neft', 'rtgs', 'imps', 'online')
          AND p.status IN ('completed', 'processing')
      `;

      const params = [statementDate];

      if (!options.includeManualEntries) {
        baseQuery += ` AND p.metadata->>'source' != 'manual'`;
      }

      baseQuery += ` ORDER BY p.payment_date, p.created_at`;

      const result = await this.db.query(baseQuery, params);

      const transactions: InternalTransaction[] = result.rows.map(row => ({
        id: row.id,
        paymentNumber: row.payment_number,
        paymentType: row.payment_type,
        paymentMethod: row.payment_method,
        amount: parseFloat(row.amount),
        currency: row.currency,
        paymentDate: row.payment_date,
        clearedDate: row.cleared_date,
        status: row.status,
        referenceNumber: row.reference_number,
        internalReference: row.internal_reference,
        bankDetails: row.bank_details || {},
        payerType: row.payer_type,
        payerId: row.payer_id,
        payeeType: row.payee_type,
        payeeId: row.payee_id,
        customerName: row.customer_name,
        vendorName: row.vendor_name,
        orderNumber: row.order_number,
        invoiceNumber: row.invoice_number,
        allocatedAmount: row.allocated_amount ? parseFloat(row.allocated_amount) : null,
        notes: row.notes,
        metadata: row.metadata || {},
        isReconciled: false,
        reconciliationStatus: 'PENDING'
      }));

      return transactions;

    } catch (error) {
      logger.error('Failed to load internal transactions', {
        jobId: this.jobId,
        statementDate,
        error: error.message
      });
      throw new Error(`Failed to load internal transactions: ${error.message}`);
    }
  }

  /**
   * Core reconciliation matching engine
   */
  private async performReconciliation(
    bankStatements: BankStatement[],
    internalTransactions: InternalTransaction[],
    toleranceAmount: number = 0.01
  ): Promise<{
    matches: ReconciliationMatch[];
    unmatched: {
      bankStatements: BankStatement[];
      internalTransactions: InternalTransaction[];
    };
  }> {
    const matches: ReconciliationMatch[] = [];
    const unmatchedBank: BankStatement[] = [];
    const unmatchedInternal: InternalTransaction[] = [];

    // Create working copies for matching
    const workingBankStatements = [...bankStatements];
    const workingInternalTransactions = [...internalTransactions];

    logger.info(`Starting reconciliation matching`, {
      jobId: this.jobId,
      bankStatements: workingBankStatements.length,
      internalTransactions: workingInternalTransactions.length,
      toleranceAmount
    });

    // Phase 1: Exact matches (UTR/Reference + Amount + Date)
    await this.performExactMatching(
      workingBankStatements,
      workingInternalTransactions,
      matches,
      toleranceAmount
    );

    // Phase 2: Fuzzy matches (Amount + Date with tolerance)
    await this.performFuzzyMatching(
      workingBankStatements,
      workingInternalTransactions,
      matches,
      toleranceAmount
    );

    // Phase 3: Pattern-based matches (Multiple payments to single statement)
    await this.performPatternMatching(
      workingBankStatements,
      workingInternalTransactions,
      matches,
      toleranceAmount
    );

    // Collect unmatched entries
    workingBankStatements.forEach(stmt => {
      if (!stmt.isReconciled) {
        unmatchedBank.push(stmt);
      }
    });

    workingInternalTransactions.forEach(txn => {
      if (!txn.isReconciled) {
        unmatchedInternal.push(txn);
      }
    });

    logger.info(`Reconciliation matching completed`, {
      jobId: this.jobId,
      totalMatches: matches.length,
      unmatchedBank: unmatchedBank.length,
      unmatchedInternal: unmatchedInternal.length
    });

    return {
      matches,
      unmatched: {
        bankStatements: unmatchedBank,
        internalTransactions: unmatchedInternal
      }
    };
  }

  /**
   * Phase 1: Exact matching based on UTR, reference numbers, amount and date
   */
  private async performExactMatching(
    bankStatements: BankStatement[],
    internalTransactions: InternalTransaction[],
    matches: ReconciliationMatch[],
    toleranceAmount: number
  ): Promise<void> {
    for (const bankStmt of bankStatements) {
      if (bankStmt.isReconciled) continue;

      for (const internalTxn of internalTransactions) {
        if (internalTxn.isReconciled) continue;

        const matchCriteria: MatchingCriteria = {
          amountMatch: this.isAmountMatching(bankStmt, internalTxn, toleranceAmount),
          dateMatch: this.isDateMatching(bankStmt, internalTxn),
          referenceMatch: this.isReferenceMatching(bankStmt, internalTxn),
          utrMatch: this.isUtrMatching(bankStmt, internalTxn)
        };

        // Exact match criteria: UTR/Reference + Amount + Date
        if (matchCriteria.amountMatch && matchCriteria.dateMatch && 
            (matchCriteria.referenceMatch || matchCriteria.utrMatch)) {
          
          const match: ReconciliationMatch = {
            id: `${this.jobId}_MATCH_${matches.length + 1}`,
            bankStatement: bankStmt,
            internalTransactions: [internalTxn],
            matchType: 'EXACT',
            matchCriteria,
            confidence: this.calculateMatchConfidence(matchCriteria),
            amountDifference: Math.abs(this.getBankAmount(bankStmt) - internalTxn.amount),
            dateDifference: this.calculateDateDifference(bankStmt, internalTxn),
            notes: 'Exact match based on UTR/Reference, amount, and date',
            createdAt: new Date().toISOString(),
            status: 'MATCHED'
          };

          matches.push(match);
          bankStmt.isReconciled = true;
          bankStmt.reconciliationStatus = 'MATCHED';
          internalTxn.isReconciled = true;
          internalTxn.reconciliationStatus = 'MATCHED';

          logger.debug(`Exact match found`, {
            jobId: this.jobId,
            bankTransactionId: bankStmt.transactionId,
            internalTransactionId: internalTxn.id,
            confidence: match.confidence
          });

          break; // Move to next bank statement
        }
      }
    }
  }

  /**
   * Phase 2: Fuzzy matching based on amount and date with tolerance
   */
  private async performFuzzyMatching(
    bankStatements: BankStatement[],
    internalTransactions: InternalTransaction[],
    matches: ReconciliationMatch[],
    toleranceAmount: number
  ): Promise<void> {
    const fuzzyTolerance = toleranceAmount * 5; // Increased tolerance for fuzzy matching

    for (const bankStmt of bankStatements) {
      if (bankStmt.isReconciled) continue;

      const potentialMatches: Array<{
        transaction: InternalTransaction;
        criteria: MatchingCriteria;
        confidence: number;
      }> = [];

      for (const internalTxn of internalTransactions) {
        if (internalTxn.isReconciled) continue;

        const matchCriteria: MatchingCriteria = {
          amountMatch: this.isAmountMatching(bankStmt, internalTxn, fuzzyTolerance),
          dateMatch: this.isDateMatching(bankStmt, internalTxn, 2), // 2-day tolerance
          referenceMatch: this.isReferenceMatching(bankStmt, internalTxn),
          utrMatch: this.isUtrMatching(bankStmt, internalTxn)
        };

        const confidence = this.calculateMatchConfidence(matchCriteria);

        // Fuzzy match criteria: Amount + Date (with tolerance)
        if (matchCriteria.amountMatch && matchCriteria.dateMatch && confidence >= 0.7) {
          potentialMatches.push({
            transaction: internalTxn,
            criteria: matchCriteria,
            confidence
          });
        }
      }

      // Select best match based on confidence
      if (potentialMatches.length > 0) {
        const bestMatch = potentialMatches.reduce((prev, current) => 
          (prev.confidence > current.confidence) ? prev : current
        );

        const match: ReconciliationMatch = {
          id: `${this.jobId}_MATCH_${matches.length + 1}`,
          bankStatement: bankStmt,
          internalTransactions: [bestMatch.transaction],
          matchType: 'FUZZY',
          matchCriteria: bestMatch.criteria,
          confidence: bestMatch.confidence,
          amountDifference: Math.abs(this.getBankAmount(bankStmt) - bestMatch.transaction.amount),
          dateDifference: this.calculateDateDifference(bankStmt, bestMatch.transaction),
          notes: `Fuzzy match with ${bestMatch.confidence.toFixed(2)} confidence`,
          createdAt: new Date().toISOString(),
          status: 'MATCHED'
        };

        matches.push(match);
        bankStmt.isReconciled = true;
        bankStmt.reconciliationStatus = 'FUZZY_MATCHED';
        bestMatch.transaction.isReconciled = true;
        bestMatch.transaction.reconciliationStatus = 'FUZZY_MATCHED';

        logger.debug(`Fuzzy match found`, {
          jobId: this.jobId,
          bankTransactionId: bankStmt.transactionId,
          internalTransactionId: bestMatch.transaction.id,
          confidence: bestMatch.confidence
        });
      }
    }
  }

  /**
   * Phase 3: Pattern matching for complex scenarios
   */
  private async performPatternMatching(
    bankStatements: BankStatement[],
    internalTransactions: InternalTransaction[],
    matches: ReconciliationMatch[],
    toleranceAmount: number
  ): Promise<void> {
    // Many-to-One pattern: Multiple internal transactions match single bank statement
    await this.performManyToOneMatching(bankStatements, internalTransactions, matches, toleranceAmount);

    // One-to-Many pattern: Single internal transaction matches multiple bank statements
    await this.performOneToManyMatching(bankStatements, internalTransactions, matches, toleranceAmount);
  }

  /**
   * Many internal transactions to one bank statement (e.g., batch payments)
   */
  private async performManyToOneMatching(
    bankStatements: BankStatement[],
    internalTransactions: InternalTransaction[],
    matches: ReconciliationMatch[],
    toleranceAmount: number
  ): Promise<void> {
    for (const bankStmt of bankStatements) {
      if (bankStmt.isReconciled) continue;

      const bankAmount = this.getBankAmount(bankStmt);
      const matchingTransactions: InternalTransaction[] = [];
      let totalInternalAmount = 0;

      // Find combinations of internal transactions that sum to bank amount
      const potentialTransactions = internalTransactions.filter(txn => 
        !txn.isReconciled && 
        this.isDateMatching(bankStmt, txn, 1) && // Same day or next day
        txn.amount <= bankAmount
      );

      // Try to find combination that matches the bank amount
      const combination = this.findAmountCombination(
        potentialTransactions,
        bankAmount,
        toleranceAmount
      );

      if (combination.length > 1) {
        const match: ReconciliationMatch = {
          id: `${this.jobId}_MATCH_${matches.length + 1}`,
          bankStatement: bankStmt,
          internalTransactions: combination,
          matchType: 'MANY_TO_ONE',
          matchCriteria: {
            amountMatch: true,
            dateMatch: true,
            referenceMatch: false,
            utrMatch: false
          },
          confidence: 0.85, // High confidence for amount-based pattern matching
          amountDifference: Math.abs(bankAmount - combination.reduce((sum, txn) => sum + txn.amount, 0)),
          dateDifference: 0,
          notes: `Many-to-one match: ${combination.length} internal transactions`,
          createdAt: new Date().toISOString(),
          status: 'MATCHED'
        };

        matches.push(match);
        bankStmt.isReconciled = true;
        bankStmt.reconciliationStatus = 'PATTERN_MATCHED';
        
        combination.forEach(txn => {
          txn.isReconciled = true;
          txn.reconciliationStatus = 'PATTERN_MATCHED';
        });

        logger.debug(`Many-to-one pattern match found`, {
          jobId: this.jobId,
          bankTransactionId: bankStmt.transactionId,
          internalTransactionCount: combination.length,
          totalAmount: combination.reduce((sum, txn) => sum + txn.amount, 0)
        });
      }
    }
  }

  /**
   * One internal transaction to many bank statements (e.g., split payments)
   */
  private async performOneToManyMatching(
    bankStatements: BankStatement[],
    internalTransactions: InternalTransaction[],
    matches: ReconciliationMatch[],
    toleranceAmount: number
  ): Promise<void> {
    for (const internalTxn of internalTransactions) {
      if (internalTxn.isReconciled) continue;

      const potentialStatements = bankStatements.filter(stmt => 
        !stmt.isReconciled && 
        this.isDateMatching(stmt, internalTxn, 1) &&
        this.getBankAmount(stmt) <= internalTxn.amount
      );

      if (potentialStatements.length > 1) {
        const totalBankAmount = potentialStatements.reduce(
          (sum, stmt) => sum + this.getBankAmount(stmt), 0
        );

        if (Math.abs(totalBankAmount - internalTxn.amount) <= toleranceAmount) {
          const match: ReconciliationMatch = {
            id: `${this.jobId}_MATCH_${matches.length + 1}`,
            bankStatement: potentialStatements[0], // Primary statement
            internalTransactions: [internalTxn],
            matchType: 'ONE_TO_MANY',
            matchCriteria: {
              amountMatch: true,
              dateMatch: true,
              referenceMatch: false,
              utrMatch: false
            },
            confidence: 0.80,
            amountDifference: Math.abs(totalBankAmount - internalTxn.amount),
            dateDifference: 0,
            notes: `One-to-many match: 1 internal to ${potentialStatements.length} bank statements`,
            createdAt: new Date().toISOString(),
            status: 'MATCHED',
            additionalBankStatements: potentialStatements.slice(1)
          };

          matches.push(match);
          internalTxn.isReconciled = true;
          internalTxn.reconciliationStatus = 'PATTERN_MATCHED';
          
          potentialStatements.forEach(stmt => {
            stmt.isReconciled = true;
            stmt.reconciliationStatus = 'PATTERN_MATCHED';
          });

          logger.debug(`One-to-many pattern match found`, {
            jobId: this.jobId,
            internalTransactionId: internalTxn.id,
            bankStatementCount: potentialStatements.length,
            totalAmount: totalBankAmount
          });

          break; // Move to next internal transaction
        }
      }
    }
  }

  /**
   * Analyze and categorize discrepancies
   */
  private async analyzeDiscrepancies(
    unmatched: {
      bankStatements: BankStatement[];
      internalTransactions: InternalTransaction[];
    },
    allBankStatements: BankStatement[],
    allInternalTransactions: InternalTransaction[]
  ): Promise<ReconciliationDiscrepancy[]> {
    const discrepancies: ReconciliationDiscrepancy[] = [];

    // Analyze unmatched bank statements
    for (const bankStmt of unmatched.bankStatements) {
      const discrepancy = await this.analyzeBankStatementDiscrepancy(
        bankStmt, 
        allInternalTransactions
      );
      discrepancies.push(discrepancy);
    }

    // Analyze unmatched internal transactions
    for (const internalTxn of unmatched.internalTransactions) {
      const discrepancy = await this.analyzeInternalTransactionDiscrepancy(
        internalTxn, 
        allBankStatements
      );
      discrepancies.push(discrepancy);
    }

    // Sort by risk level and amount
    discrepancies.sort((a, b) => {
      const riskOrder = { CRITICAL: 4, HIGH: 3, MEDIUM: 2, LOW: 1 };
      const riskDiff = riskOrder[b.riskLevel] - riskOrder[a.riskLevel];
      if (riskDiff !== 0) return riskDiff;
      return b.amount - a.amount;
    });

    return discrepancies;
  }

  /**
   * Analyze bank statement discrepancy
   */
  private async analyzeBankStatementDiscrepancy(
    bankStmt: BankStatement,
    allInternalTransactions: InternalTransaction[]
  ): Promise<ReconciliationDiscrepancy> {
    const amount = this.getBankAmount(bankStmt);
    
    // Look for potential matches with different criteria
    const potentialMatches = allInternalTransactions.filter(txn => {
      const amountDiff = Math.abs(txn.amount - amount);
      const dateDiff = this.calculateDateDifference(bankStmt, txn);
      return amountDiff <= amount * 0.1 && dateDiff <= 5; // 10% amount tolerance, 5 days
    });

    // Determine discrepancy type and risk level
    let discrepancyType: DiscrepancyType;
    let riskLevel: RiskLevel;
    let description: string;

    if (bankStmt.transactionType === 'CREDIT' && amount > 0) {
      discrepancyType = 'UNRECORDED_RECEIPT';
      riskLevel = amount > 100000 ? 'CRITICAL' : amount > 50000 ? 'HIGH' : 'MEDIUM';
      description = `Unrecorded bank credit of ${amount}. Potential missing customer payment or other income.`;
    } else if (bankStmt.transactionType === 'DEBIT' && amount > 0) {
      discrepancyType = 'UNRECORDED_PAYMENT';
      riskLevel = amount > 500000 ? 'CRITICAL' : amount > 200000 ? 'HIGH' : 'MEDIUM';
      description = `Unrecorded bank debit of ${amount}. Potential unauthorized payment or missing expense entry.`;
    } else {
      discrepancyType = 'CLASSIFICATION_ERROR';
      riskLevel = 'LOW';
      description = `Unclassified transaction requiring manual review.`;
    }

    return {
      id: `${this.jobId}_DISC_BANK_${bankStmt.id}`,
      discrepancyType,
      riskLevel,
      amount,
      description,
      bankStatement: bankStmt,
      internalTransaction: null,
      potentialMatches: potentialMatches.slice(0, 5), // Top 5 potential matches
      suggestedActions: this.generateSuggestedActions(discrepancyType, bankStmt),
      detectedAt: new Date().toISOString(),
      status: 'OPEN',
      assignedTo: this.determineAssignee(discrepancyType, riskLevel),
      metadata: {
        source: 'BANK_STATEMENT',
        analysisConfidence: potentialMatches.length > 0 ? 0.7 : 0.3
      }
    };
  }

  /**
   * Analyze internal transaction discrepancy
   */
  private async analyzeInternalTransactionDiscrepancy(
    internalTxn: InternalTransaction,
    allBankStatements: BankStatement[]
  ): Promise<ReconciliationDiscrepancy> {
    const amount = internalTxn.amount;
    
    // Look for potential matches
    const potentialMatches = allBankStatements.filter(stmt => {
      const stmtAmount = this.getBankAmount(stmt);
      const amountDiff = Math.abs(stmtAmount - amount);
      const dateDiff = this.calculateDateDifference(stmt, internalTxn);
      return amountDiff <= amount * 0.1 && dateDiff <= 5;
    });

    // Determine discrepancy type and risk level
    let discrepancyType: DiscrepancyType;
    let riskLevel: RiskLevel;
    let description: string;

    if (internalTxn.status === 'completed' && internalTxn.paymentMethod === 'bank_transfer') {
      discrepancyType = 'UNPROCESSED_PAYMENT';
      riskLevel = amount > 500000 ? 'CRITICAL' : amount > 200000 ? 'HIGH' : 'MEDIUM';
      description = `Payment marked as completed but not found in bank statement. Potential processing delay or failure.`;
    } else if (internalTxn.status === 'processing') {
      discrepancyType = 'PROCESSING_DELAY';
      riskLevel = 'LOW';
      description = `Payment still in processing status. May appear in future bank statements.`;
    } else {
      discrepancyType = 'TIMING_DIFFERENCE';
      riskLevel = 'LOW';
      description = `Timing difference between internal records and bank processing.`;
    }

    return {
      id: `${this.jobId}_DISC_INTERNAL_${internalTxn.id}`,
      discrepancyType,
      riskLevel,
      amount,
      description,
      bankStatement: null,
      internalTransaction: internalTxn,
      potentialMatches: potentialMatches.slice(0, 5),
      suggestedActions: this.generateSuggestedActions(discrepancyType, null, internalTxn),
      detectedAt: new Date().toISOString(),
      status: 'OPEN',
      assignedTo: this.determineAssignee(discrepancyType, riskLevel),
      metadata: {
        source: 'INTERNAL_TRANSACTION',
        analysisConfidence: potentialMatches.length > 0 ? 0.7 : 0.3
      }
    };
  }

  /**
   * Generate comprehensive reconciliation report
   */
  private async generateReconciliationReport(
    matchingResults: {
      matches: ReconciliationMatch[];
      unmatched: {
        bankStatements: BankStatement[];
        internalTransactions: InternalTransaction[];
      };
    },
    discrepancies: ReconciliationDiscrepancy[],
    statementDate: string
  ): Promise<ReconciliationReport> {
    const { matches, unmatched } = matchingResults;

    // Calculate summary statistics
    const totalBankAmount = matches.reduce((sum, match) => 
      sum + this.getBankAmount(match.bankStatement), 0
    ) + unmatched.bankStatements.reduce((sum, stmt) => 
      sum + this.getBankAmount(stmt), 0
    );

    const totalInternalAmount = matches.reduce((sum, match) => 
      sum + match.internalTransactions.reduce((txnSum, txn) => txnSum + txn.amount, 0), 0
    ) + unmatched.internalTransactions.reduce((sum, txn) => 
      sum + txn.amount, 0
    );

    const reconciliationRate = matches.length / 
      (matches.length + unmatched.bankStatements.length + unmatched.internalTransactions.length);

    // Categorize discrepancies by risk level
    const discrepancyRiskSummary = {
      CRITICAL: discrepancies.filter(d => d.riskLevel === 'CRITICAL').length,
      HIGH: discrepancies.filter(d => d.riskLevel === 'HIGH').length,
      MEDIUM: discrepancies.filter(d => d.riskLevel === 'MEDIUM').length,
      LOW: discrepancies.filter(d => d.riskLevel === 'LOW').length
    };

    const report: ReconciliationReport = {
      id: this.jobId,
      reportDate: new Date().toISOString(),
      statementDate,
      summary: {
        totalMatches: matches.length,
        totalDiscrepancies: discrepancies.length,
        reconciliationRate: parseFloat(reconciliationRate.toFixed(4)),
        totalBankAmount,
        totalInternalAmount,
        netDifference: totalBankAmount - totalInternalAmount,
        processingTime: Date.now() - this.startTime.getTime()
      },
      matches,
      discrepancies,
      riskAnalysis: {
        highRiskDiscrepancies: discrepancies.filter(d => 
          d.riskLevel === 'CRITICAL' || d.riskLevel === 'HIGH'
        ),
        totalRiskExposure: discrepancies
          .filter(d => d.riskLevel === 'CRITICAL' || d.riskLevel === 'HIGH')
          .reduce((sum, d) => sum + d.amount, 0),
        discrepancyRiskSummary
      },
      recommendations: this.generateRecommendations(matches, discrepancies),
      auditTrail: {
        jobId: this.jobId,
        startTime: this.startTime.toISOString(),
        endTime: new Date().toISOString(),
        configUsed: this.config,
        dataQuality: {
          bankStatementCompleteness: this.calculateDataCompleteness(unmatched.bankStatements.concat(matches.map(m => m.bankStatement))),
          internalTransactionCompleteness: this.calculateDataCompleteness(
            unmatched.internalTransactions.concat(matches.flatMap(m => m.internalTransactions))
          )
        }
      }
    };

    return report;
  }

  /**
   * Save reconciliation results to database
   */
  private async saveReconciliationResults(report: ReconciliationReport): Promise<void> {
    const client = await this.db.connect();
    
    try {
      await client.query('BEGIN');

      // Save reconciliation job record
      await client.query(`
        INSERT INTO reconciliation_jobs (
          id, report_date, statement_date, bank_code, account_number,
          total_matches, total_discrepancies, reconciliation_rate,
          total_bank_amount, total_internal_amount, net_difference,
          processing_time, status, report_data
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14
        )
      `, [
        report.id,
        report.reportDate,
        report.statementDate,
        'BOB',
        this.config.bobAccountNumber,
        report.summary.totalMatches,
        report.summary.totalDiscrepancies,
        report.summary.reconciliationRate,
        report.summary.totalBankAmount,
        report.summary.totalInternalAmount,
        report.summary.netDifference,
        report.summary.processingTime,
        'COMPLETED',
        JSON.stringify(report)
      ]);

      // Save individual matches
      for (const match of report.matches) {
        await client.query(`
          INSERT INTO reconciliation_matches (
            id, job_id, bank_statement_id, match_type, confidence,
            amount_difference, date_difference, status, notes,
            internal_transaction_ids
          ) VALUES (
            $1, $2, $3, $4, $5, $6, $7, $8, $9, $10
          )
        `, [
          match.id,
          report.id,
          match.bankStatement.id,
          match.matchType,
          match.confidence,
          match.amountDifference,
          match.dateDifference,
          match.status,
          match.notes,
          JSON.stringify(match.internalTransactions.map(t => t.id))
        ]);
      }

      // Save discrepancies
      for (const discrepancy of report.discrepancies) {
        await client.query(`
          INSERT INTO reconciliation_discrepancies (
            id, job_id, discrepancy_type, risk_level, amount,
            description, bank_statement_id, internal_transaction_id,
            potential_matches, suggested_actions, status, assigned_to,
            detected_at, metadata
          ) VALUES (
            $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14
          )
        `, [
          discrepancy.id,
          report.id,
          discrepancy.discrepancyType,
          discrepancy.riskLevel,
          discrepancy.amount,
          discrepancy.description,
          discrepancy.bankStatement?.id,
          discrepancy.internalTransaction?.id,
          JSON.stringify(discrepancy.potentialMatches),
          JSON.stringify(discrepancy.suggestedActions),
          discrepancy.status,
          discrepancy.assignedTo,
          discrepancy.detectedAt,
          JSON.stringify(discrepancy.metadata)
        ]);
      }

      await client.query('COMMIT');

      logger.info('Reconciliation results saved successfully', {
        jobId: this.jobId,
        totalMatches: report.matches.length,
        totalDiscrepancies: report.discrepancies.length
      });

    } catch (error) {
      await client.query('ROLLBACK');
      logger.error('Failed to save reconciliation results', {
        jobId: this.jobId,
        error: error.message
      });
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Process alerts and notifications based on reconciliation results
   */
  private async processAlertsAndNotifications(report: ReconciliationReport): Promise<void> {
    try {
      // Critical discrepancies - immediate alert
      const criticalDiscrepancies = report.discrepancies.filter(d => d.riskLevel === 'CRITICAL');
      if (criticalDiscrepancies.length > 0) {
        await this.sendCriticalAlert(criticalDiscrepancies, report);
      }

      // High-risk discrepancies - urgent notification
      const highRiskDiscrepancies = report.discrepancies.filter(d => d.riskLevel === 'HIGH');
      if (highRiskDiscrepancies.length > 0) {
        await this.sendHighRiskNotification(highRiskDiscrepancies, report);
      }

      // Low reconciliation rate - management alert
      if (report.summary.reconciliationRate < 0.8) {
        await this.sendLowReconciliationRateAlert(report);
      }

      // Large net difference - finance team notification
      if (Math.abs(report.summary.netDifference) > this.config.significantAmountThreshold) {
        await this.sendNetDifferenceAlert(report);
      }

      // Success notification for stakeholders
      await this.sendReconciliationSummary(report);

    } catch (error) {
      logger.error('Failed to process alerts and notifications', {
        jobId: this.jobId,
        error: error.message
      });
      // Don't throw - notification failures shouldn't break the reconciliation
    }
  }

  // Helper methods for matching logic

  private isAmountMatching(
    bankStmt: BankStatement, 
    internalTxn: InternalTransaction, 
    tolerance: number = 0.01
  ): boolean {
    const bankAmount = this.getBankAmount(bankStmt);
    return Math.abs(bankAmount - internalTxn.amount) <= tolerance;
  }

  private isDateMatching(
    bankStmt: BankStatement, 
    internalTxn: InternalTransaction, 
    daysTolerance: number = 0
  ): boolean {
    const bankDate = new Date(bankStmt.valueDate || bankStmt.transactionDate);
    const internalDate = new Date(internalTxn.clearedDate || internalTxn.paymentDate);
    const diffDays = Math.abs((bankDate.getTime() - internalDate.getTime()) / (1000 * 60 * 60 * 24));
    return diffDays <= daysTolerance;
  }

  private isReferenceMatching(bankStmt: BankStatement, internalTxn: InternalTransaction): boolean {
    if (!bankStmt.referenceNumber || !internalTxn.referenceNumber) return false;
    
    const bankRef = bankStmt.referenceNumber.toLowerCase().trim();
    const internalRef = internalTxn.referenceNumber.toLowerCase().trim();
    
    return bankRef === internalRef || 
           bankRef.includes(internalRef) || 
           internalRef.includes(bankRef) ||
           this.fuzzyStringMatch(bankRef, internalRef) > 0.8;
  }

  private isUtrMatching(bankStmt: BankStatement, internalTxn: InternalTransaction): boolean {
    if (!bankStmt.utrNumber) return false;
    
    const bankUtr = bankStmt.utrNumber.toLowerCase().trim();
    const internalBankDetails = internalTxn.bankDetails || {};
    
    return internalBankDetails.utrNumber === bankUtr ||
           internalBankDetails.referenceNumber === bankUtr ||
           internalTxn.referenceNumber === bankUtr;
  }

  private getBankAmount(bankStmt: BankStatement): number {
    return bankStmt.creditAmount > 0 ? bankStmt.creditAmount : bankStmt.debitAmount;
  }

  private calculateMatchConfidence(criteria: MatchingCriteria): number {
    let confidence = 0;
    if (criteria.amountMatch) confidence += 0.4;
    if (criteria.dateMatch) confidence += 0.2;
    if (criteria.referenceMatch) confidence += 0.3;
    if (criteria.utrMatch) confidence += 0.3;
    return Math.min(confidence, 1.0);
  }

  private calculateDateDifference(bankStmt: BankStatement, internalTxn: InternalTransaction): number {
    const bankDate = new Date(bankStmt.valueDate || bankStmt.transactionDate);
    const internalDate = new Date(internalTxn.clearedDate || internalTxn.paymentDate);
    return Math.abs((bankDate.getTime() - internalDate.getTime()) / (1000 * 60 * 60 * 24));
  }

  private fuzzyStringMatch(str1: string, str2: string): number {
    // Simple Levenshtein distance-based similarity
    const matrix = Array(str2.length + 1).fill(null).map(() => Array(str1.length + 1).fill(null));
    
    for (let i = 0; i <= str1.length; i += 1) {
      matrix[0][i] = i;
    }
    
    for (let j = 0; j <= str2.length; j += 1) {
      matrix[j][0] = j;
    }
    
    for (let j = 1; j <= str2.length; j += 1) {
      for (let i = 1; i <= str1.length; i += 1) {
        const indicator = str1[i - 1] === str2[j - 1] ? 0 : 1;
        matrix[j][i] = Math.min(
          matrix[j][i - 1] + 1,
          matrix[j - 1][i] + 1,
          matrix[j - 1][i - 1] + indicator
        );
      }
    }
    
    const distance = matrix[str2.length][str1.length];
    const maxLength = Math.max(str1.length, str2.length);
    return maxLength === 0 ? 1 : (maxLength - distance) / maxLength;
  }

  private findAmountCombination(
    transactions: InternalTransaction[],
    targetAmount: number,
    tolerance: number
  ): InternalTransaction[] {
    // Simple greedy approach - can be enhanced with dynamic programming
    const sorted = [...transactions].sort((a, b) => b.amount - a.amount);
    const result: InternalTransaction[] = [];
    let currentSum = 0;

    for (const txn of sorted) {
      if (currentSum + txn.amount <= targetAmount + tolerance) {
        result.push(txn);
        currentSum += txn.amount;
        
        if (Math.abs(currentSum - targetAmount) <= tolerance) {
          break;
        }
      }
    }

    return Math.abs(currentSum - targetAmount) <= tolerance ? result : [];
  }

  // Additional helper methods would be implemented here...
  // (generateSuggestedActions, determineAssignee, generateRecommendations, etc.)

  private generateSuggestedActions(
    discrepancyType: DiscrepancyType, 
    bankStmt?: BankStatement, 
    internalTxn?: InternalTransaction
  ): string[] {
    const actions: string[] = [];
    
    switch (discrepancyType) {
      case 'UNRECORDED_RECEIPT':
        actions.push('Verify customer payment records');
        actions.push('Check for missing sales invoices');
        actions.push('Contact customer to confirm payment details');
        break;
      case 'UNRECORDED_PAYMENT':
        actions.push('Review payment authorization records');
        actions.push('Verify vendor payment details');
        actions.push('Check for missing purchase orders or invoices');
        break;
      case 'UNPROCESSED_PAYMENT':
        actions.push('Contact bank to verify payment status');
        actions.push('Check payment processing logs');
        actions.push('Verify beneficiary account details');
        break;
      default:
        actions.push('Manual review required');
        actions.push('Investigate transaction details');
    }
    
    return actions;
  }

  private determineAssignee(discrepancyType: DiscrepancyType, riskLevel: RiskLevel): string {
    if (riskLevel === 'CRITICAL') return 'CFO';
    if (riskLevel === 'HIGH') return 'FINANCE_MANAGER';
    
    switch (discrepancyType) {
      case 'UNRECORDED_RECEIPT':
        return 'ACCOUNTS_RECEIVABLE';
      case 'UNRECORDED_PAYMENT':
        return 'ACCOUNTS_PAYABLE';
      case 'UNPROCESSED_PAYMENT':
        return 'TREASURY_TEAM';
      default:
        return 'FINANCE_ANALYST';
    }
  }

  private generateRecommendations(
    matches: ReconciliationMatch[], 
    discrepancies: ReconciliationDiscrepancy[]
  ): string[] {
    const recommendations: string[] = [];
    
    const lowConfidenceMatches = matches.filter(m => m.confidence < 0.8);
    if (lowConfidenceMatches.length > 0) {
      recommendations.push(`Review ${lowConfidenceMatches.length} low-confidence matches manually`);
    }
    
    const criticalDiscrepancies = discrepancies.filter(d => d.riskLevel === 'CRITICAL');
    if (criticalDiscrepancies.length > 0) {
      recommendations.push(`Immediate attention required for ${criticalDiscrepancies.length} critical discrepancies`);
    }
    
    if (discrepancies.length > matches.length) {
      recommendations.push('Consider implementing real-time transaction matching');
    }
    
    return recommendations;
  }

  private calculateDataCompleteness(data: any[]): number {
    if (data.length === 0) return 1;
    
    const requiredFields = ['id', 'amount', 'date'];
    let completenessScore = 0;
    
    data.forEach(item => {
      const fieldScore = requiredFields.reduce((score, field) => {
        return score + (item[field] ? 1 : 0);
      }, 0) / requiredFields.length;
      completenessScore += fieldScore;
    });
    
    return completenessScore / data.length;
  }

  private async validateBankStatements(statements: BankStatement[]): Promise<void> {
    const validationErrors: string[] = [];
    
    statements.forEach((stmt, index) => {
      if (!stmt.transactionId) {
        validationErrors.push(`Statement ${index + 1}: Missing transaction ID`);
      }
      if (stmt.debitAmount === 0 && stmt.creditAmount === 0) {
        validationErrors.push(`Statement ${index + 1}: Zero amount transaction`);
      }
      if (!stmt.transactionDate) {
        validationErrors.push(`Statement ${index + 1}: Missing transaction date`);
      }
    });
    
    if (validationErrors.length > 0) {
      throw new Error(`Bank statement validation failed:\n${validationErrors.join('\n')}`);
    }
  }

  // Notification methods
  private async sendCriticalAlert(
    criticalDiscrepancies: ReconciliationDiscrepancy[], 
    report: ReconciliationReport
  ): Promise<void> {
    // Implementation for critical alerts
    logger.warn(`CRITICAL ALERT: ${criticalDiscrepancies.length} critical discrepancies found`, {
      jobId: this.jobId,
      totalAmount: criticalDiscrepancies.reduce((sum, d) => sum + d.amount, 0)
    });
  }

  private async sendHighRiskNotification(
    highRiskDiscrepancies: ReconciliationDiscrepancy[], 
    report: ReconciliationReport
  ): Promise<void> {
    // Implementation for high-risk notifications
    logger.warn(`HIGH RISK: ${highRiskDiscrepancies.length} high-risk discrepancies found`, {
      jobId: this.jobId
    });
  }

  private async sendLowReconciliationRateAlert(report: ReconciliationReport): Promise<void> {
    // Implementation for low reconciliation rate alerts
    logger.warn(`LOW RECONCILIATION RATE: ${(report.summary.reconciliationRate * 100).toFixed(2)}%`, {
      jobId: this.jobId
    });
  }

  private async sendNetDifferenceAlert(report: ReconciliationReport): Promise<void> {
    // Implementation for net difference alerts
    logger.warn(`SIGNIFICANT NET DIFFERENCE: ₹${report.summary.netDifference.toLocaleString()}`, {
      jobId: this.jobId
    });
  }

  private async sendReconciliationSummary(report: ReconciliationReport): Promise<void> {
    // Implementation for summary notifications
    logger.info('Reconciliation completed successfully', {
      jobId: this.jobId,
      summary: report.summary
    });
  }
}

export default BobReconciliationJob;
