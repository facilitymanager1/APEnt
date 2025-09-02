/**
 * Global Test Setup
 * Initializes test environment and creates test data
 */

import { chromium, FullConfig } from '@playwright/test';
import { DatabaseHelper } from '../helpers/database.helper';

async function globalSetup(config: FullConfig) {
  console.log('🔧 Setting up E2E test environment...');
  
  const dbHelper = new DatabaseHelper();
  
  try {
    // Create test users
    const testUsers = [
      {
        id: 'test_user_admin',
        email: 'admin@apent.com',
        name: 'Test Admin',
        role: 'ADMIN',
        status: 'ACTIVE'
      },
      {
        id: 'test_user_manager',
        email: 'manager@apent.com',
        name: 'Test Manager',
        role: 'PROCUREMENT_MANAGER',
        status: 'ACTIVE'
      },
      {
        id: 'test_user_exec',
        email: 'exec@apent.com',
        name: 'Test Executive',
        role: 'PROCUREMENT_EXECUTIVE',
        status: 'ACTIVE'
      }
    ];

    for (const user of testUsers) {
      await dbHelper.prisma.user.upsert({
        where: { email: user.email },
        update: user,
        create: user
      });
    }

    // Create test vendors
    const testVendors = [
      {
        id: 'test_vendor_1',
        name: 'Test Vendor One Ltd',
        email: 'vendor1@testvendor.com',
        phone: '+91-9876543210',
        address: 'Test Vendor Address 1, Mumbai',
        gstin: '27AAAAA0000A1Z5',
        panNumber: 'AAAAA0000A',
        status: 'ACTIVE',
        paymentTerms: 'NET_30'
      },
      {
        id: 'test_vendor_2',
        name: 'Test Vendor Two Pvt Ltd',
        email: 'vendor2@testvendor.com',
        phone: '+91-9876543211',
        address: 'Test Vendor Address 2, Delhi',
        gstin: '07BBBBB1111B2Z6',
        panNumber: 'BBBBB1111B',
        status: 'ACTIVE',
        paymentTerms: 'NET_15'
      }
    ];

    for (const vendor of testVendors) {
      await dbHelper.prisma.vendor.upsert({
        where: { email: vendor.email },
        update: vendor,
        create: vendor
      });
    }

    // Create test products
    const testProducts = [
      {
        id: 'test_product_1',
        name: 'Test Product Alpha',
        description: 'High-quality test product for E2E testing',
        category: 'ELECTRONICS',
        unitPrice: 1500,
        unit: 'PCS',
        hsn: '8517',
        taxRate: 18,
        status: 'ACTIVE'
      },
      {
        id: 'test_product_2',
        name: 'Test Product Beta',
        description: 'Premium test product for complex scenarios',
        category: 'MACHINERY',
        unitPrice: 5000,
        unit: 'SET',
        hsn: '8479',
        taxRate: 18,
        status: 'ACTIVE'
      },
      {
        id: 'test_product_3',
        name: 'Test Product Gamma',
        description: 'Bulk test product for volume testing',
        category: 'RAW_MATERIALS',
        unitPrice: 250,
        unit: 'KG',
        hsn: '3902',
        taxRate: 12,
        status: 'ACTIVE'
      }
    ];

    for (const product of testProducts) {
      await dbHelper.prisma.product.upsert({
        where: { id: product.id },
        update: product,
        create: product
      });
    }

    // Create test incentive rules
    const incentiveRules = [
      {
        id: 'rule_procurement_commission',
        name: 'Procurement Commission',
        type: 'PROCUREMENT_COMMISSION',
        rate: 0.02, // 2%
        minAmount: 1000,
        maxAmount: 100000,
        status: 'ACTIVE'
      },
      {
        id: 'rule_volume_bonus',
        name: 'Volume Bonus',
        type: 'VOLUME_BONUS',
        rate: 0.005, // 0.5%
        minAmount: 50000,
        maxAmount: 50000,
        status: 'ACTIVE'
      }
    ];

    for (const rule of incentiveRules) {
      await dbHelper.prisma.incentiveRule.upsert({
        where: { id: rule.id },
        update: rule,
        create: rule
      });
    }

    // Initialize inventory for test products
    const initialInventory = [
      {
        productId: 'test_product_1',
        quantity: 1000,
        reservedQuantity: 0,
        minStockLevel: 100,
        maxStockLevel: 2000
      },
      {
        productId: 'test_product_2',
        quantity: 500,
        reservedQuantity: 0,
        minStockLevel: 50,
        maxStockLevel: 1000
      },
      {
        productId: 'test_product_3',
        quantity: 10000,
        reservedQuantity: 0,
        minStockLevel: 1000,
        maxStockLevel: 20000
      }
    ];

    for (const inventory of initialInventory) {
      await dbHelper.prisma.inventory.upsert({
        where: { productId: inventory.productId },
        update: inventory,
        create: inventory
      });
    }

    console.log('✅ Test data setup completed');

    // Warm up the application
    const browser = await chromium.launch();
    const page = await browser.newPage();
    
    try {
      console.log('🌡️ Warming up application...');
      await page.goto(process.env.BASE_URL || 'http://localhost:3000');
      await page.waitForLoadState('networkidle');
      console.log('✅ Application warmed up');
    } catch (error) {
      console.warn('⚠️ Application warmup failed:', error.message);
    } finally {
      await browser.close();
    }

  } catch (error) {
    console.error('❌ Global setup failed:', error);
    throw error;
  } finally {
    await dbHelper.disconnect();
  }

  console.log('🚀 E2E test environment ready');
}

export default globalSetup;
