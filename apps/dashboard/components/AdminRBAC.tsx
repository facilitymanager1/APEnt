'use client'

import { useState, useMemo } from 'react'
import {
  PlusIcon,
  MagnifyingGlassIcon,
  FunnelIcon,
  EyeIcon,
  PencilIcon,
  UserGroupIcon,
  ShieldCheckIcon,
  KeyIcon,
  UsersIcon,
  LockClosedIcon,
  CheckCircleIcon,
  XCircleIcon,
} from '@heroicons/react/24/outline'
import { formatDate, cn } from '@/lib/utils'
import type { Role, Permission, User } from '@/types'

// Mock data
const mockRoles: Role[] = [
  {
    id: 'ROLE-001',
    name: 'Administrator',
    description: 'Full system access with all administrative privileges',
    permissions: [
      { id: 'PERM-001', name: 'System Administration', resource: 'system', action: 'manage', description: 'Full system control' },
      { id: 'PERM-002', name: 'User Management', resource: 'users', action: 'manage', description: 'Create, edit, delete users' },
      { id: 'PERM-003', name: 'Role Management', resource: 'roles', action: 'manage', description: 'Create, edit, delete roles' },
    ],
    userCount: 3,
    createdAt: '2024-01-01T00:00:00Z',
  },
  {
    id: 'ROLE-002',
    name: 'Finance Manager',
    description: 'Access to financial modules and reporting',
    permissions: [
      { id: 'PERM-004', name: 'Financial Reports', resource: 'reports', action: 'view', description: 'View financial reports' },
      { id: 'PERM-005', name: 'Payment Management', resource: 'payments', action: 'manage', description: 'Process payments' },
      { id: 'PERM-006', name: 'Audit Logs', resource: 'audit', action: 'view', description: 'View audit trails' },
    ],
    userCount: 5,
    createdAt: '2024-01-10T00:00:00Z',
  },
  {
    id: 'ROLE-003',
    name: 'Sales Representative',
    description: 'Customer management and order processing',
    permissions: [
      { id: 'PERM-007', name: 'Customer Management', resource: 'customers', action: 'manage', description: 'Manage customer data' },
      { id: 'PERM-008', name: 'Order Processing', resource: 'orders', action: 'manage', description: 'Create and manage orders' },
      { id: 'PERM-009', name: 'Sales Reports', resource: 'reports', action: 'view', description: 'View sales reports' },
    ],
    userCount: 12,
    createdAt: '2024-01-05T00:00:00Z',
  },
  {
    id: 'ROLE-004',
    name: 'Inventory Manager',
    description: 'Inventory and procurement management',
    permissions: [
      { id: 'PERM-010', name: 'Inventory Management', resource: 'inventory', action: 'manage', description: 'Manage stock levels' },
      { id: 'PERM-011', name: 'Procurement', resource: 'procurement', action: 'manage', description: 'Process purchase orders' },
      { id: 'PERM-012', name: 'Supplier Management', resource: 'suppliers', action: 'manage', description: 'Manage supplier data' },
    ],
    userCount: 7,
    createdAt: '2024-01-12T00:00:00Z',
  },
  {
    id: 'ROLE-005',
    name: 'Auditor',
    description: 'Read-only access for compliance and audit purposes',
    permissions: [
      { id: 'PERM-013', name: 'Audit Access', resource: 'audit', action: 'view', description: 'View all audit logs' },
      { id: 'PERM-014', name: 'System Reports', resource: 'reports', action: 'view', description: 'View system reports' },
      { id: 'PERM-015', name: 'Compliance Monitoring', resource: 'compliance', action: 'view', description: 'Monitor compliance status' },
    ],
    userCount: 2,
    createdAt: '2024-01-15T00:00:00Z',
  },
]

const mockUsers: User[] = [
  {
    id: 'USER-001',
    email: 'admin@apent.com',
    name: 'System Administrator',
    role: 'Administrator',
    permissions: ['system:manage', 'users:manage', 'roles:manage'],
    avatar: undefined,
  },
  {
    id: 'USER-002',
    email: 'finance@apent.com',
    name: 'Finance Manager',
    role: 'Finance Manager',
    permissions: ['reports:view', 'payments:manage', 'audit:view'],
    avatar: undefined,
  },
  {
    id: 'USER-003',
    email: 'sales1@apent.com',
    name: 'John Sales',
    role: 'Sales Representative',
    permissions: ['customers:manage', 'orders:manage', 'reports:view'],
    avatar: undefined,
  },
]

