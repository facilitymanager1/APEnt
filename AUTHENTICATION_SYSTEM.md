# Enhanced Authentication System - APEnt Enterprise

## Overview

APEnt's enhanced authentication system provides JWT-based authentication with refresh tokens, device binding, biometric step-up authentication, and comprehensive RBAC enforcement. The system is designed for enterprise-grade security with risk-based access control.

## Key Features

### 🔐 JWT Authentication with Refresh Tokens
- **Access Tokens**: Short-lived (15 minutes) for API access
- **Refresh Tokens**: Long-lived (7 days) for token renewal
- **Token Rotation**: Automatic refresh token rotation for enhanced security
- **Session Management**: Server-side session tracking and validation

### 📱 Device Binding
- **Device Fingerprinting**: Unique device identification based on browser/OS characteristics
- **Device Registration**: Optional device trust establishment
- **Device Verification**: New device detection and verification workflows
- **Trusted Device Management**: Users can manage their registered devices

### 🔒 Biometric Step-Up Authentication
- **Risk-Based Triggers**: Automatic biometric challenges for high-risk actions
- **High-Value Thresholds**: Configurable amount-based biometric requirements
- **Challenge System**: Time-limited biometric verification challenges
- **Multi-Modal Support**: Fingerprint, facial recognition, and WebAuthn support

### 🛡️ Role-Based Access Control (RBAC)
- **Enhanced Permissions**: Risk-level aware permission system
- **Dynamic Authorization**: Context-aware permission checking
- **Role Hierarchies**: System roles with different risk levels
- **Permission Inheritance**: Role and user-level permission combination

### ⚡ Risk Assessment Engine
- **Real-Time Risk Scoring**: Dynamic risk calculation based on multiple factors
- **Context Awareness**: Location, device, time-based risk factors
- **Adaptive Security**: Higher security requirements for higher risk scores
- **Rate Limiting**: Risk-based API rate limiting

## System Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Frontend      │    │   API Gateway   │    │   Auth Package  │
│                 │    │                 │    │                 │
│ • Login Forms   │───▶│ • Auth Routes   │───▶│ • JWT Functions │
│ • Biometric UI  │    │ • Middleware    │    │ • RBAC Engine   │
│ • Device Mgmt   │    │ • Risk Checks   │    │ • Risk Engine   │
└─────────────────┘    └─────────────────┘    └─────────────────┘
                                │
                                ▼
                       ┌─────────────────┐
                       │   Session Store │
                       │                 │
                       │ • Active Sessions│
                       │ • Device Registry│
                       │ • Challenge Store│
                       └─────────────────┘
```

## Implementation

### 1. Authentication Flow

#### Standard Login
```typescript
POST /api/auth/login
{
  "email": "user@company.com",
  "password": "securepassword",
  "deviceFingerprint": "abc123...",
  "rememberDevice": true
}

Response:
{
  "success": true,
  "data": {
    "tokens": {
      "accessToken": "eyJhbGciOiJIUzI1NiIs...",
      "refreshToken": "eyJhbGciOiJIUzI1NiIs...",
      "expiresIn": 900,
      "tokenType": "Bearer",
      "sessionId": "sess_abc123"
    },
    "user": { ... },
    "riskScore": 25,
    "requiresBiometric": false
  }
}
```

#### High-Risk Login (New Device)
```typescript
// Same request, but response includes:
{
  "success": true,
  "data": {
    "riskScore": 75,
    "requiresBiometric": true,
    "biometricCapability": {
      "supported": true,
      "types": ["fingerprint", "face"]
    }
  }
}
```

### 2. Biometric Step-Up Flow

#### Challenge Creation
```typescript
POST /api/auth/create-biometric-challenge
{
  "resource": "finance",
  "action": "transfer",
  "metadata": { "amount": 50000 }
}

