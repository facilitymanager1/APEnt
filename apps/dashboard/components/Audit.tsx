'use client'

import { useState, useMemo } from 'react'
import {
  PlusIcon,
  MagnifyingGlassIcon,
  FunnelIcon,
  EyeIcon,
  ShieldExclamationIcon,
  ClockIcon,
  UserIcon,
  ComputerDesktopIcon,
  DocumentTextIcon,
  ExclamationTriangleIcon,
  CheckCircleIcon,
  XCircleIcon,
  ChartBarIcon,
  CalendarIcon,
} from '@heroicons/react/24/outline'
import { LineChart, Line, AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts'
import { formatDate, cn } from '@/lib/utils'
import type { AuditLog, SecurityEvent, RiskAssessment } from '@/types'

// Mock data
const mockAuditLogs: AuditLog[] = [
  {
    id: 'AUDIT-001',
    timestamp: '2024-01-20T14:30:00Z',
    userId: 'USER-123',
    userName: 'John Admin',
    action: 'user.login',
    resource: 'authentication',
    details: 'Successful login from 192.168.1.100',
    severity: 'info',
    ipAddress: '192.168.1.100',
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
    status: 'success',
  },
  {
    id: 'AUDIT-002',
    timestamp: '2024-01-20T14:25:00Z',
    userId: 'USER-456',
    userName: 'Jane Manager',
    action: 'payment.process',
    resource: 'payments',
    details: 'Processed payment of $2,500 for order ORD-789',
    severity: 'medium',
    ipAddress: '192.168.1.105',
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
    status: 'success',
  },
  {
    id: 'AUDIT-003',
    timestamp: '2024-01-20T14:20:00Z',
    userId: 'USER-789',
    userName: 'Bob Sales',
    action: 'user.login.failed',
    resource: 'authentication',
    details: 'Failed login attempt - invalid credentials',
    severity: 'high',
    ipAddress: '203.0.113.45',
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
    status: 'failed',
  },
  {
    id: 'AUDIT-004',
    timestamp: '2024-01-20T14:15:00Z',
    userId: 'USER-234',
    userName: 'Alice Finance',
    action: 'report.export',
    resource: 'reports',
    details: 'Exported financial report for Q4 2023',
    severity: 'info',
    ipAddress: '192.168.1.110',
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
    status: 'success',
  },
  {
    id: 'AUDIT-005',
    timestamp: '2024-01-20T14:10:00Z',
    userId: 'USER-567',
    userName: 'Charlie Admin',
    action: 'user.role.change',
    resource: 'user-management',
    details: 'Changed user role from Sales to Manager for USER-890',
    severity: 'high',
    ipAddress: '192.168.1.102',
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
    status: 'success',
  },
  {
    id: 'AUDIT-006',
    timestamp: '2024-01-20T14:05:00Z',
    userId: 'SYSTEM',
    userName: 'System Process',
    action: 'system.backup',
    resource: 'system',
    details: 'Automated daily backup completed successfully',
    severity: 'info',
    ipAddress: 'localhost',
    userAgent: 'System/1.0',
    status: 'success',
  },
  {
    id: 'AUDIT-007',
    timestamp: '2024-01-20T13:45:00Z',
    userId: 'USER-345',
    userName: 'David Inventory',
    action: 'inventory.update',
    resource: 'inventory',
    details: 'Updated stock levels for 15 products',
    severity: 'medium',
    ipAddress: '192.168.1.115',
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
    status: 'success',
  },
  {
    id: 'AUDIT-008',
    timestamp: '2024-01-20T13:30:00Z',
    userId: 'USER-678',
    userName: 'Eva Auditor',
    action: 'audit.view',
    resource: 'audit-logs',
    details: 'Accessed audit log viewer for compliance review',
    severity: 'info',
    ipAddress: '192.168.1.120',
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
    status: 'success',
  },
]

const mockSecurityEvents: SecurityEvent[] = [
  {
    id: 'SEC-001',
    type: 'failed-login',
    severity: 'high',
    description: 'Multiple failed login attempts detected',
    source: '203.0.113.45',
    timestamp: '2024-01-20T14:20:00Z',
    status: 'investigating',
    affectedUsers: ['USER-789'],
  },
  {
    id: 'SEC-002',
    type: 'suspicious-activity',
    severity: 'medium',
    description: 'Unusual data export pattern detected',
    source: '198.51.100.23',
    timestamp: '2024-01-20T13:15:00Z',
    status: 'resolved',
    affectedUsers: ['USER-901'],
  },
  {
    id: 'SEC-003',
    type: 'privilege-escalation',
    severity: 'critical',
    description: 'Unauthorized attempt to access admin functions',
    source: '203.0.113.89',
    timestamp: '2024-01-20T12:45:00Z',
    status: 'blocked',
    affectedUsers: ['USER-456'],
  },
  {
    id: 'SEC-004',
    type: 'data-breach',
    severity: 'critical',
    description: 'Potential data exfiltration attempt detected',
    source: '198.51.100.67',
    timestamp: '2024-01-20T11:30:00Z',
    status: 'investigating',
    affectedUsers: ['USER-234', 'USER-567'],
  },
]

const mockRiskAssessments: RiskAssessment[] = [
  {
    id: 'RISK-001',
    category: 'security',
    title: 'Password Policy Compliance',
    description: 'Assessment of user password strength and policy adherence',
    riskLevel: 'medium',
    score: 75,
    findings: ['15% of users have weak passwords', '5 accounts without MFA'],
    recommendations: ['Enforce stronger password policy', 'Mandate MFA for all users'],
    assessor: 'Eva Auditor',
    assessmentDate: '2024-01-15T00:00:00Z',
    nextReview: '2024-04-15T00:00:00Z',
    status: 'completed',
  },
  {
    id: 'RISK-002',
    category: 'operational',
    title: 'Data Backup Procedures',
    description: 'Review of backup processes and recovery capabilities',
    riskLevel: 'low',
    score: 92,
    findings: ['All critical data backed up daily', 'Recovery procedures documented'],
    recommendations: ['Test recovery procedures quarterly', 'Implement offsite backup'],
    assessor: 'Charlie Admin',
    assessmentDate: '2024-01-10T00:00:00Z',
    nextReview: '2024-07-10T00:00:00Z',
    status: 'completed',
  },
  {
    id: 'RISK-003',
    category: 'compliance',
    title: 'Financial Controls Review',
    description: 'Assessment of financial transaction controls and approvals',
    riskLevel: 'high',
    score: 65,
    findings: ['Missing approval workflows', '3 unauthorized transactions detected'],
    recommendations: ['Implement mandatory dual approval', 'Strengthen transaction monitoring'],
    assessor: 'Eva Auditor',
    assessmentDate: '2024-01-12T00:00:00Z',
    nextReview: '2024-03-12T00:00:00Z',
    status: 'in-progress',
  },
  {
    id: 'RISK-004',
    category: 'technology',
    title: 'System Vulnerability Assessment',
    description: 'Technical security vulnerability scan and analysis',
    riskLevel: 'medium',
    score: 78,
    findings: ['2 medium-severity vulnerabilities', 'All critical patches applied'],
    recommendations: ['Apply pending security patches', 'Conduct penetration testing'],
    assessor: 'Charlie Admin',
    assessmentDate: '2024-01-08T00:00:00Z',
    nextReview: '2024-04-08T00:00:00Z',
    status: 'completed',
  },
]

// Chart data
const activityData = [
  { hour: '00', logins: 2, actions: 5, failures: 0 },
  { hour: '01', logins: 1, actions: 3, failures: 0 },
  { hour: '02', logins: 0, actions: 2, failures: 1 },
  { hour: '03', logins: 1, actions: 4, failures: 0 },
  { hour: '04', logins: 3, actions: 8, failures: 2 },
  { hour: '05', logins: 5, actions: 12, failures: 1 },
  { hour: '06', logins: 8, actions: 18, failures: 0 },
  { hour: '07', logins: 12, actions: 25, failures: 1 },
  { hour: '08', logins: 18, actions: 42, failures: 2 },
  { hour: '09', logins: 25, actions: 68, failures: 3 },
  { hour: '10', logins: 32, actions: 85, failures: 1 },
  { hour: '11', logins: 28, actions: 72, failures: 2 },
  { hour: '12', logins: 35, actions: 95, failures: 4 },
  { hour: '13', logins: 30, actions: 78, failures: 2 },
  { hour: '14', logins: 42, actions: 102, failures: 5 },
  { hour: '15', logins: 38, actions: 88, failures: 3 },
  { hour: '16', logins: 33, actions: 75, failures: 2 },
  { hour: '17', logins: 28, actions: 62, failures: 1 },
  { hour: '18', logins: 15, actions: 35, failures: 1 },
  { hour: '19', logins: 8, actions: 22, failures: 0 },
  { hour: '20', logins: 5, actions: 15, failures: 1 },
  { hour: '21', logins: 3, actions: 8, failures: 0 },
  { hour: '22', logins: 2, actions: 5, failures: 0 },
  { hour: '23', logins: 1, actions: 3, failures: 0 },
]

const securityTrendData = [
  { month: 'Jul', events: 12, resolved: 10, critical: 1 },
  { month: 'Aug', events: 15, resolved: 13, critical: 2 },
  { month: 'Sep', events: 8, resolved: 7, critical: 0 },
  { month: 'Oct', events: 18, resolved: 15, critical: 3 },
  { month: 'Nov', events: 11, resolved: 9, critical: 1 },
  { month: 'Dec', events: 14, resolved: 12, critical: 2 },
  { month: 'Jan', events: 4, resolved: 2, critical: 1 },
]

const riskDistribution = [
  { name: 'Low', value: 1, color: '#10B981' },
  { name: 'Medium', value: 2, color: '#F59E0B' },
  { name: 'High', value: 1, color: '#EF4444' },
]

function getSeverityColor(severity: string) {
  switch (severity) {
    case 'critical':
      return 'bg-red-100 text-red-800'
    case 'high':
      return 'bg-orange-100 text-orange-800'
    case 'medium':
      return 'bg-yellow-100 text-yellow-800'
    case 'low':
    case 'info':
      return 'bg-blue-100 text-blue-800'
    default:
      return 'bg-gray-100 text-gray-800'
  }
}

function getRiskLevelColor(level: string) {
  switch (level) {
    case 'critical':
      return 'bg-red-100 text-red-800'
    case 'high':
      return 'bg-orange-100 text-orange-800'
    case 'medium':
      return 'bg-yellow-100 text-yellow-800'
    case 'low':
      return 'bg-green-100 text-green-800'
    default:
      return 'bg-gray-100 text-gray-800'
  }
}

function getStatusColor(status: string) {
  switch (status) {
    case 'success':
    case 'resolved':
    case 'completed':
      return 'text-green-600'
    case 'failed':
    case 'blocked':
      return 'text-red-600'
    case 'investigating':
    case 'in-progress':
      return 'text-yellow-600'
    default:
      return 'text-gray-600'
  }
}

function getStatusIcon(status: string) {
  switch (status) {
    case 'success':
    case 'resolved':
    case 'completed':
      return CheckCircleIcon
    case 'failed':
    case 'blocked':
      return XCircleIcon
    case 'investigating':
    case 'in-progress':
      return ExclamationTriangleIcon
    default:
      return ClockIcon
  }
}

interface AuditLogTableProps {
  logs: AuditLog[]
  onViewLog: (log: AuditLog) => void
}

function AuditLogTable({ logs, onViewLog }: AuditLogTableProps) {
  return (
    <div className="card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Timestamp
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                User & Action
              </th>
              <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                Resource
              </th>
              <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                Severity
              </th>
              <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                Status
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                IP Address
              </th>
              <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {logs.map((log) => {
              const StatusIcon = getStatusIcon(log.status)
              return (
                <tr key={log.id} className="table-row">
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {formatDate(log.timestamp)}
                  </td>
                  <td className="px-6 py-4">
                    <div>
                      <div className="text-sm font-medium text-gray-900">{log.userName}</div>
                      <div className="text-sm text-gray-500">{log.action}</div>
                      <div className="text-xs text-gray-400 max-w-xs truncate" title={log.details}>
                        {log.details}
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-center">
                    <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
                      {log.resource}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-center">
                    <span className={cn(
                      'inline-flex items-center px-2 py-1 rounded-full text-xs font-medium',
                      getSeverityColor(log.severity)
                    )}>
                      {log.severity}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-center">
                    <div className={cn('flex items-center justify-center', getStatusColor(log.status))}>
                      <StatusIcon className="w-4 h-4 mr-1" />
                      <span className="text-xs font-medium capitalize">{log.status}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 font-mono">
                    {log.ipAddress}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                    <button
                      onClick={() => onViewLog(log)}
                      className="text-primary-600 hover:text-primary-900"
                      title="View Log Details"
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

interface SecurityEventTableProps {
  events: SecurityEvent[]
}

function SecurityEventTable({ events }: SecurityEventTableProps) {
  return (
    <div className="card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Event Details
              </th>
              <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                Type
              </th>
              <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                Severity
              </th>
              <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                Status
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Source
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Timestamp
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {events.map((event) => {
              const StatusIcon = getStatusIcon(event.status)
              return (
                <tr key={event.id} className="table-row">
                  <td className="px-6 py-4">
                    <div>
                      <div className="text-sm font-medium text-gray-900 max-w-xs">
                        {event.description}
                      </div>
                      <div className="text-xs text-gray-400">{event.id}</div>
                      {event.affectedUsers.length > 0 && (
                        <div className="text-xs text-gray-500 mt-1">
                          Affected users: {event.affectedUsers.join(', ')}
                        </div>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-center">
                    <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                      {event.type.replace('-', ' ')}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-center">
                    <span className={cn(
                      'inline-flex items-center px-2 py-1 rounded-full text-xs font-medium',
                      getSeverityColor(event.severity)
                    )}>
                      {event.severity}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-center">
                    <div className={cn('flex items-center justify-center', getStatusColor(event.status))}>
                      <StatusIcon className="w-4 h-4 mr-1" />
                      <span className="text-xs font-medium capitalize">{event.status}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 font-mono">
                    {event.source}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {formatDate(event.timestamp, 'time')}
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

interface RiskAssessmentTableProps {
  assessments: RiskAssessment[]
  onViewAssessment: (assessment: RiskAssessment) => void
}

function RiskAssessmentTable({ assessments, onViewAssessment }: RiskAssessmentTableProps) {
  return (
    <div className="card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Assessment Details
              </th>
              <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                Category
              </th>
              <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                Risk Level
              </th>
              <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                Score
              </th>
              <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                Status
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Next Review
              </th>
              <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {assessments.map((assessment) => {
              const StatusIcon = getStatusIcon(assessment.status)
              return (
                <tr key={assessment.id} className="table-row">
                  <td className="px-6 py-4">
                    <div>
                      <div className="text-sm font-medium text-gray-900">{assessment.title}</div>
                      <div className="text-sm text-gray-500 max-w-xs truncate" title={assessment.description}>
                        {assessment.description}
                      </div>
                      <div className="text-xs text-gray-400 mt-1">
                        By {assessment.assessor} • {formatDate(assessment.assessmentDate, 'short')}
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-center">
                    <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-800 capitalize">
                      {assessment.category}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-center">
                    <span className={cn(
                      'inline-flex items-center px-2 py-1 rounded-full text-xs font-medium',
                      getRiskLevelColor(assessment.riskLevel)
                    )}>
                      {assessment.riskLevel}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-center">
                    <div className="flex items-center justify-center">
                      <div className={cn(
                        'text-sm font-bold',
                        assessment.score >= 90 ? 'text-green-600' :
                        assessment.score >= 70 ? 'text-yellow-600' : 'text-red-600'
                      )}>
                        {assessment.score}
                      </div>
                      <span className="text-xs text-gray-500 ml-1">/100</span>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-center">
                    <div className={cn('flex items-center justify-center', getStatusColor(assessment.status))}>
                      <StatusIcon className="w-4 h-4 mr-1" />
                      <span className="text-xs font-medium capitalize">{assessment.status}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {formatDate(assessment.nextReview, 'short')}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                    <button
                      onClick={() => onViewAssessment(assessment)}
                      className="text-primary-600 hover:text-primary-900"
                      title="View Assessment Details"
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

export default function Audit() {
  const [activeTab, setActiveTab] = useState<'logs' | 'security' | 'risk'>('logs')
  const [logs] = useState<AuditLog[]>(mockAuditLogs)
  const [securityEvents] = useState<SecurityEvent[]>(mockSecurityEvents)
  const [riskAssessments] = useState<RiskAssessment[]>(mockRiskAssessments)
  const [searchTerm, setSearchTerm] = useState('')
  const [severityFilter, setSeverityFilter] = useState('')
  const [timeRange, setTimeRange] = useState('24h')

  const filteredLogs = useMemo(() => {
    return logs.filter(log => {
      const matchesSearch = log.userName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           log.action.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           log.details.toLowerCase().includes(searchTerm.toLowerCase())
      const matchesSeverity = !severityFilter || log.severity === severityFilter
      return matchesSearch && matchesSeverity
    })
  }, [logs, searchTerm, severityFilter])

  const filteredSecurityEvents = useMemo(() => {
    return securityEvents.filter(event => {
      const matchesSearch = event.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           event.type.toLowerCase().includes(searchTerm.toLowerCase())
      const matchesSeverity = !severityFilter || event.severity === severityFilter
      return matchesSearch && matchesSeverity
    })
  }, [securityEvents, searchTerm, severityFilter])

  const filteredRiskAssessments = useMemo(() => {
    return riskAssessments.filter(assessment => {
      const matchesSearch = assessment.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           assessment.category.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           assessment.assessor.toLowerCase().includes(searchTerm.toLowerCase())
      return matchesSearch
    })
  }, [riskAssessments, searchTerm])

  const handleViewLog = (log: AuditLog) => {
    console.log('View log:', log)
  }

  const handleViewAssessment = (assessment: RiskAssessment) => {
    console.log('View assessment:', assessment)
  }

  // Calculate summary stats
  const totalLogs = logs.length
  const failedAttempts = logs.filter(log => log.status === 'failed').length
  const criticalEvents = securityEvents.filter(event => event.severity === 'critical').length
  const activeRisks = riskAssessments.filter(assessment => assessment.riskLevel === 'high').length
  const avgRiskScore = Math.round(riskAssessments.reduce((sum, assessment) => sum + assessment.score, 0) / riskAssessments.length)

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Audit & Security Management</h1>
          <p className="mt-1 text-sm text-gray-600">
            Monitor system activity, security events, and risk assessments
          </p>
        </div>
        <div className="flex space-x-2">
          <button className="btn-secondary">
            <DocumentTextIcon className="w-4 h-4 mr-2" />
            Export Report
          </button>
          <button className="btn-primary">
            <PlusIcon className="w-4 h-4 mr-2" />
            New Assessment
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        <div className="card">
          <div className="flex items-center">
            <div className="p-2 bg-primary-100 rounded-lg">
              <DocumentTextIcon className="w-5 h-5 text-primary-600" />
            </div>
            <div className="ml-3">
              <p className="text-xs font-medium text-gray-600">Total Logs</p>
              <p className="text-lg font-bold text-gray-900">{totalLogs}</p>
            </div>
          </div>
        </div>
        
        <div className="card">
          <div className="flex items-center">
            <div className="p-2 bg-red-100 rounded-lg">
              <XCircleIcon className="w-5 h-5 text-red-600" />
            </div>
            <div className="ml-3">
              <p className="text-xs font-medium text-gray-600">Failed Attempts</p>
              <p className="text-lg font-bold text-gray-900">{failedAttempts}</p>
            </div>
          </div>
        </div>
        
        <div className="card">
          <div className="flex items-center">
            <div className="p-2 bg-orange-100 rounded-lg">
              <ShieldExclamationIcon className="w-5 h-5 text-orange-600" />
            </div>
            <div className="ml-3">
              <p className="text-xs font-medium text-gray-600">Critical Events</p>
              <p className="text-lg font-bold text-gray-900">{criticalEvents}</p>
            </div>
          </div>
        </div>
        
        <div className="card">
          <div className="flex items-center">
            <div className="p-2 bg-yellow-100 rounded-lg">
              <ExclamationTriangleIcon className="w-5 h-5 text-yellow-600" />
            </div>
            <div className="ml-3">
              <p className="text-xs font-medium text-gray-600">High Risks</p>
              <p className="text-lg font-bold text-gray-900">{activeRisks}</p>
            </div>
          </div>
        </div>
        
        <div className="card">
          <div className="flex items-center">
            <div className="p-2 bg-blue-100 rounded-lg">
              <ChartBarIcon className="w-5 h-5 text-blue-600" />
            </div>
            <div className="ml-3">
              <p className="text-xs font-medium text-gray-600">Avg Risk Score</p>
              <p className="text-lg font-bold text-gray-900">{avgRiskScore}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <h3 className="text-lg font-medium text-gray-900 mb-4">24-Hour Activity Pattern</h3>
          <ResponsiveContainer width="100%" height={300}>
            <AreaChart data={activityData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="hour" />
              <YAxis />
              <Tooltip />
              <Area 
                type="monotone" 
                dataKey="actions" 
                stackId="1"
                stroke="#1E834C" 
                fill="#1E834C"
                fillOpacity={0.6}
              />
              <Area 
                type="monotone" 
                dataKey="failures" 
                stackId="1"
                stroke="#DC2626" 
                fill="#DC2626"
                fillOpacity={0.8}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
        
        <div className="card">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Security Events Trend</h3>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={securityTrendData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="month" />
              <YAxis />
              <Tooltip />
              <Line 
                type="monotone" 
                dataKey="events" 
                stroke="#1E2E9B" 
                strokeWidth={2}
                dot={{ fill: '#1E2E9B' }}
              />
              <Line 
                type="monotone" 
                dataKey="resolved" 
                stroke="#10B981" 
                strokeWidth={2}
                dot={{ fill: '#10B981' }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="border-b border-gray-200">
        <nav className="-mb-px flex space-x-8">
          <button
            onClick={() => setActiveTab('logs')}
            className={cn(
              'whitespace-nowrap py-2 px-1 border-b-2 font-medium text-sm',
              activeTab === 'logs'
                ? 'border-primary-500 text-primary-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            )}
          >
            <DocumentTextIcon className="w-5 h-5 inline-block mr-2" />
            Audit Logs ({totalLogs})
          </button>
          <button
            onClick={() => setActiveTab('security')}
            className={cn(
              'whitespace-nowrap py-2 px-1 border-b-2 font-medium text-sm',
              activeTab === 'security'
                ? 'border-primary-500 text-primary-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            )}
          >
            <ShieldExclamationIcon className="w-5 h-5 inline-block mr-2" />
            Security Events ({securityEvents.length})
          </button>
          <button
            onClick={() => setActiveTab('risk')}
            className={cn(
              'whitespace-nowrap py-2 px-1 border-b-2 font-medium text-sm',
              activeTab === 'risk'
                ? 'border-primary-500 text-primary-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            )}
          >
            <ExclamationTriangleIcon className="w-5 h-5 inline-block mr-2" />
            Risk Assessments ({riskAssessments.length})
          </button>
        </nav>
      </div>

      {/* Filters */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <div className="relative">
            <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
            <input
              type="text"
              placeholder={`Search ${activeTab}...`}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10 input-field"
            />
          </div>
          
          {activeTab !== 'risk' && (
            <div className="flex items-center space-x-2">
              <FunnelIcon className="w-5 h-5 text-gray-400" />
              <select
                value={severityFilter}
                onChange={(e) => setSeverityFilter(e.target.value)}
                className="input-field"
                title="Filter by severity"
              >
                <option value="">All Severity</option>
                <option value="critical">Critical</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
                <option value="info">Info</option>
              </select>
            </div>
          )}
        </div>

        <div className="flex items-center space-x-2">
          <CalendarIcon className="w-5 h-5 text-gray-400" />
          <select
            value={timeRange}
            onChange={(e) => setTimeRange(e.target.value)}
            className="input-field"
            title="Select time range"
          >
            <option value="1h">Last Hour</option>
            <option value="24h">Last 24 Hours</option>
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
          </select>
        </div>
      </div>

      {/* Content */}
      {activeTab === 'logs' && (
        <AuditLogTable logs={filteredLogs} onViewLog={handleViewLog} />
      )}
      
      {activeTab === 'security' && (
        <SecurityEventTable events={filteredSecurityEvents} />
      )}

      {activeTab === 'risk' && (
        <RiskAssessmentTable 
          assessments={filteredRiskAssessments} 
          onViewAssessment={handleViewAssessment} 
        />
      )}
    </div>
  )
}
