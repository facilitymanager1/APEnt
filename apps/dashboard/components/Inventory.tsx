'use client'

import { useState, useMemo } from 'react'
import {
  PlusIcon,
  MagnifyingGlassIcon,
  FunnelIcon,
  EyeIcon,
  PencilIcon,
  ExclamationTriangleIcon,
  CheckCircleIcon,
  ArrowUpIcon,
  ArrowDownIcon,
} from '@heroicons/react/24/outline'
import { formatCurrency, formatDate, cn } from '@/lib/utils'
import type { InventoryItem } from '@/types'

// Mock data
const mockInventory: InventoryItem[] = [
  {
    id: '1',
    name: 'Laptop Dell XPS 13',
    category: 'Electronics',
    currentStock: 25,
    minStock: 10,
    maxStock: 50,
    unitPrice: 1200,
    totalValue: 30000,
    lastUpdated: '2024-01-20T10:30:00Z',
    supplier: 'TechCorp Solutions',
  },
  {
    id: '2',
    name: 'Office Chair Ergonomic',
    category: 'Furniture',
    currentStock: 8,
    minStock: 15,
    maxStock: 40,
    unitPrice: 250,
    totalValue: 2000,
    lastUpdated: '2024-01-19T14:45:00Z',
    supplier: 'Office Furniture Co',
  },
  {
    id: '3',
    name: 'A4 Paper Reams',
    category: 'Office Supplies',
    currentStock: 200,
    minStock: 50,
    maxStock: 500,
    unitPrice: 8,
    totalValue: 1600,
    lastUpdated: '2024-01-21T09:15:00Z',
    supplier: 'Paper Supply Inc',
  },
  {
    id: '4',
    name: 'Industrial Printer',
    category: 'Equipment',
    currentStock: 3,
    minStock: 2,
    maxStock: 10,
    unitPrice: 3500,
    totalValue: 10500,
    lastUpdated: '2024-01-18T16:20:00Z',
    supplier: 'Print Solutions Ltd',
  },
  {
    id: '5',
    name: 'Steel Pipes (2m)',
    category: 'Materials',
    currentStock: 5,
    minStock: 20,
    maxStock: 100,
    unitPrice: 35,
    totalValue: 175,
    lastUpdated: '2024-01-22T11:30:00Z',
    supplier: 'Industrial Materials Ltd',
  },
]

function getStockStatus(item: InventoryItem) {
  if (item.currentStock <= item.minStock) {
    return { status: 'low', color: 'text-red-600 bg-red-50 border-red-200', label: 'Low Stock' }
  } else if (item.currentStock >= item.maxStock * 0.8) {
    return { status: 'high', color: 'text-green-600 bg-green-50 border-green-200', label: 'Good Stock' }
  } else {
    return { status: 'normal', color: 'text-yellow-600 bg-yellow-50 border-yellow-200', label: 'Normal' }
  }
}

interface InventoryTableProps {
  items: InventoryItem[]
  onViewItem: (item: InventoryItem) => void
  onEditItem: (item: InventoryItem) => void
  onAdjustStock: (item: InventoryItem) => void
}

