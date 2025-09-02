'use client';

import { useState } from 'react';

interface ReferralRule {
  id: string;
  name: string;
  description: string;
  status: 'passed' | 'failed' | 'warning';
  rationale: string;
  details: string;
  weight: number;
}

interface ApprovalComment {
  id: string;
  author: string;
  role: string;
  timestamp: string;
  comment: string;
  action?: 'approved' | 'rejected';
}

interface ReferralRequest {
  id: string;
  referrerName: string;
  referrerEmail: string;
  referredCustomer: string;
  referredEmail: string;
  amount: number;
  currency: string;
  requestDate: string;
  status: 'pending' | 'approved' | 'rejected';
  riskScore: number;
  riskLevel: 'low' | 'medium' | 'high' | 'critical';
  agreementId: string;
  agreementName: string;
  campaignName: string;
  rules: ReferralRule[];
  metadata: {
    customerValue: number;
    conversionTime: number;
    previousReferrals: number;
    fraudIndicators: string[];
    verificationStatus: string;
  };
  comments: ApprovalComment[];
}

const mockData: ReferralRequest[] = [
  {
    id: 'REF-2025-001',
    referrerName: 'Alice Johnson',
    referrerEmail: 'alice.johnson@email.com',
    referredCustomer: 'Bob Smith',
    referredEmail: 'bob.smith@email.com',
    amount: 500,
    currency: 'INR',
    requestDate: '2025-01-08T10:30:00Z',
    status: 'pending',
    riskScore: 75,
    riskLevel: 'medium',
    agreementId: 'AGR-001',
    agreementName: 'Standard Referral Agreement v2.1',
    campaignName: 'Q1 Customer Acquisition Campaign',
    rules: [
      {
        id: 'R1',
        name: 'Customer Eligibility',
        description: 'New customer validation',
        status: 'passed',
        rationale: 'Customer is first-time buyer with no previous accounts',
        details: 'Verified through CRM system. No matching email, phone, or address found.',
        weight: 0.3
      },
      {
        id: 'R2',
        name: 'Minimum Purchase Value',
        description: 'Purchase meets minimum threshold',
        status: 'passed',
        rationale: 'Purchase value ₹2,50,000 exceeds minimum ₹1,00,000 requirement',
        details: 'Order #ORD-2025-0089 confirmed with payment processed.',
        weight: 0.25
      },
      {
        id: 'R3',
        name: 'Timing Validation',
        description: 'Referral timing compliance',
        status: 'warning',
        rationale: 'Purchase occurred 35 days after referral (policy: 30 days)',
        details: 'Referral date: 2024-12-04, Purchase date: 2025-01-08. Exceeds standard window but within extended period.',
        weight: 0.2
      }
    ],
    metadata: {
      customerValue: 2500,
      conversionTime: 35,
      previousReferrals: 3,
      fraudIndicators: [],
      verificationStatus: 'verified'
    },
    comments: [
      {
        id: 'C1',
        author: 'System',
        role: 'automated',
        timestamp: '2025-01-08T10:30:00Z',
        comment: 'Referral request automatically generated from successful purchase.',
      },
      {
        id: 'C2',
        author: 'Sarah Martinez',
        role: 'Compliance Officer',
        timestamp: '2025-01-08T11:15:00Z',
        comment: 'Timing validation flagged - purchase was 5 days beyond standard window. Reviewing extended terms.',
      }
    ]
  }
];

