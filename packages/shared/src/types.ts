// --- API Backlog/Feedback Types ---

export interface Feedback {
  id: string;
  type: 'bug' | 'feature' | 'improvement' | 'other';
  title?: string;
  description?: string;
  userId?: string;
  userStory?: string;
  acceptanceCriteria?: string[];
  businessValue?: string;
  sentiment?: 'positive' | 'neutral' | 'negative';
  page: string;
  context: {
    feature: string;
    [key: string]: any;
  };
  createdAt: Date | string;
  [key: string]: any;
}

export interface FeedbackAnalysis {
  feedbackId: string;
  category: string;
  subcategory?: string;
  keywords: string[];
  sentiment: 'positive' | 'neutral' | 'negative';
  businessImpact: 'low' | 'medium' | 'high' | 'critical';
  priority: 'low' | 'medium' | 'high' | 'critical';
  [key: string]: any;
}

export interface BacklogItem {
  id: string;
  feedbackIds: string[];
  title: string;
  description: string;
  type: 'bug' | 'feature' | 'enhancement' | 'technical_debt';
  priority: 'low' | 'medium' | 'high' | 'critical';
  status: 'proposed' | 'approved' | 'in_progress' | 'testing' | 'done';
  estimate: number;
  businessValue: number;
  userImpact: number;
  createdAt: Date | string;
  updatedAt: Date | string;
  [key: string]: any;
}
// Common types shared across all services
export interface BaseEntity {
  id: string;
  createdAt: Date;
  updatedAt: Date;
  createdBy?: string;
  updatedBy?: string;
}

