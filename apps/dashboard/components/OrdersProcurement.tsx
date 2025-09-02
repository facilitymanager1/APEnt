'use client'

import { useState, useMemo } from 'react'
import {
  PlusIcon,
  MagnifyingGlassIcon,
  FunnelIcon,
  EyeIcon,
  PencilIcon,
  TrashIcon,
  CheckCircleIcon,
  XCircleIcon,
  ClockIcon,
  TruckIcon,
} from '@heroicons/react/24/outline'
import { formatCurrency, formatDate, cn } from '@/lib/utils'
import type { Order, OrderItem } from '@/types'

// Mock data
const mockOrders: Order[] = [
  {
    id: '1',
    orderNumber: 'PO-2024-001',
    supplier: 'TechCorp Solutions',
    items: [
      { id: '1', name: 'Laptop Dell XPS 13', quantity: 5, unitPrice: 1200, totalPrice: 6000, category: 'Electronics' },
      { id: '2', name: 'Wireless Mouse', quantity: 10, unitPrice: 25, totalPrice: 250, category: 'Electronics' },
    ],
    totalAmount: 6250,
    status: 'approved',
    createdAt: '2024-01-15T10:30:00Z',
    expectedDelivery: '2024-01-25T00:00:00Z',
  },
  {
    id: '2',
    orderNumber: 'PO-2024-002',
    supplier: 'Office Supplies Inc',
    items: [
      { id: '3', name: 'A4 Paper Reams', quantity: 50, unitPrice: 8, totalPrice: 400, category: 'Office Supplies' },
      { id: '4', name: 'Ink Cartridges', quantity: 20, unitPrice: 45, totalPrice: 900, category: 'Office Supplies' },
    ],
    totalAmount: 1300,
    status: 'pending',
    createdAt: '2024-01-20T14:45:00Z',
    expectedDelivery: '2024-01-30T00:00:00Z',
  },
  {
    id: '3',
    orderNumber: 'PO-2024-003',
    supplier: 'Industrial Materials Ltd',
    items: [
      { id: '5', name: 'Steel Pipes (2m)', quantity: 100, unitPrice: 35, totalPrice: 3500, category: 'Materials' },
    ],
    totalAmount: 3500,
    status: 'delivered',
    createdAt: '2024-01-10T09:15:00Z',
    expectedDelivery: '2024-01-20T00:00:00Z',
  },
  {
    id: '4',
    orderNumber: 'PO-2024-004',
    supplier: 'Global Electronics',
    items: [
      { id: '6', name: 'Smartphones', quantity: 25, unitPrice: 800, totalPrice: 20000, category: 'Electronics' },
    ],
    totalAmount: 20000,
    status: 'cancelled',
    createdAt: '2024-01-18T16:20:00Z',
  },
]

const statusConfig = {
  pending: {
    color: 'bg-yellow-100 text-yellow-800',
    icon: ClockIcon,
    label: 'Pending'
  },
  approved: {
    color: 'bg-blue-100 text-blue-800',
    icon: CheckCircleIcon,
    label: 'Approved'
  },
  delivered: {
    color: 'bg-green-100 text-green-800',
    icon: TruckIcon,
    label: 'Delivered'
  },
  cancelled: {
    color: 'bg-red-100 text-red-800',
    icon: XCircleIcon,
    label: 'Cancelled'
  },
}

interface OrderTableProps {
  orders: Order[]
  onViewOrder: (order: Order) => void
  onEditOrder: (order: Order) => void
  onDeleteOrder: (orderId: string) => void
}

