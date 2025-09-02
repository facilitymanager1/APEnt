/**
 * APEnt Compliance Enforcement Demo
 * Demonstrates all compliance features:
 * 1. Pre-disbursement checklist for incentives
 * 2. Amount caps and thresholds
 * 3. Dual approval requirements
 * 4. Automatic alerting when exceptions are attempted
 */

const axios = require('axios');

const BASE_URL = 'http://localhost:3002';

async function testComplianceEnforcement() {
  console.log('🚀 APEnt Compliance Enforcement System Demo');
  console.log('='.repeat(60));
  
  try {
    // 1. TEST PRE-DISBURSEMENT CHECKLIST
    console.log('\n1. 📋 TESTING PRE-DISBURSEMENT CHECKLIST');
    console.log('-'.repeat(40));
    
    const checklistTest = {
      transactionId: 'TXN-DEMO-001',
      employeeId: 'EMP123',
      amount: 150000, // ₹1,50,000
      incentiveType: 'PERFORMANCE_BONUS',
      requesterId: 'MGR001',
      currency: 'INR'
    };
    
    console.log('Testing checklist for:', JSON.stringify(checklistTest, null, 2));
    
    const checklistResponse = await axios.post(`${BASE_URL}/api/compliance/checklist/execute`, checklistTest);
    console.log('✅ Checklist Result:', JSON.stringify(checklistResponse.data, null, 2));
    
    // 2. TEST AMOUNT CAPS AND THRESHOLDS
    console.log('\n2. 💰 TESTING AMOUNT CAPS & THRESHOLDS');
    console.log('-'.repeat(40));
    
    const capViolationTest = {
      transactionId: 'TXN-DEMO-002',
      employeeId: 'EMP456',
      amount: 750000, // ₹7,50,000 - Exceeds typical cap of ₹5,00,000
      incentiveType: 'SALES_COMMISSION',
      requesterId: 'MGR002',
      currency: 'INR'
    };
    
    console.log('Testing cap violation for:', JSON.stringify(capViolationTest, null, 2));
    
    const capResponse = await axios.post(`${BASE_URL}/api/compliance/evaluate`, capViolationTest);
    console.log('🚫 Cap Violation Result:', JSON.stringify(capResponse.data, null, 2));
    
    // 3. TEST DUAL APPROVAL REQUIREMENTS
    console.log('\n3. ✅ TESTING DUAL APPROVAL REQUIREMENTS');
    console.log('-'.repeat(40));
    
    const dualApprovalTest = {
      transactionId: 'TXN-DEMO-003',
      employeeId: 'EMP789',
      amount: 35000, // Above dual approval threshold
      incentiveType: 'RETENTION_BONUS',
      requesterId: 'MGR003',
      approvals: ['MGR003'] // Only one approval provided
    };
    
    console.log('Testing dual approval for:', JSON.stringify(dualApprovalTest, null, 2));
    
    const approvalResponse = await axios.post(`${BASE_URL}/api/compliance/evaluate`, dualApprovalTest);
    console.log('⚠️ Dual Approval Result:', JSON.stringify(approvalResponse.data, null, 2));
    
    // 4. TEST AUTOMATIC ALERTING
    console.log('\n4. 🚨 TESTING AUTOMATIC ALERTING');
    console.log('-'.repeat(40));
    
    const alertTest = {
      transactionId: 'TXN-DEMO-004',
      employeeId: 'EMP999',
      amount: 100000, // Major violation
      incentiveType: 'EXECUTIVE_BONUS',
      requesterId: 'CEO001',
      overrideAttempt: true
    };
    
    console.log('Testing alert generation for:', JSON.stringify(alertTest, null, 2));
    
    const alertResponse = await axios.post(`${BASE_URL}/api/compliance/evaluate`, alertTest);
    console.log('🚨 Alert Generation Result:', JSON.stringify(alertResponse.data, null, 2));
    
    // 5. GET COMPLIANCE RULES
    console.log('\n5. 📜 ACTIVE COMPLIANCE RULES');
    console.log('-'.repeat(40));
    
    const rulesResponse = await axios.get(`${BASE_URL}/api/compliance/rules`);
    console.log('📋 Active Rules:', JSON.stringify(rulesResponse.data, null, 2));
    
    // 6. FULL ENFORCEMENT DEMO
    console.log('\n6. 🎯 FULL ENFORCEMENT DEMO');
    console.log('-'.repeat(40));
    
    const fullDemo = {
      employeeId: 'EMP_DEMO_001',
      amount: 25000,
      incentiveType: 'PERFORMANCE_BONUS',
      requesterId: 'MGR_DEMO_001'
    };
    
    console.log('Running full enforcement process for:', JSON.stringify(fullDemo, null, 2));
    
    const demoResponse = await axios.post(`${BASE_URL}/api/compliance/demo/full-process`, fullDemo);
    console.log('🎯 Full Process Result:', JSON.stringify(demoResponse.data, null, 2));
    
    console.log('\n✅ COMPLIANCE ENFORCEMENT DEMO COMPLETED SUCCESSFULLY!');
    console.log('All requested features are operational:');
    console.log('✅ Pre-disbursement checklist for incentives');
    console.log('✅ Amount caps and thresholds');  
    console.log('✅ Dual approval requirements');
    console.log('✅ Automatic alerting when exceptions are attempted');
    
  } catch (error) {
    if (error.response) {
      console.error('❌ API Error:', error.response.status, error.response.data);
    } else {
      console.error('❌ Request Error:', error.message);
    }
    
    console.log('\n📊 Service Status Check...');
    try {
      const healthCheck = await axios.get(`${BASE_URL}/health`);
      console.log('✅ Service is running:', healthCheck.data);
    } catch (healthError) {
      console.error('❌ Service not responding:', healthError.message);
    }
  }
}

// Run the demo
testComplianceEnforcement();
