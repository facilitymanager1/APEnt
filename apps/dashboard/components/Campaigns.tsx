'use client'

import { useState, useMemo } from 'react'
import {
  PlusIcon,
  MagnifyingGlassIcon,
  FunnelIcon,
  EyeIcon,
  PencilIcon,
  PlayIcon,
  PauseIcon,
  StopIcon,
  ChartBarIcon,
  EnvelopeIcon,
  DevicePhoneMobileIcon,
  SpeakerWaveIcon,
  UserGroupIcon,
  CurrencyDollarIcon,
  CheckCircleIcon,
  XCircleIcon,
  ClockIcon,
} from '@heroicons/react/24/outline'
import { formatCurrency, formatDate, formatPercentage, cn } from '@/lib/utils'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from 'recharts'
import type { Campaign, CampaignStatus, CampaignType } from '@/types'

// Mock data
const mockCampaigns: Campaign[] = [
  {
    id: 'CMP-001',
    name: 'Q1 2024 Product Launch',
    description: 'Multi-channel campaign for new product line introduction',
    type: 'email',
    status: 'active',
    startDate: '2024-01-15T00:00:00Z',
    endDate: '2024-03-31T23:59:59Z',
    budget: 250000,
    spent: 125000,
    targetAudience: 15000,
    reached: 12500,
    conversions: 875,
    revenue: 1875000,
    ctr: 3.2,
    conversionRate: 7.0,
    roi: 650,
  },
  {
    id: 'CMP-002',
    name: 'Customer Retention Drive',
    description: 'SMS and email campaign targeting existing customers',
    type: 'sms',
    status: 'active',
    startDate: '2024-01-20T00:00:00Z',
    endDate: '2024-02-28T23:59:59Z',
    budget: 75000,
    spent: 45000,
    targetAudience: 8500,
    reached: 7200,
    conversions: 540,
    revenue: 675000,
    ctr: 5.8,
    conversionRate: 7.5,
    roi: 400,
  },
  {
    id: 'CMP-003',
    name: 'Brand Awareness - Social Media',
    description: 'Cross-platform social media advertising campaign',
    type: 'social',
    status: 'paused',
    startDate: '2024-01-10T00:00:00Z',
    endDate: '2024-04-30T23:59:59Z',
    budget: 150000,
    spent: 89000,
    targetAudience: 25000,
    reached: 18500,
    conversions: 324,
    revenue: 486000,
    ctr: 2.8,
    conversionRate: 1.8,
    roi: 245,
  },
  {
    id: 'CMP-004',
    name: 'Holiday Season Promo',
    description: 'Special discount campaign for holiday season',
    type: 'email',
    status: 'completed',
    startDate: '2023-12-01T00:00:00Z',
    endDate: '2023-12-31T23:59:59Z',
    budget: 100000,
    spent: 95000,
    targetAudience: 12000,
    reached: 11500,
    conversions: 1150,
    revenue: 2300000,
    ctr: 4.5,
    conversionRate: 10.0,
    roi: 2321,
  },
  {
    id: 'CMP-005',
    name: 'Lead Generation - B2B',
    description: 'Targeted campaign for B2B lead generation',
    type: 'push',
    status: 'draft',
    startDate: '2024-02-01T00:00:00Z',
    endDate: '2024-03-15T23:59:59Z',
    budget: 120000,
    spent: 0,
    targetAudience: 5000,
    reached: 0,
    conversions: 0,
    revenue: 0,
    ctr: 0,
    conversionRate: 0,
    roi: 0,
  },
]

// Mock performance data
const campaignPerformanceData = [
  { date: '2024-01-15', impressions: 12000, clicks: 384, conversions: 25 },
  { date: '2024-01-16', impressions: 15000, clicks: 465, conversions: 32 },
  { date: '2024-01-17', impressions: 18000, clicks: 540, conversions: 41 },
  { date: '2024-01-18', impressions: 14000, clicks: 420, conversions: 28 },
  { date: '2024-01-19', impressions: 16000, clicks: 496, conversions: 35 },
  { date: '2024-01-20', impressions: 19000, clicks: 589, conversions: 45 },
  { date: '2024-01-21', impressions: 17000, clicks: 527, conversions: 38 },
]

