'use client'

import { useState, useMemo } from 'react'
import {
  PlusIcon,
  MagnifyingGlassIcon,
  FunnelIcon,
  EyeIcon,
  PencilIcon,
  UserGroupIcon,
  EnvelopeIcon,
  PhoneIcon,
  BuildingOfficeIcon,
  CheckCircleIcon,
  ExclamationTriangleIcon,
  HeartIcon,
} from '@heroicons/react/24/outline'
import { formatCurrency, formatDate, cn } from '@/lib/utils'
import type { Customer } from '@/types'

// Mock data
const mockCustomers: Customer[] = [
  {
    id: '1',
    name: 'John Smith',
    email: 'john.smith@techcorp.com',
    company: 'TechCorp Solutions',
    phone: '+1 (555) 123-4567',
    status: 'active',
    totalValue: 125000,
    lastActivity: '2024-01-20T10:30:00Z',
    healthScore: 85,
    segments: ['Enterprise', 'High Value'],
  },
  {
    id: '2',
    name: 'Sarah Johnson',
    email: 'sarah@startup.io',
    company: 'Innovation Startup',
    phone: '+1 (555) 987-6543',
    status: 'active',
    totalValue: 45000,
    lastActivity: '2024-01-19T14:45:00Z',
    healthScore: 72,
    segments: ['SMB', 'Tech'],
  },
  {
    id: '3',
    name: 'Michael Brown',
    email: 'mike.brown@manufacturing.com',
    company: 'Global Manufacturing Inc',
    phone: '+1 (555) 456-7890',
    status: 'prospect',
    totalValue: 0,
    lastActivity: '2024-01-21T09:15:00Z',
    healthScore: 65,
    segments: ['Manufacturing', 'Prospect'],
  },
  {
    id: '4',
    name: 'Emma Davis',
    email: 'emma@retailchain.com',
    company: 'Retail Chain Solutions',
    phone: '+1 (555) 321-0987',
    status: 'active',
    totalValue: 89000,
    lastActivity: '2024-01-15T16:20:00Z',
    healthScore: 45,
    segments: ['Retail', 'Medium Value'],
  },
  {
    id: '5',
    name: 'David Wilson',
    email: 'david@consulting.pro',
    company: 'Professional Consulting',
    phone: '+1 (555) 654-3210',
    status: 'inactive',
    totalValue: 156000,
    lastActivity: '2023-12-10T11:30:00Z',
    healthScore: 25,
    segments: ['Consulting', 'Churned'],
  },
]

function getHealthScoreColor(score: number) {
  if (score >= 80) return 'text-green-600 bg-green-50'
  if (score >= 60) return 'text-yellow-600 bg-yellow-50'
  if (score >= 40) return 'text-orange-600 bg-orange-50'
  return 'text-red-600 bg-red-50'
}

function getStatusConfig(status: Customer['status']) {
  switch (status) {
    case 'active':
      return { color: 'bg-green-100 text-green-800', label: 'Active' }
    case 'inactive':
      return { color: 'bg-red-100 text-red-800', label: 'Inactive' }
    case 'prospect':
      return { color: 'bg-blue-100 text-blue-800', label: 'Prospect' }
    default:
      return { color: 'bg-gray-100 text-gray-800', label: 'Unknown' }
  }
}

interface CustomerTableProps {
  customers: Customer[]
  onViewCustomer: (customer: Customer) => void
  onEditCustomer: (customer: Customer) => void
  onContactCustomer: (customer: Customer) => void
}

