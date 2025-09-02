'use client';

import React, { useState, useEffect } from 'react';
import { 
  Shield, Lock, Smartphone, Eye, EyeOff, 
  AlertTriangle, CheckCircle, XCircle, 
  Monitor, Fingerprint, Clock,
  Users, Key, Activity, Settings
} from 'lucide-react';

interface AuthDemoState {
  isLoggedIn: boolean;
  user: any;
  riskScore: number;
  biometricVerified: boolean;
  sessionId: string;
  deviceTrusted: boolean;
}

interface BiometricChallenge {
  challengeId: string;
  action: string;
  riskScore: number;
  expiresAt: string;
}

export default function AuthenticationDemo() {
  const [authState, setAuthState] = useState<AuthDemoState>({
    isLoggedIn: false,
    user: null,
    riskScore: 0,
    biometricVerified: false,
    sessionId: '',
    deviceTrusted: false
  });

  const [loginForm, setLoginForm] = useState({
    email: 'admin@apent.com',
    password: 'secret',
    rememberDevice: false,
    showPassword: false
  });

  const [biometricChallenge, setBiometricChallenge] = useState<BiometricChallenge | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error' | 'warning' | 'info'; text: string } | null>(null);

  // Simulate authentication states
  const simulateLogin = async () => {
    setLoading(true);
    setMessage(null);

    try {
      // Simulate API call delay
      await new Promise(resolve => setTimeout(resolve, 1500));

      // Simulate risk calculation
      const baseRisk = Math.floor(Math.random() * 40) + 10; // 10-50
      const deviceRisk = loginForm.rememberDevice ? 0 : 30;
      const totalRisk = Math.min(baseRisk + deviceRisk, 100);

      const mockUser = {
        id: 'user_123',
        email: loginForm.email,
        firstName: 'Admin',
        lastName: 'User',
        role: { name: 'admin', riskLevel: 'critical' }
      };

      setAuthState({
        isLoggedIn: true,
        user: mockUser,
        riskScore: totalRisk,
        biometricVerified: totalRisk < 50,
        sessionId: `sess_${Date.now()}`,
        deviceTrusted: loginForm.rememberDevice
      });

      setMessage({
        type: totalRisk > 70 ? 'warning' : 'success',
        text: totalRisk > 70 
          ? `Login successful with high risk score (${totalRisk}). Some actions may require biometric verification.`
          : `Login successful with risk score: ${totalRisk}`
      });

    } catch (error) {
      setMessage({ type: 'error', text: 'Login failed. Please try again.' });
    } finally {
      setLoading(false);
    }
  };

  const simulateBiometricAuth = async () => {
    setLoading(true);
    
    try {
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      setAuthState(prev => ({
        ...prev,
        biometricVerified: true,
        riskScore: Math.max(0, prev.riskScore - 30)
      }));
      
      setBiometricChallenge(null);
      setMessage({ type: 'success', text: 'Biometric verification successful! Risk score reduced.' });
    } catch (error) {
      setMessage({ type: 'error', text: 'Biometric verification failed.' });
    } finally {
      setLoading(false);
    }
  };

  const simulateHighRiskAction = () => {
    if (authState.riskScore > 70 && !authState.biometricVerified) {
      setBiometricChallenge({
        challengeId: `challenge_${Date.now()}`,
        action: 'finance:transfer',
        riskScore: authState.riskScore,
        expiresAt: new Date(Date.now() + 5 * 60 * 1000).toISOString()
      });
      setMessage({ 
        type: 'warning', 
        text: 'This high-risk action requires biometric verification.' 
      });
    } else {
      setMessage({ 
        type: 'success', 
        text: 'High-value financial transfer authorized successfully!' 
      });
    }
  };

  const logout = () => {
    setAuthState({
      isLoggedIn: false,
      user: null,
      riskScore: 0,
      biometricVerified: false,
      sessionId: '',
      deviceTrusted: false
    });
    setBiometricChallenge(null);
    setMessage({ type: 'info', text: 'Logged out successfully.' });
  };

  const getRiskColor = (score: number) => {
    if (score < 30) return 'text-green-600';
    if (score < 50) return 'text-yellow-600';
    if (score < 70) return 'text-orange-600';
    return 'text-red-600';
  };

  const getRiskBgColor = (score: number) => {
    if (score < 30) return 'bg-green-100';
    if (score < 50) return 'bg-yellow-100';
    if (score < 70) return 'bg-orange-100';
    return 'bg-red-100';
  };

  if (!authState.isLoggedIn) {
    return (
      <div className="max-w-4xl mx-auto p-6">
        <div className="bg-white rounded-lg shadow-lg p-8">
          <div className="flex items-center mb-8">
            <Shield className="w-8 h-8 text-blue-600 mr-3" />
            <h1 className="text-2xl font-bold text-gray-900">Enhanced Authentication Demo</h1>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div>
              <h2 className="text-xl font-semibold text-gray-800 mb-4">Login</h2>
              
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Email
                  </label>
                  <input
                    type="email"
                    value={loginForm.email}
                    onChange={(e) => setLoginForm(prev => ({ ...prev, email: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="Enter your email"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      type={loginForm.showPassword ? 'text' : 'password'}
                      value={loginForm.password}
                      onChange={(e) => setLoginForm(prev => ({ ...prev, password: e.target.value }))}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="Enter your password"
                    />
                    <button
                      type="button"
                      onClick={() => setLoginForm(prev => ({ ...prev, showPassword: !prev.showPassword }))}
                      className="absolute right-3 top-2.5 text-gray-400 hover:text-gray-600"
                    >
                      {loginForm.showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="flex items-center">
                  <input
                    type="checkbox"
                    id="rememberDevice"
                    checked={loginForm.rememberDevice}
                    onChange={(e) => setLoginForm(prev => ({ ...prev, rememberDevice: e.target.checked }))}
                    className="w-4 h-4 text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500"
                  />
                  <label htmlFor="rememberDevice" className="ml-2 text-sm text-gray-700">
                    Trust this device (reduces risk score)
                  </label>
                </div>

                <button
                  onClick={simulateLogin}
                  disabled={loading}
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded-md transition-colors disabled:opacity-50 flex items-center justify-center"
                >
                  {loading ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                      Authenticating...
                    </>
                  ) : (
                    <>
                      <Lock className="w-4 h-4 mr-2" />
                      Login
                    </>
                  )}
                </button>
              </div>
            </div>

            <div>
              <h2 className="text-xl font-semibold text-gray-800 mb-4">Authentication Features</h2>
              
              <div className="space-y-4">
                <div className="flex items-start">
                  <Shield className="w-5 h-5 text-blue-600 mt-0.5 mr-3 flex-shrink-0" />
                  <div>
                    <h3 className="font-medium text-gray-900">JWT with Refresh Tokens</h3>
                    <p className="text-sm text-gray-600">Secure token-based authentication with automatic refresh</p>
                  </div>
                </div>

                <div className="flex items-start">
                  <Monitor className="w-5 h-5 text-green-600 mt-0.5 mr-3 flex-shrink-0" />
                  <div>
                    <h3 className="font-medium text-gray-900">Device Binding</h3>
                    <p className="text-sm text-gray-600">Device fingerprinting and trust management</p>
                  </div>
                </div>

                <div className="flex items-start">
                  <Fingerprint className="w-5 h-5 text-purple-600 mt-0.5 mr-3 flex-shrink-0" />
                  <div>
                    <h3 className="font-medium text-gray-900">Biometric Step-Up</h3>
                    <p className="text-sm text-gray-600">Additional verification for high-risk actions</p>
                  </div>
                </div>

                <div className="flex items-start">
                  <Activity className="w-5 h-5 text-orange-600 mt-0.5 mr-3 flex-shrink-0" />
                  <div>
                    <h3 className="font-medium text-gray-900">Risk Assessment</h3>
                    <p className="text-sm text-gray-600">Real-time risk scoring and adaptive security</p>
                  </div>
                </div>

                <div className="flex items-start">
                  <Users className="w-5 h-5 text-indigo-600 mt-0.5 mr-3 flex-shrink-0" />
                  <div>
                    <h3 className="font-medium text-gray-900">Enhanced RBAC</h3>
                    <p className="text-sm text-gray-600">Role and permission-based access control</p>
                  </div>
                </div>
              </div>

              <div className="mt-6 p-4 bg-gray-50 rounded-lg">
                <h4 className="font-medium text-gray-900 mb-2">Demo Credentials</h4>
                <div className="text-sm text-gray-600">
                  <div><strong>Email:</strong> admin@apent.com</div>
                  <div><strong>Password:</strong> secret</div>
                  <div className="mt-2 text-xs text-gray-500">
                    Try toggling "Trust this device" to see risk score changes
                  </div>
                </div>
              </div>
            </div>
          </div>

          {message && (
            <div className={`mt-6 p-4 rounded-md ${
              message.type === 'success' ? 'bg-green-50 border border-green-200' :
              message.type === 'error' ? 'bg-red-50 border border-red-200' :
              message.type === 'warning' ? 'bg-yellow-50 border border-yellow-200' :
              'bg-blue-50 border border-blue-200'
            }`}>
              <div className="flex items-start">
                {message.type === 'success' && <CheckCircle className="w-5 h-5 text-green-600 mt-0.5 mr-2 flex-shrink-0" />}
                {message.type === 'error' && <XCircle className="w-5 h-5 text-red-600 mt-0.5 mr-2 flex-shrink-0" />}
                {message.type === 'warning' && <AlertTriangle className="w-5 h-5 text-yellow-600 mt-0.5 mr-2 flex-shrink-0" />}
                {message.type === 'info' && <Shield className="w-5 h-5 text-blue-600 mt-0.5 mr-2 flex-shrink-0" />}
                <span className={`text-sm ${
                  message.type === 'success' ? 'text-green-800' :
                  message.type === 'error' ? 'text-red-800' :
                  message.type === 'warning' ? 'text-yellow-800' :
                  'text-blue-800'
                }`}>
                  {message.text}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto p-6">
      <div className="bg-white rounded-lg shadow-lg p-8">
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center">
            <Shield className="w-8 h-8 text-green-600 mr-3" />
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Authentication Dashboard</h1>
              <p className="text-gray-600">Welcome back, {authState.user.firstName}!</p>
            </div>
          </div>
          <button
            onClick={logout}
            className="bg-red-600 hover:bg-red-700 text-white font-medium py-2 px-4 rounded-md transition-colors"
          >
            Logout
          </button>
        </div>

        {/* Security Status */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className={`p-4 rounded-lg border-2 ${getRiskBgColor(authState.riskScore)}`}>
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-medium text-gray-900">Risk Score</h3>
                <div className={`text-2xl font-bold ${getRiskColor(authState.riskScore)}`}>
                  {authState.riskScore}
                </div>
              </div>
              <Activity className={`w-8 h-8 ${getRiskColor(authState.riskScore)}`} />
            </div>
          </div>

          <div className={`p-4 rounded-lg border-2 ${
            authState.biometricVerified ? 'bg-green-100' : 'bg-yellow-100'
          }`}>
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-medium text-gray-900">Biometric Status</h3>
                <div className={`text-sm font-medium ${
                  authState.biometricVerified ? 'text-green-600' : 'text-yellow-600'
                }`}>
                  {authState.biometricVerified ? 'Verified' : 'Not Verified'}
                </div>
              </div>
              <Fingerprint className={`w-8 h-8 ${
                authState.biometricVerified ? 'text-green-600' : 'text-yellow-600'
              }`} />
            </div>
          </div>

          <div className={`p-4 rounded-lg border-2 ${
            authState.deviceTrusted ? 'bg-blue-100' : 'bg-gray-100'
          }`}>
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-medium text-gray-900">Device Status</h3>
                <div className={`text-sm font-medium ${
                  authState.deviceTrusted ? 'text-blue-600' : 'text-gray-600'
                }`}>
                  {authState.deviceTrusted ? 'Trusted' : 'New Device'}
                </div>
              </div>
              <Monitor className={`w-8 h-8 ${
                authState.deviceTrusted ? 'text-blue-600' : 'text-gray-600'
              }`} />
            </div>
          </div>
        </div>

        {/* Biometric Challenge */}
        {biometricChallenge && (
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6 mb-8">
            <div className="flex items-start">
              <AlertTriangle className="w-6 h-6 text-yellow-600 mt-0.5 mr-3 flex-shrink-0" />
              <div className="flex-1">
                <h3 className="text-lg font-medium text-yellow-800 mb-2">
                  Biometric Verification Required
                </h3>
                <p className="text-yellow-700 mb-4">
                  The requested action ({biometricChallenge.action}) requires biometric verification 
                  due to high risk score ({biometricChallenge.riskScore}).
                </p>
                <div className="flex space-x-4">
                  <button
                    onClick={simulateBiometricAuth}
                    disabled={loading}
                    className="bg-yellow-600 hover:bg-yellow-700 text-white font-medium py-2 px-4 rounded-md transition-colors disabled:opacity-50 flex items-center"
                  >
                    {loading ? (
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                    ) : (
                      <Fingerprint className="w-4 h-4 mr-2" />
                    )}
                    {loading ? 'Verifying...' : 'Verify Biometric'}
                  </button>
                  <button
                    onClick={() => setBiometricChallenge(null)}
                    className="bg-gray-500 hover:bg-gray-600 text-white font-medium py-2 px-4 rounded-md transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Demo Actions */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="border border-gray-200 rounded-lg p-6">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Standard Actions</h3>
            <div className="space-y-3">
              <button
                onClick={() => setMessage({ type: 'success', text: 'Report generated successfully!' })}
                className="w-full bg-green-600 hover:bg-green-700 text-white font-medium py-2 px-4 rounded-md transition-colors"
              >
                Generate Report
              </button>
              <button
                onClick={() => setMessage({ type: 'success', text: 'User profile updated!' })}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded-md transition-colors"
              >
                Update Profile
              </button>
              <button
                onClick={() => setMessage({ type: 'success', text: 'Data exported successfully!' })}
                className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-medium py-2 px-4 rounded-md transition-colors"
              >
                Export Data
              </button>
            </div>
          </div>

          <div className="border border-gray-200 rounded-lg p-6">
            <h3 className="text-lg font-medium text-gray-900 mb-4">High-Risk Actions</h3>
            <div className="space-y-3">
              <button
                onClick={simulateHighRiskAction}
                className="w-full bg-orange-600 hover:bg-orange-700 text-white font-medium py-2 px-4 rounded-md transition-colors"
              >
                Financial Transfer ($50,000)
              </button>
              <button
                onClick={() => {
                  if (authState.riskScore > 70) {
                    setMessage({ type: 'error', text: 'Action blocked due to high risk score. Biometric verification required.' });
                  } else {
                    setMessage({ type: 'success', text: 'User account deleted successfully!' });
                  }
                }}
                className="w-full bg-red-600 hover:bg-red-700 text-white font-medium py-2 px-4 rounded-md transition-colors"
              >
                Delete User Account
              </button>
              <button
                onClick={() => {
                  if (!authState.biometricVerified && authState.riskScore > 50) {
                    setMessage({ type: 'error', text: 'Critical system configuration requires biometric verification.' });
                  } else {
                    setMessage({ type: 'success', text: 'System configuration updated!' });
                  }
                }}
                className="w-full bg-purple-600 hover:bg-purple-700 text-white font-medium py-2 px-4 rounded-md transition-colors"
              >
                Modify System Config
              </button>
            </div>
          </div>
        </div>

        {/* Session Info */}
        <div className="mt-8 bg-gray-50 rounded-lg p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Session Information</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div><strong>Session ID:</strong> {authState.sessionId}</div>
            <div><strong>User Role:</strong> {authState.user.role.name} ({authState.user.role.riskLevel})</div>
            <div><strong>Email:</strong> {authState.user.email}</div>
            <div><strong>Login Time:</strong> {new Date().toLocaleTimeString()}</div>
          </div>
        </div>

        {message && (
          <div className={`mt-6 p-4 rounded-md ${
            message.type === 'success' ? 'bg-green-50 border border-green-200' :
            message.type === 'error' ? 'bg-red-50 border border-red-200' :
            message.type === 'warning' ? 'bg-yellow-50 border border-yellow-200' :
            'bg-blue-50 border border-blue-200'
          }`}>
            <div className="flex items-start">
              {message.type === 'success' && <CheckCircle className="w-5 h-5 text-green-600 mt-0.5 mr-2 flex-shrink-0" />}
              {message.type === 'error' && <XCircle className="w-5 h-5 text-red-600 mt-0.5 mr-2 flex-shrink-0" />}
              {message.type === 'warning' && <AlertTriangle className="w-5 h-5 text-yellow-600 mt-0.5 mr-2 flex-shrink-0" />}
              {message.type === 'info' && <Shield className="w-5 h-5 text-blue-600 mt-0.5 mr-2 flex-shrink-0" />}
              <span className={`text-sm ${
                message.type === 'success' ? 'text-green-800' :
                message.type === 'error' ? 'text-red-800' :
                message.type === 'warning' ? 'text-yellow-800' :
                'text-blue-800'
              }`}>
                {message.text}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