Response:
{
  "success": true,
  "data": {
    "challengeId": "challenge_abc123",
    "action": "finance:transfer",
    "riskScore": 85,
    "expiresAt": "2024-08-08T15:30:00Z"
  }
}
```

#### Biometric Verification
```typescript
POST /api/auth/verify-biometric
{
  "challengeId": "challenge_abc123",
  "biometricData": "base64_encoded_biometric_data"
}

Response:
{
  "success": true,
  "data": {
    "verified": true,
    "newRiskScore": 15
  }
}
```

### 3. Protected Endpoint Usage

#### Basic Protection
```typescript
router.get('/protected', 
  authenticateToken,
  (req, res) => {
    // User is authenticated
  }
);
```

#### Role-Based Protection
```typescript
router.post('/admin/users',
  authenticateToken,
  requireRole(['admin']),
  (req, res) => {
    // User has admin role
  }
);
```

#### Permission-Based Protection
```typescript
router.post('/finance/transfer',
  authenticateToken,
  authorize(['finance:write'], { allowBiometricStepUp: true }),
  (req, res) => {
    // User has finance:write permission
    // Biometric step-up available if needed
  }
);
```

#### Risk-Based Protection
```typescript
router.get('/sensitive-data',
  authenticateToken,
  requireLowRisk(30),
  requireBiometric,
  (req, res) => {
    // Low risk score + biometric verification required
  }
);
```

## Risk Factors

### Risk Score Calculation
- **New Device**: +30 points
- **Unknown Location**: +25 points  
- **Off-Hours Access**: +15 points
- **Failed Login Attempts**: +10 points per attempt
- **High-Risk Permissions**: +5 points per permission
- **High-Value Actions**: +20-50 points based on amount

### Risk Thresholds
- **0-30**: Low Risk - Standard authentication
- **31-50**: Medium Risk - Additional verification recommended
- **51-70**: High Risk - Enhanced security measures
- **71-90**: Critical Risk - Biometric verification required
- **91-100**: Extreme Risk - Administrative approval required

## Role Definitions

### Admin Role (Critical Risk Level)
```typescript
{
  "name": "admin",
  "permissions": [
    { "permission": "users:write", "requiresBiometric": true },
    { "permission": "audit:write", "requiresBiometric": true, "requiresApproval": true },
    { "permission": "finance:delete", "requiresBiometric": true }
  ]
}
```

### Manager Role (High Risk Level)
```typescript
{
  "name": "manager", 
  "permissions": [
    { "permission": "finance:write", "requiresBiometric": true },
    { "permission": "procurement:write", "riskLevel": "medium" }
  ]
}
```

### User Role (Medium Risk Level)
```typescript
{
  "name": "user",
  "permissions": [
    { "permission": "procurement:read", "riskLevel": "low" },
    { "permission": "crm:read", "riskLevel": "low" }
  ]
}
```

## High-Value Actions

### Financial Operations
- **Transfers > $10,000**: Biometric required
- **Transfers > $50,000**: Biometric + approval required
- **Bulk payments**: Always require biometric
- **Account modifications**: Risk assessment based

### Administrative Actions
- **User deletion**: Always require biometric
- **Role modifications**: Biometric for privileged roles
- **System configuration**: Approval workflow
- **Audit log modification**: Biometric + approval

### Data Operations
- **Bulk export**: Risk assessment based
- **Data deletion**: Biometric required
- **Schema changes**: Administrative approval
- **Backup restoration**: Multi-party authorization

## Session Management

### Session Information
```typescript
{
  "sessionId": "sess_abc123",
  "userId": "user_456",
  "deviceId": "device_789",
  "ipAddress": "192.168.1.100",
  "userAgent": "Chrome/91.0.4472.124",
  "riskScore": 25,
  "biometricVerified": true,
  "createdAt": "2024-08-08T10:00:00Z",
  "lastActiveAt": "2024-08-08T14:30:00Z",
  "expiresAt": "2024-08-15T10:00:00Z"
}
```

### Session Operations
- **List Active Sessions**: `GET /api/auth/sessions`
- **Terminate Session**: `POST /api/auth/logout`
- **Terminate All Sessions**: `POST /api/auth/logout-all`
- **Session Validation**: Automatic on each request

## Device Management

### Device Registration
```typescript
{
  "deviceId": "device_abc123",
  "fingerprint": "sha256_hash",
  "name": "Chrome on MacBook Pro",
  "type": "desktop",
  "os": "macOS",
  "browser": "Chrome",
  "isVerified": true,
  "isTrusted": false,
  "registeredAt": "2024-08-08T10:00:00Z"
}
```

### Trust Levels
- **New Device**: Requires verification
- **Verified Device**: Email/SMS verification completed
- **Trusted Device**: User-designated, reduced security requirements
- **Compromised Device**: Blocked from access

## API Response Codes

### Authentication Codes
- `TOKEN_MISSING`: No authentication token provided
- `TOKEN_INVALID`: Invalid or expired token
- `SESSION_EXPIRED`: Session no longer valid
- `ACCOUNT_LOCKED`: Too many failed attempts
- `ACCOUNT_INACTIVE`: User account disabled

### Authorization Codes
- `INSUFFICIENT_PERMISSIONS`: Missing required permissions
- `INSUFFICIENT_ROLE`: Role-based access denied
- `HIGH_RISK_BLOCKED`: Risk score too high
- `BIOMETRIC_REQUIRED`: Biometric verification needed
- `APPROVAL_REQUIRED`: Administrative approval needed

### Rate Limiting Codes
- `RATE_LIMITED`: Too many requests
- `RISK_RATE_LIMITED`: Risk-adjusted rate limit exceeded

## Configuration

### Environment Variables
```bash
JWT_SECRET=your-jwt-secret-key
JWT_REFRESH_SECRET=your-refresh-secret-key
SESSION_SECRET=your-session-secret-key

