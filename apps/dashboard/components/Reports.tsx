'use client'

import { useState, useMemo } from 'react'
import {
  PlusIcon,
  MagnifyingGlassIcon,
  FunnelIcon,
  EyeIcon,
  ArrowDownTrayIcon,
  CalendarIcon,
  ChartBarIcon,
  DocumentTextIcon,
  TableCellsIcon,
  DocumentChartBarIcon,
  ClockIcon,
  CheckCircleIcon,
  PlayIcon,
} from '@heroicons/react/24/outline'
import { formatDate, cn } from '@/lib/utils'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from 'recharts'
import type { Report } from '@/types'

// Mock data
const mockReports: Report[] = [
  {
    id: 'RPT-001',
    name: 'Monthly Financial Summary',
    type: 'financial',
    description: 'Comprehensive financial report including P&L, balance sheet, and cash flow',
    schedule: 'monthly',
    lastGenerated: '2024-01-20T10:00:00Z',
    nextGeneration: '2024-02-20T10:00:00Z',
    format: 'pdf',
    recipients: ['finance@apent.com', 'ceo@apent.com'],
  },
  {
    id: 'RPT-002',
    name: 'Sales Performance Dashboard',
    type: 'sales',
    description: 'Detailed sales metrics, conversion rates, and revenue analysis',
    schedule: 'weekly',
    lastGenerated: '2024-01-21T09:30:00Z',
    nextGeneration: '2024-01-28T09:30:00Z',
    format: 'excel',
    recipients: ['sales@apent.com', 'manager@apent.com'],
  },
  {
    id: 'RPT-003',
    name: 'Inventory Status Report',
    type: 'inventory',
    description: 'Stock levels, reorder alerts, and inventory turnover analysis',
    schedule: 'daily',
    lastGenerated: '2024-01-22T06:00:00Z',
    nextGeneration: '2024-01-23T06:00:00Z',
    format: 'csv',
    recipients: ['inventory@apent.com', 'operations@apent.com'],
  },
  {
    id: 'RPT-004',
    name: 'Audit Compliance Report',
    type: 'audit',
    description: 'Security audit, compliance checks, and risk assessment summary',
    schedule: 'quarterly',
    lastGenerated: '2024-01-01T12:00:00Z',
    nextGeneration: '2024-04-01T12:00:00Z',
    format: 'pdf',
    recipients: ['audit@apent.com', 'compliance@apent.com', 'ceo@apent.com'],
  },
  {
    id: 'RPT-005',
    name: 'Customer Insights Analytics',
    type: 'custom',
    description: 'Customer behavior analysis, segmentation, and engagement metrics',
    lastGenerated: '2024-01-19T15:45:00Z',
    format: 'excel',
    recipients: ['marketing@apent.com', 'analytics@apent.com'],
  },
  {
    id: 'RPT-006',
    name: 'Executive Summary Report',
    type: 'custom',
    description: 'High-level KPIs and strategic metrics for executive review',
    schedule: 'monthly',
    lastGenerated: '2024-01-15T08:00:00Z',
    nextGeneration: '2024-02-15T08:00:00Z',
    format: 'pdf',
    recipients: ['ceo@apent.com', 'coo@apent.com', 'cfo@apent.com'],
  },
]

// Mock data for charts
const reportGenerationData = [
  { date: '2024-01-15', generated: 12, scheduled: 15 },
  { date: '2024-01-16', generated: 8, scheduled: 10 },
  { date: '2024-01-17', generated: 15, scheduled: 18 },
  { date: '2024-01-18', generated: 11, scheduled: 12 },
  { date: '2024-01-19', generated: 9, scheduled: 11 },
  { date: '2024-01-20', generated: 14, scheduled: 16 },
  { date: '2024-01-21', generated: 13, scheduled: 14 },
]

const reportTypeDistribution = [
  { type: 'Financial', count: 25 },
  { type: 'Sales', count: 18 },
  { type: 'Inventory', count: 32 },
  { type: 'Audit', count: 12 },
  { type: 'Custom', count: 28 },
]

