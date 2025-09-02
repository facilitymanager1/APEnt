'use client'

import { useState, useMemo } from 'react'
import {
  PlusIcon,
  MagnifyingGlassIcon,
  FunnelIcon,
  EyeIcon,
  PencilIcon,
  CheckCircleIcon,
  XCircleIcon,
  ExclamationTriangleIcon,
  DocumentTextIcon,
  ShieldCheckIcon,
  ClockIcon,
  UserIcon,
  BanknotesIcon,
  ChartBarIcon,
} from '@heroicons/react/24/outline'
import { LineChart, Line, AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts'
import { formatDate, formatCurrency, cn } from '@/lib/utils'
import type { ReferralProgram, ComplianceCheck, ReferralTransaction } from '@/types'

// Mock data
const mockReferralPrograms: ReferralProgram[] = [
  {
    id: 'REF-001',
    name: 'Customer Referral Program',
    description: 'Standard customer referral rewards program',
    rewardAmount: 500,
    maxRewards: 10000,
    validityPeriod: 90,
    status: 'active',
    complianceStatus: 'compliant',
    totalReferrals: 145,
    totalRewards: 72500,
    lastReviewDate: '2024-01-15T00:00:00Z',
    createdAt: '2024-01-01T00:00:00Z',
  },
  {
    id: 'REF-002',
    name: 'Premium Partner Program',
    description: 'High-value partner referral program with tiered rewards',
    rewardAmount: 2000,
    maxRewards: 50000,
    validityPeriod: 180,
    status: 'active',
    complianceStatus: 'under-review',
    totalReferrals: 32,
    totalRewards: 64000,
    lastReviewDate: '2024-01-10T00:00:00Z',
    createdAt: '2023-12-01T00:00:00Z',
  },
  {
    id: 'REF-003',
    name: 'Employee Referral Scheme',
    description: 'Internal employee referral incentive program',
    rewardAmount: 1000,
    maxRewards: 20000,
    validityPeriod: 365,
    status: 'active',
    complianceStatus: 'compliant',
    totalReferrals: 87,
    totalRewards: 87000,
    lastReviewDate: '2024-01-12T00:00:00Z',
    createdAt: '2023-11-15T00:00:00Z',
  },
  {
    id: 'REF-004',
    name: 'Seasonal Campaign',
    description: 'Limited-time holiday referral campaign',
    rewardAmount: 750,
    maxRewards: 15000,
    validityPeriod: 30,
    status: 'inactive',
    complianceStatus: 'non-compliant',
    totalReferrals: 203,
    totalRewards: 152250,
    lastReviewDate: '2024-01-05T00:00:00Z',
    createdAt: '2023-12-20T00:00:00Z',
  },
]

const mockComplianceChecks: ComplianceCheck[] = [
  {
    id: 'CHK-001',
    programId: 'REF-001',
    checkType: 'regulatory',
    status: 'passed',
    score: 95,
    issues: [],
    lastChecked: '2024-01-15T00:00:00Z',
    nextCheck: '2024-04-15T00:00:00Z',
  },
  {
    id: 'CHK-002',
    programId: 'REF-002',
    checkType: 'financial',
    status: 'warning',
    score: 78,
    issues: ['High reward amounts require additional documentation', 'Missing tax compliance forms'],
    lastChecked: '2024-01-10T00:00:00Z',
    nextCheck: '2024-02-10T00:00:00Z',
  },
  {
    id: 'CHK-003',
    programId: 'REF-003',
    checkType: 'operational',
    status: 'passed',
    score: 88,
    issues: [],
    lastChecked: '2024-01-12T00:00:00Z',
    nextCheck: '2024-04-12T00:00:00Z',
  },
  {
    id: 'CHK-004',
    programId: 'REF-004',
    checkType: 'regulatory',
    status: 'failed',
    score: 42,
    issues: ['Exceeds maximum reward limits', 'Missing disclosure statements', 'Inadequate fraud prevention'],
    lastChecked: '2024-01-05T00:00:00Z',
    nextCheck: '2024-01-20T00:00:00Z',
  },
]

const mockTransactions: ReferralTransaction[] = [
  {
    id: 'TXN-001',
    programId: 'REF-001',
    referrerId: 'USER-123',
    refereeId: 'USER-456',
    amount: 500,
    status: 'completed',
    createdAt: '2024-01-20T00:00:00Z',
    processedAt: '2024-01-21T00:00:00Z',
  },
  {
    id: 'TXN-002',
    programId: 'REF-002',
    referrerId: 'USER-789',
    refereeId: 'USER-101',
    amount: 2000,
    status: 'pending',
    createdAt: '2024-01-19T00:00:00Z',
  },
  {
    id: 'TXN-003',
    programId: 'REF-003',
    referrerId: 'USER-234',
    refereeId: 'USER-567',
    amount: 1000,
    status: 'completed',
    createdAt: '2024-01-18T00:00:00Z',
    processedAt: '2024-01-19T00:00:00Z',
  },
]

// Chart data
const complianceData = [
  { month: 'Jul', score: 85, issues: 3 },
  { month: 'Aug', score: 88, issues: 2 },
  { month: 'Sep', score: 82, issues: 5 },
  { month: 'Oct', score: 90, issues: 1 },
  { month: 'Nov', score: 87, issues: 3 },
  { month: 'Dec', score: 91, issues: 2 },
  { month: 'Jan', score: 89, issues: 4 },
]

const referralData = [
  { month: 'Jul', referrals: 28, rewards: 18500 },
  { month: 'Aug', rewards: 22000, referrals: 34 },
  { month: 'Sep', referrals: 41, rewards: 28750 },
  { month: 'Oct', referrals: 38, rewards: 31200 },
  { month: 'Nov', referrals: 45, rewards: 35600 },
  { month: 'Dec', referrals: 52, rewards: 42300 },
  { month: 'Jan', referrals: 47, rewards: 38900 },
]

const statusDistribution = [
  { name: 'Compliant', value: 2, color: '#1E834C' },
  { name: 'Under Review', value: 1, color: '#F29F05' },
  { name: 'Non-Compliant', value: 1, color: '#DC2626' },
]

function getComplianceColor(status: string) {
  switch (status) {
    case 'compliant':
      return 'bg-green-100 text-green-800'
    case 'under-review':
      return 'bg-yellow-100 text-yellow-800'
    case 'non-compliant':
      return 'bg-red-100 text-red-800'
    default:
      return 'bg-gray-100 text-gray-800'
  }
}

function getCheckStatusColor(status: string) {
  switch (status) {
    case 'passed':
      return 'text-green-600'
    case 'warning':
      return 'text-yellow-600'
    case 'failed':
      return 'text-red-600'
    default:
      return 'text-gray-600'
  }
}

function getCheckStatusIcon(status: string) {
  switch (status) {
    case 'passed':
      return CheckCircleIcon
    case 'warning':
      return ExclamationTriangleIcon
    case 'failed':
      return XCircleIcon
    default:
      return ClockIcon
  }
}

interface ProgramTableProps {
  programs: ReferralProgram[]
  onViewProgram: (program: ReferralProgram) => void
  onEditProgram: (program: ReferralProgram) => void
}

function ProgramTable({ programs, onViewProgram, onEditProgram }: ProgramTableProps) {
  return (
    <div className="card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Program Details
              </th>
              <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                Rewards
              </th>
              <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                Performance
              </th>
              <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                Compliance
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Last Review
              </th>
              <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {programs.map((program) => (
              <tr key={program.id} className="table-row">
                <td className="px-6 py-4">
                  <div>
                    <div className="text-sm font-medium text-gray-900">{program.name}</div>
                    <div className="text-sm text-gray-500 max-w-xs truncate" title={program.description}>
                      {program.description}
                    </div>
                    <div className="flex items-center mt-1">
                      <span className={cn(
                        'inline-flex items-center px-2 py-0.5 rounded text-xs font-medium mr-2',
                        program.status === 'active' ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
                      )}>
                        {program.status}
                      </span>
                      <span className="text-xs text-gray-400">{program.id}</span>
                    </div>
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-center">
                  <div>
                    <div className="text-sm font-medium text-gray-900">
                      {formatCurrency(program.rewardAmount)}
                    </div>
                    <div className="text-xs text-gray-500">
                      Max: {formatCurrency(program.maxRewards)}
                    </div>
                    <div className="text-xs text-gray-500">
                      {program.validityPeriod} days
                    </div>
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-center">
                  <div>
                    <div className="text-sm font-medium text-gray-900">{program.totalReferrals}</div>
                    <div className="text-xs text-gray-500">referrals</div>
                    <div className="text-sm font-medium text-primary-600 mt-1">
                      {formatCurrency(program.totalRewards)}
                    </div>
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-center">
                  <span className={cn(
                    'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium',
                    getComplianceColor(program.complianceStatus)
                  )}>
                    {program.complianceStatus === 'compliant' && <CheckCircleIcon className="w-3 h-3 mr-1" />}
                    {program.complianceStatus === 'under-review' && <ExclamationTriangleIcon className="w-3 h-3 mr-1" />}
                    {program.complianceStatus === 'non-compliant' && <XCircleIcon className="w-3 h-3 mr-1" />}
                    {program.complianceStatus}
                  </span>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                  {formatDate(program.lastReviewDate, 'short')}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                  <div className="flex justify-end space-x-2">
                    <button
                      onClick={() => onViewProgram(program)}
                      className="text-primary-600 hover:text-primary-900"
                      title="View Program Details"
                    >
                      <EyeIcon className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => onEditProgram(program)}
                      className="text-secondary-600 hover:text-secondary-900"
                      title="Edit Program"
                    >
                      <PencilIcon className="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

interface ComplianceTableProps {
  checks: ComplianceCheck[]
  programs: ReferralProgram[]
}

function ComplianceTable({ checks, programs }: ComplianceTableProps) {
  const programMap = useMemo(() => {
    return programs.reduce((acc, program) => {
      acc[program.id] = program
      return acc
    }, {} as Record<string, ReferralProgram>)
  }, [programs])

  return (
    <div className="card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Program
              </th>
              <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                Check Type
              </th>
              <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                Status
              </th>
              <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                Score
              </th>
              <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                Issues
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Next Check
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {checks.map((check) => {
              const program = programMap[check.programId]
              const StatusIcon = getCheckStatusIcon(check.status)
              
              return (
                <tr key={check.id} className="table-row">
                  <td className="px-6 py-4">
                    <div>
                      <div className="text-sm font-medium text-gray-900">
                        {program?.name || 'Unknown Program'}
                      </div>
                      <div className="text-xs text-gray-400">{check.programId}</div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-center">
                    <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-800 capitalize">
                      {check.checkType}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-center">
                    <div className={cn('flex items-center justify-center', getCheckStatusColor(check.status))}>
                      <StatusIcon className="w-4 h-4 mr-1" />
                      <span className="text-xs font-medium capitalize">{check.status}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-center">
                    <div className="flex items-center justify-center">
                      <div className={cn(
                        'text-sm font-bold',
                        check.score >= 90 ? 'text-green-600' :
                        check.score >= 70 ? 'text-yellow-600' : 'text-red-600'
                      )}>
                        {check.score}
                      </div>
                      <span className="text-xs text-gray-500 ml-1">/100</span>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-center">
                    <div className="text-sm font-medium text-gray-900">{check.issues.length}</div>
                    {check.issues.length > 0 && (
                      <div className="text-xs text-red-600 mt-1 max-w-xs truncate" title={check.issues.join(', ')}>
                        {check.issues[0]}
                        {check.issues.length > 1 && ` +${check.issues.length - 1} more`}
                      </div>
                    )}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {formatDate(check.nextCheck, 'short')}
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

interface ProgramDetailModalProps {
  program: ReferralProgram | null
  isOpen: boolean
  onClose: () => void
  checks: ComplianceCheck[]
}

function ProgramDetailModal({ program, isOpen, onClose, checks }: ProgramDetailModalProps) {
  if (!isOpen || !program) return null

  const programChecks = checks.filter(check => check.programId === program.id)

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="flex items-center justify-center min-h-screen p-4">
        <div className="fixed inset-0 bg-black bg-opacity-25" onClick={onClose} />
        <div className="relative bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
          <div className="px-6 py-4 border-b border-gray-200">
            <h3 className="text-lg font-medium text-gray-900">Referral Program Details</h3>
          </div>
          
          <div className="px-6 py-4 space-y-6">
            {/* Program Header */}
            <div>
              <div className="flex items-center justify-between">
                <h4 className="text-xl font-bold text-gray-900">{program.name}</h4>
                <span className={cn(
                  'inline-flex items-center px-3 py-1 rounded-full text-sm font-medium',
                  getComplianceColor(program.complianceStatus)
                )}>
                  {program.complianceStatus}
                </span>
              </div>
              <p className="text-sm text-gray-600 mt-1">{program.description}</p>
              <p className="text-xs text-gray-400 mt-1">{program.id}</p>
            </div>

            {/* Program Stats */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="text-center p-4 bg-primary-50 rounded-lg">
                <div className="text-2xl font-bold text-primary-600">{program.totalReferrals}</div>
                <div className="text-sm text-gray-600">Total Referrals</div>
              </div>
              <div className="text-center p-4 bg-secondary-50 rounded-lg">
                <div className="text-2xl font-bold text-secondary-600">{formatCurrency(program.totalRewards)}</div>
                <div className="text-sm text-gray-600">Total Rewards</div>
              </div>
              <div className="text-center p-4 bg-accent-50 rounded-lg">
                <div className="text-2xl font-bold text-accent-600">{formatCurrency(program.rewardAmount)}</div>
                <div className="text-sm text-gray-600">Reward Amount</div>
              </div>
              <div className="text-center p-4 bg-gray-50 rounded-lg">
                <div className="text-2xl font-bold text-gray-600">{program.validityPeriod}</div>
                <div className="text-sm text-gray-600">Validity (Days)</div>
              </div>
            </div>

            {/* Compliance Checks */}
            <div>
              <h5 className="text-lg font-medium text-gray-900 mb-3">Compliance History</h5>
              {programChecks.length > 0 ? (
                <div className="space-y-3">
                  {programChecks.map((check) => {
                    const StatusIcon = getCheckStatusIcon(check.status)
                    return (
                      <div key={check.id} className="border rounded-lg p-4">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center">
                            <StatusIcon className={cn('w-5 h-5 mr-2', getCheckStatusColor(check.status))} />
                            <div>
                              <div className="text-sm font-medium text-gray-900 capitalize">
                                {check.checkType} Check
                              </div>
                              <div className="text-xs text-gray-500">
                                Last checked: {formatDate(check.lastChecked)}
                              </div>
                            </div>
                          </div>
                          <div className="text-right">
                            <div className={cn(
                              'text-lg font-bold',
                              check.score >= 90 ? 'text-green-600' :
                              check.score >= 70 ? 'text-yellow-600' : 'text-red-600'
                            )}>
                              {check.score}/100
                            </div>
                            <div className="text-xs text-gray-500">Score</div>
                          </div>
                        </div>
                        
                        {check.issues.length > 0 && (
                          <div className="mt-3 pt-3 border-t border-gray-200">
                            <div className="text-sm font-medium text-red-600 mb-2">Issues Found:</div>
                            <ul className="space-y-1">
                              {check.issues.map((issue, index) => (
                                <li key={index} className="text-xs text-red-600 flex items-start">
                                  <ExclamationTriangleIcon className="w-3 h-3 mr-1 mt-0.5 flex-shrink-0" />
                                  {issue}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                        
                        <div className="mt-3 pt-3 border-t border-gray-200 text-xs text-gray-500">
                          Next check scheduled: {formatDate(check.nextCheck)}
                        </div>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <div className="text-center py-8 text-gray-500">
                  <DocumentTextIcon className="w-12 h-12 mx-auto mb-4 text-gray-300" />
                  <p>No compliance checks found for this program</p>
                </div>
              )}
            </div>

            {/* Program Configuration */}
            <div>
              <h5 className="text-lg font-medium text-gray-900 mb-3">Configuration</h5>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700">Status</label>
                  <p className="text-sm text-gray-900 capitalize">{program.status}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Max Rewards</label>
                  <p className="text-sm text-gray-900">{formatCurrency(program.maxRewards)}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Created</label>
                  <p className="text-sm text-gray-900">{formatDate(program.createdAt)}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Last Review</label>
                  <p className="text-sm text-gray-900">{formatDate(program.lastReviewDate)}</p>
                </div>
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
            <button className="btn-secondary">
              <DocumentTextIcon className="w-4 h-4 mr-2" />
              Generate Report
            </button>
            <button className="btn-primary">
              <PencilIcon className="w-4 h-4 mr-2" />
              Edit Program
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function ReferralCompliance() {
  const [activeTab, setActiveTab] = useState<'programs' | 'compliance' | 'transactions'>('programs')
  const [programs] = useState<ReferralProgram[]>(mockReferralPrograms)
  const [checks] = useState<ComplianceCheck[]>(mockComplianceChecks)
  const [transactions] = useState<ReferralTransaction[]>(mockTransactions)
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [selectedProgram, setSelectedProgram] = useState<ReferralProgram | null>(null)
  const [showProgramDetail, setShowProgramDetail] = useState(false)

  const filteredPrograms = useMemo(() => {
    return programs.filter(program => {
      const matchesSearch = program.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           program.description.toLowerCase().includes(searchTerm.toLowerCase())
      const matchesStatus = !statusFilter || program.complianceStatus === statusFilter
      return matchesSearch && matchesStatus
    })
  }, [programs, searchTerm, statusFilter])

  const handleViewProgram = (program: ReferralProgram) => {
    setSelectedProgram(program)
    setShowProgramDetail(true)
  }

  const handleEditProgram = (program: ReferralProgram) => {
    console.log('Edit program:', program)
  }

  // Calculate summary stats
  const totalPrograms = programs.length
  const activePrograms = programs.filter(p => p.status === 'active').length
  const compliantPrograms = programs.filter(p => p.complianceStatus === 'compliant').length
  const totalReferrals = programs.reduce((sum, p) => sum + p.totalReferrals, 0)
  const totalRewards = programs.reduce((sum, p) => sum + p.totalRewards, 0)
  const avgComplianceScore = Math.round(checks.reduce((sum, c) => sum + c.score, 0) / checks.length)

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Referral Compliance Management</h1>
          <p className="mt-1 text-sm text-gray-600">
            Monitor referral programs, compliance status, and regulatory requirements
          </p>
        </div>
        <div className="flex space-x-2">
          <button className="btn-secondary">
            <DocumentTextIcon className="w-4 h-4 mr-2" />
            Export Report
          </button>
          <button className="btn-primary">
            <PlusIcon className="w-4 h-4 mr-2" />
            New Program
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <div className="card">
          <div className="flex items-center">
            <div className="p-2 bg-primary-100 rounded-lg">
              <ShieldCheckIcon className="w-5 h-5 text-primary-600" />
            </div>
            <div className="ml-3">
              <p className="text-xs font-medium text-gray-600">Total Programs</p>
              <p className="text-lg font-bold text-gray-900">{totalPrograms}</p>
            </div>
          </div>
        </div>
        
        <div className="card">
          <div className="flex items-center">
            <div className="p-2 bg-green-100 rounded-lg">
              <CheckCircleIcon className="w-5 h-5 text-green-600" />
            </div>
            <div className="ml-3">
              <p className="text-xs font-medium text-gray-600">Active Programs</p>
              <p className="text-lg font-bold text-gray-900">{activePrograms}</p>
            </div>
          </div>
        </div>
        
        <div className="card">
          <div className="flex items-center">
            <div className="p-2 bg-secondary-100 rounded-lg">
              <ShieldCheckIcon className="w-5 h-5 text-secondary-600" />
            </div>
            <div className="ml-3">
              <p className="text-xs font-medium text-gray-600">Compliant</p>
              <p className="text-lg font-bold text-gray-900">{compliantPrograms}</p>
            </div>
          </div>
        </div>
        
        <div className="card">
          <div className="flex items-center">
            <div className="p-2 bg-accent-100 rounded-lg">
              <UserIcon className="w-5 h-5 text-accent-600" />
            </div>
            <div className="ml-3">
              <p className="text-xs font-medium text-gray-600">Total Referrals</p>
              <p className="text-lg font-bold text-gray-900">{totalReferrals}</p>
            </div>
          </div>
        </div>
        
        <div className="card">
          <div className="flex items-center">
            <div className="p-2 bg-green-100 rounded-lg">
              <BanknotesIcon className="w-5 h-5 text-green-600" />
            </div>
            <div className="ml-3">
              <p className="text-xs font-medium text-gray-600">Total Rewards</p>
              <p className="text-lg font-bold text-gray-900">{formatCurrency(totalRewards)}</p>
            </div>
          </div>
        </div>
        
        <div className="card">
          <div className="flex items-center">
            <div className="p-2 bg-blue-100 rounded-lg">
              <ChartBarIcon className="w-5 h-5 text-blue-600" />
            </div>
            <div className="ml-3">
              <p className="text-xs font-medium text-gray-600">Avg Score</p>
              <p className="text-lg font-bold text-gray-900">{avgComplianceScore}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Compliance Score Trends</h3>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={complianceData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="month" />
              <YAxis domain={[0, 100]} />
              <Tooltip />
              <Line 
                type="monotone" 
                dataKey="score" 
                stroke="#1E834C" 
                strokeWidth={2}
                dot={{ fill: '#1E834C' }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
        
        <div className="card">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Referral Performance</h3>
          <ResponsiveContainer width="100%" height={300}>
            <AreaChart data={referralData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="month" />
              <YAxis />
              <Tooltip formatter={(value, name) => [
                name === 'rewards' ? formatCurrency(Number(value)) : value,
                name === 'rewards' ? 'Rewards' : 'Referrals'
              ]} />
              <Area 
                type="monotone" 
                dataKey="referrals" 
                stackId="1"
                stroke="#1E2E9B" 
                fill="#1E2E9B"
                fillOpacity={0.6}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="border-b border-gray-200">
        <nav className="-mb-px flex space-x-8">
          <button
            onClick={() => setActiveTab('programs')}
            className={cn(
              'whitespace-nowrap py-2 px-1 border-b-2 font-medium text-sm',
              activeTab === 'programs'
                ? 'border-primary-500 text-primary-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            )}
          >
            <ShieldCheckIcon className="w-5 h-5 inline-block mr-2" />
            Programs ({totalPrograms})
          </button>
          <button
            onClick={() => setActiveTab('compliance')}
            className={cn(
              'whitespace-nowrap py-2 px-1 border-b-2 font-medium text-sm',
              activeTab === 'compliance'
                ? 'border-primary-500 text-primary-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            )}
          >
            <DocumentTextIcon className="w-5 h-5 inline-block mr-2" />
            Compliance ({checks.length})
          </button>
          <button
            onClick={() => setActiveTab('transactions')}
            className={cn(
              'whitespace-nowrap py-2 px-1 border-b-2 font-medium text-sm',
              activeTab === 'transactions'
                ? 'border-primary-500 text-primary-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            )}
          >
            <BanknotesIcon className="w-5 h-5 inline-block mr-2" />
            Transactions ({transactions.length})
          </button>
        </nav>
      </div>

      {/* Filters */}
      <div className="flex items-center space-x-4">
        <div className="relative flex-1 max-w-lg">
          <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
          <input
            type="text"
            placeholder={`Search ${activeTab}...`}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10 input-field"
          />
        </div>
        
        {activeTab === 'programs' && (
          <div className="flex items-center space-x-2">
            <FunnelIcon className="w-5 h-5 text-gray-400" />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="input-field"
              title="Filter by compliance status"
            >
              <option value="">All Status</option>
              <option value="compliant">Compliant</option>
              <option value="under-review">Under Review</option>
              <option value="non-compliant">Non-Compliant</option>
            </select>
          </div>
        )}
      </div>

      {/* Content */}
      {activeTab === 'programs' && (
        <ProgramTable
          programs={filteredPrograms}
          onViewProgram={handleViewProgram}
          onEditProgram={handleEditProgram}
        />
      )}
      
      {activeTab === 'compliance' && (
        <ComplianceTable checks={checks} programs={programs} />
      )}

      {activeTab === 'transactions' && (
        <div className="card">
          <div className="text-center py-12 text-gray-500">
            <BanknotesIcon className="w-16 h-16 mx-auto mb-4 text-gray-300" />
            <p className="text-lg">Transaction history coming soon</p>
            <p className="text-sm mt-2">Track referral rewards and payment processing</p>
          </div>
        </div>
      )}

      {/* Program Detail Modal */}
      <ProgramDetailModal
        program={selectedProgram}
        isOpen={showProgramDetail}
        onClose={() => {
          setShowProgramDetail(false)
          setSelectedProgram(null)
        }}
        checks={checks}
      />
    </div>
  )
}