const roiComparisonData = [
  { campaign: 'Q1 Launch', roi: 650, budget: 250000 },
  { campaign: 'Retention', roi: 400, budget: 75000 },
  { campaign: 'Social Media', roi: 245, budget: 150000 },
  { campaign: 'Holiday', roi: 2321, budget: 100000 },
]

function getStatusConfig(status: CampaignStatus) {
  switch (status) {
    case 'active':
      return { 
        color: 'bg-green-100 text-green-800', 
        icon: PlayIcon, 
        label: 'Active' 
      }
    case 'paused':
      return { 
        color: 'bg-yellow-100 text-yellow-800', 
        icon: PauseIcon, 
        label: 'Paused' 
      }
    case 'completed':
      return { 
        color: 'bg-blue-100 text-blue-800', 
        icon: CheckCircleIcon, 
        label: 'Completed' 
      }
    case 'draft':
      return { 
        color: 'bg-gray-100 text-gray-800', 
        icon: ClockIcon, 
        label: 'Draft' 
      }
    case 'stopped':
      return { 
        color: 'bg-red-100 text-red-800', 
        icon: StopIcon, 
        label: 'Stopped' 
      }
    default:
      return { 
        color: 'bg-gray-100 text-gray-800', 
        icon: ClockIcon, 
        label: 'Unknown' 
      }
  }
}

function getTypeConfig(type: CampaignType) {
  switch (type) {
    case 'email':
      return { icon: EnvelopeIcon, label: 'Email', color: 'text-blue-600' }
    case 'sms':
      return { icon: DevicePhoneMobileIcon, label: 'SMS', color: 'text-green-600' }
    case 'push':
      return { icon: SpeakerWaveIcon, label: 'Push Notification', color: 'text-purple-600' }
    case 'social':
      return { icon: UserGroupIcon, label: 'Social Media', color: 'text-pink-600' }
    default:
      return { icon: EnvelopeIcon, label: 'Other', color: 'text-gray-600' }
  }
}

interface CampaignTableProps {
  campaigns: Campaign[]
  onViewCampaign: (campaign: Campaign) => void
  onEditCampaign: (campaign: Campaign) => void
  onToggleCampaign: (campaign: Campaign) => void
}

