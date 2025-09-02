'use client'

import { useState, useMemo } from 'react'
import {
  PlusIcon,
  MagnifyingGlassIcon,
  FunnelIcon,
  EyeIcon,
  BanknotesIcon,
  CreditCardIcon,
  ArrowUpIcon,
  ArrowDownIcon,
  ClockIcon,
  CheckCircleIcon,
  XCircleIcon,
  ExclamationTriangleIcon,
} from '@heroicons/react/24/outline'
import { formatCurrency, formatDate, cn } from '@/lib/utils'
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts'
import type { Payment, PaymentMethod, PaymentStatus } from '@/types'

// Mock data
const mockPayments: Payment[] = [
  {
    id: 'PAY-001',
    amount: 25000,
    currency: 'INR',
    status: 'completed',
    method: 'bank_transfer',
    description: 'Invoice INV-2024-001 payment',
    date: '2024-01-20T10:30:00Z',
    fromAccount: 'John Smith - TechCorp Solutions',
    toAccount: 'APEnt Business Account',
    transactionId: 'TXN-ABC123456',
    fees: 150,
  },
  {
    id: 'PAY-002',
    amount: 12500,
    currency: 'INR',
    status: 'pending',
    method: 'upi',
    description: 'Procurement order PO-2024-015',
    date: '2024-01-21T14:15:00Z',
    fromAccount: 'Sarah Johnson - Innovation Startup',
    toAccount: 'APEnt Business Account',
    transactionId: null,
    fees: 50,
  },
  {
    id: 'PAY-003',
    amount: 75000,
    currency: 'INR',
    status: 'failed',
    method: 'credit_card',
    description: 'Annual subscription renewal',
    date: '2024-01-19T09:45:00Z',
    fromAccount: 'Michael Brown - Global Manufacturing',
    toAccount: 'APEnt Subscription Account',
    transactionId: null,
    fees: 2250,
  },
  {
    id: 'PAY-004',
    amount: 8750,
    currency: 'INR',
    status: 'completed',
    method: 'wallet',
    description: 'Service charges Q1 2024',
    date: '2024-01-18T16:20:00Z',
    fromAccount: 'Emma Davis - Retail Chain Solutions',
    toAccount: 'APEnt Service Account',
    transactionId: 'TXN-DEF789012',
    fees: 87.5,
  },
  {
    id: 'PAY-005',
    amount: 45000,
    currency: 'INR',
    status: 'processing',
    method: 'bank_transfer',
    description: 'Bulk order payment',
    date: '2024-01-22T11:00:00Z',
    fromAccount: 'David Wilson - Professional Consulting',
    toAccount: 'APEnt Business Account',
    transactionId: null,
    fees: 225,
  },
]

// Mock data for charts
const paymentTrendsData = [
  { date: '2024-01-15', amount: 125000, transactions: 15 },
  { date: '2024-01-16', amount: 95000, transactions: 12 },
  { date: '2024-01-17', amount: 156000, transactions: 18 },
  { date: '2024-01-18', amount: 87000, transactions: 10 },
  { date: '2024-01-19', amount: 178000, transactions: 22 },
  { date: '2024-01-20', amount: 143000, transactions: 16 },
  { date: '2024-01-21', amount: 167000, transactions: 19 },
]

const paymentMethodData = [
  { name: 'Bank Transfer', value: 35, color: '#1E834C' },
  { name: 'UPI', value: 28, color: '#1E2E9B' },
  { name: 'Credit Card', value: 22, color: '#F29F05' },
  { name: 'Wallet', value: 15, color: '#6366F1' },
]

function getStatusConfig(status: PaymentStatus) {
  switch (status) {
    case 'completed':
      return { 
        color: 'bg-green-100 text-green-800', 
        icon: CheckCircleIcon, 
        label: 'Completed' 
      }
    case 'pending':
      return { 
        color: 'bg-yellow-100 text-yellow-800', 
        icon: ClockIcon, 
        label: 'Pending' 
      }
    case 'processing':
      return { 
        color: 'bg-blue-100 text-blue-800', 
        icon: ClockIcon, 
        label: 'Processing' 
      }
    case 'failed':
      return { 
        color: 'bg-red-100 text-red-800', 
        icon: XCircleIcon, 
        label: 'Failed' 
      }
    case 'refunded':
      return { 
        color: 'bg-gray-100 text-gray-800', 
        icon: ArrowUpIcon, 
        label: 'Refunded' 
      }
    default:
      return { 
        color: 'bg-gray-100 text-gray-800', 
        icon: ExclamationTriangleIcon, 
        label: 'Unknown' 
      }
  }
}