export default function ReferralPayoutApproval() {
  const [selectedRequest, setSelectedRequest] = useState<ReferralRequest | null>(null);
  const [showAgreementDetails, setShowAgreementDetails] = useState(false);
  const [newComment, setNewComment] = useState('');
  const [approvalAction, setApprovalAction] = useState<'approve' | 'reject' | null>(null);
  const [requests, setRequests] = useState<ReferralRequest[]>(mockData);

  const getRiskColorClass = (level: string) => {
    switch (level) {
      case 'low': return 'text-green-600 bg-green-100';
      case 'medium': return 'text-yellow-600 bg-yellow-100';
      case 'high': return 'text-orange-600 bg-orange-100';
      case 'critical': return 'text-red-600 bg-red-100';
      default: return 'text-gray-600 bg-gray-100';
    }
  };

  const getRuleColorClass = (status: string) => {
    switch (status) {
      case 'passed': return 'border-green-200 bg-green-50';
      case 'failed': return 'border-red-200 bg-red-50';
      case 'warning': return 'border-yellow-200 bg-yellow-50';
      default: return 'border-gray-200 bg-gray-50';
    }
  };

  const handleApproval = (action: 'approve' | 'reject') => {
    if (!selectedRequest || !newComment.trim()) return;

    const updatedRequest = {
      ...selectedRequest,
      status: action === 'approve' ? 'approved' as const : 'rejected' as const,
      comments: [
        ...selectedRequest.comments,
        {
          id: `C${selectedRequest.comments.length + 1}`,
          author: 'Current User',
          role: 'Approver',
          timestamp: new Date().toISOString(),
          comment: newComment,
          action: action
        }
      ]
    };

    setRequests(prev => prev.map(req => 
      req.id === selectedRequest.id ? updatedRequest : req
    ));

    setSelectedRequest(updatedRequest);
    setNewComment('');
    setApprovalAction(null);
  };

  if (!selectedRequest) {
    return (
      <div className="p-6">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900">Referral Payout Approvals</h1>
          <p className="text-gray-600">Review and approve referral payout requests</p>
        </div>

        <div className="grid gap-4">
          {requests.map((request) => (
            <div
              key={request.id}
              className="border border-gray-200 rounded-lg p-6 hover:shadow-md cursor-pointer transition-shadow"
              onClick={() => setSelectedRequest(request)}
            >
              <div className="flex justify-between items-start mb-4">
                <div>
                  <h3 className="text-lg font-semibold text-gray-900">{request.id}</h3>
                  <p className="text-gray-600">{request.referrerName} → {request.referredCustomer}</p>
                </div>
                <div className="flex items-center space-x-3">
                  <span className={`px-3 py-1 rounded-full text-sm font-medium ${getRiskColorClass(request.riskLevel)}`}>
                    Risk: {request.riskLevel.toUpperCase()}
                  </span>
                  <span className="text-2xl font-bold text-green-600">
                    ₹{request.amount.toLocaleString('en-IN')}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-4 text-sm text-gray-500">
                  <span>📅 {new Date(request.requestDate).toLocaleDateString()}</span>
                  <span>🛡️ Score: {request.riskScore}/100</span>
                  <span>👥 Previous: {request.metadata.previousReferrals}</span>
                </div>
                <button className="text-blue-600 hover:text-blue-800 flex items-center">
                  👁️ Review Details
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <button
            onClick={() => setSelectedRequest(null)}
            className="text-blue-600 hover:text-blue-800 mb-2"
          >
            ← Back to Requests
          </button>
          <h1 className="text-2xl font-bold text-gray-900">Referral Payout Review</h1>
          <p className="text-gray-600">Request ID: {selectedRequest.id}</p>
        </div>
        <div className={`px-4 py-2 rounded-lg text-sm font-medium ${
          selectedRequest.status === 'approved' ? 'text-green-800 bg-green-100' :
          selectedRequest.status === 'rejected' ? 'text-red-800 bg-red-100' :
          'text-yellow-800 bg-yellow-100'
        }`}>
          {selectedRequest.status.toUpperCase()}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-6">
          {/* Request Overview */}
          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">Request Overview</h2>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <h3 className="font-medium text-gray-900 mb-3">Referrer Information</h3>
                <div className="space-y-2">
                  <div className="text-gray-900">👤 {selectedRequest.referrerName}</div>
                  <div className="text-sm text-gray-600">{selectedRequest.referrerEmail}</div>
                  <div className="text-sm text-gray-600">
                    Previous referrals: {selectedRequest.metadata.previousReferrals}
                  </div>
                </div>
              </div>

              <div>
                <h3 className="font-medium text-gray-900 mb-3">Referred Customer</h3>
                <div className="space-y-2">
                  <div className="text-gray-900">👤 {selectedRequest.referredCustomer}</div>
                  <div className="text-sm text-gray-600">{selectedRequest.referredEmail}</div>
                  <div className="text-sm text-gray-600">
                    Customer value: ₹{selectedRequest.metadata.customerValue.toLocaleString('en-IN')}
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-gray-200">
              <div className="flex items-center justify-between">
                <div className="text-2xl font-bold text-green-600">
                  ₹{selectedRequest.amount.toLocaleString('en-IN')} {selectedRequest.currency}
                </div>
                <div className="text-right">
                  <div className="text-sm text-gray-600">Requested on</div>
                  <div className="font-medium">
                    {new Date(selectedRequest.requestDate).toLocaleDateString()}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Risk Assessment */}
          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">Risk Assessment</h2>
            
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center">
                <span className="text-4xl mr-3">🛡️</span>
                <div>
                  <div className="text-3xl font-bold text-gray-900">{selectedRequest.riskScore}</div>
                  <div className="text-sm text-gray-600">Risk Score (0-100)</div>
                </div>
              </div>
              <span className={`px-4 py-2 rounded-full font-medium ${getRiskColorClass(selectedRequest.riskLevel)}`}>
                {selectedRequest.riskLevel.toUpperCase()} RISK
              </span>
            </div>

            {/* Risk Score Visualization */}
            <div className="mb-6">
              <div className="flex justify-between text-sm text-gray-600 mb-2">
                <span>Low</span>
                <span>Medium</span>
                <span>High</span>
                <span>Critical</span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-3 relative">
                <div className="absolute left-0 top-0 h-3 bg-gradient-to-r from-green-500 via-yellow-500 via-orange-500 to-red-500 rounded-full w-full"></div>
                <div 
                  className="absolute top-0 h-3 w-1 bg-gray-800 rounded-full transform -translate-x-0.5"
                  style={{ left: `${selectedRequest.riskScore}%` }}
                ></div>
              </div>
              <div className="flex justify-between text-xs text-gray-500 mt-1">
                <span>0</span>
                <span>25</span>
                <span>50</span>
                <span>75</span>
                <span>100</span>
              </div>
            </div>

            {/* Risk Factors */}
            <div className="grid grid-cols-2 gap-4 mb-4">
              <div className="text-center p-3 bg-gray-50 rounded-lg">
                <div className="text-2xl font-bold text-gray-900">{selectedRequest.metadata.previousReferrals}</div>
                <div className="text-xs text-gray-600">Previous Referrals</div>
              </div>
              <div className="text-center p-3 bg-gray-50 rounded-lg">
                <div className="text-2xl font-bold text-gray-900">{selectedRequest.metadata.conversionTime}d</div>
                <div className="text-xs text-gray-600">Conversion Time</div>
              </div>
            </div>

            {selectedRequest.metadata.fraudIndicators.length > 0 ? (
              <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg">
                <h4 className="font-medium text-red-800 mb-2">🚨 Fraud Indicators</h4>
                <ul className="text-sm text-red-700 space-y-1">
                  {selectedRequest.metadata.fraudIndicators.map((indicator, index) => (
                    <li key={index}>• {indicator}</li>
                  ))}
                </ul>
              </div>
            ) : (
              <div className="mt-4 p-4 bg-green-50 border border-green-200 rounded-lg">
                <h4 className="font-medium text-green-800">✅ No Fraud Indicators Detected</h4>
                <p className="text-sm text-green-700">All automated fraud checks passed successfully.</p>
              </div>
            )}
          </div>

          {/* Rule Analysis */}
          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">Rule Analysis & Rationale</h2>
            
            <div className="space-y-4">
              {selectedRequest.rules.map((rule) => (
                <div
                  key={rule.id}
                  className={`border rounded-lg p-4 ${getRuleColorClass(rule.status)}`}
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center">
                      <span className="text-2xl mr-3">
                        {rule.status === 'passed' ? '✅' : 
                         rule.status === 'failed' ? '❌' : 
                         rule.status === 'warning' ? '⚠️' : '○'}
                      </span>
                      <div>
                        <h4 className="font-medium text-gray-900">{rule.name}</h4>
                        <p className="text-sm text-gray-600">{rule.description}</p>
                      </div>
                    </div>
                    <span className="text-xs font-medium text-gray-500 bg-white px-2 py-1 rounded">
                      Weight: {(rule.weight * 100).toFixed(0)}%
                    </span>
                  </div>
                  
                  <div className="ml-11">
                    <div className="mb-2">
                      <span className="text-sm font-medium text-gray-700">Rationale: </span>
                      <span className="text-sm text-gray-600">{rule.rationale}</span>
                    </div>
                    <div>
                      <span className="text-sm font-medium text-gray-700">Details: </span>
                      <span className="text-sm text-gray-600">{rule.details}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Comments Section */}
          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">💬 Comments & History</h2>
            
            <div className="space-y-4 mb-6">
              {selectedRequest.comments.map((comment) => (
                <div key={comment.id} className="flex space-x-3">
                  <div className="flex-shrink-0">
                    <div className="h-8 w-8 bg-gray-200 rounded-full flex items-center justify-center">
                      <span className="text-xs font-medium text-gray-600">
                        {comment.author.split(' ').map(n => n[0]).join('')}
                      </span>
                    </div>
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center space-x-2 mb-1">
                      <span className="font-medium text-gray-900">{comment.author}</span>
                      <span className="text-sm text-gray-500">({comment.role})</span>
                      <span className="text-sm text-gray-500">
                        {new Date(comment.timestamp).toLocaleDateString()}
                      </span>
                      {comment.action && (
                        <span className={`text-xs font-medium px-2 py-1 rounded ${
                          comment.action === 'approved' ? 'text-green-800 bg-green-100' :
                          'text-red-800 bg-red-100'
                        }`}>
                          {comment.action.toUpperCase()}
                        </span>
                      )}
                    </div>
                    <p className="text-gray-600 text-sm">{comment.comment}</p>
                  </div>
                </div>
              ))}
            </div>

            {selectedRequest.status === 'pending' && (
              <div className="border-t pt-4">
                <textarea
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  placeholder="Add your comment or approval reason..."
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
                  rows={3}
                />
              </div>
            )}
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Agreement Details */}
          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <div 
              className="flex items-center justify-between cursor-pointer"
              onClick={() => setShowAgreementDetails(!showAgreementDetails)}
            >
              <h3 className="text-lg font-semibold text-gray-900">📄 Linked Agreement</h3>
              <span className="text-gray-400">
                {showAgreementDetails ? '▲' : '▼'}
              </span>
            </div>
            
            <div className="mt-3">
              <div className="text-blue-600 font-medium mb-2">{selectedRequest.agreementName}</div>
              <div className="text-sm text-gray-600">
                Agreement ID: {selectedRequest.agreementId}
              </div>
            </div>

            {showAgreementDetails && (
              <div className="mt-4 pt-4 border-t border-gray-200 space-y-4">
                <div>
                  <h4 className="font-medium text-gray-900 mb-2">💰 Payout Terms</h4>
                  <div className="text-sm text-gray-600 space-y-1">
                    <div>Rate: 20% of purchase value</div>
                    <div>Maximum: ₹1,00,000</div>
                  </div>
                </div>

                <div>
                  <h4 className="font-medium text-gray-900 mb-2">✅ Key Terms</h4>
                  <ul className="text-sm text-gray-600 space-y-1">
                    <li>• New customer validation required</li>
                    <li>• Minimum purchase: ₹1,00,000</li>
                    <li>• 30-day conversion window</li>
                    <li>• Valid payment verification</li>
                  </ul>
                </div>
              </div>
            )}
          </div>

          {/* Approval Actions */}
          {selectedRequest.status === 'pending' && (
            <div className="bg-white border border-gray-200 rounded-lg p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">⚖️ Approval Decision</h3>
              
              <div className="space-y-3">
                <button
                  onClick={() => setApprovalAction('approve')}
                  disabled={!newComment.trim()}
                  className="w-full px-4 py-2 text-white bg-green-600 hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-md"
                >
                  ✅ Approve Payout
                </button>

                <button
                  onClick={() => setApprovalAction('reject')}
                  disabled={!newComment.trim()}
                  className="w-full px-4 py-2 text-gray-700 bg-white border border-gray-300 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed rounded-md"
                >
                  ❌ Reject Request
                </button>
              </div>

              {!newComment.trim() && (
                <p className="mt-2 text-sm text-gray-500">
                  Please add a comment to proceed with approval/rejection.
                </p>
              )}

              {approvalAction && (
                <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-md">
                  <p className="text-sm font-medium text-blue-800 mb-2">
                    Confirm {approvalAction === 'approve' ? 'Approval' : 'Rejection'}
                  </p>
                  <div className="flex space-x-2">
                    <button
                      onClick={() => handleApproval(approvalAction)}
                      className="px-3 py-1 text-sm bg-blue-600 text-white rounded hover:bg-blue-700"
                    >
                      Confirm
                    </button>
                    <button
                      onClick={() => setApprovalAction(null)}
                      className="px-3 py-1 text-sm bg-gray-200 text-gray-800 rounded hover:bg-gray-300"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Quick Stats */}
          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">📊 Quick Stats</h3>
            
            <div className="space-y-3">
              <div className="flex justify-between">
                <span className="text-gray-600">Conversion Time:</span>
                <span className="font-medium">{selectedRequest.metadata.conversionTime} days</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Customer Status:</span>
                <span className="font-medium capitalize">{selectedRequest.metadata.verificationStatus}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Campaign:</span>
                <span className="font-medium text-sm">{selectedRequest.campaignName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Expected ROI:</span>
                <span className="font-medium text-green-600">
                  ₹{(selectedRequest.metadata.customerValue - selectedRequest.amount).toLocaleString('en-IN')}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