function InventoryTable({ items, onViewItem, onEditItem, onAdjustStock }: InventoryTableProps) {
  return (
    <div className="card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Item Details
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Category
              </th>
              <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                Stock Levels
              </th>
              <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                Unit Price
              </th>
              <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                Total Value
              </th>
              <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                Status
              </th>
              <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {items.map((item) => {
              const stockStatus = getStockStatus(item)
              
              return (
                <tr key={item.id} className="table-row">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div>
                      <div className="text-sm font-medium text-gray-900">{item.name}</div>
                      <div className="text-sm text-gray-500">{item.supplier}</div>
                      <div className="text-xs text-gray-400">{formatDate(item.lastUpdated)}</div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
                      {item.category}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-center">
                    <div className="text-sm">
                      <div className="font-medium text-gray-900">{item.currentStock}</div>
                      <div className="text-xs text-gray-500">
                        Min: {item.minStock} / Max: {item.maxStock}
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right">
                    <div className="text-sm font-medium text-gray-900">
                      {formatCurrency(item.unitPrice)}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right">
                    <div className="text-sm font-medium text-gray-900">
                      {formatCurrency(item.totalValue)}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-center">
                    <span className={cn(
                      'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border',
                      stockStatus.color
                    )}>
                      {stockStatus.status === 'low' && <ExclamationTriangleIcon className="w-3 h-3 mr-1" />}
                      {stockStatus.status === 'high' && <CheckCircleIcon className="w-3 h-3 mr-1" />}
                      {stockStatus.label}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                    <div className="flex justify-end space-x-2">
                      <button
                        onClick={() => onViewItem(item)}
                        className="text-primary-600 hover:text-primary-900"
                        title="View Details"
                      >
                        <EyeIcon className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => onEditItem(item)}
                        className="text-secondary-600 hover:text-secondary-900"
                        title="Edit Item"
                      >
                        <PencilIcon className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => onAdjustStock(item)}
                        className="text-accent-600 hover:text-accent-900"
                        title="Adjust Stock"
                      >
                        <ArrowUpIcon className="w-4 h-4" />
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

interface ItemDetailModalProps {
  item: InventoryItem | null
  isOpen: boolean
  onClose: () => void
}

function ItemDetailModal({ item, isOpen, onClose }: ItemDetailModalProps) {
  if (!isOpen || !item) return null

  const stockStatus = getStockStatus(item)

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="flex items-center justify-center min-h-screen p-4">
        <div className="fixed inset-0 bg-black bg-opacity-25" onClick={onClose} />
        <div className="relative bg-white rounded-lg shadow-xl max-w-2xl w-full">
          <div className="px-6 py-4 border-b border-gray-200">
            <h3 className="text-lg font-medium text-gray-900">Inventory Item Details</h3>
          </div>
          
          <div className="px-6 py-4 space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700">Item Name</label>
                <p className="text-sm text-gray-900">{item.name}</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Category</label>
                <p className="text-sm text-gray-900">{item.category}</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Supplier</label>
                <p className="text-sm text-gray-900">{item.supplier}</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Status</label>
                <span className={cn(
                  'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border',
                  stockStatus.color
                )}>
                  {stockStatus.label}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700">Current Stock</label>
                <p className="text-lg font-bold text-gray-900">{item.currentStock}</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Minimum Stock</label>
                <p className="text-lg font-bold text-yellow-600">{item.minStock}</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Maximum Stock</label>
                <p className="text-lg font-bold text-green-600">{item.maxStock}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700">Unit Price</label>
                <p className="text-lg font-bold text-gray-900">{formatCurrency(item.unitPrice)}</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Total Value</label>
                <p className="text-lg font-bold text-gray-900">{formatCurrency(item.totalValue)}</p>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700">Last Updated</label>
              <p className="text-sm text-gray-900">{formatDate(item.lastUpdated)}</p>
            </div>

            {/* Stock Level Indicator */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Stock Level</label>
              <div className="w-full bg-gray-200 rounded-full h-3">
                <div 
                  className={cn(
                    'h-3 rounded-full transition-all',
                    stockStatus.status === 'low' ? 'bg-red-500' :
                    stockStatus.status === 'high' ? 'bg-green-500' : 'bg-yellow-500'
                  )}
                  style={{ 
                    width: `${Math.min((item.currentStock / item.maxStock) * 100, 100)}%` 
                  }}
                />
              </div>
              <div className="flex justify-between text-xs text-gray-500 mt-1">
                <span>0</span>
                <span>{item.minStock} (Min)</span>
                <span>{item.maxStock} (Max)</span>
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
            <button className="btn-primary">
              Reorder
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function Inventory() {
  const [inventory] = useState<InventoryItem[]>(mockInventory)
  const [searchTerm, setSearchTerm] = useState('')
  const [categoryFilter, setCategoryFilter] = useState<string>('all')
  const [stockFilter, setStockFilter] = useState<string>('all')
  const [selectedItem, setSelectedItem] = useState<InventoryItem | null>(null)
  const [showItemDetail, setShowItemDetail] = useState(false)

  const filteredInventory = useMemo(() => {
    return inventory.filter(item => {
      const matchesSearch = item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           item.supplier.toLowerCase().includes(searchTerm.toLowerCase())
      const matchesCategory = categoryFilter === 'all' || item.category === categoryFilter
      const stockStatus = getStockStatus(item).status
      const matchesStock = stockFilter === 'all' || stockStatus === stockFilter
      return matchesSearch && matchesCategory && matchesStock
    })
  }, [inventory, searchTerm, categoryFilter, stockFilter])

  const handleViewItem = (item: InventoryItem) => {
    setSelectedItem(item)
    setShowItemDetail(true)
  }

  const handleEditItem = (item: InventoryItem) => {
    console.log('Edit item:', item)
  }

  const handleAdjustStock = (item: InventoryItem) => {
    console.log('Adjust stock:', item)
  }

  // Calculate summary stats
  const totalValue = inventory.reduce((sum, item) => sum + item.totalValue, 0)
  const lowStockItems = inventory.filter(item => getStockStatus(item).status === 'low').length
  const totalItems = inventory.reduce((sum, item) => sum + item.currentStock, 0)
  const categories = Array.from(new Set(inventory.map(item => item.category)))

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Inventory Management</h1>
          <p className="mt-1 text-sm text-gray-600">
            Track stock levels, manage reorders, and monitor inventory value
          </p>
        </div>
        <div className="flex space-x-2">
          <button className="btn-accent">
            <PlusIcon className="w-4 h-4 mr-2" />
            Add Item
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="card">
          <div className="flex items-center">
            <div className="p-2 bg-primary-100 rounded-lg">
              <CheckCircleIcon className="w-6 h-6 text-primary-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Total Value</p>
              <p className="text-2xl font-bold text-gray-900">{formatCurrency(totalValue)}</p>
            </div>
          </div>
        </div>
        
        <div className="card">
          <div className="flex items-center">
            <div className="p-2 bg-blue-100 rounded-lg">
              <ArrowUpIcon className="w-6 h-6 text-blue-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Total Items</p>
              <p className="text-2xl font-bold text-gray-900">{totalItems}</p>
            </div>
          </div>
        </div>
        
        <div className="card">
          <div className="flex items-center">
            <div className="p-2 bg-red-100 rounded-lg">
              <ExclamationTriangleIcon className="w-6 h-6 text-red-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Low Stock Items</p>
              <p className="text-2xl font-bold text-gray-900">{lowStockItems}</p>
            </div>
          </div>
        </div>
        
        <div className="card">
          <div className="flex items-center">
            <div className="p-2 bg-green-100 rounded-lg">
              <CheckCircleIcon className="w-6 h-6 text-green-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Categories</p>
              <p className="text-2xl font-bold text-gray-900">{categories.length}</p>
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
            placeholder="Search inventory..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10 input-field"
          />
        </div>
        <div className="flex items-center space-x-3">
          <div className="flex items-center space-x-2">
            <FunnelIcon className="w-5 h-5 text-gray-400" />
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="input-field w-auto"
            >
              <option value="all">All Categories</option>
              {categories.map((category) => (
                <option key={category} value={category}>{category}</option>
              ))}
            </select>
          </div>
          <select
            value={stockFilter}
            onChange={(e) => setStockFilter(e.target.value)}
            className="input-field w-auto"
          >
            <option value="all">All Stock Levels</option>
            <option value="low">Low Stock</option>
            <option value="normal">Normal Stock</option>
            <option value="high">Good Stock</option>
          </select>
        </div>
      </div>

      {/* Inventory Table */}
      <InventoryTable
        items={filteredInventory}
        onViewItem={handleViewItem}
        onEditItem={handleEditItem}
        onAdjustStock={handleAdjustStock}
      />

      {/* Item Detail Modal */}
      <ItemDetailModal
        item={selectedItem}
        isOpen={showItemDetail}
        onClose={() => {
          setShowItemDetail(false)
          setSelectedItem(null)
        }}
      />
    </div>
  )
}