function CampaignTable({ campaigns, onViewCampaign, onEditCampaign, onToggleCampaign }: CampaignTableProps) {
  return (
    <div className="card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Campaign
              </th>
              <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                Type
              </th>
              <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                Status
              </th>
              <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                Budget / Spent
              </th>
              <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                Performance
              </th>
              <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                ROI
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Period
              </th>
              <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {campaigns.map((campaign) => {
              const statusConfig = getStatusConfig(campaign.status)
              const typeConfig = getTypeConfig(campaign.type)
              const StatusIcon = statusConfig.icon
              const TypeIcon = typeConfig.icon
              
              return (
                <tr key={campaign.id} className="table-row">
                  <td className="px-6 py-4">
                    <div>
                      <div className="text-sm font-medium text-gray-900">{campaign.name}</div>
                      <div className="text-sm text-gray-500 max-w-xs truncate" title={campaign.description}>
                        {campaign.description}
                      </div>
                      <div className="text-xs text-gray-400 mt-1">{campaign.id}</div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-center">
                    <div className={cn('flex items-center justify-center', typeConfig.color)}>
                      <TypeIcon className="w-4 h-4 mr-1" />
                      <span className="text-xs font-medium">{typeConfig.label}</span>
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
                  <td className="px-6 py-4 whitespace-nowrap text-right">
                    <div className="text-sm">
                      <div className="font-medium text-gray-900">
                        {formatCurrency(campaign.budget)}
                      </div>
                      <div className="text-gray-500">
                        {formatCurrency(campaign.spent)} spent
                      </div>
                      <div className="text-xs text-gray-400">
                        {formatPercentage((campaign.spent / campaign.budget) * 100)} used
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-center">
                    <div className="text-sm">
                      <div className="text-gray-900">
                        {campaign.reached.toLocaleString()} / {campaign.targetAudience.toLocaleString()}
                      </div>
                      <div className="text-xs text-gray-500">
                        {campaign.conversions} conversions
                      </div>
                      <div className="text-xs text-gray-400">
                        CTR: {formatPercentage(campaign.ctr)}
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right">
                    <div className="text-sm">
                      <div className={cn(
                        'font-bold',
                        campaign.roi > 300 ? 'text-green-600' :
                        campaign.roi > 100 ? 'text-yellow-600' : 'text-red-600'
                      )}>
                        {formatPercentage(campaign.roi)}
                      </div>
                      <div className="text-xs text-gray-500">
                        {formatCurrency(campaign.revenue)} revenue
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-xs text-gray-500">
                      <div>{formatDate(campaign.startDate, 'short')}</div>
                      <div>to</div>
                      <div>{formatDate(campaign.endDate, 'short')}</div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                    <div className="flex justify-end space-x-2">
                      <button
                        onClick={() => onViewCampaign(campaign)}
                        className="text-primary-600 hover:text-primary-900"
                        title="View Details"
                      >
                        <EyeIcon className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => onEditCampaign(campaign)}
                        className="text-secondary-600 hover:text-secondary-900"
                        title="Edit Campaign"
                      >
                        <PencilIcon className="w-4 h-4" />
                      </button>
                      {(campaign.status === 'active' || campaign.status === 'paused') && (
                        <button
                          onClick={() => onToggleCampaign(campaign)}
                          className={cn(
                            'hover:opacity-75',
                            campaign.status === 'active' ? 'text-yellow-600' : 'text-green-600'
                          )}
                          title={campaign.status === 'active' ? 'Pause Campaign' : 'Resume Campaign'}
                        >
                          {campaign.status === 'active' ? 
                            <PauseIcon className="w-4 h-4" /> : 
                            <PlayIcon className="w-4 h-4" />
                          }
                        </button>
                      )}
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

interface CampaignDetailModalProps {
  campaign: Campaign | null
  isOpen: boolean
  onClose: () => void
}

function CampaignDetailModal({ campaign, isOpen, onClose }: CampaignDetailModalProps) {
  if (!isOpen || !campaign) return null

  const statusConfig = getStatusConfig(campaign.status)
  const typeConfig = getTypeConfig(campaign.type)
  const StatusIcon = statusConfig.icon
  const TypeIcon = typeConfig.icon

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="flex items-center justify-center min-h-screen p-4">
        <div className="fixed inset-0 bg-black bg-opacity-25" onClick={onClose} />
        <div className="relative bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
          <div className="px-6 py-4 border-b border-gray-200">
            <h3 className="text-lg font-medium text-gray-900">Campaign Details</h3>
          </div>
          
          <div className="px-6 py-4 space-y-6">
            {/* Campaign Header */}
            <div className="flex items-start justify-between">
              <div>
                <h4 className="text-xl font-bold text-gray-900">{campaign.name}</h4>
                <p className="text-sm text-gray-600 mt-1">{campaign.description}</p>
                <p className="text-xs text-gray-400 mt-1">{campaign.id}</p>
              </div>
              <div className="flex items-center space-x-3">
                <span className={cn(
                  'inline-flex items-center px-3 py-1 rounded-full text-sm font-medium',
                  statusConfig.color
                )}>
                  <StatusIcon className="w-4 h-4 mr-1" />
                  {statusConfig.label}
                </span>
                <div className={cn('flex items-center text-sm font-medium', typeConfig.color)}>
                  <TypeIcon className="w-4 h-4 mr-1" />
                  {typeConfig.label}
                </div>
              </div>
            </div>

            {/* Key Metrics */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="text-center">
                <div className="text-2xl font-bold text-primary-600">
                  {formatCurrency(campaign.budget)}
                </div>
                <div className="text-sm text-gray-600">Total Budget</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-secondary-600">
                  {formatCurrency(campaign.spent)}
                </div>
                <div className="text-sm text-gray-600">Amount Spent</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-accent-600">
                  {campaign.conversions.toLocaleString()}
                </div>
                <div className="text-sm text-gray-600">Conversions</div>
              </div>
              <div className="text-center">
                <div className={cn(
                  'text-2xl font-bold',
                  campaign.roi > 300 ? 'text-green-600' :
                  campaign.roi > 100 ? 'text-yellow-600' : 'text-red-600'
                )}>
                  {formatPercentage(campaign.roi)}
                </div>
                <div className="text-sm text-gray-600">ROI</div>
              </div>
            </div>

            {/* Performance Details */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <h5 className="text-lg font-medium text-gray-900 mb-3">Audience Reach</h5>
                <div className="space-y-3">
                  <div className="flex justify-between">
                    <span className="text-sm text-gray-600">Target Audience</span>
                    <span className="text-sm font-medium">{campaign.targetAudience.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-gray-600">Reached</span>
                    <span className="text-sm font-medium">{campaign.reached.toLocaleString()}</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div 
                      className={cn(
                        "bg-primary-600 h-2 rounded-full transition-all",
                        (campaign.reached / campaign.targetAudience) >= 0.75 ? 'w-3/4' :
                        (campaign.reached / campaign.targetAudience) >= 0.5 ? 'w-1/2' :
                        (campaign.reached / campaign.targetAudience) >= 0.25 ? 'w-1/4' : 'w-1/12'
                      )}
                    />
                  </div>
                  <div className="text-xs text-gray-500 text-center">
                    {formatPercentage((campaign.reached / campaign.targetAudience) * 100)} reach rate
                  </div>
                </div>
              </div>

              <div>
                <h5 className="text-lg font-medium text-gray-900 mb-3">Conversion Metrics</h5>
                <div className="space-y-3">
                  <div className="flex justify-between">
                    <span className="text-sm text-gray-600">Click-through Rate</span>
                    <span className="text-sm font-medium">{formatPercentage(campaign.ctr)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-gray-600">Conversion Rate</span>
                    <span className="text-sm font-medium">{formatPercentage(campaign.conversionRate)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-gray-600">Revenue Generated</span>
                    <span className="text-sm font-medium">{formatCurrency(campaign.revenue)}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Campaign Timeline */}
            <div>
              <h5 className="text-lg font-medium text-gray-900 mb-3">Campaign Timeline</h5>
              <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                <div>
                  <div className="text-sm font-medium text-gray-900">Start Date</div>
                  <div className="text-sm text-gray-600">{formatDate(campaign.startDate)}</div>
                </div>
                <div className="flex-1 mx-4">
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div 
                      className={cn(
                        'h-2 rounded-full',
                        campaign.status === 'completed' ? 'bg-green-500' :
                        campaign.status === 'active' ? 'bg-blue-500' : 'bg-gray-400'
                      )}
                      style={{ 
                        width: campaign.status === 'completed' ? '100%' : 
                               campaign.status === 'active' ? '60%' : '30%' 
                      }}
                    />
                  </div>
                </div>
                <div>
                  <div className="text-sm font-medium text-gray-900">End Date</div>
                  <div className="text-sm text-gray-600">{formatDate(campaign.endDate)}</div>
                </div>
              </div>
            </div>

            {/* Budget Breakdown */}
            <div>
              <h5 className="text-lg font-medium text-gray-900 mb-3">Budget Utilization</h5>
              <div className="space-y-3">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">Budget Allocated</span>
                  <span className="font-medium">{formatCurrency(campaign.budget)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">Amount Spent</span>
                  <span className="font-medium">{formatCurrency(campaign.spent)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">Remaining Budget</span>
                  <span className="font-medium">{formatCurrency(campaign.budget - campaign.spent)}</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-3">
                  <div 
                    className={cn(
                      'h-3 rounded-full transition-all',
                      (campaign.spent / campaign.budget) > 0.9 ? 'bg-red-500' :
                      (campaign.spent / campaign.budget) > 0.7 ? 'bg-yellow-500' : 'bg-green-500',
                      // Width approximations based on budget usage
                      (campaign.spent / campaign.budget) > 0.95 ? 'w-full' :
                      (campaign.spent / campaign.budget) > 0.9 ? 'w-11/12' :
                      (campaign.spent / campaign.budget) > 0.8 ? 'w-4/5' :
                      (campaign.spent / campaign.budget) > 0.7 ? 'w-3/4' :
                      (campaign.spent / campaign.budget) > 0.6 ? 'w-3/5' :
                      (campaign.spent / campaign.budget) > 0.5 ? 'w-1/2' :
                      (campaign.spent / campaign.budget) > 0.4 ? 'w-2/5' :
                      (campaign.spent / campaign.budget) > 0.3 ? 'w-1/3' :
                      (campaign.spent / campaign.budget) > 0.2 ? 'w-1/4' :
                      (campaign.spent / campaign.budget) > 0.1 ? 'w-1/5' : 'w-1/12'
                    )}
                  />
                </div>
                <div className="text-xs text-gray-500 text-center">
                  {formatPercentage((campaign.spent / campaign.budget) * 100)} of budget used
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
              <ChartBarIcon className="w-4 h-4 mr-2" />
              View Analytics
            </button>
            <button className="btn-primary">
              <PencilIcon className="w-4 h-4 mr-2" />
              Edit Campaign
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function Campaigns() {
  const [campaigns] = useState<Campaign[]>(mockCampaigns)
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [typeFilter, setTypeFilter] = useState<string>('all')
  const [selectedCampaign, setSelectedCampaign] = useState<Campaign | null>(null)
  const [showCampaignDetail, setShowCampaignDetail] = useState(false)

  const filteredCampaigns = useMemo(() => {
    return campaigns.filter(campaign => {
      const matchesSearch = campaign.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           campaign.description.toLowerCase().includes(searchTerm.toLowerCase())
      const matchesStatus = statusFilter === 'all' || campaign.status === statusFilter
      const matchesType = typeFilter === 'all' || campaign.type === typeFilter
      return matchesSearch && matchesStatus && matchesType
    })
  }, [campaigns, searchTerm, statusFilter, typeFilter])

  const handleViewCampaign = (campaign: Campaign) => {
    setSelectedCampaign(campaign)
    setShowCampaignDetail(true)
  }

  const handleEditCampaign = (campaign: Campaign) => {
    console.log('Edit campaign:', campaign)
  }

  const handleToggleCampaign = (campaign: Campaign) => {
    console.log('Toggle campaign:', campaign)
  }

  // Calculate summary stats
  const totalBudget = campaigns.reduce((sum, campaign) => sum + campaign.budget, 0)
  const totalSpent = campaigns.reduce((sum, campaign) => sum + campaign.spent, 0)
  const activeCampaigns = campaigns.filter(campaign => campaign.status === 'active').length
  const totalRevenue = campaigns.reduce((sum, campaign) => sum + campaign.revenue, 0)
  const avgROI = campaigns.length > 0 ? 
    campaigns.reduce((sum, campaign) => sum + campaign.roi, 0) / campaigns.length : 0

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Marketing Campaigns</h1>
          <p className="mt-1 text-sm text-gray-600">
            Create, manage, and track marketing campaigns across multiple channels
          </p>
        </div>
        <div className="flex space-x-2">
          <button className="btn-accent">
            <PlusIcon className="w-4 h-4 mr-2" />
            New Campaign
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-6">
        <div className="card">
          <div className="flex items-center">
            <div className="p-2 bg-primary-100 rounded-lg">
              <CurrencyDollarIcon className="w-6 h-6 text-primary-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Total Budget</p>
              <p className="text-2xl font-bold text-gray-900">{formatCurrency(totalBudget)}</p>
            </div>
          </div>
        </div>
        
        <div className="card">
          <div className="flex items-center">
            <div className="p-2 bg-red-100 rounded-lg">
              <ChartBarIcon className="w-6 h-6 text-red-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Total Spent</p>
              <p className="text-2xl font-bold text-gray-900">{formatCurrency(totalSpent)}</p>
            </div>
          </div>
        </div>
        
        <div className="card">
          <div className="flex items-center">
            <div className="p-2 bg-green-100 rounded-lg">
              <PlayIcon className="w-6 h-6 text-green-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Active Campaigns</p>
              <p className="text-2xl font-bold text-gray-900">{activeCampaigns}</p>
            </div>
          </div>
        </div>
        
        <div className="card">
          <div className="flex items-center">
            <div className="p-2 bg-secondary-100 rounded-lg">
              <CurrencyDollarIcon className="w-6 h-6 text-secondary-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Total Revenue</p>
              <p className="text-2xl font-bold text-gray-900">{formatCurrency(totalRevenue)}</p>
            </div>
          </div>
        </div>
        
        <div className="card">
          <div className="flex items-center">
            <div className="p-2 bg-accent-100 rounded-lg">
              <ChartBarIcon className="w-6 h-6 text-accent-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Avg ROI</p>
              <p className="text-2xl font-bold text-gray-900">{formatPercentage(avgROI)}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Campaign Performance Trends</h3>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={campaignPerformanceData}>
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
                  dataKey="impressions" 
                  stroke="#1E834C" 
                  name="Impressions"
                />
                <Line 
                  type="monotone" 
                  dataKey="clicks" 
                  stroke="#1E2E9B" 
                  name="Clicks"
                />
                <Line 
                  type="monotone" 
                  dataKey="conversions" 
                  stroke="#F29F05" 
                  name="Conversions"
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
        
        <div className="card">
          <h3 className="text-lg font-medium text-gray-900 mb-4">ROI by Campaign</h3>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={roiComparisonData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="campaign" />
                <YAxis tickFormatter={(value) => `${value}%`} />
                <Tooltip 
                  formatter={(value: any, name) => [
                    `${value}%`, 
                    name === 'roi' ? 'ROI' : 'Budget'
                  ]}
                />
                <Bar dataKey="roi" fill="#1E834C" />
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
            placeholder="Search campaigns..."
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
              title="Filter by campaign status"
              aria-label="Filter campaigns by status"
            >
              <option value="all">All Status</option>
              <option value="active">Active</option>
              <option value="paused">Paused</option>
              <option value="completed">Completed</option>
              <option value="draft">Draft</option>
              <option value="stopped">Stopped</option>
            </select>
          </div>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="input-field w-auto"
            title="Filter by campaign type"
            aria-label="Filter campaigns by type"
          >
            <option value="all">All Types</option>
            <option value="email">Email</option>
            <option value="sms">SMS</option>
            <option value="push">Push Notification</option>
            <option value="social">Social Media</option>
          </select>
        </div>
      </div>

      {/* Campaigns Table */}
      <CampaignTable
        campaigns={filteredCampaigns}
        onViewCampaign={handleViewCampaign}
        onEditCampaign={handleEditCampaign}
        onToggleCampaign={handleToggleCampaign}
      />

      {/* Campaign Detail Modal */}
      <CampaignDetailModal
        campaign={selectedCampaign}
        isOpen={showCampaignDetail}
        onClose={() => {
          setShowCampaignDetail(false)
          setSelectedCampaign(null)
        }}
      />
    </div>
  )
}
