/**
 * Global Test Teardown
 * Cleans up test environment and removes test data
 */

import { FullConfig } from '@playwright/test';
import { DatabaseHelper } from '../helpers/database.helper';

async function globalTeardown(config: FullConfig) {
  console.log('🧹 Cleaning up E2E test environment...');
  
  const dbHelper = new DatabaseHelper();
  
  try {
    // Clean up test data in reverse order (due to foreign key constraints)
    
    // Clean up transaction-related data
    await dbHelper.prisma.auditLog.deleteMany({
      where: {
        userId: {
          startsWith: 'test_'
        }
      }
    });

    await dbHelper.prisma.tallySync.deleteMany({
      where: {
        referenceId: {
          contains: 'TEST'
        }
      }
    });

    await dbHelper.prisma.incentiveClawback.deleteMany({
      where: {
        originalIncentive: {
          userId: {
            startsWith: 'test_'
          }
        }
      }
    });

    await dbHelper.prisma.payout.deleteMany({
      where: {
        userId: {
          startsWith: 'test_'
        }
      }
    });

    await dbHelper.prisma.incentive.deleteMany({
      where: {
        userId: {
          startsWith: 'test_'
        }
      }
    });

    await dbHelper.prisma.paymentTransaction.deleteMany({
      where: {
        invoice: {
          vendor: {
            id: {
              startsWith: 'test_vendor'
            }
          }
        }
      }
    });

    await dbHelper.prisma.refundTransaction.deleteMany({
      where: {
        originalPayment: {
          invoice: {
            vendor: {
              id: {
                startsWith: 'test_vendor'
              }
            }
          }
        }
      }
    });

    // Clean up invoice-related data
    await dbHelper.prisma.invoiceItem.deleteMany({
      where: {
        invoice: {
          vendor: {
            id: {
              startsWith: 'test_vendor'
            }
          }
        }
      }
    });

    await dbHelper.prisma.invoice.deleteMany({
      where: {
        vendor: {
          id: {
            startsWith: 'test_vendor'
          }
        }
      }
    });

    // Clean up GRN data
    await dbHelper.prisma.goodsReceiptItem.deleteMany({
      where: {
        goodsReceipt: {
          purchaseOrder: {
            vendor: {
              id: {
                startsWith: 'test_vendor'
              }
            }
          }
        }
      }
    });

    await dbHelper.prisma.goodsReceipt.deleteMany({
      where: {
        purchaseOrder: {
          vendor: {
            id: {
              startsWith: 'test_vendor'
            }
          }
        }
      }
    });

    // Clean up purchase order data
    await dbHelper.prisma.purchaseOrderItem.deleteMany({
      where: {
        purchaseOrder: {
          vendor: {
            id: {
              startsWith: 'test_vendor'
            }
          }
        }
      }
    });

    await dbHelper.prisma.purchaseOrder.deleteMany({
      where: {
        vendor: {
          id: {
            startsWith: 'test_vendor'
          }
        }
      }
    });

    // Clean up inventory data
    await dbHelper.prisma.inventory.deleteMany({
      where: {
        product: {
          id: {
            startsWith: 'test_product'
          }
        }
      }
    });

    // Clean up master data
    await dbHelper.prisma.product.deleteMany({
      where: {
        id: {
          startsWith: 'test_product'
        }
      }
    });

    await dbHelper.prisma.vendor.deleteMany({
      where: {
        id: {
          startsWith: 'test_vendor'
        }
      }
    });

    await dbHelper.prisma.incentiveRule.deleteMany({
      where: {
        id: {
          startsWith: 'rule_'
        }
      }
    });

    await dbHelper.prisma.user.deleteMany({
      where: {
        id: {
          startsWith: 'test_user'
        }
      }
    });

    // Clean up any remaining test data created during test runs
    const testDataPatterns = [
      'edge_user_%',
      'perf_user_%',
      'load_user_%',
      'stress_user_%',
      'recovery_user%'
    ];

    for (const pattern of testDataPatterns) {
      // Clean up users matching patterns
      await dbHelper.prisma.user.deleteMany({
        where: {
          id: {
            contains: pattern.replace('%', '')
          }
        }
      });

      // Clean up vendors matching patterns
      await dbHelper.prisma.vendor.deleteMany({
        where: {
          id: {
            contains: pattern.replace('%', '').replace('user', 'vendor')
          }
        }
      });

      // Clean up products matching patterns
      await dbHelper.prisma.product.deleteMany({
        where: {
          id: {
            contains: pattern.replace('%', '').replace('user', 'product')
          }
        }
      });
    }

    // Clean up any orphaned POs from test runs
    await dbHelper.prisma.purchaseOrder.deleteMany({
      where: {
        poNumber: {
          startsWith: 'PO-'
        },
        createdAt: {
          gte: new Date(Date.now() - 24 * 60 * 60 * 1000) // Last 24 hours
        }
      }
    });

    console.log('✅ Test data cleanup completed');

  } catch (error) {
    console.error('❌ Global teardown failed:', error);
    // Don't throw error to avoid failing the entire test suite
    console.warn('⚠️ Some test data may not have been cleaned up properly');
  } finally {
    await dbHelper.disconnect();
  }

  console.log('🏁 E2E test environment cleaned up');
}

export default globalTeardown;