function OrderTable({ orders, onViewOrder, onEditOrder, onDeleteOrder }: OrderTableProps) {
  return (
    <div className="card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Order Details
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Supplier
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Amount
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Status
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Expected Delivery
              </th>
              <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {orders.map((order) => {
              const config = statusConfig[order.status]
              const StatusIcon = config.icon
              
              return (
                <tr key={order.id} className="table-row">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div>
                      <div className="text-sm font-medium text-gray-900">{order.orderNumber}</div>
                      <div className="text-sm text-gray-500">{formatDate(order.createdAt)}</div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900">{order.supplier}</div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm font-medium text-gray-900">
                      {formatCurrency(order.totalAmount)}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={cn(
                      'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium',
                      config.color
                    )}>
                      <StatusIcon className="w-3 h-3 mr-1" />
                      {config.label}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900">
                      {order.expectedDelivery ? formatDate(order.expectedDelivery) : '-'}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                    <div className="flex justify-end space-x-2">
                      <button
                        onClick={() => onViewOrder(order)}
                        className="text-primary-600 hover:text-primary-900"
                      >
                        <EyeIcon className="w-4 h-4" />
                      </button>
                      {order.status !== 'delivered' && order.status !== 'cancelled' && (
                        <button
                          onClick={() => onEditOrder(order)}
                          className="text-secondary-600 hover:text-secondary-900"
                        >
                          <PencilIcon className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        onClick={() => onDeleteOrder(order.id)}
                        className="text-red-600 hover:text-red-900"
                      >
                        <TrashIcon className="w-4 h-4" />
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

interface OrderDetailModalProps {
  order: Order | null
  isOpen: boolean
  onClose: () => void
}

function OrderDetailModal({ order, isOpen, onClose }: OrderDetailModalProps) {
  if (!isOpen || !order) return null

  const config = statusConfig[order.status]
  const StatusIcon = config.icon

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="flex items-center justify-center min-h-screen p-4">
        <div className="fixed inset-0 bg-black bg-opacity-25" onClick={onClose} />
        <div className="relative bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-screen overflow-y-auto">
          <div className="px-6 py-4 border-b border-gray-200">
            <h3 className="text-lg font-medium text-gray-900">Order Details</h3>
          </div>
          
          <div className="px-6 py-4 space-y-4">
            {/* Order Header */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700">Order Number</label>
                <p className="text-sm text-gray-900">{order.orderNumber}</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Supplier</label>
                <p className="text-sm text-gray-900">{order.supplier}</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Status</label>
                <span className={cn(
                  'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium',
                  config.color
                )}>
                  <StatusIcon className="w-3 h-3 mr-1" />
                  {config.label}
                </span>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Total Amount</label>
                <p className="text-sm font-medium text-gray-900">{formatCurrency(order.totalAmount)}</p>
              </div>
            </div>

            {/* Order Items */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Items</label>
              <div className="border border-gray-200 rounded-lg overflow-hidden">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                        Item
                      </th>
                      <th className="px-4 py-2 text-center text-xs font-medium text-gray-500 uppercase">
                        Qty
                      </th>
                      <th className="px-4 py-2 text-right text-xs font-medium text-gray-500 uppercase">
                        Unit Price
                      </th>
                      <th className="px-4 py-2 text-right text-xs font-medium text-gray-500 uppercase">
                        Total
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {order.items.map((item) => (
                      <tr key={item.id}>
                        <td className="px-4 py-2">
                          <div>
                            <div className="text-sm font-medium text-gray-900">{item.name}</div>
                            <div className="text-xs text-gray-500">{item.category}</div>
                          </div>
                        </td>
                        <td className="px-4 py-2 text-center text-sm text-gray-900">
                          {item.quantity}
                        </td>
                        <td className="px-4 py-2 text-right text-sm text-gray-900">
                          {formatCurrency(item.unitPrice)}
                        </td>
                        <td className="px-4 py-2 text-right text-sm font-medium text-gray-900">
                          {formatCurrency(item.totalPrice)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Order Dates */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700">Order Date</label>
                <p className="text-sm text-gray-900">{formatDate(order.createdAt)}</p>
              </div>
              {order.expectedDelivery && (
                <div>
                  <label className="block text-sm font-medium text-gray-700">Expected Delivery</label>
                  <p className="text-sm text-gray-900">{formatDate(order.expectedDelivery)}</p>
                </div>
              )}
            </div>
          </div>

          <div className="px-6 py-4 border-t border-gray-200 flex justify-end space-x-3">
            <button
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function OrdersProcurement() {
  const [orders] = useState<Order[]>(mockOrders)
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null)
  const [showOrderDetail, setShowOrderDetail] = useState(false)

  const filteredOrders = useMemo(() => {
    return orders.filter(order => {
      const matchesSearch = order.orderNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           order.supplier.toLowerCase().includes(searchTerm.toLowerCase())
      const matchesStatus = statusFilter === 'all' || order.status === statusFilter
      return matchesSearch && matchesStatus
    })
  }, [orders, searchTerm, statusFilter])

  const handleViewOrder = (order: Order) => {
    setSelectedOrder(order)
    setShowOrderDetail(true)
  }

  const handleEditOrder = (order: Order) => {
    // Implement edit functionality
    console.log('Edit order:', order)
  }

  const handleDeleteOrder = (orderId: string) => {
    // Implement delete functionality
    console.log('Delete order:', orderId)
  }

  const totalValue = orders.reduce((sum, order) => sum + order.totalAmount, 0)
  const pendingOrders = orders.filter(order => order.status === 'pending').length
  const approvedOrders = orders.filter(order => order.status === 'approved').length

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Orders & Procurement</h1>
          <p className="mt-1 text-sm text-gray-600">
            Manage purchase orders and track procurement activities
          </p>
        </div>
        <div className="flex space-x-2">
          <button className="btn-accent">
            <PlusIcon className="w-4 h-4 mr-2" />
            New Order
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="card">
          <div className="flex items-center">
            <div className="p-2 bg-primary-100 rounded-lg">
              <CheckCircleIcon className="w-6 h-6 text-primary-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Total Orders Value</p>
              <p className="text-2xl font-bold text-gray-900">{formatCurrency(totalValue)}</p>
            </div>
          </div>
        </div>
        
        <div className="card">
          <div className="flex items-center">
            <div className="p-2 bg-yellow-100 rounded-lg">
              <ClockIcon className="w-6 h-6 text-yellow-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Pending Orders</p>
              <p className="text-2xl font-bold text-gray-900">{pendingOrders}</p>
            </div>
          </div>
        </div>
        
        <div className="card">
          <div className="flex items-center">
            <div className="p-2 bg-blue-100 rounded-lg">
              <TruckIcon className="w-6 h-6 text-blue-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Approved Orders</p>
              <p className="text-2xl font-bold text-gray-900">{approvedOrders}</p>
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
            placeholder="Search orders..."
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
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="delivered">Delivered</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
        </div>
      </div>

      {/* Orders Table */}
      <OrderTable
        orders={filteredOrders}
        onViewOrder={handleViewOrder}
        onEditOrder={handleEditOrder}
        onDeleteOrder={handleDeleteOrder}
      />

      {/* Order Detail Modal */}
      <OrderDetailModal
        order={selectedOrder}
        isOpen={showOrderDetail}
        onClose={() => {
          setShowOrderDetail(false)
          setSelectedOrder(null)
        }}
      />
    </div>
  )
}
