const https = require('https');
const http = require('http');

// Test compliance scenarios
async function testCompliance() {
  console.log('🔍 Testing Compliance Enforcement System...\n');
  
  const baseUrl = 'http://localhost:3002';
  
  try {
    // Test 1: Health Check
    console.log('1️⃣ Testing Health Check...');
    const healthResponse = await makeRequest('GET', `${baseUrl}/health`);
    console.log('✅ Health Check:', healthResponse.status || 'OK');
    console.log();
    
    // Test 2: Pre-disbursement Checklist
    console.log('2️⃣ Testing Pre-disbursement Checklist...');
    const checklistData = {
      transactionId: 'TXN-001',
      employeeId: 'EMP123',
      amount: 150000, // ₹1,50,000
      incentiveType: 'PERFORMANCE_BONUS',
      currency: 'INR'
    };
    
    const checklistResponse = await makeRequest('POST', `${baseUrl}/api/compliance/checklist/execute`, checklistData);
    console.log('✅ Checklist Result:', checklistResponse.status || 'Processing complete');
    console.log();
    
    // Test 3: Compliance Rule Violation (Amount Cap)
    console.log('3️⃣ Testing Amount Cap Violation...');
    const violationData = {
      scenario: 'cap_violation',
      amount: 750000, // ₹7,50,000
      threshold: 500000, // ₹5,00,000
      currency: 'INR'
    };
    
    const violationResponse = await makeRequest('POST', `${baseUrl}/api/compliance/demo/scenario`, violationData);
    console.log('🚨 Cap Violation Alert:', violationResponse.blocked ? 'BLOCKED' : 'Processed');
    console.log();
    
    // Test 4: Dual Approval Threshold
    console.log('4️⃣ Testing Dual Approval Requirement...');
    const approvalData = {
      scenario: 'dual_approval_required',
      amount: 450000, // ₹4,50,000
      threshold: 250000, // ₹2,50,000
      currency: 'INR'
    };
    
    const approvalResponse = await makeRequest('POST', `${baseUrl}/api/compliance/demo/scenario`, approvalData);
    console.log('⚠️ Dual Approval Required:', approvalResponse.requiresDualApproval ? 'YES' : 'NO');
    console.log();
    
    console.log('🎯 Compliance System Test Complete!');
    
  } catch (error) {
    console.error('❌ Test Error:', error.message);
  }
}

function makeRequest(method, url, data = null) {
  return new Promise((resolve, reject) => {
    const parsedUrl = new URL(url);
    const options = {
      hostname: parsedUrl.hostname,
      port: parsedUrl.port,
      path: parsedUrl.pathname + parsedUrl.search,
      method: method,
      headers: {
        'Content-Type': 'application/json'
      }
    };
    
    if (data) {
      const jsonData = JSON.stringify(data);
      options.headers['Content-Length'] = Buffer.byteLength(jsonData);
    }
    
    const req = http.request(options, (res) => {
      let responseData = '';
      
      res.on('data', (chunk) => {
        responseData += chunk;
      });
      
      res.on('end', () => {
        try {
          const parsed = JSON.parse(responseData);
          resolve(parsed);
        } catch (e) {
          resolve({ status: res.statusCode, data: responseData });
        }
      });
    });
    
    req.on('error', (error) => {
      reject(error);
    });
    
    if (data) {
      req.write(JSON.stringify(data));
    }
    
    req.end();
  });
}

testCompliance();