function getActionColor(action: string) {
  switch (action) {
    case 'manage':
      return 'bg-red-100 text-red-800'
    case 'edit':
      return 'bg-yellow-100 text-yellow-800'
    case 'view':
      return 'bg-blue-100 text-blue-800'
    case 'create':
      return 'bg-green-100 text-green-800'
    default:
      return 'bg-gray-100 text-gray-800'
  }
}

interface RoleTableProps {
  roles: Role[]
  onViewRole: (role: Role) => void
  onEditRole: (role: Role) => void
  onDeleteRole: (role: Role) => void
}

function RoleTable({ roles, onViewRole, onEditRole, onDeleteRole }: RoleTableProps) {
  return (
    <div className="card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Role Details
              </th>
              <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                Permissions
              </th>
              <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                Users
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Created
              </th>
              <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {roles.map((role) => (
              <tr key={role.id} className="table-row">
                <td className="px-6 py-4">
                  <div>
                    <div className="text-sm font-medium text-gray-900">{role.name}</div>
                    <div className="text-sm text-gray-500 max-w-xs truncate" title={role.description}>
                      {role.description}
                    </div>
                    <div className="text-xs text-gray-400 mt-1">{role.id}</div>
                  </div>
                </td>
                <td className="px-6 py-4 text-center">
                  <div className="flex flex-wrap gap-1 justify-center">
                    {role.permissions.slice(0, 2).map((permission, index) => (
                      <span
                        key={index}
                        className={cn(
                          'inline-flex items-center px-2 py-0.5 rounded text-xs font-medium',
                          getActionColor(permission.action)
                        )}
                        title={permission.description}
                      >
                        {permission.resource}:{permission.action}
                      </span>
                    ))}
                    {role.permissions.length > 2 && (
                      <span className="text-xs text-gray-500">
                        +{role.permissions.length - 2} more
                      </span>
                    )}
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-center">
                  <div className="flex items-center justify-center">
                    <UsersIcon className="w-4 h-4 text-gray-400 mr-1" />
                    <span className="text-sm font-medium text-gray-900">{role.userCount}</span>
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                  {formatDate(role.createdAt)}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                  <div className="flex justify-end space-x-2">
                    <button
                      onClick={() => onViewRole(role)}
                      className="text-primary-600 hover:text-primary-900"
                      title="View Role Details"
                    >
                      <EyeIcon className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => onEditRole(role)}
                      className="text-secondary-600 hover:text-secondary-900"
                      title="Edit Role"
                    >
                      <PencilIcon className="w-4 h-4" />
                    </button>
                    {role.userCount === 0 && (
                      <button
                        onClick={() => onDeleteRole(role)}
                        className="text-red-600 hover:text-red-900"
                        title="Delete Role"
                      >
                        <XCircleIcon className="w-4 h-4" />
                      </button>
                    )}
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

interface UserTableProps {
  users: User[]
  onViewUser: (user: User) => void
  onEditUser: (user: User) => void
}

function UserTable({ users, onViewUser, onEditUser }: UserTableProps) {
  return (
    <div className="card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                User Details
              </th>
              <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                Role
              </th>
              <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                Permissions
              </th>
              <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {users.map((user) => (
              <tr key={user.id} className="table-row">
                <td className="px-6 py-4">
                  <div className="flex items-center">
                    <div className="flex-shrink-0 h-10 w-10">
                      <div className="h-10 w-10 rounded-full bg-primary-100 flex items-center justify-center">
                        <span className="text-sm font-medium text-primary-600">
                          {user.name.charAt(0)}
                        </span>
                      </div>
                    </div>
                    <div className="ml-4">
                      <div className="text-sm font-medium text-gray-900">{user.name}</div>
                      <div className="text-sm text-gray-500">{user.email}</div>
                      <div className="text-xs text-gray-400">{user.id}</div>
                    </div>
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-center">
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-primary-100 text-primary-800">
                    <ShieldCheckIcon className="w-3 h-3 mr-1" />
                    {user.role}
                  </span>
                </td>
                <td className="px-6 py-4 text-center">
                  <div className="flex flex-wrap gap-1 justify-center max-w-xs">
                    {user.permissions.slice(0, 3).map((permission, index) => (
                      <span
                        key={index}
                        className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-800"
                      >
                        {permission}
                      </span>
                    ))}
                    {user.permissions.length > 3 && (
                      <span className="text-xs text-gray-500">
                        +{user.permissions.length - 3} more
                      </span>
                    )}
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                  <div className="flex justify-end space-x-2">
                    <button
                      onClick={() => onViewUser(user)}
                      className="text-primary-600 hover:text-primary-900"
                      title="View User Details"
                    >
                      <EyeIcon className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => onEditUser(user)}
                      className="text-secondary-600 hover:text-secondary-900"
                      title="Edit User"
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

interface RoleDetailModalProps {
  role: Role | null
  isOpen: boolean
  onClose: () => void
}

function RoleDetailModal({ role, isOpen, onClose }: RoleDetailModalProps) {
  if (!isOpen || !role) return null

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="flex items-center justify-center min-h-screen p-4">
        <div className="fixed inset-0 bg-black bg-opacity-25" onClick={onClose} />
        <div className="relative bg-white rounded-lg shadow-xl max-w-2xl w-full">
          <div className="px-6 py-4 border-b border-gray-200">
            <h3 className="text-lg font-medium text-gray-900">Role Details</h3>
          </div>
          
          <div className="px-6 py-4 space-y-4">
            {/* Role Header */}
            <div>
              <h4 className="text-xl font-bold text-gray-900">{role.name}</h4>
              <p className="text-sm text-gray-600 mt-1">{role.description}</p>
              <p className="text-xs text-gray-400 mt-1">{role.id}</p>
            </div>

            {/* Role Stats */}
            <div className="grid grid-cols-2 gap-4">
              <div className="text-center p-4 bg-primary-50 rounded-lg">
                <div className="text-2xl font-bold text-primary-600">{role.userCount}</div>
                <div className="text-sm text-gray-600">Active Users</div>
              </div>
              <div className="text-center p-4 bg-secondary-50 rounded-lg">
                <div className="text-2xl font-bold text-secondary-600">{role.permissions.length}</div>
                <div className="text-sm text-gray-600">Permissions</div>
              </div>
            </div>

            {/* Permissions List */}
            <div>
              <h5 className="text-lg font-medium text-gray-900 mb-3">Permissions</h5>
              <div className="space-y-2">
                {role.permissions.map((permission) => (
                  <div key={permission.id} className="flex items-center justify-between p-3 bg-gray-50 rounded">
                    <div>
                      <div className="text-sm font-medium text-gray-900">{permission.name}</div>
                      <div className="text-xs text-gray-500">{permission.description}</div>
                    </div>
                    <span className={cn(
                      'inline-flex items-center px-2 py-1 rounded text-xs font-medium',
                      getActionColor(permission.action)
                    )}>
                      {permission.resource}:{permission.action}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Creation Info */}
            <div>
              <label className="block text-sm font-medium text-gray-700">Created</label>
              <p className="text-sm text-gray-900">{formatDate(role.createdAt)}</p>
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
              <PencilIcon className="w-4 h-4 mr-2" />
              Edit Role
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function AdminRBAC() {
  const [activeTab, setActiveTab] = useState<'roles' | 'users'>('roles')
  const [roles] = useState<Role[]>(mockRoles)
  const [users] = useState<User[]>(mockUsers)
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedRole, setSelectedRole] = useState<Role | null>(null)
  const [showRoleDetail, setShowRoleDetail] = useState(false)

  const filteredRoles = useMemo(() => {
    return roles.filter(role => 
      role.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      role.description.toLowerCase().includes(searchTerm.toLowerCase())
    )
  }, [roles, searchTerm])

  const filteredUsers = useMemo(() => {
    return users.filter(user => 
      user.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.role.toLowerCase().includes(searchTerm.toLowerCase())
    )
  }, [users, searchTerm])

  const handleViewRole = (role: Role) => {
    setSelectedRole(role)
    setShowRoleDetail(true)
  }

  const handleEditRole = (role: Role) => {
    console.log('Edit role:', role)
  }

  const handleDeleteRole = (role: Role) => {
    console.log('Delete role:', role)
  }

  const handleViewUser = (user: User) => {
    console.log('View user:', user)
  }

  const handleEditUser = (user: User) => {
    console.log('Edit user:', user)
  }

  // Calculate summary stats
  const totalUsers = users.length
  const totalRoles = roles.length
  const totalPermissions = new Set(roles.flatMap(role => role.permissions.map(p => p.id))).size
  const adminUsers = users.filter(user => user.role === 'Administrator').length

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Role-Based Access Control</h1>
          <p className="mt-1 text-sm text-gray-600">
            Manage user roles, permissions, and access controls across the platform
          </p>
        </div>
        <div className="flex space-x-2">
          <button className="btn-secondary">
            <UserGroupIcon className="w-4 h-4 mr-2" />
            Add User
          </button>
          <button className="btn-primary">
            <PlusIcon className="w-4 h-4 mr-2" />
            New Role
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="card">
          <div className="flex items-center">
            <div className="p-2 bg-primary-100 rounded-lg">
              <UsersIcon className="w-6 h-6 text-primary-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Total Users</p>
              <p className="text-2xl font-bold text-gray-900">{totalUsers}</p>
            </div>
          </div>
        </div>
        
        <div className="card">
          <div className="flex items-center">
            <div className="p-2 bg-secondary-100 rounded-lg">
              <ShieldCheckIcon className="w-6 h-6 text-secondary-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Active Roles</p>
              <p className="text-2xl font-bold text-gray-900">{totalRoles}</p>
            </div>
          </div>
        </div>
        
        <div className="card">
          <div className="flex items-center">
            <div className="p-2 bg-accent-100 rounded-lg">
              <KeyIcon className="w-6 h-6 text-accent-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Permissions</p>
              <p className="text-2xl font-bold text-gray-900">{totalPermissions}</p>
            </div>
          </div>
        </div>
        
        <div className="card">
          <div className="flex items-center">
            <div className="p-2 bg-red-100 rounded-lg">
              <LockClosedIcon className="w-6 h-6 text-red-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Admins</p>
              <p className="text-2xl font-bold text-gray-900">{adminUsers}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="border-b border-gray-200">
        <nav className="-mb-px flex space-x-8">
          <button
            onClick={() => setActiveTab('roles')}
            className={cn(
              'whitespace-nowrap py-2 px-1 border-b-2 font-medium text-sm',
              activeTab === 'roles'
                ? 'border-primary-500 text-primary-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            )}
          >
            <ShieldCheckIcon className="w-5 h-5 inline-block mr-2" />
            Roles ({totalRoles})
          </button>
          <button
            onClick={() => setActiveTab('users')}
            className={cn(
              'whitespace-nowrap py-2 px-1 border-b-2 font-medium text-sm',
              activeTab === 'users'
                ? 'border-primary-500 text-primary-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            )}
          >
            <UsersIcon className="w-5 h-5 inline-block mr-2" />
            Users ({totalUsers})
          </button>
        </nav>
      </div>

      {/* Search */}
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
      </div>

      {/* Content */}
      {activeTab === 'roles' ? (
        <RoleTable
          roles={filteredRoles}
          onViewRole={handleViewRole}
          onEditRole={handleEditRole}
          onDeleteRole={handleDeleteRole}
        />
      ) : (
        <UserTable
          users={filteredUsers}
          onViewUser={handleViewUser}
          onEditUser={handleEditUser}
        />
      )}

      {/* Role Detail Modal */}
      <RoleDetailModal
        role={selectedRole}
        isOpen={showRoleDetail}
        onClose={() => {
          setShowRoleDetail(false)
          setSelectedRole(null)
        }}
      />
    </div>
  )
}
