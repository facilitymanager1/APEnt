'use client';

import React, { useState, useEffect } from 'react';
import { 
  Users, Shield, Clock, History, AlertTriangle, 
  Plus, Search, Filter, MoreVertical, Eye, Edit, 
  Trash2, CheckCircle, XCircle, Calendar, Bell,
  MoveUp, MoveDown, GripVertical
} from 'lucide-react';

interface Permission {
  id: string;
  name: string;
  category: string;
  description: string;
  critical: boolean;
}

interface Role {
  id: string;
  name: string;
  description: string;
  permissions: Permission[];
  userCount: number;
  isSystem: boolean;
  createdAt: string;
  updatedAt: string;
}

interface User {
  id: string;
  name: string;
  email: string;
  avatar?: string;
  roles: Role[];
  status: 'active' | 'inactive' | 'suspended';
}

interface RoleDelegation {
  id: string;
  fromUserId: string;
  toUserId: string;
  roleId: string;
  startDate: string;
  endDate: string;
  reason: string;
  status: 'active' | 'expired' | 'revoked';
  approvedBy?: string;
  approvedAt?: string;
}

interface RoleAuditEntry {
  id: string;
  timestamp: string;
  userId: string;
  userName: string;
  action: 'role_assigned' | 'role_removed' | 'permission_added' | 'permission_removed' | 'role_created' | 'role_updated' | 'role_deleted' | 'delegation_created' | 'delegation_revoked';
  targetUserId?: string;
  targetUserName?: string;
  roleId?: string;
  roleName?: string;
  permissionId?: string;
  permissionName?: string;
  details: string;
  ipAddress: string;
}

interface OverrideRequest {
  id: string;
  requesterId: string;
  requesterName: string;
  requestedRole: string;
  requestedPermissions: string[];
  reason: string;
  businessJustification: string;
  temporaryAccess: boolean;
  accessDuration?: string;
  priority: 'low' | 'medium' | 'high' | 'critical';
  status: 'pending' | 'approved' | 'rejected' | 'expired';
  requestedAt: string;
  reviewedBy?: string;
  reviewedAt?: string;
  reviewComments?: string;
  expiresAt?: string;
}

