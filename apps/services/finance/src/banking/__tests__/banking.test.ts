/**
 * Banking Router Tests
 * Tests for the unified banking routing system
 */

import { BankRouter } from '../bank.router';
import { BankingService } from '../banking.service';
import { bankTxnRepo } from '../models/bank-txn.model';
import { 
  PaymentInitiationReq,
  VirtualAccountReq,
  StatementReq,
  TaxChallanReq,
  NotSupportedError,
  IdempotencyConflictError
} from '../bank.types';

// Mock the provider adapters
jest.mock('../providers/hdfc.adapter');
jest.mock('../providers/bob.adapter');
jest.mock('@apent/common', () => ({
  logger: {
    child: () => ({
      info: jest.fn(),
      error: jest.fn(),
      warn: jest.fn(),
      debug: jest.fn()
    })
  }
}));

describe('Banking Router Tests', () => {
  let router: BankRouter;
  let service: BankingService;
  let mockHDFC: any;
  let mockBOB: any;

  beforeEach(async () => {
    // Clear transaction repository
    await bankTxnRepo.clear();

    // Create mock providers
    mockHDFC = {
      name: 'HDFC',
      supports: jest.fn(),
      healthCheck: jest.fn(),
      initiatePayment: jest.fn(),
      createVirtualAccount: jest.fn(),
      fetchStatement: jest.fn(),
      createTaxChallan: jest.fn(),
      getAccountBalance: jest.fn(),
      validateWebhook: jest.fn(),
      updateConfig: jest.fn(),
      getConfig: jest.fn()
    };

    mockBOB = {
      name: 'BOB',
      supports: jest.fn(),
      healthCheck: jest.fn(),
      initiatePayment: jest.fn(),
      createVirtualAccount: jest.fn(),
      fetchStatement: jest.fn(),
      createTaxChallan: jest.fn(),
      getAccountBalance: jest.fn(),
      validateWebhook: jest.fn(),
      updateConfig: jest.fn(),
      getConfig: jest.fn()
    };

    // Create router with mock config
    const config = {
      hdfc: {
        baseUrl: 'https://mock-hdfc.com',
        clientId: 'test-hdfc-client',
        clientSecret: 'test-hdfc-secret',
        environment: 'SANDBOX' as const,
        accountNumber: '1234567890'
      },
      bob: {
        apiUrl: 'https://mock-bob.com',
        clientId: 'test-bob-client',
        clientSecret: 'test-bob-secret',
        webhookSecret: 'test-bob-webhook',
        accountNumber: '0987654321'
      }
    };

    router = new BankRouter(config);
    
    // Replace providers with mocks
    (router as any).providers.set('HDFC', mockHDFC);
    (router as any).providers.set('BOB', mockBOB);
    
    service = new BankingService(router);
  });

  describe('Payment Routing', () => {
    test('should use HDFC as primary provider when supported', async () => {
      // Setup
      const paymentReq: PaymentInitiationReq = {
        amount: 1000,
        currency: 'INR',
        mode: 'NEFT',
        beneficiary: {
          name: 'Test Beneficiary',
          account: '1234567890',
          ifsc: 'TEST0001234'
        },
        meta: {
          idempotencyKey: 'test-payment-001'
        }
      };

      const expectedResult = {
        provider: 'HDFC',
        providerRef: 'HDFC123456',
        status: 'SUCCESS',
        amount: 1000,
        currency: 'INR',
        createdAt: new Date(),
        updatedAt: new Date()
      };

      mockHDFC.supports.mockReturnValue(true);
      mockHDFC.initiatePayment.mockResolvedValue(expectedResult);

      // Execute
      const result = await router.initiatePayment(paymentReq);

      // Verify
      expect(result).toEqual(expectedResult);
      expect(mockHDFC.supports).toHaveBeenCalledWith('PAYMENT_NEFT');
      expect(mockHDFC.initiatePayment).toHaveBeenCalledWith(paymentReq);
      expect(mockBOB.initiatePayment).not.toHaveBeenCalled();
    });

    test('should fallback to BOB when HDFC does not support operation', async () => {
      // Setup
      const paymentReq: PaymentInitiationReq = {
        amount: 2000,
        currency: 'INR',
        mode: 'RTGS',
        beneficiary: {
          name: 'Test Beneficiary',
          account: '9876543210',
          ifsc: 'TEST0005678'
        },
        meta: {
          idempotencyKey: 'test-payment-002'
        }
      };

      const expectedResult = {
        provider: 'BOB',
        providerRef: 'BOB789012',
        status: 'SUCCESS',
        amount: 2000,
        currency: 'INR',
        createdAt: new Date(),
        updatedAt: new Date()
      };

      mockHDFC.supports.mockReturnValue(true);
      mockHDFC.initiatePayment.mockRejectedValue(new NotSupportedError('PAYMENT_RTGS', 'HDFC'));
      mockBOB.supports.mockReturnValue(true);
      mockBOB.initiatePayment.mockResolvedValue(expectedResult);

      // Execute
      const result = await router.initiatePayment(paymentReq);

      // Verify
      expect(result).toEqual(expectedResult);
      expect(mockHDFC.initiatePayment).toHaveBeenCalledWith(paymentReq);
      expect(mockBOB.initiatePayment).toHaveBeenCalledWith(paymentReq);
    });

    test('should use forced provider when specified', async () => {
      // Setup
      const paymentReq: PaymentInitiationReq = {
        amount: 1500,
        currency: 'INR',
        mode: 'IMPS',
        beneficiary: {
          name: 'Forced Beneficiary',
          account: '5555555555',
          ifsc: 'TEST0009999'
        },
        meta: {
          idempotencyKey: 'test-payment-003',
          forceProvider: 'BOB'
        }
      };

      const expectedResult = {
        provider: 'BOB',
        providerRef: 'BOB345678',
        status: 'SUCCESS',
        amount: 1500,
        currency: 'INR',
        createdAt: new Date(),
        updatedAt: new Date()
      };

      mockBOB.supports.mockReturnValue(true);
      mockBOB.initiatePayment.mockResolvedValue(expectedResult);

      // Execute
      const result = await router.initiatePayment(paymentReq);

      // Verify
      expect(result).toEqual(expectedResult);
      expect(mockBOB.initiatePayment).toHaveBeenCalledWith(paymentReq);
      expect(mockHDFC.initiatePayment).not.toHaveBeenCalled();
    });

    test('should handle idempotency correctly', async () => {
      // Setup - first request
      const paymentReq: PaymentInitiationReq = {
        amount: 3000,
        currency: 'INR',
        mode: 'NEFT',
        beneficiary: {
          name: 'Idempotent Beneficiary',
          account: '7777777777',
          ifsc: 'TEST0007777'
        },
        meta: {
          idempotencyKey: 'test-payment-idempotent'
        }
      };

      const expectedResult = {
        provider: 'HDFC',
        providerRef: 'HDFC999999',
        status: 'SUCCESS',
        amount: 3000,
        currency: 'INR',
        createdAt: new Date(),
        updatedAt: new Date()
      };

      mockHDFC.supports.mockReturnValue(true);
      mockHDFC.initiatePayment.mockResolvedValue(expectedResult);

      // Execute first request
      const result1 = await router.initiatePayment(paymentReq);
      expect(result1).toEqual(expectedResult);

      // Execute second request with same idempotency key
      const result2 = await router.initiatePayment(paymentReq);
      
      // Verify idempotency
      expect(result2.providerRef).toBe(result1.providerRef);
      expect(mockHDFC.initiatePayment).toHaveBeenCalledTimes(1); // Should not be called again
    });
  });

  describe('Tax Challan Operations', () => {
    test('should use BOB for tax challan when HDFC does not support', async () => {
      // Setup
      const challanReq: TaxChallanReq = {
        challanType: 'ADVANCE_TAX',
        taxType: 'INCOME_TAX',
        amount: 5000,
        assessmentYear: '2024-25',
        panNumber: 'ABCDE1234F',
        address: {
          line1: '123 Test Street',
          city: 'Test City',
          state: 'Test State',
          pincode: '123456'
        },
        meta: {
          idempotencyKey: 'test-challan-001'
        }
      };

      const expectedResult = {
        provider: 'BOB',
        challanId: 'BOB-CHALLAN-123',
        bsrCode: '1234567',
        status: 'PENDING',
        amount: 5000,
        createdAt: new Date()
      };

      mockHDFC.supports.mockReturnValue(false);
      mockHDFC.createTaxChallan.mockRejectedValue(new NotSupportedError('TAX_CHALLAN_CREATE', 'HDFC'));
      mockBOB.supports.mockReturnValue(true);
      mockBOB.createTaxChallan.mockResolvedValue(expectedResult);

      // Execute
      const result = await router.createTaxChallan(challanReq);

      // Verify
      expect(result).toEqual(expectedResult);
      expect(mockBOB.createTaxChallan).toHaveBeenCalledWith(challanReq);
    });
  });

  describe('Health Checks', () => {
    test('should check health of all providers', async () => {
      // Setup
      mockHDFC.healthCheck.mockResolvedValue(true);
      mockBOB.healthCheck.mockResolvedValue(false);

      // Execute
      const health = await router.healthCheck();

      // Verify
      expect(health).toEqual({
        HDFC: true,
        BOB: false
      });
    });
  });

  describe('Banking Service Integration', () => {
    test('should initiate payment through service', async () => {
      // Setup
      const expectedResult = {
        provider: 'HDFC',
        providerRef: 'HDFC-SERVICE-123',
        status: 'SUCCESS',
        amount: 10000,
        currency: 'INR',
        createdAt: new Date(),
        updatedAt: new Date()
      };

      mockHDFC.supports.mockReturnValue(true);
      mockHDFC.initiatePayment.mockResolvedValue(expectedResult);

      // Execute
      const result = await service.initiatePayment({
        amount: 10000,
        mode: 'RTGS',
        beneficiary: {
          name: 'Service Test Beneficiary',
          account: '8888888888',
          ifsc: 'TEST0008888'
        },
        purpose: 'Service test payment'
      });

      // Verify
      expect(result.provider).toBe('HDFC');
      expect(result.amount).toBe(10000);
      expect(result.status).toBe('SUCCESS');
    });

    test('should create virtual account through service', async () => {
      // Setup
      const expectedResult = {
        provider: 'HDFC',
        accountNumber: '9999999999',
        virtualAccountId: 'VA123456',
        status: 'ACTIVE',
        collectionsEnabled: true,
        createdAt: new Date()
      };

      mockHDFC.supports.mockReturnValue(true);
      mockHDFC.createVirtualAccount.mockResolvedValue(expectedResult);

      // Execute
      const result = await service.createVirtualAccount({
        customerName: 'Test Customer',
        customerRef: 'CUST-001',
        amount: 5000,
        description: 'Test virtual account'
      });

      // Verify
      expect(result.provider).toBe('HDFC');
      expect(result.status).toBe('ACTIVE');
    });
  });

  describe('Error Handling', () => {
    test('should not fallback on authentication errors', async () => {
      // Setup
      const paymentReq: PaymentInitiationReq = {
        amount: 1000,
        currency: 'INR',
        mode: 'NEFT',
        beneficiary: {
          name: 'Error Test',
          account: '1111111111',
          ifsc: 'TEST0001111'
        },
        meta: {
          idempotencyKey: 'test-auth-error'
        }
      };

      const authError = new Error('Authentication failed');
      (authError as any).code = 'AUTH_ERROR';

      mockHDFC.supports.mockReturnValue(true);
      mockHDFC.initiatePayment.mockRejectedValue(authError);

      // Execute & Verify
      await expect(router.initiatePayment(paymentReq)).rejects.toThrow('Authentication failed');
      expect(mockBOB.initiatePayment).not.toHaveBeenCalled();
    });

    test('should handle validation errors properly', async () => {
      // Execute & Verify - invalid idempotency key
      const invalidReq: PaymentInitiationReq = {
        amount: 1000,
        currency: 'INR',
        mode: 'NEFT',
        beneficiary: {
          name: 'Validation Test',
          account: '2222222222',
          ifsc: 'TEST0002222'
        },
        meta: {
          idempotencyKey: 'short' // Too short
        }
      };

      await expect(router.initiatePayment(invalidReq)).rejects.toThrow('must be between 10-128 characters');
    });
  });

  describe('Statistics and Monitoring', () => {
    test('should provide routing statistics', async () => {
      // Execute some operations first
      mockHDFC.supports.mockReturnValue(true);
      mockHDFC.initiatePayment.mockResolvedValue({
        provider: 'HDFC',
        providerRef: 'STATS-1',
        status: 'SUCCESS',
        createdAt: new Date(),
        updatedAt: new Date()
      });

      await router.initiatePayment({
        amount: 1000,
        currency: 'INR',
        mode: 'NEFT',
        beneficiary: { name: 'Stats Test', account: '3333333333' },
        meta: { idempotencyKey: 'stats-test-001' }
      });

      // Get stats
      const stats = await router.getRoutingStats();
      
      // Verify
      expect(stats).toHaveProperty('transactions');
      expect(stats).toHaveProperty('providers');
      expect(stats.transactions.total).toBeGreaterThan(0);
    });
  });
});

// Helper function to create test configuration
function createTestConfig() {
  return {
    hdfc: {
      baseUrl: 'https://mock-hdfc.com',
      clientId: 'test-hdfc-client',
      clientSecret: 'test-hdfc-secret',
      environment: 'SANDBOX' as const,
      accountNumber: '1234567890'
    },
    bob: {
      apiUrl: 'https://mock-bob.com',
      clientId: 'test-bob-client',
      clientSecret: 'test-bob-secret',
      webhookSecret: 'test-bob-webhook',
      accountNumber: '0987654321'
    }
  };
}