function CustomerTable({ customers, onViewCustomer, onEditCustomer, onContactCustomer }: CustomerTableProps) {
  return (
    <div className="card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Customer
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Contact Info
              </th>
              <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                Status
              </th>
              <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                Total Value
              </th>
              <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                Health Score
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Segments
              </th>
              <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {customers.map((customer) => {
              const statusConfig = getStatusConfig(customer.status)
              const healthColor = getHealthScoreColor(customer.healthScore)
              
              return (
                <tr key={customer.id} className="table-row">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div>
                      <div className="text-sm font-medium text-gray-900">{customer.name}</div>
                      {customer.company && (
                        <div className="text-sm text-gray-500 flex items-center">
                          <BuildingOfficeIcon className="w-3 h-3 mr-1" />
                          {customer.company}
                        </div>
                      )}
                      <div className="text-xs text-gray-400">Last: {formatDate(customer.lastActivity)}</div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="space-y-1">
                      <div className="text-sm text-gray-900 flex items-center">
                        <EnvelopeIcon className="w-3 h-3 mr-2 text-gray-400" />
                        {customer.email}
                      </div>
                      {customer.phone && (
                        <div className="text-sm text-gray-500 flex items-center">
                          <PhoneIcon className="w-3 h-3 mr-2 text-gray-400" />
                          {customer.phone}
                        </div>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-center">
                    <span className={cn(
                      'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium',
                      statusConfig.color
                    )}>
                      {statusConfig.label}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right">
                    <div className="text-sm font-medium text-gray-900">
                      {formatCurrency(customer.totalValue)}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-center">
                    <div className={cn(
                      'inline-flex items-center px-2 py-1 rounded-full text-xs font-medium',
                      healthColor
                    )}>
                      <HeartIcon className="w-3 h-3 mr-1" />
                      {customer.healthScore}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex flex-wrap gap-1">
                      {customer.segments.slice(0, 2).map((segment, index) => (
                        <span
                          key={index}
                          className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-primary-100 text-primary-800"
                        >
                          {segment}
                        </span>
                      ))}
                      {customer.segments.length > 2 && (
                        <span className="text-xs text-gray-500">
                          +{customer.segments.length - 2} more
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                    <div className="flex justify-end space-x-2">
                      <button
                        onClick={() => onViewCustomer(customer)}
                        className="text-primary-600 hover:text-primary-900"
                        title="View Details"
                      >
                        <EyeIcon className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => onEditCustomer(customer)}
                        className="text-secondary-600 hover:text-secondary-900"
                        title="Edit Customer"
                      >
                        <PencilIcon className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => onContactCustomer(customer)}
                        className="text-accent-600 hover:text-accent-900"
                        title="Contact Customer"
                      >
                        <EnvelopeIcon className="w-4 h-4" />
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

interface CustomerDetailModalProps {
  customer: Customer | null
  isOpen: boolean
  onClose: () => void
}

function CustomerDetailModal({ customer, isOpen, onClose }: CustomerDetailModalProps) {
  if (!isOpen || !customer) return null

  const statusConfig = getStatusConfig(customer.status)
  const healthColor = getHealthScoreColor(customer.healthScore)

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="flex items-center justify-center min-h-screen p-4">
        <div className="fixed inset-0 bg-black bg-opacity-25" onClick={onClose} />
        <div className="relative bg-white rounded-lg shadow-xl max-w-2xl w-full">
          <div className="px-6 py-4 border-b border-gray-200">
            <h3 className="text-lg font-medium text-gray-900">Customer Details</h3>
          </div>
          
          <div className="px-6 py-4 space-y-4">
            {/* Customer Header */}
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-xl font-bold text-gray-900">{customer.name}</h4>
                {customer.company && (
                  <p className="text-sm text-gray-600 flex items-center mt-1">
                    <BuildingOfficeIcon className="w-4 h-4 mr-1" />
                    {customer.company}
                  </p>
                )}
              </div>
              <div className="text-right">
                <span className={cn(
                  'inline-flex items-center px-3 py-1 rounded-full text-sm font-medium',
                  statusConfig.color
                )}>
                  {statusConfig.label}
                </span>
              </div>
            </div>

            {/* Contact Information */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700">Email</label>
                <p className="text-sm text-gray-900 flex items-center">
                  <EnvelopeIcon className="w-4 h-4 mr-2 text-gray-400" />
                  {customer.email}
                </p>
              </div>
              {customer.phone && (
                <div>
                  <label className="block text-sm font-medium text-gray-700">Phone</label>
                  <p className="text-sm text-gray-900 flex items-center">
                    <PhoneIcon className="w-4 h-4 mr-2 text-gray-400" />
                    {customer.phone}
                  </p>
                </div>
              )}
            </div>

            {/* Metrics */}
            <div className="grid grid-cols-3 gap-4">
              <div className="text-center">
                <div className="text-2xl font-bold text-primary-600">
                  {formatCurrency(customer.totalValue)}
                </div>
                <div className="text-sm text-gray-600">Total Value</div>
              </div>
              <div className="text-center">
                <div className={cn(
                  'text-2xl font-bold inline-flex items-center',
                  healthColor.replace('bg-', '').replace('-50', '-600')
                )}>
                  <HeartIcon className="w-6 h-6 mr-1" />
                  {customer.healthScore}
                </div>
                <div className="text-sm text-gray-600">Health Score</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-secondary-600">
                  {customer.segments.length}
                </div>
                <div className="text-sm text-gray-600">Segments</div>
              </div>
            </div>

            {/* Segments */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Customer Segments</label>
              <div className="flex flex-wrap gap-2">
                {customer.segments.map((segment, index) => (
                  <span
                    key={index}
                    className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-primary-100 text-primary-800"
                  >
                    {segment}
                  </span>
                ))}
              </div>
            </div>

            {/* Activity */}
            <div>
              <label className="block text-sm font-medium text-gray-700">Last Activity</label>
              <p className="text-sm text-gray-900">{formatDate(customer.lastActivity)}</p>
            </div>

            {/* Health Score Visualization */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Health Score Breakdown</label>
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span>Overall Health</span>
                  <span className="font-medium">{customer.healthScore}/100</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div 
                    className={cn(
                      'h-2 rounded-full transition-all',
                      customer.healthScore >= 80 ? 'bg-green-500' :
                      customer.healthScore >= 60 ? 'bg-yellow-500' :
                      customer.healthScore >= 40 ? 'bg-orange-500' : 'bg-red-500'
                    )}
                    style={{ width: `${customer.healthScore}%` }}
                  />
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
            <button className="btn-accent">
              Contact Customer
            </button>
            <button className="btn-primary">
              Edit Details
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function CRM() {
  const [customers] = useState<Customer[]>(mockCustomers)
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [segmentFilter, setSegmentFilter] = useState<string>('all')
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null)
  const [showCustomerDetail, setShowCustomerDetail] = useState(false)

  const filteredCustomers = useMemo(() => {
    return customers.filter(customer => {
      const matchesSearch = customer.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           customer.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           (customer.company?.toLowerCase().includes(searchTerm.toLowerCase()) ?? false)
      const matchesStatus = statusFilter === 'all' || customer.status === statusFilter
      const matchesSegment = segmentFilter === 'all' || customer.segments.includes(segmentFilter)
      return matchesSearch && matchesStatus && matchesSegment
    })
  }, [customers, searchTerm, statusFilter, segmentFilter])

  const handleViewCustomer = (customer: Customer) => {
    setSelectedCustomer(customer)
    setShowCustomerDetail(true)
  }

  const handleEditCustomer = (customer: Customer) => {
    console.log('Edit customer:', customer)
  }

  const handleContactCustomer = (customer: Customer) => {
    console.log('Contact customer:', customer)
  }

  // Calculate summary stats
  const totalValue = customers.reduce((sum, customer) => sum + customer.totalValue, 0)
  const activeCustomers = customers.filter(customer => customer.status === 'active').length
  const prospects = customers.filter(customer => customer.status === 'prospect').length
  const avgHealthScore = Math.round(customers.reduce((sum, customer) => sum + customer.healthScore, 0) / customers.length)
  const allSegments = Array.from(new Set(customers.flatMap(customer => customer.segments)))

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Customer Relationship Management</h1>
          <p className="mt-1 text-sm text-gray-600">
            Manage customers, track interactions, and monitor relationship health
          </p>
        </div>
        <div className="flex space-x-2">
          <button className="btn-accent">
            <PlusIcon className="w-4 h-4 mr-2" />
            Add Customer
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="card">
          <div className="flex items-center">
            <div className="p-2 bg-primary-100 rounded-lg">
              <UserGroupIcon className="w-6 h-6 text-primary-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Total Value</p>
              <p className="text-2xl font-bold text-gray-900">{formatCurrency(totalValue)}</p>
            </div>
          </div>
        </div>
        
        <div className="card">
          <div className="flex items-center">
            <div className="p-2 bg-green-100 rounded-lg">
              <CheckCircleIcon className="w-6 h-6 text-green-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Active Customers</p>
              <p className="text-2xl font-bold text-gray-900">{activeCustomers}</p>
            </div>
          </div>
        </div>
        
        <div className="card">
          <div className="flex items-center">
            <div className="p-2 bg-blue-100 rounded-lg">
              <ExclamationTriangleIcon className="w-6 h-6 text-blue-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Prospects</p>
              <p className="text-2xl font-bold text-gray-900">{prospects}</p>
            </div>
          </div>
        </div>
        
        <div className="card">
          <div className="flex items-center">
            <div className="p-2 bg-accent-100 rounded-lg">
              <HeartIcon className="w-6 h-6 text-accent-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Avg Health Score</p>
              <p className="text-2xl font-bold text-gray-900">{avgHealthScore}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between space-y-3 sm:space-y-0 sm:space-x-4">
        <div className="relative flex-1 max-w-lg">
          <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
          <input
            type="text"
            placeholder="Search customers..."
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
              title="Filter by status"
            >
              <option value="all">All Status</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="prospect">Prospect</option>
            </select>
          </div>
          <select
            value={segmentFilter}
            onChange={(e) => setSegmentFilter(e.target.value)}
            className="input-field w-auto"
            title="Filter by segment"
          >
            <option value="all">All Segments</option>
            {allSegments.map((segment) => (
              <option key={segment} value={segment}>{segment}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Customers Table */}
      <CustomerTable
        customers={filteredCustomers}
        onViewCustomer={handleViewCustomer}
        onEditCustomer={handleEditCustomer}
        onContactCustomer={handleContactCustomer}
      />

      {/* Customer Detail Modal */}
      <CustomerDetailModal
        customer={selectedCustomer}
        isOpen={showCustomerDetail}
        onClose={() => {
          setShowCustomerDetail(false)
          setSelectedCustomer(null)
        }}
      />
    </div>
  )
}