export default function RoleManagement() {
  const [activeTab, setActiveTab] = useState<'roles' | 'users' | 'delegations' | 'audit' | 'requests'>('roles');
  const [roles, setRoles] = useState<Role[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [delegations, setDelegations] = useState<RoleDelegation[]>([]);
  const [auditTrail, setAuditTrail] = useState<RoleAuditEntry[]>([]);
  const [overrideRequests, setOverrideRequests] = useState<OverrideRequest[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedRole, setSelectedRole] = useState<Role | null>(null);
  const [showCreateRole, setShowCreateRole] = useState(false);
  const [showDelegationModal, setShowDelegationModal] = useState(false);
  const [showOverrideRequestModal, setShowOverrideRequestModal] = useState(false);

  // Mock data initialization
  useEffect(() => {
    initializeMockData();
  }, []);

  const initializeMockData = () => {
    const mockPermissions: Permission[] = [
      { id: 'perm_1', name: 'procurement:read', category: 'Procurement', description: 'View procurement data', critical: false },
      { id: 'perm_2', name: 'procurement:write', category: 'Procurement', description: 'Create and edit procurement', critical: false },
      { id: 'perm_3', name: 'procurement:delete', category: 'Procurement', description: 'Delete procurement records', critical: true },
      { id: 'perm_4', name: 'finance:read', category: 'Finance', description: 'View financial data', critical: false },
      { id: 'perm_5', name: 'finance:write', category: 'Finance', description: 'Process payments', critical: true },
      { id: 'perm_6', name: 'admin:users', category: 'Administration', description: 'Manage users', critical: true },
      { id: 'perm_7', name: 'admin:roles', category: 'Administration', description: 'Manage roles', critical: true },
      { id: 'perm_8', name: 'crm:read', category: 'CRM', description: 'View customer data', critical: false },
      { id: 'perm_9', name: 'crm:write', category: 'CRM', description: 'Edit customer data', critical: false },
      { id: 'perm_10', name: 'audit:read', category: 'Audit', description: 'View audit logs', critical: true },
    ];

    const mockRoles: Role[] = [
      {
        id: 'role_1',
        name: 'Procurement Manager',
        description: 'Full access to procurement operations',
        permissions: [mockPermissions[0], mockPermissions[1], mockPermissions[2]],
        userCount: 5,
        isSystem: false,
        createdAt: '2024-01-15T10:00:00Z',
        updatedAt: '2024-02-10T14:30:00Z'
      },
      {
        id: 'role_2',
        name: 'Finance Officer',
        description: 'Financial operations and reporting',
        permissions: [mockPermissions[3], mockPermissions[4]],
        userCount: 3,
        isSystem: false,
        createdAt: '2024-01-10T09:00:00Z',
        updatedAt: '2024-01-10T09:00:00Z'
      },
      {
        id: 'role_3',
        name: 'System Administrator',
        description: 'Full system access and user management',
        permissions: mockPermissions,
        userCount: 2,
        isSystem: true,
        createdAt: '2024-01-01T00:00:00Z',
        updatedAt: '2024-01-01T00:00:00Z'
      },
      {
        id: 'role_4',
        name: 'CRM Specialist',
        description: 'Customer relationship management',
        permissions: [mockPermissions[7], mockPermissions[8]],
        userCount: 8,
        isSystem: false,
        createdAt: '2024-01-20T11:00:00Z',
        updatedAt: '2024-02-01T16:45:00Z'
      }
    ];

    const mockUsers: User[] = [
      {
        id: 'user_1',
        name: 'John Smith',
        email: 'john.smith@company.com',
        roles: [mockRoles[0]],
        status: 'active'
      },
      {
        id: 'user_2',
        name: 'Sarah Johnson',
        email: 'sarah.johnson@company.com',
        roles: [mockRoles[1], mockRoles[3]],
        status: 'active'
      },
      {
        id: 'user_3',
        name: 'Michael Chen',
        email: 'michael.chen@company.com',
        roles: [mockRoles[2]],
        status: 'active'
      }
    ];

    const mockDelegations: RoleDelegation[] = [
      {
        id: 'del_1',
        fromUserId: 'user_1',
        toUserId: 'user_2',
        roleId: 'role_1',
        startDate: '2024-08-01T00:00:00Z',
        endDate: '2024-08-15T23:59:59Z',
        reason: 'Vacation delegation',
        status: 'active',
        approvedBy: 'user_3',
        approvedAt: '2024-07-30T10:00:00Z'
      }
    ];

    const mockAuditTrail: RoleAuditEntry[] = [
      {
        id: 'audit_1',
        timestamp: '2024-08-08T10:30:00Z',
        userId: 'user_3',
        userName: 'Michael Chen',
        action: 'role_assigned',
        targetUserId: 'user_1',
        targetUserName: 'John Smith',
        roleId: 'role_1',
        roleName: 'Procurement Manager',
        details: 'Assigned Procurement Manager role to John Smith',
        ipAddress: '192.168.1.100'
      },
      {
        id: 'audit_2',
        timestamp: '2024-08-08T09:15:00Z',
        userId: 'user_3',
        userName: 'Michael Chen',
        action: 'permission_added',
        roleId: 'role_4',
        roleName: 'CRM Specialist',
        permissionId: 'perm_9',
        permissionName: 'crm:write',
        details: 'Added crm:write permission to CRM Specialist role',
        ipAddress: '192.168.1.100'
      }
    ];

    const mockOverrideRequests: OverrideRequest[] = [
      {
        id: 'req_1',
        requesterId: 'user_2',
        requesterName: 'Sarah Johnson',
        requestedRole: 'System Administrator',
        requestedPermissions: ['admin:users', 'admin:roles'],
        reason: 'Emergency system maintenance required',
        businessJustification: 'Critical system issue needs immediate admin access to resolve customer-impacting outage',
        temporaryAccess: true,
        accessDuration: '4 hours',
        priority: 'critical',
        status: 'pending',
        requestedAt: '2024-08-08T12:00:00Z',
        expiresAt: '2024-08-08T16:00:00Z'
      },
      {
        id: 'req_2',
        requesterId: 'user_1',
        requesterName: 'John Smith',
        requestedRole: 'Finance Officer',
        requestedPermissions: ['finance:read', 'finance:write'],
        reason: 'Cross-training for procurement-finance integration',
        businessJustification: 'Need to understand financial workflows to improve procurement processes',
        temporaryAccess: false,
        priority: 'medium',
        status: 'approved',
        requestedAt: '2024-08-07T14:30:00Z',
        reviewedBy: 'user_3',
        reviewedAt: '2024-08-07T15:45:00Z',
        reviewComments: 'Approved for cross-training purposes'
      }
    ];

    setRoles(mockRoles);
    setUsers(mockUsers);
    setDelegations(mockDelegations);
    setAuditTrail(mockAuditTrail);
    setOverrideRequests(mockOverrideRequests);
  };

  const handleMovePermission = (index: number, direction: 'up' | 'down') => {
    if (!selectedRole) return;

    const newPermissions = [...selectedRole.permissions];
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    
    if (targetIndex < 0 || targetIndex >= newPermissions.length) return;
    
    // Swap permissions
    [newPermissions[index], newPermissions[targetIndex]] = 
    [newPermissions[targetIndex], newPermissions[index]];

    const updatedRole = { ...selectedRole, permissions: newPermissions };
    setSelectedRole(updatedRole);
    
    // Update roles array
    setRoles(prev => prev.map(role => role.id === selectedRole.id ? updatedRole : role));
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'critical': return 'text-red-600 bg-red-100';
      case 'high': return 'text-orange-600 bg-orange-100';
      case 'medium': return 'text-yellow-600 bg-yellow-100';
      case 'low': return 'text-green-600 bg-green-100';
      default: return 'text-gray-600 bg-gray-100';
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active': case 'approved': return 'text-green-600 bg-green-100';
      case 'pending': return 'text-yellow-600 bg-yellow-100';
      case 'inactive': case 'rejected': case 'revoked': return 'text-red-600 bg-red-100';
      case 'expired': return 'text-gray-600 bg-gray-100';
      default: return 'text-gray-600 bg-gray-100';
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Role & Access Management</h1>
          <p className="text-gray-600 mt-2">Manage user roles, permissions, and access controls</p>
        </div>
        <div className="flex space-x-3">
          <button
            onClick={() => setShowOverrideRequestModal(true)}
            className="bg-orange-600 text-white px-4 py-2 rounded-lg hover:bg-orange-700 flex items-center space-x-2"
          >
            <AlertTriangle className="h-4 w-4" />
            <span>Request Override</span>
          </button>
          <button
            onClick={() => setShowCreateRole(true)}
            className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 flex items-center space-x-2"
          >
            <Plus className="h-4 w-4" />
            <span>Create Role</span>
          </button>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="border-b border-gray-200">
        <nav className="-mb-px flex space-x-8">
          {[
            { id: 'roles', label: 'Roles', icon: Shield },
            { id: 'users', label: 'Users', icon: Users },
            { id: 'delegations', label: 'Delegations', icon: Clock },
            { id: 'audit', label: 'Audit Trail', icon: History },
            { id: 'requests', label: 'Override Requests', icon: AlertTriangle }
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`py-4 px-1 border-b-2 font-medium text-sm flex items-center space-x-2 ${
                  activeTab === tab.id
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{tab.label}</span>
                {tab.id === 'requests' && overrideRequests.filter(r => r.status === 'pending').length > 0 && (
                  <span className="bg-red-100 text-red-800 text-xs font-medium px-2 py-1 rounded-full">
                    {overrideRequests.filter(r => r.status === 'pending').length}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Search and Filters */}
      <div className="flex justify-between items-center">
        <div className="flex-1 max-w-md">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
            <input
              type="text"
              placeholder={`Search ${activeTab}...`}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10 pr-4 py-2 border border-gray-300 rounded-lg w-full focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
        </div>
        <div className="flex items-center space-x-3">
          <button className="flex items-center space-x-2 px-3 py-2 border border-gray-300 rounded-lg hover:bg-gray-50">
            <Filter className="h-4 w-4" />
            <span>Filter</span>
          </button>
        </div>
      </div>

      {/* Tab Content */}
      <div className="bg-white rounded-lg shadow">
        {activeTab === 'roles' && (
          <RolesTab 
            roles={roles}
            selectedRole={selectedRole}
            setSelectedRole={setSelectedRole}
            searchTerm={searchTerm}
            handleMovePermission={handleMovePermission}
          />
        )}
        
        {activeTab === 'users' && (
          <UsersTab 
            users={users}
            roles={roles}
            searchTerm={searchTerm}
          />
        )}
        
        {activeTab === 'delegations' && (
          <DelegationsTab 
            delegations={delegations}
            users={users}
            roles={roles}
            searchTerm={searchTerm}
            onCreateDelegation={() => setShowDelegationModal(true)}
          />
        )}
        
        {activeTab === 'audit' && (
          <AuditTab 
            auditTrail={auditTrail}
            searchTerm={searchTerm}
            formatDate={formatDate}
          />
        )}
        
        {activeTab === 'requests' && (
          <RequestsTab 
            overrideRequests={overrideRequests}
            searchTerm={searchTerm}
            formatDate={formatDate}
            getPriorityColor={getPriorityColor}
            getStatusColor={getStatusColor}
          />
        )}
      </div>

      {/* Modals would go here */}
      {showCreateRole && (
        <CreateRoleModal onClose={() => setShowCreateRole(false)} />
      )}
      
      {showDelegationModal && (
        <CreateDelegationModal 
          users={users}
          roles={roles}
          onClose={() => setShowDelegationModal(false)}
        />
      )}
      
      {showOverrideRequestModal && (
        <OverrideRequestModal 
          roles={roles}
          onClose={() => setShowOverrideRequestModal(false)}
        />
      )}
    </div>
  );
}

// Roles Tab Component
function RolesTab({ 
  roles, 
  selectedRole, 
  setSelectedRole, 
  searchTerm, 
  handleMovePermission
}: {
  roles: Role[];
  selectedRole: Role | null;
  setSelectedRole: (role: Role | null) => void;
  searchTerm: string;
  handleMovePermission: (index: number, direction: 'up' | 'down') => void;
}) {
  const filteredRoles = roles.filter(role =>
    role.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    role.description.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="p-6">
      {!selectedRole ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredRoles.map((role) => (
            <div
              key={role.id}
              className="border border-gray-200 rounded-lg p-6 hover:shadow-md cursor-pointer transition-shadow"
              onClick={() => setSelectedRole(role)}
            >
              <div className="flex justify-between items-start mb-4">
                <div className="flex items-center space-x-3">
                  <Shield className="h-8 w-8 text-blue-600" />
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900">{role.name}</h3>
                    {role.isSystem && (
                      <span className="text-xs bg-purple-100 text-purple-800 px-2 py-1 rounded-full">
                        System Role
                      </span>
                    )}
                  </div>
                </div>
                <MoreVertical className="h-4 w-4 text-gray-400" />
              </div>
              
              <p className="text-gray-600 text-sm mb-4">{role.description}</p>
              
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">Users:</span>
                  <span className="font-medium">{role.userCount}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">Permissions:</span>
                  <span className="font-medium">{role.permissions.length}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">Updated:</span>
                  <span className="font-medium">
                    {new Date(role.updatedAt).toLocaleDateString()}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <RoleDetailView 
          role={selectedRole}
          onBack={() => setSelectedRole(null)}
          handleMovePermission={handleMovePermission}
        />
      )}
    </div>
  );
}

// Role Detail View with Move Up/Down
function RoleDetailView({ 
  role, 
  onBack, 
  handleMovePermission 
}: {
  role: Role;
  onBack: () => void;
  handleMovePermission: (index: number, direction: 'up' | 'down') => void;
}) {
  return (
    <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <button
              onClick={onBack}
              className="text-gray-600 hover:text-gray-900"
            >
              ← Back to Roles
            </button>
            <div>
              <h2 className="text-2xl font-bold text-gray-900">{role.name}</h2>
              <p className="text-gray-600">{role.description}</p>
            </div>
          </div>
          <div className="flex space-x-3">
            <button className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 flex items-center space-x-2">
              <Edit className="h-4 w-4" />
              <span>Edit Role</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Role Permissions - Reorderable List */}
          <div>
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Permissions</h3>
            <div className="space-y-2 min-h-[200px] p-4 border-2 border-dashed border-gray-300 rounded-lg">
              {role.permissions.map((permission, index) => (
                <div
                  key={permission.id}
                  className="p-3 border border-gray-200 rounded-lg bg-white hover:shadow-md"
                >
                  <div className="flex justify-between items-start">
                    <div className="flex-1">
                      <div className="flex items-center space-x-2">
                        <span className="font-medium text-gray-900">
                          {permission.name}
                        </span>
                        {permission.critical && (
                          <span className="bg-red-100 text-red-800 text-xs px-2 py-1 rounded-full">
                            Critical
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-gray-600 mt-1">
                        {permission.description}
                      </p>
                      <span className="text-xs text-gray-500">
                        {permission.category}
                      </span>
                    </div>
                    <div className="flex flex-col space-y-1 ml-3">
                      <button
                        onClick={() => handleMovePermission(index, 'up')}
                        disabled={index === 0}
                        className="p-1 text-gray-400 hover:text-gray-600 disabled:opacity-50 disabled:cursor-not-allowed"
                        title="Move up"
                      >
                        <MoveUp className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => handleMovePermission(index, 'down')}
                        disabled={index === role.permissions.length - 1}
                        className="p-1 text-gray-400 hover:text-gray-600 disabled:opacity-50 disabled:cursor-not-allowed"
                        title="Move down"
                      >
                        <MoveDown className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Role Information */}
          <div className="space-y-6">
            <div>
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Role Information</h3>
              <div className="bg-gray-50 rounded-lg p-4 space-y-3">
                <div className="flex justify-between">
                  <span className="text-gray-600">Users Assigned:</span>
                  <span className="font-medium">{role.userCount}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Total Permissions:</span>
                  <span className="font-medium">{role.permissions.length}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Created:</span>
                  <span className="font-medium">
                    {new Date(role.createdAt).toLocaleDateString()}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Last Updated:</span>
                  <span className="font-medium">
                    {new Date(role.updatedAt).toLocaleDateString()}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">System Role:</span>
                  <span className={`font-medium ${role.isSystem ? 'text-purple-600' : 'text-gray-900'}`}>
                    {role.isSystem ? 'Yes' : 'No'}
                  </span>
                </div>
              </div>
            </div>

            <div>
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Permission Categories</h3>
              <div className="space-y-2">
                {Array.from(new Set(role.permissions.map(p => p.category))).map(category => {
                  const categoryPermissions = role.permissions.filter(p => p.category === category);
                  return (
                    <div key={category} className="flex justify-between items-center p-2 bg-gray-50 rounded">
                      <span className="font-medium">{category}</span>
                      <span className="text-sm text-gray-600">
                        {categoryPermissions.length} permission{categoryPermissions.length !== 1 ? 's' : ''}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
  );
}

// Users Tab Component
function UsersTab({ users, roles, searchTerm }: { users: User[]; roles: Role[]; searchTerm: string }) {
  const filteredUsers = users.filter(user =>
    user.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    user.email.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="p-6">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                User
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Roles
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Status
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {filteredUsers.map((user) => (
              <tr key={user.id} className="hover:bg-gray-50">
                <td className="px-6 py-4 whitespace-nowrap">
                  <div className="flex items-center">
                    <div className="h-10 w-10 rounded-full bg-gray-300 flex items-center justify-center">
                      <span className="text-sm font-medium text-gray-700">
                        {user.name.split(' ').map(n => n[0]).join('')}
                      </span>
                    </div>
                    <div className="ml-4">
                      <div className="text-sm font-medium text-gray-900">{user.name}</div>
                      <div className="text-sm text-gray-500">{user.email}</div>
                    </div>
                  </div>
                </td>
                <td className="px-6 py-4">
                  <div className="flex flex-wrap gap-1">
                    {user.roles.map((role) => (
                      <span
                        key={role.id}
                        className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800"
                      >
                        {role.name}
                      </span>
                    ))}
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                    user.status === 'active' ? 'bg-green-100 text-green-800' :
                    user.status === 'inactive' ? 'bg-gray-100 text-gray-800' :
                    'bg-red-100 text-red-800'
                  }`}>
                    {user.status}
                  </span>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                  <div className="flex items-center space-x-2">
                    <button className="text-indigo-600 hover:text-indigo-900">
                      <Eye className="h-4 w-4" />
                    </button>
                    <button className="text-indigo-600 hover:text-indigo-900">
                      <Edit className="h-4 w-4" />
                    </button>
                    <MoreVertical className="h-4 w-4 text-gray-400" />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// Delegations Tab Component
function DelegationsTab({ 
  delegations, 
  users, 
  roles, 
  searchTerm,
  onCreateDelegation 
}: {
  delegations: RoleDelegation[];
  users: User[];
  roles: Role[];
  searchTerm: string;
  onCreateDelegation: () => void;
}) {
  const getUserName = (userId: string) => users.find(u => u.id === userId)?.name || 'Unknown User';
  const getRoleName = (roleId: string) => roles.find(r => r.id === roleId)?.name || 'Unknown Role';

  const filteredDelegations = delegations.filter(delegation =>
    getUserName(delegation.fromUserId).toLowerCase().includes(searchTerm.toLowerCase()) ||
    getUserName(delegation.toUserId).toLowerCase().includes(searchTerm.toLowerCase()) ||
    getRoleName(delegation.roleId).toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="p-6">
      <div className="flex justify-between items-center mb-6">
        <h3 className="text-lg font-semibold">Active Delegations</h3>
        <button
          onClick={onCreateDelegation}
          className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 flex items-center space-x-2"
        >
          <Clock className="h-4 w-4" />
          <span>Create Delegation</span>
        </button>
      </div>

      <div className="space-y-4">
        {filteredDelegations.map((delegation) => (
          <div key={delegation.id} className="border border-gray-200 rounded-lg p-4">
            <div className="flex justify-between items-start">
              <div className="flex-1">
                <div className="flex items-center space-x-4 mb-2">
                  <div className="text-sm">
                    <span className="font-medium">{getUserName(delegation.fromUserId)}</span>
                    <span className="text-gray-500 mx-2">→</span>
                    <span className="font-medium">{getUserName(delegation.toUserId)}</span>
                  </div>
                  <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                    delegation.status === 'active' ? 'bg-green-100 text-green-800' :
                    delegation.status === 'expired' ? 'bg-gray-100 text-gray-800' :
                    'bg-red-100 text-red-800'
                  }`}>
                    {delegation.status}
                  </span>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-sm text-gray-600">
                  <div>
                    <span className="font-medium">Role:</span> {getRoleName(delegation.roleId)}
                  </div>
                  <div>
                    <span className="font-medium">Start:</span> {new Date(delegation.startDate).toLocaleDateString()}
                  </div>
                  <div>
                    <span className="font-medium">End:</span> {new Date(delegation.endDate).toLocaleDateString()}
                  </div>
                  <div>
                    <span className="font-medium">Reason:</span> {delegation.reason}
                  </div>
                </div>
                
                {delegation.approvedBy && (
                  <div className="mt-2 text-sm text-gray-600">
                    <span className="font-medium">Approved by:</span> {getUserName(delegation.approvedBy)} 
                    <span className="ml-2">on {new Date(delegation.approvedAt!).toLocaleDateString()}</span>
                  </div>
                )}
              </div>
              
              <div className="flex items-center space-x-2">
                <button className="text-gray-400 hover:text-gray-600">
                  <MoreVertical className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// Audit Tab Component
function AuditTab({ 
  auditTrail, 
  searchTerm, 
  formatDate 
}: {
  auditTrail: RoleAuditEntry[];
  searchTerm: string;
  formatDate: (date: string) => string;
}) {
  const filteredAudit = auditTrail.filter(entry =>
    entry.userName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    entry.details.toLowerCase().includes(searchTerm.toLowerCase()) ||
    entry.action.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getActionColor = (action: string) => {
    switch (action) {
      case 'role_assigned': case 'permission_added': return 'bg-green-100 text-green-800';
      case 'role_removed': case 'permission_removed': case 'role_deleted': return 'bg-red-100 text-red-800';
      case 'role_created': case 'delegation_created': return 'bg-blue-100 text-blue-800';
      case 'role_updated': return 'bg-yellow-100 text-yellow-800';
      case 'delegation_revoked': return 'bg-orange-100 text-orange-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <div className="p-6">
      <div className="space-y-4">
        {filteredAudit.map((entry) => (
          <div key={entry.id} className="border-l-4 border-blue-500 bg-white pl-4 py-3 shadow-sm">
            <div className="flex justify-between items-start">
              <div className="flex-1">
                <div className="flex items-center space-x-3 mb-2">
                  <span className="font-medium text-gray-900">{entry.userName}</span>
                  <span className={`px-2 py-1 text-xs font-medium rounded-full ${getActionColor(entry.action)}`}>
                    {entry.action.replace(/_/g, ' ').toUpperCase()}
                  </span>
                  <span className="text-sm text-gray-500">{formatDate(entry.timestamp)}</span>
                </div>
                <p className="text-gray-700 mb-2">{entry.details}</p>
                <div className="flex items-center space-x-4 text-xs text-gray-500">
                  <span>IP: {entry.ipAddress}</span>
                  {entry.targetUserName && <span>Target: {entry.targetUserName}</span>}
                  {entry.roleName && <span>Role: {entry.roleName}</span>}
                  {entry.permissionName && <span>Permission: {entry.permissionName}</span>}
                </div>
              </div>
              <History className="h-5 w-5 text-gray-400" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// Requests Tab Component
function RequestsTab({ 
  overrideRequests, 
  searchTerm, 
  formatDate,
  getPriorityColor,
  getStatusColor
}: {
  overrideRequests: OverrideRequest[];
  searchTerm: string;
  formatDate: (date: string) => string;
  getPriorityColor: (priority: string) => string;
  getStatusColor: (status: string) => string;
}) {
  const filteredRequests = overrideRequests.filter(request =>
    request.requesterName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    request.requestedRole.toLowerCase().includes(searchTerm.toLowerCase()) ||
    request.reason.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="p-6">
      <div className="space-y-4">
        {filteredRequests.map((request) => (
          <div key={request.id} className="border border-gray-200 rounded-lg p-6">
            <div className="flex justify-between items-start mb-4">
              <div className="flex items-center space-x-3">
                <div className="h-10 w-10 rounded-full bg-gray-300 flex items-center justify-center">
                  <span className="text-sm font-medium text-gray-700">
                    {request.requesterName.split(' ').map(n => n[0]).join('')}
                  </span>
                </div>
                <div>
                  <h4 className="font-semibold text-gray-900">{request.requesterName}</h4>
                  <p className="text-sm text-gray-600">Requesting: {request.requestedRole}</p>
                </div>
              </div>
              <div className="flex items-center space-x-2">
                <span className={`px-2 py-1 text-xs font-medium rounded-full ${getPriorityColor(request.priority)}`}>
                  {request.priority.toUpperCase()}
                </span>
                <span className={`px-2 py-1 text-xs font-medium rounded-full ${getStatusColor(request.status)}`}>
                  {request.status.toUpperCase()}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
              <div>
                <h5 className="font-medium text-gray-900 mb-2">Request Details</h5>
                <div className="space-y-2 text-sm">
                  <div><span className="font-medium">Reason:</span> {request.reason}</div>
                  <div><span className="font-medium">Requested:</span> {formatDate(request.requestedAt)}</div>
                  {request.temporaryAccess && (
                    <div><span className="font-medium">Duration:</span> {request.accessDuration}</div>
                  )}
                  {request.expiresAt && (
                    <div><span className="font-medium">Expires:</span> {formatDate(request.expiresAt)}</div>
                  )}
                </div>
              </div>
              <div>
                <h5 className="font-medium text-gray-900 mb-2">Business Justification</h5>
                <p className="text-sm text-gray-700">{request.businessJustification}</p>
              </div>
            </div>

            <div className="mb-4">
              <h5 className="font-medium text-gray-900 mb-2">Requested Permissions</h5>
              <div className="flex flex-wrap gap-1">
                {request.requestedPermissions.map((permission) => (
                  <span
                    key={permission}
                    className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800"
                  >
                    {permission}
                  </span>
                ))}
              </div>
            </div>

            {request.status !== 'pending' && (
              <div className="border-t pt-4">
                <h5 className="font-medium text-gray-900 mb-2">Review Information</h5>
                <div className="text-sm text-gray-600 space-y-1">
                  <div><span className="font-medium">Reviewed by:</span> {request.reviewedBy}</div>
                  <div><span className="font-medium">Reviewed on:</span> {formatDate(request.reviewedAt!)}</div>
                  {request.reviewComments && (
                    <div><span className="font-medium">Comments:</span> {request.reviewComments}</div>
                  )}
                </div>
              </div>
            )}

            {request.status === 'pending' && (
              <div className="flex justify-end space-x-3 mt-4">
                <button className="bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700 flex items-center space-x-2">
                  <XCircle className="h-4 w-4" />
                  <span>Reject</span>
                </button>
                <button className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 flex items-center space-x-2">
                  <CheckCircle className="h-4 w-4" />
                  <span>Approve</span>
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

// Modal Components (simplified for brevity)
function CreateRoleModal({ onClose }: { onClose: () => void }) {
  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-6 w-full max-w-md">
        <h2 className="text-xl font-bold mb-4">Create New Role</h2>
        <p className="text-gray-600 mb-4">Create role modal content would go here</p>
        <div className="flex justify-end space-x-3">
          <button
            onClick={onClose}
            className="px-4 py-2 text-gray-600 hover:text-gray-800"
          >
            Cancel
          </button>
          <button className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700">
            Create Role
          </button>
        </div>
      </div>
    </div>
  );
}

function CreateDelegationModal({ 
  users, 
  roles, 
  onClose 
}: { 
  users: User[]; 
  roles: Role[]; 
  onClose: () => void 
}) {
  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-6 w-full max-w-lg">
        <h2 className="text-xl font-bold mb-4">Create Role Delegation</h2>
        <p className="text-gray-600 mb-4">Delegation modal content would go here</p>
        <div className="flex justify-end space-x-3">
          <button
            onClick={onClose}
            className="px-4 py-2 text-gray-600 hover:text-gray-800"
          >
            Cancel
          </button>
          <button className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700">
            Create Delegation
          </button>
        </div>
      </div>
    </div>
  );
}

function OverrideRequestModal({ 
  roles, 
  onClose 
}: { 
  roles: Role[]; 
  onClose: () => void 
}) {
  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-6 w-full max-w-lg">
        <h2 className="text-xl font-bold mb-4">Request Access Override</h2>
        <p className="text-gray-600 mb-4">Override request modal content would go here</p>
        <div className="flex justify-end space-x-3">
          <button
            onClick={onClose}
            className="px-4 py-2 text-gray-600 hover:text-gray-800"
          >
            Cancel
          </button>
          <button className="bg-orange-600 text-white px-4 py-2 rounded-lg hover:bg-orange-700">
            Submit Request
          </button>
        </div>
      </div>
    </div>
  );
}