# Risk thresholds
BIOMETRIC_THRESHOLD=70
APPROVAL_THRESHOLD=80
HIGH_VALUE_AMOUNT=10000

# Session settings
ACCESS_TOKEN_EXPIRY=15m
REFRESH_TOKEN_EXPIRY=7d
SESSION_CLEANUP_INTERVAL=1h
```

### Security Best Practices

1. **Token Security**
   - Use secure, random JWT secrets
   - Implement token rotation
   - Short access token lifetimes
   - Secure token storage (httpOnly cookies)

2. **Session Management**
   - Regular session cleanup
   - Session invalidation on suspicious activity
   - Device limit enforcement
   - Geographic anomaly detection

3. **Biometric Implementation**
   - Use platform biometric APIs
   - Implement liveness detection
   - Multiple biometric templates
   - Fallback authentication methods

4. **Risk Assessment**
   - Regular risk model updates
   - Machine learning integration
   - Behavioral analytics
   - Threat intelligence feeds

## Testing

### Demo Endpoints Available

1. **Public Access**: `GET /api/demo/public`
2. **Basic Auth**: `GET /api/demo/protected`
3. **Admin Only**: `GET /api/demo/admin-only`
4. **Finance Operations**: `POST /api/demo/finance/transfer`
5. **Critical Operations**: `DELETE /api/demo/critical/delete-all-data`
6. **Risk-Based Access**: `GET /api/demo/reports/basic`

### Test Users
```typescript
{
  "email": "admin@apent.com",
  "password": "secret",
  "role": "admin"
}
```

## Monitoring and Alerts

### Security Events
- Failed authentication attempts
- New device registrations
- High-risk score activities
- Biometric verification failures
- Administrative action approvals

### Audit Logging
- All authentication events
- Permission checks and results
- Risk score calculations
- Biometric challenge outcomes
- Session lifecycle events

## Future Enhancements

1. **Machine Learning Risk Assessment**
2. **Hardware Security Module Integration**
3. **Multi-Party Authorization**
4. **Advanced Behavioral Analytics**
5. **Zero-Trust Architecture Extension**
6. **Quantum-Resistant Cryptography**

---

*This system provides enterprise-grade security while maintaining user experience through intelligent risk assessment and adaptive authentication requirements.*
