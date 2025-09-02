export interface DashboardKPIs {
  salesVelocity: KPIMetric
  liquidityPosition: KPIMetric
  campaignEffectiveness: KPIMetric
  auditRiskScore: KPIMetric
  customerHealth: KPIMetric
  systemHealth: SystemHealth
  alerts: AlertSummary[]
}

export interface KPIMetric {
  value: number
  trend: 'up' | 'down' | 'stable'
  change: number
  unit: string
  timestamp: string
  metadata: Record<string, any>
}

export interface SystemHealth {
  overall: 'healthy' | 'warning' | 'critical'
  services: ServiceStatus[]
  uptime: number
}

export interface ServiceStatus {
  name: string
  status: 'online' | 'offline' | 'degraded'
  responseTime: number
  lastCheck: string
}

export interface AlertSummary {
  id: string
  type: 'info' | 'warning' | 'error' | 'critical'
  title: string
  message: string
  timestamp: string
  source: string
  acknowledged: boolean
}

export interface User {
  id: string
  email: string
  name: string
  role: string
  permissions: string[]
  avatar?: string
}

export interface Order {
  id: string
  orderNumber: string
  supplier: string
  items: OrderItem[]
  totalAmount: number
  status: 'pending' | 'approved' | 'delivered' | 'cancelled'
  createdAt: string
  expectedDelivery?: string
}

export interface OrderItem {
  id: string
  name: string
  quantity: number
  unitPrice: number
  totalPrice: number
  category: string
}

export interface InventoryItem {
  id: string
  name: string
  category: string
  currentStock: number
  minStock: number
  maxStock: number
  unitPrice: number
  totalValue: number
  lastUpdated: string
  supplier: string
}

export interface Customer {
  id: string
  name: string
  email: string
  company?: string
  phone?: string
  status: 'active' | 'inactive' | 'prospect'
  totalValue: number
  lastActivity: string
  healthScore: number
  segments: string[]
}

export interface Campaign {
  id: string
  name: string
  description: string
  type: 'email' | 'sms' | 'push' | 'social'
  status: 'draft' | 'active' | 'paused' | 'completed' | 'stopped'
  startDate: string
  endDate: string
  targetAudience: number
  reached: number
  conversions: number
  revenue: number
  roi: number
  budget: number
  spent: number
  ctr: number
  conversionRate: number
}

export type CampaignType = Campaign['type']
export type CampaignStatus = Campaign['status']

export interface Payment {
  id: string
  amount: number
  currency: string
  status: 'pending' | 'processing' | 'completed' | 'failed' | 'refunded'
  method: 'bank_transfer' | 'credit_card' | 'debit_card' | 'upi' | 'wallet'
  description: string
  date: string
  fromAccount: string
  toAccount: string
  transactionId: string | null
  fees: number
}

export type PaymentMethod = Payment['method']
export type PaymentStatus = Payment['status']

export interface AuditLog {
  id: string
  timestamp: string
  userId: string
  userName: string
  action: string
  resource: string
  details: string
  severity: 'critical' | 'high' | 'medium' | 'low' | 'info'
  ipAddress: string
  userAgent: string
  status: 'success' | 'failed'
}

export interface Role {
  id: string
  name: string
  description: string
  permissions: Permission[]
  userCount: number
  createdAt: string
}

export interface Permission {
  id: string
  name: string
  resource: string
  action: string
  description: string
}

export interface Report {
  id: string
  name: string
  type: 'financial' | 'sales' | 'inventory' | 'audit' | 'custom'
  description: string
  schedule?: 'daily' | 'weekly' | 'monthly' | 'quarterly'
  lastGenerated: string
  nextGeneration?: string
  format: 'pdf' | 'excel' | 'csv'
  recipients: string[]
}

export interface Customer {
  id: string
  name: string
  email: string
  company?: string
  phone?: string
  status: 'active' | 'inactive' | 'prospect'
  totalValue: number
  lastActivity: string
  healthScore: number
  segments: string[]
}

export interface ComplianceCheck {
  id: string
  programId: string
  checkType: string
  status: 'passed' | 'failed' | 'warning'
  score: number
  issues: string[]
  lastChecked: string
  nextCheck: string
}

export interface ReferralCompliance {
  id: string
  referralId: string
  customerName: string
  referrerName: string
  complianceStatus: 'compliant' | 'pending' | 'non_compliant'
  checks: ComplianceCheck[]
  lastReview: string
  notes?: string
}

export interface ReferralProgram {
  id: string
  name: string
  description: string
  rewardAmount: number
  maxRewards: number
  validityPeriod: number
  status: 'active' | 'inactive'
  complianceStatus: 'compliant' | 'under-review' | 'non-compliant'
  totalReferrals: number
  totalRewards: number
  lastReviewDate: string
  createdAt: string
}

export interface ReferralTransaction {
  id: string
  programId: string
  referrerId: string
  refereeId: string
  amount: number
  status: 'pending' | 'completed' | 'failed'
  createdAt: string
  processedAt?: string
}

export interface SecurityEvent {
  id: string
  type: string
  severity: 'critical' | 'high' | 'medium' | 'low'
  description: string
  source: string
  timestamp: string
  status: 'investigating' | 'resolved' | 'blocked'
  affectedUsers: string[]
}

export interface RiskAssessment {
  id: string
  category: string
  title: string
  description: string
  riskLevel: 'critical' | 'high' | 'medium' | 'low'
  score: number
  findings: string[]
  recommendations: string[]
  assessor: string
  assessmentDate: string
  nextReview: string
  status: 'in-progress' | 'completed'
}