function getTypeConfig(type: Report['type']) {
  switch (type) {
    case 'financial':
      return { icon: ChartBarIcon, label: 'Financial', color: 'text-green-600 bg-green-100' }
    case 'sales':
      return { icon: DocumentChartBarIcon, label: 'Sales', color: 'text-blue-600 bg-blue-100' }
    case 'inventory':
      return { icon: TableCellsIcon, label: 'Inventory', color: 'text-purple-600 bg-purple-100' }
    case 'audit':
      return { icon: DocumentTextIcon, label: 'Audit', color: 'text-red-600 bg-red-100' }
    case 'custom':
      return { icon: ChartBarIcon, label: 'Custom', color: 'text-gray-600 bg-gray-100' }
    default:
      return { icon: DocumentTextIcon, label: 'Other', color: 'text-gray-600 bg-gray-100' }
  }
}

function getFormatConfig(format: Report['format']) {
  switch (format) {
    case 'pdf':
      return { label: 'PDF', color: 'bg-red-100 text-red-800' }
    case 'excel':
      return { label: 'Excel', color: 'bg-green-100 text-green-800' }
    case 'csv':
      return { label: 'CSV', color: 'bg-blue-100 text-blue-800' }
    default:
      return { label: format.toUpperCase(), color: 'bg-gray-100 text-gray-800' }
  }
}

function getScheduleConfig(schedule?: Report['schedule']) {
  if (!schedule) return { label: 'On-demand', color: 'bg-gray-100 text-gray-800' }
  
  switch (schedule) {
    case 'daily':
      return { label: 'Daily', color: 'bg-green-100 text-green-800' }
    case 'weekly':
      return { label: 'Weekly', color: 'bg-blue-100 text-blue-800' }
    case 'monthly':
      return { label: 'Monthly', color: 'bg-purple-100 text-purple-800' }
    case 'quarterly':
      return { label: 'Quarterly', color: 'bg-orange-100 text-orange-800' }
    default:
      return { label: schedule, color: 'bg-gray-100 text-gray-800' }
  }
}

interface ReportTableProps {
  reports: Report[]
  onViewReport: (report: Report) => void
  onGenerateReport: (report: Report) => void
  onDownloadReport: (report: Report) => void
}

