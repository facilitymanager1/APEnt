'use client'

import { useEffect, useState } from 'react'
import {
  ArrowUpIcon,
  ArrowDownIcon,
  ArrowRightIcon,
  ExclamationTriangleIcon,
  CheckCircleIcon,
} from '@heroicons/react/24/solid'
import { LineChart, Line, AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts'
import { cn, formatCurrency, formatPercent, getTrendColor, getTrendIcon } from '@/lib/utils'
import type { DashboardKPIs, KPIMetric, AlertSummary } from '@/types'

// Mock data - replace with actual API calls
const mockKPIs: DashboardKPIs = {
  salesVelocity: {
    value: 85.5,
    trend: 'up',
    change: 12.3,
    unit: 'deals/day',
    timestamp: new Date().toISOString(),
    metadata: { totalDeals: 150, avgDealSize: 25000 }
  },
  liquidityPosition: {
    value: 2.4,
    trend: 'stable',
    change: 0.2,
    unit: 'ratio',
    timestamp: new Date().toISOString(),
    metadata: { cashBalance: 500000, currentRatio: 2.4 }
  },
  campaignEffectiveness: {
    value: 3.5,
    trend: 'up',
    change: 0.8,
    unit: 'ROI',
    timestamp: new Date().toISOString(),
    metadata: { activecampaigns: 12, avgROI: 3.5 }
  },
  auditRiskScore: {
    value: 25,
    trend: 'down',
    change: -5,
    unit: 'risk %',
    timestamp: new Date().toISOString(),
    metadata: { criticalIssues: 3, totalChecks: 45 }
  },
  customerHealth: {
    value: 87.2,
    trend: 'up',
    change: 3.1,
    unit: 'score',
    timestamp: new Date().toISOString(),
    metadata: { nps: 65, churnRate: 5.5 }
  },
  systemHealth: {
    overall: 'healthy',
    services: [
      { name: 'API Gateway', status: 'online', responseTime: 120, lastCheck: new Date().toISOString() },
      { name: 'CRM Service', status: 'online', responseTime: 95, lastCheck: new Date().toISOString() },
      { name: 'Finance Service', status: 'degraded', responseTime: 350, lastCheck: new Date().toISOString() },
    ],
    uptime: 99.95
  },
  alerts: [
    {
      id: '1',
      type: 'warning',
      title: 'Low Inventory Alert',
      message: 'Office supplies running low (< 10% threshold)',
      timestamp: new Date().toISOString(),
      source: 'Inventory Service',
      acknowledged: false
    },
    {
      id: '2',
      type: 'info',
      title: 'Campaign Performance Update',
      message: 'Q4 Email Campaign exceeded conversion targets',
      timestamp: new Date().toISOString(),
      source: 'CRM Service',
      acknowledged: true
    }
  ]
}

const salesData = [
  { month: 'Jan', sales: 45000, target: 50000 },
  { month: 'Feb', sales: 52000, target: 50000 },
  { month: 'Mar', sales: 48000, target: 50000 },
  { month: 'Apr', sales: 61000, target: 55000 },
  { month: 'May', sales: 55000, target: 55000 },
  { month: 'Jun', sales: 67000, target: 60000 },
]

const revenueBySource = [
  { name: 'Direct Sales', value: 45, color: '#1E834C' },
  { name: 'Partnerships', value: 30, color: '#1E2E9B' },
  { name: 'Referrals', value: 15, color: '#F29F05' },
  { name: 'Others', value: 10, color: '#6b7280' },
]

interface KPICardProps {
  title: string
  metric: KPIMetric
  icon?: React.ReactNode
}

function KPICard({ title, metric, icon }: KPICardProps) {
  const trendIcon = {
    up: <ArrowUpIcon className="w-4 h-4" />,
    down: <ArrowDownIcon className="w-4 h-4" />,
    stable: <ArrowRightIcon className="w-4 h-4" />,
  }[metric.trend]

  return (
    <div className="card">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-gray-600">{title}</p>
          <div className="flex items-center mt-2">
            <span className="text-2xl font-bold text-gray-900">
              {typeof metric.value === 'number' && title.includes('$') 
                ? formatCurrency(metric.value)
                : metric.value
              }
            </span>
            <span className="ml-2 text-sm text-gray-500">{metric.unit}</span>
          </div>
          <div className={cn('flex items-center mt-1', getTrendColor(metric.trend))}>
            {trendIcon}
            <span className="ml-1 text-sm font-medium">
              {metric.change > 0 ? '+' : ''}{metric.change}%
            </span>
          </div>
        </div>
        {icon && (
          <div className="text-gray-400">
            {icon}
          </div>
        )}
      </div>
    </div>
  )
}

interface AlertCardProps {
  alert: AlertSummary
}

function AlertCard({ alert }: AlertCardProps) {
  const alertStyles = {
    info: 'border-blue-200 bg-blue-50',
    warning: 'border-yellow-200 bg-yellow-50',
    error: 'border-red-200 bg-red-50',
    critical: 'border-red-300 bg-red-100',
  }

  const alertIcons = {
    info: <CheckCircleIcon className="w-5 h-5 text-blue-500" />,
    warning: <ExclamationTriangleIcon className="w-5 h-5 text-yellow-500" />,
    error: <ExclamationTriangleIcon className="w-5 h-5 text-red-500" />,
    critical: <ExclamationTriangleIcon className="w-5 h-5 text-red-600" />,
  }

  return (
    <div className={cn('p-4 rounded-lg border', alertStyles[alert.type])}>
      <div className="flex items-start">
        <div className="flex-shrink-0">
          {alertIcons[alert.type]}
        </div>
        <div className="ml-3 flex-1">
          <h4 className="text-sm font-medium text-gray-900">{alert.title}</h4>
          <p className="mt-1 text-sm text-gray-700">{alert.message}</p>
          <p className="mt-2 text-xs text-gray-500">
            {alert.source} • {new Date(alert.timestamp).toLocaleTimeString()}
          </p>
        </div>
      </div>
    </div>
  )
}

export default function Dashboard() {
  const [kpis, setKpis] = useState<DashboardKPIs>(mockKPIs)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    // Fetch dashboard data
    // This would be replaced with actual API calls
    setLoading(true)
    setTimeout(() => {
      setKpis(mockKPIs)
      setLoading(false)
    }, 1000)
  }, [])

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500"></div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
          <p className="mt-1 text-sm text-gray-600">
            Welcome back! Here's what's happening with your business.
          </p>
        </div>
        <div className="flex space-x-2">
          <button className="btn-primary">
            Export Report
          </button>
          <button className="btn-secondary">
            Refresh Data
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6">
        <KPICard
          title="Sales Velocity"
          metric={kpis.salesVelocity}
          icon={<ArrowUpIcon className="w-8 h-8" />}
        />
        <KPICard
          title="Liquidity Position"
          metric={kpis.liquidityPosition}
          icon={<CheckCircleIcon className="w-8 h-8" />}
        />
        <KPICard
          title="Campaign ROI"
          metric={kpis.campaignEffectiveness}
          icon={<ArrowUpIcon className="w-8 h-8" />}
        />
        <KPICard
          title="Audit Risk Score"
          metric={kpis.auditRiskScore}
          icon={<ExclamationTriangleIcon className="w-8 h-8" />}
        />
        <KPICard
          title="Customer Health"
          metric={kpis.customerHealth}
          icon={<CheckCircleIcon className="w-8 h-8" />}
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Sales Trend Chart */}
        <div className="card">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Sales vs Target</h3>
          <ResponsiveContainer width="100%" height={300}>
            <AreaChart data={salesData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="month" />
              <YAxis />
              <Tooltip formatter={(value) => formatCurrency(Number(value))} />
              <Area 
                type="monotone" 
                dataKey="sales" 
                stackId="1" 
                stroke="#1E834C" 
                fill="#1E834C" 
                fillOpacity={0.6} 
              />
              <Area 
                type="monotone" 
                dataKey="target" 
                stackId="2" 
                stroke="#F29F05" 
                fill="#F29F05" 
                fillOpacity={0.3} 
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Revenue Distribution */}
        <div className="card">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Revenue by Source</h3>
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie
                data={revenueBySource}
                cx="50%"
                cy="50%"
                innerRadius={60}
                outerRadius={100}
                paddingAngle={5}
                dataKey="value"
              >
                {revenueBySource.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip formatter={(value) => `${value}%`} />
            </PieChart>
          </ResponsiveContainer>
          <div className="grid grid-cols-2 gap-2 mt-4">
            {revenueBySource.map((item, index) => (
              <div key={index} className="flex items-center">
                <div 
                  className="w-3 h-3 rounded-full mr-2" 
                  style={{ backgroundColor: item.color }}
                />
                <span className="text-sm text-gray-600">{item.name}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* System Health and Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* System Health */}
        <div className="card">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">System Health</h3>
          <div className="space-y-3">
            {kpis.systemHealth.services.map((service, index) => (
              <div key={index} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <div className="flex items-center">
                  <div className={cn(
                    'w-2 h-2 rounded-full mr-3',
                    service.status === 'online' ? 'bg-green-500' :
                    service.status === 'degraded' ? 'bg-yellow-500' : 'bg-red-500'
                  )} />
                  <span className="text-sm font-medium">{service.name}</span>
                </div>
                <div className="text-right">
                  <div className="text-sm text-gray-600">{service.responseTime}ms</div>
                  <div className="text-xs text-gray-400 capitalize">{service.status}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Alerts */}
        <div className="card">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Recent Alerts</h3>
          <div className="space-y-3">
            {kpis.alerts.map((alert) => (
              <AlertCard key={alert.id} alert={alert} />
            ))}
          </div>
          <div className="mt-4 pt-4 border-t border-gray-200">
            <button className="text-sm text-primary-600 hover:text-primary-700 font-medium">
              View all alerts →
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