export interface PaginationParams {
  page: number;
  limit: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface ApiError {
  code: string;
  message: string;
  details?: any;
}

export interface ServiceResponse<T = any> {
  success: boolean;
  data?: T;
  error?: ApiError;
  metadata?: any;
}

// Service-specific types
export interface ProcurementItem extends BaseEntity {
  name: string;
  description: string;
  category: string;
  supplier: string;
  unitPrice: number;
  quantity: number;
  status: 'pending' | 'approved' | 'rejected' | 'purchased';
}

// Enhanced Procurement Types
export interface Vendor extends BaseEntity {
  vendorCode: string;
  name: string;
  legalName?: string;
  vendorType: 'supplier' | 'contractor' | 'service_provider' | 'manufacturer';
  category?: string;
  subcategory?: string;
  status: 'active' | 'inactive' | 'suspended' | 'blacklisted';
  rating?: number;
  primaryContactName?: string;
  primaryContactEmail?: string;
  primaryContactPhone?: string;
  website?: string;
  addresses?: Address[];
  paymentTerms?: number;
  creditLimit?: number;
  currency?: string;
  taxId?: string;
  bankDetails?: any;
  certifications?: any[];
  complianceStatus?: any;
  metadata?: any;
}

export interface Address {
  type: 'billing' | 'shipping' | 'mailing';
  street1: string;
  street2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  isPrimary: boolean;
}

export interface Product extends BaseEntity {
  sku: string;
  name: string;
  description?: string;
  categoryId?: string;
  productType: 'physical' | 'digital' | 'service';
  status: 'active' | 'inactive' | 'discontinued';
  specifications?: any;
  attributes?: any;
  basePrice?: number;
  currency?: string;
  unitOfMeasure?: string;
  isTrackable: boolean;
  minimumStockLevel?: number;
  currentStockLevel?: number;
  reorderThreshold?: number;
  reorderQuantity?: number;
  leadTimeDays?: number;
}

export interface PurchaseOrder extends BaseEntity {
  poNumber: string;
  vendorId: string;
  vendor?: Vendor;
  status: 'draft' | 'pending_approval' | 'approved' | 'sent' | 'acknowledged' | 'partially_received' | 'received' | 'completed' | 'cancelled';
  orderDate: Date;
  requiredDate?: Date;
  promisedDate?: Date;
  subtotal: number;
  taxAmount: number;
  shippingAmount: number;
  discountAmount: number;
  totalAmount: number;
  currency: string;
  shippingAddress?: Address;
  billingAddress?: Address;
  deliveryTerms?: string;
  approvalStatus: string;
  approvalWorkflow: ApprovalStep[];
  currentApproverId?: string;
  notes?: string;
  termsAndConditions?: string;
  metadata?: any;
  items: PurchaseOrderItem[];
  digitalSignatures?: DigitalSignature[];
}

export interface PurchaseOrderItem extends BaseEntity {
  purchaseOrderId: string;
  productId: string;
  product?: Product;
  lineNumber: number;
  quantityOrdered: number;
  quantityReceived: number;
  quantityCancelled: number;
  unitPrice: number;
  discountPercent: number;
  discountAmount: number;
  lineTotal: number;
  requiredDate?: Date;
  promisedDate?: Date;
  status: 'open' | 'partially_received' | 'received' | 'cancelled';
  notes?: string;
  metadata?: any;
}

export interface ApprovalStep {
  id: string;
  approverId: string;
  approverName: string;
  approverRole: string;
  level: number;
  status: 'pending' | 'approved' | 'rejected' | 'skipped';
  approvalDate?: Date;
  comments?: string;
  digitalSignature?: DigitalSignature;
  isRequired: boolean;
  canDelegate: boolean;
  delegatedTo?: string;
}

export interface DigitalSignature {
  id: string;
  signerId: string;
  signerName: string;
  signerEmail: string;
  signatureHash: string;
  timestamp: Date;
  ipAddress?: string;
  deviceInfo?: string;
  documentHash: string;
  signatureType: 'approval' | 'witness' | 'acknowledgment';
  isValid: boolean;
  certificateInfo?: any;
}

export interface VendorComparison {
  productId: string;
  product: Product;
  vendors: VendorQuote[];
  recommendedVendorId?: string;
  recommendationReason?: string;
  comparisonDate: Date;
}

export interface VendorQuote {
  vendorId: string;
  vendor: Vendor;
  unitPrice: number;
  minimumQuantity: number;
  leadTimeDays: number;
  paymentTerms: number;
  totalScore: number;
  scores: {
    price: number;
    quality: number;
    delivery: number;
    service: number;
    compliance: number;
  };
  notes?: string;
  validUntil?: Date;
}

export interface ReorderSuggestion {
  id: string;
  productId: string;
  product: Product;
  currentStock: number;
  reorderThreshold: number;
  suggestedQuantity: number;
  urgency: 'low' | 'medium' | 'high' | 'critical';
  estimatedCost: number;
  recommendedVendorId?: string;
  recommendedVendor?: Vendor;
  reason: string;
  daysUntilStockout?: number;
  historicalUsage: number[];
  createdAt: Date;
  status: 'pending' | 'approved' | 'ordered' | 'dismissed';
}

export interface ProcurementRequest extends BaseEntity {
  requestNumber: string;
  requestorId: string;
  requestorName: string;
  department: string;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  status: 'draft' | 'submitted' | 'approved' | 'rejected' | 'converted_to_po';
  businessJustification: string;
  budgetCode?: string;
  estimatedCost: number;
  requiredDate: Date;
  items: ProcurementRequestItem[];
  approvalWorkflow: ApprovalStep[];
  notes?: string;
  attachments?: string[];
}

export interface ProcurementRequestItem {
  id: string;
  productId?: string;
  product?: Product;
  description: string;
  quantity: number;
  unitOfMeasure: string;
  estimatedUnitPrice: number;
  estimatedTotal: number;
  preferredVendor?: string;
  specifications?: any;
  notes?: string;
}

export interface ApprovalRule {
  id: string;
  name: string;
  description: string;
  conditions: ApprovalCondition[];
  approvers: ApprovalLevel[];
  isActive: boolean;
  priority: number;
}

export interface ApprovalCondition {
  field: string;
  operator: 'equals' | 'greater_than' | 'less_than' | 'contains' | 'in';
  value: any;
  logicalOperator?: 'AND' | 'OR';
}

export interface ApprovalLevel {
  level: number;
  approverId?: string;
  approverRole?: string;
  approverGroup?: string;
  isRequired: boolean;
  canDelegate: boolean;
  timeoutDays?: number;
  autoApprove?: boolean;
}

// =====================================================
// FINANCE MANAGEMENT TYPES
// =====================================================

export interface FinanceTransaction extends BaseEntity {
  amount: number;
  currency: string;
  type: 'debit' | 'credit';
  category: string;
  description: string;
  status: 'pending' | 'completed' | 'failed';
  reference?: string;
}

export interface Invoice extends BaseEntity {
  invoiceNumber: string;
  invoiceDate: Date;
  invoiceType: 'sales' | 'purchase' | 'credit_note' | 'debit_note';
  customerId?: string;
  vendorId?: string;
  purchaseOrderId?: string;
  referenceInvoiceId?: string;
  subtotal: number;
  taxAmount: number;
  discountAmount: number;
  shippingAmount: number;
  totalAmount: number;
  currency: string;
  exchangeRate: number;
  paymentTerms: number;
  dueDate: Date;
  status: 'draft' | 'sent' | 'viewed' | 'partially_paid' | 'paid' | 'overdue' | 'cancelled' | 'refunded' | 'written_off';
  billingAddress?: Address;
  shippingAddress?: Address;
  notes?: string;
  termsAndConditions?: string;
  metadata?: any;
  items?: InvoiceItem[];
}

export interface InvoiceItem extends BaseEntity {
  invoiceId: string;
  invoiceDate: Date;
  productId?: string;
  lineNumber: number;
  description: string;
  quantity: number;
  unitPrice: number;
  discountPercent: number;
  discountAmount: number;
  taxPercent: number;
  taxAmount: number;
  lineTotal: number;
  metadata?: any;
}

export interface Payment extends BaseEntity {
  paymentNumber: string;
  paymentType: 'cash' | 'check' | 'bank_transfer' | 'credit_card' | 'online' | 'upi' | 'neft' | 'rtgs';
  paymentMethod?: string;
  payerType: 'customer' | 'vendor';
  payerId: string;
  payeeType: 'customer' | 'vendor';
  payeeId: string;
  amount: number;
  currency: string;
  exchangeRate: number;
  paymentDate: Date;
  clearedDate?: Date;
  status: 'pending' | 'processing' | 'completed' | 'failed' | 'cancelled' | 'refunded';
  referenceNumber?: string;
  bankDetails?: BankDetails;
  notes?: string;
  metadata?: any;
  allocations?: PaymentAllocation[];
}

export interface PaymentAllocation extends BaseEntity {
  paymentId: string;
  invoiceId: string;
  invoiceDate: Date;
  allocatedAmount: number;
  allocationDate: Date;
  notes?: string;
}

export interface BankDetails {
  bankName?: string;
  accountNumber?: string;
  ifscCode?: string;
  branchName?: string;
  accountType?: string;
  accountHolderName?: string;
  upiId?: string;
  transactionId?: string;
  chequeNumber?: string;
}

export interface TaxConfiguration {
  taxType: 'GST' | 'TDS' | 'VAT' | 'CUSTOMS' | 'CESS';
  taxCategory: string;
  taxCode: string;
  taxName: string;
  taxRate: number;
  isActive: boolean;
  validFrom: Date;
  validTo?: Date;
  applicableStates?: string[];
  hsnsacCode?: string;
  description?: string;
  metadata?: any;
}

export interface GSTCalculation {
  hsnsacCode?: string;
  taxableAmount: number;
  cgstRate: number;
  cgstAmount: number;
  sgstRate: number;
  sgstAmount: number;
  igstRate: number;
  igstAmount: number;
  cessRate?: number;
  cessAmount?: number;
  totalGstAmount: number;
  isInterstate: boolean;
  gstinBuyer?: string;
  gstinSeller?: string;
}

export interface TDSCalculation {
  section: string;
  tdsCategory: string;
  panNumber?: string;
  grossAmount: number;
  deductibleAmount: number;
  tdsRate: number;
  tdsAmount: number;
  surchargeRate?: number;
  surchargeAmount?: number;
  cessRate?: number;
  cessAmount?: number;
  totalTdsAmount: number;
  isLowerDeduction: boolean;
  certificateNumber?: string;
}

export interface JournalEntry extends BaseEntity {
  journalNumber: string;
  journalDate: Date;
  journalType: 'standard' | 'adjusting' | 'closing' | 'reversing';
  referenceType?: string;
  referenceId?: string;
  referenceNumber?: string;
  description: string;
  totalDebit: number;
  totalCredit: number;
  status: 'draft' | 'posted' | 'reversed';
  postedDate?: Date;
  reversalEntryId?: string;
  lines: JournalEntryLine[];
  metadata?: any;
}

export interface JournalEntryLine {
  id: string;
  journalEntryId: string;
  lineNumber: number;
  accountCode: string;
  accountName: string;
  description?: string;
  debitAmount: number;
  creditAmount: number;
  costCenter?: string;
  department?: string;
  project?: string;
  metadata?: any;
}

export interface ChartOfAccounts {
  accountCode: string;
  accountName: string;
  accountType: 'asset' | 'liability' | 'equity' | 'revenue' | 'expense';
  accountSubType: string;
  parentAccountCode?: string;
  level: number;
  isActive: boolean;
  canPost: boolean;
  balance: number;
  description?: string;
  metadata?: any;
}

export interface PaymentSchedule extends BaseEntity {
  invoiceId: string;
  installmentNumber: number;
  dueDate: Date;
  amount: number;
  status: 'pending' | 'paid' | 'overdue' | 'waived';
  paidAmount?: number;
  paidDate?: Date;
  paymentId?: string;
  lateFees?: number;
  notes?: string;
}

export interface BankOfBarodaIntegration {
  apiKey: string;
  clientId: string;
  secretKey: string;
  environment: 'sandbox' | 'production';
  baseUrl: string;
  authToken?: string;
  tokenExpiry?: Date;
}

export interface BankTransaction {
  transactionId: string;
  accountNumber: string;
  transactionDate: Date;
  valueDate: Date;
  amount: number;
  transactionType: 'debit' | 'credit';
  description: string;
  referenceNumber?: string;
  balance: number;
  isReconciled: boolean;
  reconciledWith?: string;
  metadata?: any;
}

export interface InvoiceRevision extends BaseEntity {
  originalInvoiceId: string;
  revisionNumber: number;
  revisionType: 'correction' | 'cancellation' | 'credit_note' | 'debit_note';
  revisionReason: string;
  revisionAmount: number;
  approvalRequired: boolean;
  approvalStatus?: 'pending' | 'approved' | 'rejected';
  approvedBy?: string;
  approvedDate?: Date;
  effectiveDate: Date;
  newInvoiceId?: string;
  metadata?: any;
}

export interface WriteOffRecord extends BaseEntity {
  invoiceId: string;
  writeOffAmount: number;
  writeOffDate: Date;
  writeOffReason: string;
  writeOffType: 'bad_debt' | 'discount' | 'settlement' | 'other';
  approvalRequired: boolean;
  approvalStatus?: 'pending' | 'approved' | 'rejected';
  approvedBy?: string;
  approvedDate?: Date;
  journalEntryId?: string;
  metadata?: any;
}

export interface CrmContact extends BaseEntity {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  company?: string;
  status: 'active' | 'inactive' | 'prospect';
  tags: string[];
}

export interface IncentiveRecord extends BaseEntity {
  employeeId: string;
  amount: number;
  type: 'bonus' | 'commission' | 'reward';
  description: string;
  period: string;
  status: 'pending' | 'approved' | 'paid';
}

export interface AuditLog extends BaseEntity {
  userId: string;
  action: string;
  resource: string;
  resourceId: string;
  changes?: any;
  ipAddress?: string;
  userAgent?: string;
}

// =====================================================
// INVENTORY MANAGEMENT TYPES
// =====================================================

export interface GoodsReceiptNote extends BaseEntity {
  grnNumber: string;
  purchaseOrderId?: string;
  purchaseOrder?: PurchaseOrder;
  vendorId: string;
  vendor?: Vendor;
  receiptDate: Date;
  receivedBy: string;
  receivedByName: string;
  status: 'draft' | 'completed' | 'posted' | 'cancelled';
  totalQuantityReceived: number;
  totalValue: number;
  currency: string;
  deliveryNote?: string;
  vehicleNumber?: string;
  driverName?: string;
  qualityCheck: 'pending' | 'passed' | 'failed' | 'partial';
  qualityCheckBy?: string;
  qualityCheckDate?: Date;
  qualityCheckNotes?: string;
  items: GRNItem[];
  discrepancies: GRNDiscrepancy[];
  notes?: string;
  attachments?: string[];
  metadata?: any;
}

export interface GRNItem extends BaseEntity {
  grnId: string;
  purchaseOrderItemId?: string;
  productId: string;
  product?: Product;
  batchNumber?: string;
  serialNumbers?: string[];
  quantityOrdered?: number;
  quantityReceived: number;
  quantityAccepted: number;
  quantityRejected: number;
  unitPrice: number;
  lineValue: number;
  expiryDate?: Date;
  manufacturingDate?: Date;
  locationCode?: string;
  warehouseId?: string;
  qualityGrade?: 'A' | 'B' | 'C' | 'rejected';
  damageType?: 'none' | 'packaging' | 'product' | 'both';
  notes?: string;
  reasonForRejection?: string;
}

export interface GRNDiscrepancy {
  id: string;
  grnId: string;
  grnItemId: string;
  discrepancyType: 'quantity' | 'quality' | 'specification' | 'damage' | 'expiry' | 'other';
  description: string;
  quantityExpected?: number;
  quantityReceived?: number;
  variance?: number;
  impact: 'low' | 'medium' | 'high' | 'critical';
  status: 'open' | 'resolved' | 'escalated' | 'accepted';
  reportedBy: string;
  reportedDate: Date;
  resolvedBy?: string;
  resolvedDate?: Date;
  resolution?: string;
  actionRequired: string;
  costImpact?: number;
  vendorNotified: boolean;
  vendorResponse?: string;
}

export interface InventoryBatch extends BaseEntity {
  batchNumber: string;
  productId: string;
  product?: Product;
  quantityReceived: number;
  quantityAvailable: number;
  quantityReserved: number;
  quantityAllocated: number;
  unitCost: number;
  totalCost: number;
  currency: string;
  receivedDate: Date;
  expiryDate?: Date;
  manufacturingDate?: Date;
  vendorId?: string;
  vendor?: Vendor;
  grnId?: string;
  locationCode: string;
  warehouseId?: string;
  status: 'active' | 'quarantine' | 'expired' | 'consumed' | 'damaged';
  qualityGrade?: 'A' | 'B' | 'C';
  storageConditions?: string;
  attributes?: any;
  metadata?: any;
}

export interface StockMovement extends BaseEntity {
  movementNumber: string;
  productId: string;
  product?: Product;
  batchId?: string;
  batch?: InventoryBatch;
  movementType: 'receipt' | 'issue' | 'transfer' | 'adjustment' | 'return' | 'sale' | 'damage' | 'expiry';
  transactionType: 'in' | 'out';
  quantity: number;
  unitCost?: number;
  totalCost?: number;
  currency?: string;
  fromLocationCode?: string;
  toLocationCode?: string;
  fromWarehouseId?: string;
  toWarehouseId?: string;
  referenceType?: 'grn' | 'sales_order' | 'transfer_order' | 'adjustment' | 'return';
  referenceId?: string;
  referenceNumber?: string;
  reason?: string;
  approvedBy?: string;
  approvedDate?: Date;
  processedBy: string;
  processedDate: Date;
  notes?: string;
  metadata?: any;
}

export interface StockAdjustment extends BaseEntity {
  adjustmentNumber: string;
  adjustmentType: 'count' | 'correction' | 'write_off' | 'write_on' | 'damage' | 'expiry' | 'theft';
  status: 'draft' | 'pending_approval' | 'approved' | 'posted' | 'cancelled';
  adjustmentDate: Date;
  reason: string;
  approvalRequired: boolean;
  approvedBy?: string;
  approvedDate?: Date;
  totalCostImpact: number;
  currency: string;
  items: StockAdjustmentItem[];
  attachments?: string[];
  notes?: string;
  metadata?: any;
}

export interface StockAdjustmentItem extends BaseEntity {
  adjustmentId: string;
  productId: string;
  product?: Product;
  batchId?: string;
  batch?: InventoryBatch;
  locationCode: string;
  warehouseId?: string;
  systemQuantity: number;
  physicalQuantity: number;
  adjustmentQuantity: number;
  unitCost: number;
  costImpact: number;
  reason?: string;
  cycleCountDate?: Date;
  countedBy?: string;
  variantPercent: number;
  notes?: string;
}

export interface InventoryLookup {
  productId: string;
  product: Product;
  totalQuantity: number;
  availableQuantity: number;
  reservedQuantity: number;
  allocatedQuantity: number;
  averageCost: number;
  totalValue: number;
  currency: string;
  reorderPoint: number;
  reorderQuantity: number;
  leadTimeDays: number;
  lastMovementDate?: Date;
  daysSinceLastMovement?: number;
  locations: InventoryLocationDetail[];
  batches: InventoryBatchDetail[];
  movements: RecentMovement[];
  alerts: InventoryAlert[];
}

export interface InventoryLocationDetail {
  locationCode: string;
  locationName: string;
  warehouseId?: string;
  warehouseName?: string;
  quantity: number;
  reservedQuantity: number;
  availableQuantity: number;
  lastMovementDate?: Date;
}

export interface InventoryBatchDetail {
  batchId: string;
  batchNumber: string;
  quantity: number;
  availableQuantity: number;
  unitCost: number;
  receivedDate: Date;
  expiryDate?: Date;
  daysToExpiry?: number;
  status: string;
  qualityGrade?: string;
  locationCode: string;
}

export interface RecentMovement {
  movementDate: Date;
  movementType: string;
  transactionType: 'in' | 'out';
  quantity: number;
  referenceNumber?: string;
  reason?: string;
}

export interface InventoryAlert {
  alertType: 'low_stock' | 'expiry_warning' | 'expired' | 'no_movement' | 'negative_stock' | 'discrepancy';
  severity: 'info' | 'warning' | 'critical';
  message: string;
  actionRequired?: string;
  daysToExpiry?: number;
  currentQuantity?: number;
  reorderPoint?: number;
}

export interface ExpiryTrackingItem {
  productId: string;
  product: Product;
  batchId: string;
  batchNumber: string;
  quantity: number;
  expiryDate: Date;
  daysToExpiry: number;
  locationCode: string;
  warehouseId?: string;
  unitCost: number;
  totalValue: number;
  currency: string;
  alertLevel: 'green' | 'yellow' | 'orange' | 'red' | 'expired';
  actionRecommended: string;
  vendorId?: string;
  vendorName?: string;
  receivedDate: Date;
  qualityGrade?: string;
}

export interface FIFOConsumption {
  productId: string;
  requestedQuantity: number;
  allocations: FIFOAllocation[];
  totalAllocated: number;
  shortfall: number;
  estimatedCost: number;
  currency: string;
  warnings: string[];
}

export interface FIFOAllocation {
  batchId: string;
  batchNumber: string;
  allocatedQuantity: number;
  unitCost: number;
  totalCost: number;
  expiryDate?: Date;
  daysToExpiry?: number;
  locationCode: string;
  receivedDate: Date;
  qualityGrade?: string;
}

export interface CycleCountSchedule extends BaseEntity {
  scheduleNumber: string;
  countType: 'full' | 'partial' | 'abc' | 'random' | 'expiry_focused';
  status: 'scheduled' | 'in_progress' | 'completed' | 'cancelled';
  scheduledDate: Date;
  completedDate?: Date;
  countingMethod: 'manual' | 'barcode' | 'rfid';
  warehouseId?: string;
  locationCodes?: string[];
  productIds?: string[];
  categoryIds?: string[];
  assignedTo: string[];
  priority: 'low' | 'medium' | 'high';
  instructions?: string;
  tolerance?: number; // Percentage tolerance for variances
  items: CycleCountItem[];
  summary?: CycleCountSummary;
}

export interface CycleCountItem extends BaseEntity {
  scheduleId: string;
  productId: string;
  product?: Product;
  batchId?: string;
  batchNumber?: string;
  locationCode: string;
  systemQuantity: number;
  countedQuantity?: number;
  variance?: number;
  variancePercent?: number;
  status: 'pending' | 'counted' | 'recounted' | 'adjusted' | 'approved';
  countedBy?: string;
  countedDate?: Date;
  notes?: string;
  requiresRecount: boolean;
  reasonCode?: string;
}

export interface CycleCountSummary {
  totalItems: number;
  itemsCounted: number;
  itemsWithVariance: number;
  accuracyPercent: number;
  totalVarianceValue: number;
  currency: string;
  variantItemsRequiringAdjustment: number;
  completionPercent: number;
}

// Inventory Enums
export enum BatchQualityGrade {
  A_GRADE = 'A',
  B_GRADE = 'B',
  C_GRADE = 'C',
  QUARANTINE = 'QUARANTINE',
  DAMAGED = 'DAMAGED',
  EXPIRED = 'EXPIRED'
}

export enum StockMovementType {
  INBOUND = 'inbound',
  OUTBOUND = 'outbound',
  TRANSFER = 'transfer',
  ADJUSTMENT = 'adjustment',
  RETURN = 'return',
  DAMAGE = 'damage',
  EXPIRY = 'expiry',
  CONSUMPTION = 'consumption'
}

// Inventory Configuration Types
export interface InventoryConfiguration {
  fifoEnabled: boolean;
  batchTrackingEnabled: boolean;
  serialTrackingEnabled: boolean;
  expiryTrackingEnabled: boolean;
  locationTrackingEnabled: boolean;
  qualityGradeTrackingEnabled: boolean;
  negativeStockAllowed: boolean;
  autoCreateBatches: boolean;
  defaultExpiryWarningDays: number;
  defaultCycleCountFrequency: number; // Days
  defaultStockMovementApprovalRequired: boolean;
  defaultAdjustmentApprovalThreshold: number; // Value threshold
  reservationEnabled: boolean;
  reservationExpiryHours: number;
}

// =====================================================
// FINANCE ENUMS
// =====================================================

export enum InvoiceStatus {
  DRAFT = 'draft',
  SENT = 'sent',
  VIEWED = 'viewed',
  PARTIALLY_PAID = 'partially_paid',
  PAID = 'paid',
  OVERDUE = 'overdue',
  CANCELLED = 'cancelled',
  REFUNDED = 'refunded',
  WRITTEN_OFF = 'written_off'
}

export enum PaymentStatus {
  PENDING = 'pending',
  PROCESSING = 'processing',
  COMPLETED = 'completed',
  FAILED = 'failed',
  CANCELLED = 'cancelled',
  REFUNDED = 'refunded'
}

export enum PaymentType {
  CASH = 'cash',
  CHECK = 'check',
  BANK_TRANSFER = 'bank_transfer',
  CREDIT_CARD = 'credit_card',
  ONLINE = 'online',
  UPI = 'upi',
  NEFT = 'neft',
  RTGS = 'rtgs'
}

export enum TaxType {
  GST = 'GST',
  TDS = 'TDS',
  VAT = 'VAT',
  CUSTOMS = 'CUSTOMS',
  CESS = 'CESS'
}

export enum JournalEntryType {
  STANDARD = 'standard',
  ADJUSTING = 'adjusting',
  CLOSING = 'closing',
  REVERSING = 'reversing'
}

export enum AccountType {
  ASSET = 'asset',
  LIABILITY = 'liability',
  EQUITY = 'equity',
  REVENUE = 'revenue',
  EXPENSE = 'expense'
}

export enum WriteOffType {
  BAD_DEBT = 'bad_debt',
  DISCOUNT = 'discount',
  SETTLEMENT = 'settlement',
  OTHER = 'other'
}

export enum TDSSection {
  SECTION_192 = '192',
  SECTION_193 = '193',
  SECTION_194 = '194',
  SECTION_194A = '194A',
  SECTION_194C = '194C',
  SECTION_194H = '194H',
  SECTION_194I = '194I',
  SECTION_194J = '194J',
  SECTION_194O = '194O'
}

// ===== CRM DOMAIN TYPES =====

export interface Lead extends BaseEntity {
  leadNumber: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  company?: string;
  title?: string;
  source: LeadSource;
  status: LeadStatus;
  priority: Priority;
  assignedTo?: string;
  assignedAt?: Date;
  qualificationScore: number;
  estimatedValue?: number;
  expectedCloseDate?: Date;
  geolocation?: GeoLocation;
  captureMetadata: LeadCaptureMetadata;
  notes?: string;
  tags: string[];
  customFields?: Record<string, any>;
}

export interface GeoLocation {
  latitude: number;
  longitude: number;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  postalCode?: string;
  accuracy?: number;
  capturedAt: Date;
}

export interface LeadCaptureMetadata {
  captureMethod: 'web_form' | 'mobile_app' | 'manual' | 'import' | 'api';
  userAgent?: string;
  ipAddress?: string;
  referrer?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  deviceType?: 'desktop' | 'mobile' | 'tablet';
  attachments?: LeadAttachment[];
}

export interface LeadAttachment extends BaseEntity {
  leadId: string;
  fileName: string;
  originalName: string;
  mimeType: string;
  fileSize: number;
  filePath: string;
  fileUrl?: string;
  attachmentType: 'image' | 'document' | 'audio' | 'video' | 'other';
  description?: string;
  isPublic: boolean;
}

export interface Customer extends BaseEntity {
  customerNumber: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  company?: string;
  title?: string;
  customerType: CustomerType;
  accountManager?: string;
  lifecycleStage: LifecycleStage;
  healthScore: number;
  churnRisk: ChurnRisk;
  lastActivityDate?: Date;
  acquisitionDate: Date;
  totalValue: number;
  lastPurchaseDate?: Date;
  averageOrderValue: number;
  purchaseFrequency: number;
  addresses: CustomerAddress[];
  contacts: CustomerContact[];
  tags: string[];
  customFields?: Record<string, any>;
  preferences?: CustomerPreferences;
  socialProfiles?: SocialProfile[];
}

export interface CustomerAddress extends BaseEntity {
  customerId: string;
  addressType: 'billing' | 'shipping' | 'office' | 'home' | 'other';
  isDefault: boolean;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  country: string;
  postalCode: string;
  geolocation?: GeoLocation;
}

export interface CustomerContact extends BaseEntity {
  customerId: string;
  contactType: 'primary' | 'billing' | 'technical' | 'sales' | 'other';
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string;
  title?: string;
  department?: string;
  isPrimary: boolean;
  isActive: boolean;
}

export interface CustomerPreferences extends BaseEntity {
  customerId: string;
  communicationChannels: CommunicationChannel[];
  frequency: 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'never';
  language: string;
  timezone: string;
  currency: string;
  marketingOptIn: boolean;
  dataProcessingConsent: boolean;
  consentDate?: Date;
}

export interface SocialProfile extends BaseEntity {
  customerId: string;
  platform: 'linkedin' | 'twitter' | 'facebook' | 'instagram' | 'other';
  profileUrl: string;
  username?: string;
  isVerified: boolean;
  followerCount?: number;
  connectionCount?: number;
}

export interface EngagementLog extends BaseEntity {
  customerId?: string;
  leadId?: string;
  engagementType: EngagementType;
  channel: CommunicationChannel;
  direction: 'inbound' | 'outbound';
  subject?: string;
  description: string;
  outcome?: EngagementOutcome;
  duration?: number; // in minutes
  nextFollowUp?: Date;
  assignedTo?: string;
  tags: string[];
  attachments?: string[];
  metadata?: Record<string, any>;
  isImportant: boolean;
  sentiment?: 'positive' | 'neutral' | 'negative';
}

export interface BulkAction extends BaseEntity {
  actionType: 'tag_add' | 'tag_remove' | 'status_change' | 'assignment' | 'lifecycle_transition' | 'export';
  targetType: 'leads' | 'customers';
  targetIds: string[];
  parameters: Record<string, any>;
  executedBy: string;
  status: 'pending' | 'in_progress' | 'completed' | 'failed' | 'cancelled';
  totalCount: number;
  successCount: number;
  failureCount: number;
  errors?: BulkActionError[];
  completedAt?: Date;
}

export interface BulkActionError {
  targetId: string;
  error: string;
  details?: any;
}

export interface CustomerHealthMetrics extends BaseEntity {
  customerId: string;
  healthScore: number;
  previousHealthScore?: number;
  churnRisk: ChurnRisk;
  riskFactors: RiskFactor[];
  positiveIndicators: PositiveIndicator[];
  lastCalculatedAt: Date;
  trends: HealthTrend[];
  recommendations: string[];
}

export interface RiskFactor {
  factor: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  impact: number; // -100 to 0
  description: string;
  detectedAt: Date;
}

export interface PositiveIndicator {
  indicator: string;
  strength: 'low' | 'medium' | 'high';
  impact: number; // 0 to 100
  description: string;
  detectedAt: Date;
}

export interface HealthTrend {
  date: Date;
  healthScore: number;
  churnRisk: ChurnRisk;
  keyEvents: string[];
}

export interface LifecycleTransition extends BaseEntity {
  customerId?: string;
  leadId?: string;
  fromStage: LifecycleStage;
  toStage: LifecycleStage;
  transitionReason: string;
  triggeredBy: 'manual' | 'automated' | 'rule_based';
  triggeredByUser?: string;
  automationRule?: string;
  transitionDate: Date;
  metadata?: Record<string, any>;
}

export interface CRMReport extends BaseEntity {
  reportType: 'lead_conversion' | 'customer_health' | 'engagement_summary' | 'churn_analysis' | 'lifecycle_funnel';
  title: string;
  description?: string;
  parameters: Record<string, any>;
  dateRange: {
    startDate: Date;
    endDate: Date;
  };
  generatedBy: string;
  data: any;
  summary: ReportSummary;
  visualizations?: ReportVisualization[];
}

export interface ReportSummary {
  totalRecords: number;
  keyMetrics: Record<string, number>;
  insights: string[];
  recommendations: string[];
}

export interface ReportVisualization {
  type: 'chart' | 'graph' | 'table' | 'kpi';
  title: string;
  data: any;
  configuration: Record<string, any>;
}

// ===== CRM ENUMS =====

export enum LeadSource {
  WEBSITE = 'website',
  SOCIAL_MEDIA = 'social_media',
  EMAIL_CAMPAIGN = 'email_campaign',
  COLD_CALL = 'cold_call',
  REFERRAL = 'referral',
  TRADE_SHOW = 'trade_show',
  WEBINAR = 'webinar',
  CONTENT_DOWNLOAD = 'content_download',
  ADVERTISING = 'advertising',
  PARTNER = 'partner',
  OTHER = 'other'
}

export enum LeadStatus {
  NEW = 'new',
  CONTACTED = 'contacted',
  QUALIFIED = 'qualified',
  PROPOSAL = 'proposal',
  NEGOTIATION = 'negotiation',
  CLOSED_WON = 'closed_won',
  CLOSED_LOST = 'closed_lost',
  UNQUALIFIED = 'unqualified',
  NURTURING = 'nurturing'
}

export enum CustomerType {
  INDIVIDUAL = 'individual',
  SMALL_BUSINESS = 'small_business',
  ENTERPRISE = 'enterprise',
  GOVERNMENT = 'government',
  NON_PROFIT = 'non_profit',
  PARTNER = 'partner',
  RESELLER = 'reseller'
}

export enum LifecycleStage {
  SUBSCRIBER = 'subscriber',
  LEAD = 'lead',
  MARKETING_QUALIFIED_LEAD = 'marketing_qualified_lead',
  SALES_QUALIFIED_LEAD = 'sales_qualified_lead',
  OPPORTUNITY = 'opportunity',
  CUSTOMER = 'customer',
  EVANGELIST = 'evangelist',
  OTHER = 'other'
}

export enum ChurnRisk {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  CRITICAL = 'critical'
}

export enum Priority {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  CRITICAL = 'critical'
}

export enum EngagementType {
  PHONE_CALL = 'phone_call',
  EMAIL = 'email',
  MEETING = 'meeting',
  DEMO = 'demo',
  PROPOSAL = 'proposal',
  FOLLOW_UP = 'follow_up',
  SUPPORT_TICKET = 'support_ticket',
  SOCIAL_INTERACTION = 'social_interaction',
  WEBSITE_VISIT = 'website_visit',
  CONTENT_DOWNLOAD = 'content_download',
  EVENT_ATTENDANCE = 'event_attendance',
  OTHER = 'other'
}

export enum CommunicationChannel {
  EMAIL = 'email',
  PHONE = 'phone',
  SMS = 'sms',
  WHATSAPP = 'whatsapp',
  LINKEDIN = 'linkedin',
  TWITTER = 'twitter',
  FACEBOOK = 'facebook',
  INSTAGRAM = 'instagram',
  WEBSITE_CHAT = 'website_chat',
  IN_PERSON = 'in_person',
  VIDEO_CALL = 'video_call',
  DIRECT_MAIL = 'direct_mail',
  OTHER = 'other'
}

export enum EngagementOutcome {
  POSITIVE = 'positive',
  NEUTRAL = 'neutral',
  NEGATIVE = 'negative',
  FOLLOW_UP_REQUIRED = 'follow_up_required',
  CONVERTED = 'converted',
  LOST = 'lost',
  DEFERRED = 'deferred',
  NO_RESPONSE = 'no_response'
}

// =====================================================
// INCENTIVE ENGINE TYPES
// =====================================================

export interface IncentiveScheme extends BaseEntity {
  schemeNumber: string;
  name: string;
  description: string;
  type: IncentiveType;
  status: IncentiveSchemeStatus;
  validFrom: Date;
  validTo?: Date;
  currency: string;
  target: IncentiveTarget;
  criteria: IncentiveCriteria[];
  calculations: IncentiveCalculation[];
  limits: IncentiveLimits;
  approvalRules: IncentiveApprovalRule[];
  riskParameters: RiskParameters;
  payoutSchedule: PayoutSchedule;
  clawbackRules: ClawbackRule[];
  tags: string[];
  isActive: boolean;
  metadata?: Record<string, any>;
}

export interface IncentiveTarget {
  targetType: 'individual' | 'team' | 'department' | 'role' | 'all';
  targetIds?: string[];
  eligibilityCriteria?: EligibilityCriteria;
  exclusions?: string[];
}

export interface EligibilityCriteria {
  minimumTenure?: number; // months
  performanceRating?: number;
  roleGrades?: string[];
  departments?: string[];
  geographies?: string[];
  customCriteria?: Record<string, any>;
}

export interface IncentiveCriteria {
  id: string;
  type: 'order_value' | 'order_count' | 'product_category' | 'customer_type' | 'time_period' | 'custom';
  operator: 'equals' | 'greater_than' | 'less_than' | 'between' | 'in' | 'not_in';
  value: any;
  weight?: number;
  logicalOperator?: 'AND' | 'OR';
  description?: string;
}

export interface IncentiveCalculation {
  id: string;
  calculationType: 'percentage' | 'fixed_amount' | 'tiered' | 'formula' | 'points';
  value?: number;
  formula?: string;
  tiers?: IncentiveTier[];
  pointsMultiplier?: number;
  maxAmount?: number;
  minAmount?: number;
  roundingRule?: 'up' | 'down' | 'nearest';
  currency?: string;
}

export interface IncentiveTier {
  from: number;
  to?: number;
  rate: number;
  type: 'percentage' | 'fixed_amount';
  description?: string;
}

export interface IncentiveLimits {
  maxPerTransaction?: number;
  maxPerPeriod?: number;
  periodType?: 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'yearly';
  maxPerEmployee?: number;
  budgetLimit?: number;
  overridableByManager?: boolean;
}

export interface IncentiveApprovalRule {
  id: string;
  triggerCondition: 'amount_threshold' | 'anomaly_detected' | 'risk_score' | 'always';
  threshold?: number;
  approverLevel: number;
  approverRole?: string;
  approverId?: string;
  autoApprove?: boolean;
  escalationDays?: number;
  isRequired: boolean;
}

export interface RiskParameters {
  selfReferralDetection: SelfReferralDetection;
  anomalyThresholds: AnomalyThresholds;
  fraudPatterns: FraudPattern[];
  monitoringPeriod: number; // days
  riskScoringWeights: RiskScoringWeights;
}

export interface SelfReferralDetection {
  enabled: boolean;
  checkAddressMatch: boolean;
  checkPhoneMatch: boolean;
  checkBankMatch: boolean;
  checkDeviceMatch: boolean;
  familyNameMatching: boolean;
  suspiciousPatternDetection: boolean;
  threshold: number; // 0-100 risk score
}

export interface AnomalyThresholds {
  unusualVolumeMultiplier: number; // e.g., 3x average
  frequencyThreshold: number; // transactions per hour
  valueThreshold: number; // amount threshold
  patternDeviationThreshold: number;
}

export interface FraudPattern {
  id: string;
  name: string;
  description: string;
  pattern: string; // regex or rule
  weight: number;
  isActive: boolean;
}

export interface RiskScoringWeights {
  transactionAmount: number;
  frequency: number;
  timePattern: number;
  geolocation: number;
  deviceFingerprint: number;
  relationshipScore: number;
  historicalBehavior: number;
}

export interface PayoutSchedule {
  frequency: 'immediate' | 'daily' | 'weekly' | 'monthly' | 'quarterly';
  dayOfWeek?: number; // 0-6, Sunday to Saturday
  dayOfMonth?: number; // 1-31
  cutoffDays?: number; // days before payout date
  minimumAmount?: number;
  batchProcessing: boolean;
  approvalRequired: boolean;
}

export interface ClawbackRule {
  id: string;
  triggerEvent: 'order_cancellation' | 'refund' | 'chargeback' | 'fraud_detected' | 'error_correction';
  clawbackPercentage: number;
  maximumAge: number; // days
  autoClawback: boolean;
  approvalRequired: boolean;
  gracePeriod?: number; // days
}

export interface IncentiveEligibilityCheck extends BaseEntity {
  employeeId: string;
  schemeId: string;
  scheme?: IncentiveScheme;
  checkDate: Date;
  isEligible: boolean;
  reasons: string[];
  eligibilityScore: number;
  restrictionsPeriod?: Date;
  nextEligibilityDate?: Date;
  metadata?: Record<string, any>;
}

export interface IncentiveTrigger extends BaseEntity {
  triggerNumber: string;
  schemeId: string;
  scheme?: IncentiveScheme;
  employeeId: string;
  orderId: string;
  orderValue: number;
  orderDate: Date;
  triggeredAt: Date;
  status: TriggerStatus;
  calculatedAmount: number;
  currency: string;
  eligibilityPassed: boolean;
  riskScore: number;
  riskFlags: RiskFlag[];
  approvalRequired: boolean;
  processedAt?: Date;
  metadata?: Record<string, any>;
}

export interface RiskFlag {
  type: 'self_referral' | 'anomaly' | 'fraud_pattern' | 'velocity' | 'amount_threshold' | 'other';
  severity: 'low' | 'medium' | 'high' | 'critical';
  description: string;
  evidence: Record<string, any>;
  confidence: number; // 0-100
  detectedAt: Date;
}

export interface RiskAssessment extends BaseEntity {
  triggerId: string;
  trigger?: IncentiveTrigger;
  employeeId: string;
  assessmentDate: Date;
  overallRiskScore: number;
  riskLevel: 'low' | 'medium' | 'high' | 'critical';
  riskFactors: RiskFactorScore[];
  riskFlags: RiskFlag[];
  recommendations: string[];
  actionRequired: boolean;
  reviewerId?: string;
  reviewedAt?: Date;
  reviewNotes?: string;
}

export interface RiskFactorScore {
  factor: string;
  score: number; // 0-100
  weight: number;
  contribution: number; // weighted score
  evidence: any;
  description: string;
}

export interface IncentiveCalculationLog extends BaseEntity {
  triggerId: string;
  schemeId: string;
  employeeId: string;
  calculationDate: Date;
  baseAmount: number;
  qualifyingAmount: number;
  calculationType: string;
  calculationDetails: CalculationStep[];
  finalAmount: number;
  currency: string;
  adjustments: CalculationAdjustment[];
  validationResults: ValidationResult[];
}

export interface CalculationStep {
  step: number;
  description: string;
  formula?: string;
  input: Record<string, any>;
  output: number;
  explanation: string;
}

export interface CalculationAdjustment {
  type: 'limit_applied' | 'rounding' | 'policy_adjustment' | 'manual_override';
  amount: number;
  reason: string;
  appliedBy?: string;
}

export interface ValidationResult {
  rule: string;
  passed: boolean;
  message: string;
  severity: 'info' | 'warning' | 'error';
}

export interface IncentiveApproval extends BaseEntity {
  approvalNumber: string;
  triggerId: string;
  trigger?: IncentiveTrigger;
  requestedAmount: number;
  approvedAmount?: number;
  status: ApprovalStatus;
  level: number;
  approverId: string;
  approverName: string;
  approverRole: string;
  requestedAt: Date;
  responseDate?: Date;
  comments?: string;
  rejectionReason?: string;
  escalatedFrom?: string;
  escalatedTo?: string;
  escalationDate?: Date;
  digitalSignature?: string;
  ipAddress?: string;
  metadata?: Record<string, any>;
}

export interface IncentivePayout extends BaseEntity {
  payoutNumber: string;
  batchId?: string;
  employeeId: string;
  amount: number;
  currency: string;
  payoutDate: Date;
  scheduledDate: Date;
  status: PayoutStatus;
  paymentMethod: 'bank_transfer' | 'check' | 'cash' | 'salary_addition' | 'digital_wallet';
  bankDetails?: BankDetails;
  transactionReference?: string;
  processedBy?: string;
  processedAt?: Date;
  failureReason?: string;
  retryCount: number;
  maxRetries: number;
  triggers: PayoutTrigger[];
  taxes: PayoutTax[];
  deductions: PayoutDeduction[];
  netAmount: number;
  metadata?: Record<string, any>;
}

export interface PayoutTrigger {
  triggerId: string;
  schemeId: string;
  schemeName: string;
  amount: number;
  calculatedAt: Date;
  eligibleAmount: number;
}

export interface PayoutTax {
  taxType: string;
  taxRate: number;
  taxableAmount: number;
  taxAmount: number;
  jurisdiction?: string;
}

export interface PayoutDeduction {
  type: 'clawback' | 'advance_recovery' | 'loan_emi' | 'other';
  description: string;
  amount: number;
  reference?: string;
}

export interface IncentiveClawback extends BaseEntity {
  clawbackNumber: string;
  originalPayoutId: string;
  originalPayout?: IncentivePayout;
  triggerId?: string;
  trigger?: IncentiveTrigger;
  clawbackReason: ClawbackReason;
  clawbackAmount: number;
  currency: string;
  clawbackDate: Date;
  recoveryMethod: 'salary_deduction' | 'direct_recovery' | 'installments' | 'write_off';
  status: ClawbackStatus;
  approvalRequired: boolean;
  approvedBy?: string;
  approvedAt?: Date;
  recoveredAmount: number;
  outstandingAmount: number;
  installmentPlan?: ClawbackInstallment[];
  notes?: string;
  metadata?: Record<string, any>;
}

export interface ClawbackInstallment {
  installmentNumber: number;
  dueDate: Date;
  amount: number;
  status: 'pending' | 'recovered' | 'partial' | 'overdue' | 'waived';
  recoveredAmount?: number;
  recoveredDate?: Date;
  method?: string;
}

export interface IncentiveReport extends BaseEntity {
  reportType: 'scheme_performance' | 'payout_summary' | 'risk_analysis' | 'clawback_summary' | 'employee_earnings';
  title: string;
  description?: string;
  parameters: Record<string, any>;
  filters: ReportFilter[];
  dateRange: DateRange;
  generatedBy: string;
  data: any;
  summary: IncentiveReportSummary;
  aggregations: ReportAggregation[];
  trends: ReportTrend[];
}

export interface ReportFilter {
  field: string;
  operator: string;
  value: any;
  display: string;
}

export interface DateRange {
  startDate: Date;
  endDate: Date;
  period: 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'yearly' | 'custom';
}

export interface IncentiveReportSummary {
  totalSchemes: number;
  activeSchemes: number;
  totalTriggers: number;
  approvedTriggers: number;
  totalPayout: number;
  currency: string;
  averageIncentive: number;
  topEarners: TopEarner[];
  topSchemes: TopScheme[];
}

export interface TopEarner {
  employeeId: string;
  employeeName?: string;
  totalEarnings: number;
  triggerCount: number;
  averageIncentive: number;
}

export interface TopScheme {
  schemeId: string;
  schemeName: string;
  totalPayout: number;
  participantCount: number;
  averagePayout: number;
}

export interface ReportAggregation {
  groupBy: string;
  metrics: Record<string, number>;
  count: number;
}

export interface ReportTrend {
  period: string;
  value: number;
  change?: number;
  changePercent?: number;
}

export interface IncentiveBudget extends BaseEntity {
  budgetCode: string;
  name: string;
  description?: string;
  fiscalYear: number;
  totalBudget: number;
  allocatedBudget: number;
  spentAmount: number;
  remainingBudget: number;
  currency: string;
  status: 'active' | 'exhausted' | 'suspended' | 'closed';
  allocations: BudgetAllocation[];
  thresholds: BudgetThreshold[];
  alerts: BudgetAlert[];
}

export interface BudgetAllocation {
  schemeId: string;
  schemeName: string;
  allocatedAmount: number;
  spentAmount: number;
  utilizationPercent: number;
  lastUpdated: Date;
}

export interface BudgetThreshold {
  percentage: number;
  alertType: 'warning' | 'critical';
  notificationRecipients: string[];
  isTriggered: boolean;
  triggeredAt?: Date;
}

export interface BudgetAlert {
  id: string;
  type: 'threshold_breach' | 'overspend' | 'projection_warning';
  severity: 'low' | 'medium' | 'high';
  message: string;
  triggeredAt: Date;
  acknowledgedBy?: string;
  acknowledgedAt?: Date;
  actionTaken?: string;
}

// ===== INCENTIVE ENUMS =====

export enum IncentiveType {
  SALES_COMMISSION = 'sales_commission',
  PERFORMANCE_BONUS = 'performance_bonus',
  REFERRAL_BONUS = 'referral_bonus',
  ACHIEVEMENT_AWARD = 'achievement_award',
  RETENTION_BONUS = 'retention_bonus',
  VOLUME_INCENTIVE = 'volume_incentive',
  QUALITY_BONUS = 'quality_bonus',
  CUSTOM = 'custom'
}

export enum IncentiveSchemeStatus {
  DRAFT = 'draft',
  PENDING_APPROVAL = 'pending_approval',
  ACTIVE = 'active',
  SUSPENDED = 'suspended',
  EXPIRED = 'expired',
  CANCELLED = 'cancelled'
}

export enum TriggerStatus {
  IDENTIFIED = 'identified',
  VALIDATED = 'validated',
  RISK_ASSESSED = 'risk_assessed',
  PENDING_APPROVAL = 'pending_approval',
  APPROVED = 'approved',
  REJECTED = 'rejected',
  PROCESSED = 'processed',
  FAILED = 'failed',
  CLAWED_BACK = 'clawed_back'
}

export enum ApprovalStatus {
  PENDING = 'pending',
  APPROVED = 'approved',
  REJECTED = 'rejected',
  ESCALATED = 'escalated',
  EXPIRED = 'expired',
  CANCELLED = 'cancelled'
}

export enum PayoutStatus {
  SCHEDULED = 'scheduled',
  PENDING = 'pending',
  PROCESSING = 'processing',
  COMPLETED = 'completed',
  FAILED = 'failed',
  CANCELLED = 'cancelled',
  ON_HOLD = 'on_hold'
}

export enum ClawbackReason {
  ORDER_CANCELLATION = 'order_cancellation',
  REFUND_ISSUED = 'refund_issued',
  CHARGEBACK = 'chargeback',
  FRAUD_DETECTED = 'fraud_detected',
  CALCULATION_ERROR = 'calculation_error',
  POLICY_VIOLATION = 'policy_violation',
  MANUAL_ADJUSTMENT = 'manual_adjustment'
}

export enum ClawbackStatus {
  PENDING = 'pending',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
  PARTIAL = 'partial',
  FAILED = 'failed',
  CANCELLED = 'cancelled',
  WRITTEN_OFF = 'written_off'
}