function getMethodConfig(method: PaymentMethod) {
  switch (method) {
    case 'bank_transfer':
      return { icon: BanknotesIcon, label: 'Bank Transfer' }
    case 'credit_card':
      return { icon: CreditCardIcon, label: 'Credit Card' }
    case 'debit_card':
      return { icon: CreditCardIcon, label: 'Debit Card' }
    case 'upi':
      return { icon: ArrowUpIcon, label: 'UPI' }
    case 'wallet':
      return { icon: BanknotesIcon, label: 'Wallet' }
    default:
      return { icon: BanknotesIcon, label: 'Other' }
  }
}

interface PaymentTableProps {
  payments: Payment[]
  onViewPayment: (payment: Payment) => void
}

function PaymentTable({ payments, onViewPayment }: PaymentTableProps) {
  return (
    <div className="card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Transaction
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Amount
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Method
              </th>
              <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                Status
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Accounts
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Date
              </th>
              <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {payments.map((payment) => {
              const statusConfig = getStatusConfig(payment.status)
              const methodConfig = getMethodConfig(payment.method)
              const StatusIcon = statusConfig.icon
              const MethodIcon = methodConfig.icon
              
              return (
                <tr key={payment.id} className="table-row">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div>
                      <div className="text-sm font-medium text-gray-900">{payment.id}</div>
                      <div className="text-sm text-gray-500 truncate max-w-xs" title={payment.description}>
                        {payment.description}
                      </div>
                      {payment.transactionId && (
                        <div className="text-xs text-gray-400">TXN: {payment.transactionId}</div>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm font-bold text-gray-900">
                      {formatCurrency(payment.amount, payment.currency)}
                    </div>
                    {payment.fees > 0 && (
                      <div className="text-xs text-gray-500">
                        Fee: {formatCurrency(payment.fees, payment.currency)}
                      </div>
                    )}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center text-sm text-gray-900">
                      <MethodIcon className="w-4 h-4 mr-2 text-gray-400" />
                      {methodConfig.label}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-center">
                    <span className={cn(
                      'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium',
                      statusConfig.color
                    )}>
                      <StatusIcon className="w-3 h-3 mr-1" />
                      {statusConfig.label}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <div className="text-sm">
                      <div className="text-gray-900 flex items-center">
                        <ArrowUpIcon className="w-3 h-3 mr-1 text-gray-400" />
                        <span className="truncate max-w-32" title={payment.fromAccount}>
                          {payment.fromAccount}
                        </span>
                      </div>
                      <div className="text-gray-500 flex items-center mt-1">
                        <ArrowDownIcon className="w-3 h-3 mr-1 text-gray-400" />
                        <span className="truncate max-w-32" title={payment.toAccount}>
                          {payment.toAccount}
                        </span>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {formatDate(payment.date)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                    <button
                      onClick={() => onViewPayment(payment)}
                      className="text-primary-600 hover:text-primary-900"
                      title="View Details"
                    >
                      <EyeIcon className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

interface PaymentDetailModalProps {
  payment: Payment | null
  isOpen: boolean
  onClose: () => void
}

function PaymentDetailModal({ payment, isOpen, onClose }: PaymentDetailModalProps) {
  if (!isOpen || !payment) return null

  const statusConfig = getStatusConfig(payment.status)
  const methodConfig = getMethodConfig(payment.method)
  const StatusIcon = statusConfig.icon
  const MethodIcon = methodConfig.icon

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="flex items-center justify-center min-h-screen p-4">
        <div className="fixed inset-0 bg-black bg-opacity-25" onClick={onClose} />
        <div className="relative bg-white rounded-lg shadow-xl max-w-2xl w-full">
          <div className="px-6 py-4 border-b border-gray-200">
            <h3 className="text-lg font-medium text-gray-900">Payment Details</h3>
          </div>
          
          <div className="px-6 py-4 space-y-4">
            {/* Payment Header */}
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-xl font-bold text-gray-900">{payment.id}</h4>
                <p className="text-sm text-gray-600 mt-1">{payment.description}</p>
              </div>
              <div className="text-right">
                <span className={cn(
                  'inline-flex items-center px-3 py-1 rounded-full text-sm font-medium',
                  statusConfig.color
                )}>
                  <StatusIcon className="w-4 h-4 mr-1" />
                  {statusConfig.label}
                </span>
              </div>
            </div>

            {/* Amount & Method */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700">Amount</label>
                <p className="text-2xl font-bold text-primary-600">
                  {formatCurrency(payment.amount, payment.currency)}
                </p>
                {payment.fees > 0 && (
                  <p className="text-sm text-gray-500">
                    + {formatCurrency(payment.fees, payment.currency)} fees
                  </p>
                )}
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Payment Method</label>
                <p className="text-lg font-medium text-gray-900 flex items-center mt-2">
                  <MethodIcon className="w-5 h-5 mr-2 text-gray-400" />
                  {methodConfig.label}
                </p>
              </div>
            </div>

            {/* Account Information */}
            <div className="space-y-3">
              <div>
                <label className="block text-sm font-medium text-gray-700">From Account</label>
                <p className="text-sm text-gray-900 flex items-center">
                  <ArrowUpIcon className="w-4 h-4 mr-2 text-gray-400" />
                  {payment.fromAccount}
                </p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">To Account</label>
                <p className="text-sm text-gray-900 flex items-center">
                  <ArrowDownIcon className="w-4 h-4 mr-2 text-gray-400" />
                  {payment.toAccount}
                </p>
              </div>
            </div>

            {/* Transaction Details */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700">Date & Time</label>
                <p className="text-sm text-gray-900">{formatDate(payment.date)}</p>
              </div>
              {payment.transactionId && (
                <div>
                  <label className="block text-sm font-medium text-gray-700">Transaction ID</label>
                  <p className="text-sm text-gray-900 font-mono">{payment.transactionId}</p>
                </div>
              )}
            </div>

            {/* Status Timeline */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-3">Payment Timeline</label>
              <div className="space-y-2">
                <div className="flex items-center">
                  <div className="flex-shrink-0">
                    <CheckCircleIcon className="w-5 h-5 text-green-500" />
                  </div>
                  <div className="ml-3">
                    <p className="text-sm font-medium text-gray-900">Payment Initiated</p>
                    <p className="text-xs text-gray-500">{formatDate(payment.date)}</p>
                  </div>
                </div>
                
                {payment.status === 'completed' && (
                  <div className="flex items-center">
                    <div className="flex-shrink-0">
                      <CheckCircleIcon className="w-5 h-5 text-green-500" />
                    </div>
                    <div className="ml-3">
                      <p className="text-sm font-medium text-gray-900">Payment Completed</p>
                      <p className="text-xs text-gray-500">Transaction processed successfully</p>
                    </div>
                  </div>
                )}
                
                {payment.status === 'failed' && (
                  <div className="flex items-center">
                    <div className="flex-shrink-0">
                      <XCircleIcon className="w-5 h-5 text-red-500" />
                    </div>
                    <div className="ml-3">
                      <p className="text-sm font-medium text-gray-900">Payment Failed</p>
                      <p className="text-xs text-gray-500">Please check payment details and retry</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="px-6 py-4 border-t border-gray-200 flex justify-end space-x-3">
            <button
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
            >
              Close
            </button>
            {payment.status === 'failed' && (
              <button className="btn-accent">
                Retry Payment
              </button>
            )}
            <button className="btn-primary">
              Download Receipt
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function Payments() {
  const [payments] = useState<Payment[]>(mockPayments)
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [methodFilter, setMethodFilter] = useState<string>('all')
  const [selectedPayment, setSelectedPayment] = useState<Payment | null>(null)
  const [showPaymentDetail, setShowPaymentDetail] = useState(false)

  const filteredPayments = useMemo(() => {
    return payments.filter(payment => {
      const matchesSearch = payment.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           payment.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           payment.fromAccount.toLowerCase().includes(searchTerm.toLowerCase())
      const matchesStatus = statusFilter === 'all' || payment.status === statusFilter
      const matchesMethod = methodFilter === 'all' || payment.method === methodFilter
      return matchesSearch && matchesStatus && matchesMethod
    })
  }, [payments, searchTerm, statusFilter, methodFilter])

  const handleViewPayment = (payment: Payment) => {
    setSelectedPayment(payment)
    setShowPaymentDetail(true)
  }

  // Calculate summary stats
  const totalAmount = payments.reduce((sum, payment) => sum + payment.amount, 0)
  const completedPayments = payments.filter(payment => payment.status === 'completed').length
  const pendingPayments = payments.filter(payment => payment.status === 'pending' || payment.status === 'processing').length
  const failedPayments = payments.filter(payment => payment.status === 'failed').length
  const totalFees = payments.reduce((sum, payment) => sum + payment.fees, 0)

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Payments & Transactions</h1>
          <p className="mt-1 text-sm text-gray-600">
            Monitor payment flows, track transactions, and manage financial operations
          </p>
        </div>
        <div className="flex space-x-2">
          <button className="btn-accent">
            <PlusIcon className="w-4 h-4 mr-2" />
            New Payment
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="card">
          <div className="flex items-center">
            <div className="p-2 bg-primary-100 rounded-lg">
              <BanknotesIcon className="w-6 h-6 text-primary-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Total Volume</p>
              <p className="text-2xl font-bold text-gray-900">{formatCurrency(totalAmount)}</p>
            </div>
          </div>
        </div>
        
        <div className="card">
          <div className="flex items-center">
            <div className="p-2 bg-green-100 rounded-lg">
              <CheckCircleIcon className="w-6 h-6 text-green-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Completed</p>
              <p className="text-2xl font-bold text-gray-900">{completedPayments}</p>
            </div>
          </div>
        </div>
        
        <div className="card">
          <div className="flex items-center">
            <div className="p-2 bg-yellow-100 rounded-lg">
              <ClockIcon className="w-6 h-6 text-yellow-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Pending</p>
              <p className="text-2xl font-bold text-gray-900">{pendingPayments}</p>
            </div>
          </div>
        </div>
        
        <div className="card">
          <div className="flex items-center">
            <div className="p-2 bg-red-100 rounded-lg">
              <XCircleIcon className="w-6 h-6 text-red-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Failed</p>
              <p className="text-2xl font-bold text-gray-900">{failedPayments}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Payment Trends</h3>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={paymentTrendsData}>
                <defs>
                  <linearGradient id="paymentGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#1E834C" stopOpacity={0.8}/>
                    <stop offset="95%" stopColor="#1E834C" stopOpacity={0.1}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis 
                  dataKey="date" 
                  tickFormatter={(value) => new Date(value).toLocaleDateString()}
                />
                <YAxis tickFormatter={(value) => `₹${value/1000}K`} />
                <Tooltip 
                  labelFormatter={(value) => new Date(value).toLocaleDateString()}
                  formatter={(value: any, name) => [
                    name === 'amount' ? formatCurrency(value) : value,
                    name === 'amount' ? 'Amount' : 'Transactions'
                  ]}
                />
                <Area 
                  type="monotone" 
                  dataKey="amount" 
                  stroke="#1E834C" 
                  fillOpacity={1} 
                  fill="url(#paymentGradient)" 
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
        
        <div className="card">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Payment Methods</h3>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={paymentMethodData}
                  cx="50%"
                  cy="50%"
                  outerRadius={100}
                  fill="#8884d8"
                  dataKey="value"
                  label={({ name, value }) => `${name}: ${value}%`}
                >
                  {paymentMethodData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip formatter={(value: any) => [`${value}%`, 'Usage']} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between space-y-3 sm:space-y-0 sm:space-x-4">
        <div className="relative flex-1 max-w-lg">
          <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
          <input
            type="text"
            placeholder="Search payments..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10 input-field"
          />
        </div>
        <div className="flex items-center space-x-3">
          <div className="flex items-center space-x-2">
            <FunnelIcon className="w-5 h-5 text-gray-400" />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="input-field w-auto"
            >
              <option value="all">All Status</option>
              <option value="completed">Completed</option>
              <option value="pending">Pending</option>
              <option value="processing">Processing</option>
              <option value="failed">Failed</option>
            </select>
          </div>
          <select
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value)}
            className="input-field w-auto"
          >
            <option value="all">All Methods</option>
            <option value="bank_transfer">Bank Transfer</option>
            <option value="credit_card">Credit Card</option>
            <option value="upi">UPI</option>
            <option value="wallet">Wallet</option>
          </select>
        </div>
      </div>

      {/* Payments Table */}
      <PaymentTable
        payments={filteredPayments}
        onViewPayment={handleViewPayment}
      />

      {/* Payment Detail Modal */}
      <PaymentDetailModal
        payment={selectedPayment}
        isOpen={showPaymentDetail}
        onClose={() => {
          setShowPaymentDetail(false)
          setSelectedPayment(null)
        }}
      />
    </div>
  )
}