function ReportTable({ reports, onViewReport, onGenerateReport, onDownloadReport }: ReportTableProps) {
  return (
    <div className="card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Report Details
              </th>
              <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                Type
              </th>
              <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                Schedule
              </th>
              <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                Format
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Last Generated
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Recipients
              </th>
              <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {reports.map((report) => {
              const typeConfig = getTypeConfig(report.type)
              const formatConfig = getFormatConfig(report.format)
              const scheduleConfig = getScheduleConfig(report.schedule)
              const TypeIcon = typeConfig.icon
              
              return (
                <tr key={report.id} className="table-row">
                  <td className="px-6 py-4">
                    <div>
                      <div className="text-sm font-medium text-gray-900">{report.name}</div>
                      <div className="text-sm text-gray-500 max-w-xs truncate" title={report.description}>
                        {report.description}
                      </div>
                      <div className="text-xs text-gray-400 mt-1">{report.id}</div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-center">
                    <div className={cn('inline-flex items-center px-2 py-1 rounded text-xs font-medium', typeConfig.color)}>
                      <TypeIcon className="w-3 h-3 mr-1" />
                      {typeConfig.label}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-center">
                    <span className={cn(
                      'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium',
                      scheduleConfig.color
                    )}>
                      <ClockIcon className="w-3 h-3 mr-1" />
                      {scheduleConfig.label}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-center">
                    <span className={cn(
                      'inline-flex items-center px-2 py-1 rounded text-xs font-medium',
                      formatConfig.color
                    )}>
                      {formatConfig.label}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900">
                      {formatDate(report.lastGenerated)}
                    </div>
                    {report.nextGeneration && (
                      <div className="text-xs text-gray-500">
                        Next: {formatDate(report.nextGeneration, 'short')}
                      </div>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    <div className="text-sm text-gray-900">
                      {report.recipients.length} recipient{report.recipients.length !== 1 ? 's' : ''}
                    </div>
                    <div className="text-xs text-gray-500 truncate max-w-32" title={report.recipients.join(', ')}>
                      {report.recipients.slice(0, 2).join(', ')}
                      {report.recipients.length > 2 && ` +${report.recipients.length - 2} more`}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                    <div className="flex justify-end space-x-2">
                      <button
                        onClick={() => onViewReport(report)}
                        className="text-primary-600 hover:text-primary-900"
                        title="View Report Details"
                      >
                        <EyeIcon className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => onGenerateReport(report)}
                        className="text-secondary-600 hover:text-secondary-900"
                        title="Generate Report"
                      >
                        <PlayIcon className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => onDownloadReport(report)}
                        className="text-accent-600 hover:text-accent-900"
                        title="Download Latest Report"
                      >
                        <ArrowDownTrayIcon className="w-4 h-4" />
                      </button>
                    </div>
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

interface ReportDetailModalProps {
  report: Report | null
  isOpen: boolean
  onClose: () => void
}

function ReportDetailModal({ report, isOpen, onClose }: ReportDetailModalProps) {
  if (!isOpen || !report) return null

  const typeConfig = getTypeConfig(report.type)
  const formatConfig = getFormatConfig(report.format)
  const scheduleConfig = getScheduleConfig(report.schedule)
  const TypeIcon = typeConfig.icon

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="flex items-center justify-center min-h-screen p-4">
        <div className="fixed inset-0 bg-black bg-opacity-25" onClick={onClose} />
        <div className="relative bg-white rounded-lg shadow-xl max-w-2xl w-full">
          <div className="px-6 py-4 border-b border-gray-200">
            <h3 className="text-lg font-medium text-gray-900">Report Details</h3>
          </div>
          
          <div className="px-6 py-4 space-y-4">
            {/* Report Header */}
            <div className="flex items-start justify-between">
              <div>
                <h4 className="text-xl font-bold text-gray-900">{report.name}</h4>
                <p className="text-sm text-gray-600 mt-1">{report.description}</p>
                <p className="text-xs text-gray-400 mt-1">{report.id}</p>
              </div>
              <div className={cn('inline-flex items-center px-3 py-1 rounded text-sm font-medium', typeConfig.color)}>
                <TypeIcon className="w-4 h-4 mr-1" />
                {typeConfig.label}
              </div>
            </div>

            {/* Report Configuration */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700">Schedule</label>
                <span className={cn(
                  'mt-1 inline-flex items-center px-2.5 py-0.5 rounded-full text-sm font-medium',
                  scheduleConfig.color
                )}>
                  <ClockIcon className="w-4 h-4 mr-1" />
                  {scheduleConfig.label}
                </span>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Format</label>
                <span className={cn(
                  'mt-1 inline-flex items-center px-3 py-1 rounded text-sm font-medium',
                  formatConfig.color
                )}>
                  {formatConfig.label}
                </span>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Recipients</label>
                <p className="mt-1 text-sm text-gray-900">{report.recipients.length} recipient{report.recipients.length !== 1 ? 's' : ''}</p>
              </div>
            </div>

            {/* Generation History */}
            <div className="space-y-3">
              <div>
                <label className="block text-sm font-medium text-gray-700">Last Generated</label>
                <p className="text-sm text-gray-900">{formatDate(report.lastGenerated)}</p>
              </div>
              {report.nextGeneration && (
                <div>
                  <label className="block text-sm font-medium text-gray-700">Next Generation</label>
                  <p className="text-sm text-gray-900">{formatDate(report.nextGeneration)}</p>
                </div>
              )}
            </div>

            {/* Recipients List */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Recipients</label>
              <div className="space-y-2">
                {report.recipients.map((recipient, index) => (
                  <div key={index} className="flex items-center p-2 bg-gray-50 rounded">
                    <div className="text-sm text-gray-900">{recipient}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Quick Actions */}
            <div className="flex items-center space-x-4 p-4 bg-gray-50 rounded-lg">
              <div className="flex items-center text-sm text-gray-600">
                <CheckCircleIcon className="w-4 h-4 mr-1 text-green-500" />
                Report is active and scheduled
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
              <ArrowDownTrayIcon className="w-4 h-4 mr-2" />
              Download
            </button>
            <button className="btn-primary">
              <PlayIcon className="w-4 h-4 mr-2" />
              Generate Now
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function Reports() {
  const [reports] = useState<Report[]>(mockReports)
  const [searchTerm, setSearchTerm] = useState('')
  const [typeFilter, setTypeFilter] = useState<string>('all')
  const [scheduleFilter, setScheduleFilter] = useState<string>('all')
  const [selectedReport, setSelectedReport] = useState<Report | null>(null)
  const [showReportDetail, setShowReportDetail] = useState(false)

  const filteredReports = useMemo(() => {
    return reports.filter(report => {
      const matchesSearch = report.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           report.description.toLowerCase().includes(searchTerm.toLowerCase())
      const matchesType = typeFilter === 'all' || report.type === typeFilter
      const matchesSchedule = scheduleFilter === 'all' || 
                             (scheduleFilter === 'none' && !report.schedule) ||
                             report.schedule === scheduleFilter
      return matchesSearch && matchesType && matchesSchedule
    })
  }, [reports, searchTerm, typeFilter, scheduleFilter])

  const handleViewReport = (report: Report) => {
    setSelectedReport(report)
    setShowReportDetail(true)
  }

  const handleGenerateReport = (report: Report) => {
    console.log('Generate report:', report)
  }

  const handleDownloadReport = (report: Report) => {
    console.log('Download report:', report)
  }

  // Calculate summary stats
  const scheduledReports = reports.filter(report => report.schedule).length
  const onDemandReports = reports.filter(report => !report.schedule).length
  const dailyReports = reports.filter(report => report.schedule === 'daily').length
  const totalRecipients = new Set(reports.flatMap(report => report.recipients)).size

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Reports & Analytics</h1>
          <p className="mt-1 text-sm text-gray-600">
            Generate, schedule, and manage business reports across all modules
          </p>
        </div>
        <div className="flex space-x-2">
          <button className="btn-accent">
            <PlusIcon className="w-4 h-4 mr-2" />
            New Report
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="card">
          <div className="flex items-center">
            <div className="p-2 bg-primary-100 rounded-lg">
              <DocumentTextIcon className="w-6 h-6 text-primary-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Total Reports</p>
              <p className="text-2xl font-bold text-gray-900">{reports.length}</p>
            </div>
          </div>
        </div>
        
        <div className="card">
          <div className="flex items-center">
            <div className="p-2 bg-green-100 rounded-lg">
              <CalendarIcon className="w-6 h-6 text-green-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Scheduled</p>
              <p className="text-2xl font-bold text-gray-900">{scheduledReports}</p>
            </div>
          </div>
        </div>
        
        <div className="card">
          <div className="flex items-center">
            <div className="p-2 bg-blue-100 rounded-lg">
              <ClockIcon className="w-6 h-6 text-blue-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Daily Reports</p>
              <p className="text-2xl font-bold text-gray-900">{dailyReports}</p>
            </div>
          </div>
        </div>
        
        <div className="card">
          <div className="flex items-center">
            <div className="p-2 bg-secondary-100 rounded-lg">
              <ChartBarIcon className="w-6 h-6 text-secondary-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Recipients</p>
              <p className="text-2xl font-bold text-gray-900">{totalRecipients}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Report Generation Trends</h3>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={reportGenerationData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis 
                  dataKey="date" 
                  tickFormatter={(value) => new Date(value).toLocaleDateString()}
                />
                <YAxis />
                <Tooltip 
                  labelFormatter={(value) => new Date(value).toLocaleDateString()}
                />
                <Line 
                  type="monotone" 
                  dataKey="scheduled" 
                  stroke="#1E2E9B" 
                  name="Scheduled"
                />
                <Line 
                  type="monotone" 
                  dataKey="generated" 
                  stroke="#1E834C" 
                  name="Generated"
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
        
        <div className="card">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Reports by Type</h3>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={reportTypeDistribution}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="type" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="count" fill="#1E834C" />
              </BarChart>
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
            placeholder="Search reports..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10 input-field"
          />
        </div>
        <div className="flex items-center space-x-3">
          <div className="flex items-center space-x-2">
            <FunnelIcon className="w-5 h-5 text-gray-400" />
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="input-field w-auto"
              title="Filter by report type"
              aria-label="Filter reports by type"
            >
              <option value="all">All Types</option>
              <option value="financial">Financial</option>
              <option value="sales">Sales</option>
              <option value="inventory">Inventory</option>
              <option value="audit">Audit</option>
              <option value="custom">Custom</option>
            </select>
          </div>
          <select
            value={scheduleFilter}
            onChange={(e) => setScheduleFilter(e.target.value)}
            className="input-field w-auto"
            title="Filter by schedule"
            aria-label="Filter reports by schedule"
          >
            <option value="all">All Schedules</option>
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
            <option value="quarterly">Quarterly</option>
            <option value="none">On-demand</option>
          </select>
        </div>
      </div>

      {/* Reports Table */}
      <ReportTable
        reports={filteredReports}
        onViewReport={handleViewReport}
        onGenerateReport={handleGenerateReport}
        onDownloadReport={handleDownloadReport}
      />

      {/* Report Detail Modal */}
      <ReportDetailModal
        report={selectedReport}
        isOpen={showReportDetail}
        onClose={() => {
          setShowReportDetail(false)
          setSelectedReport(null)
        }}
      />
    </div>
  )
}
