/**
 * Referral Spike Load Test
 * Simulates sudden spikes in referral registrations and processing
 * 
 * Scenarios tested:
 * 1. Normal referral flow
 * 2. Viral referral spikes (campaign launches)
 * 3. Incentive calculation under load
 * 4. Referral tracking system stress
 * 5. Commission payout processing
 * 6. Duplicate referral prevention
 */

import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter, Rate, Trend } from 'k6/metrics';
import { randomIntBetween, randomItem } from 'https://jslib.k6.io/k6-utils/1.2.0/index.js';

import { BASE_CONFIG, LOAD_STAGES, PERFORMANCE_BENCHMARKS } from '../config/base.js';
import {
  AuthUtils,
  DataGenerator,
  ResponseValidator,
  LoadTestUtils,
  MonitoringUtils,
  referralProcessingTime,
  referralsPerSecond
} from '../utils/common.js';

// Test-specific metrics
const referralRegistrationTime = new Trend('referral_registration_duration');
const incentiveCalculationTime = new Trend('incentive_calculation_duration');
const referralTrackingTime = new Trend('referral_tracking_duration');
const payoutProcessingTime = new Trend('payout_processing_duration');
const referralConversionTime = new Trend('referral_conversion_duration');
const duplicateReferralBlocked = new Counter('duplicate_referrals_blocked');
const referralErrors = new Counter('referral_processing_errors');
const successfulReferrals = new Rate('successful_referrals');
const conversionRate = new Rate('referral_conversion_rate');

// Test configuration
export let options = {
  stages: LOAD_STAGES.referralSpike, // Custom referral spike pattern
  thresholds: {
    ...BASE_CONFIG.thresholds,
    
    // Referral-specific thresholds
    'referral_registration_duration': [`p(90)<${PERFORMANCE_BENCHMARKS.referral.registration}`],
    'incentive_calculation_duration': [`p(95)<${PERFORMANCE_BENCHMARKS.referral.calculation}`],
    'referral_tracking_duration': [`p(90)<${PERFORMANCE_BENCHMARKS.referral.tracking}`],
    
    // Business metrics thresholds
    'successful_referrals': ['rate>0.95'], // 95% successful referral rate
    'referral_conversion_rate': ['rate>0.15'], // 15% conversion rate (realistic)
    'duplicate_referrals_blocked': ['count>0'], // System should block duplicates
    'referral_processing_errors': ['count<50'], // Less than 50 errors total
    'referrals_per_second': ['rate>2'] // At least 2 referrals per second during peak
  }
};

export function setup() {
  MonitoringUtils.logTestStart('Referral Spike Load Test');
  
  // Verify referral system is ready
  const healthCheck = http.get(`${BASE_CONFIG.apiUrl}/referrals/health`);
  check(healthCheck, {
    'referral system is healthy': (r) => r.status === 200
  });
  
  // Setup test referral campaigns
  const campaignData = {
    name: 'Load Test Campaign',
    incentiveRate: 0.05, // 5%
    maxPayouts: 10000,
    startDate: new Date().toISOString(),
    endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
  };
  
  const campaignResponse = http.post(
    `${BASE_CONFIG.apiUrl}/referrals/campaigns`,
    JSON.stringify(campaignData),
    { headers: AuthUtils.getAdminHeaders() }
  );
  
  const campaignId = campaignResponse.status === 201 ? 
    JSON.parse(campaignResponse.body).campaignId : 'default-campaign';
  
  return {
    authHeaders: AuthUtils.getUserHeaders(),
    adminHeaders: AuthUtils.getAdminHeaders(),
    campaignId: campaignId,
    testStartTime: Date.now(),
    existingReferrals: [] // Track referrals for follow-up actions
  };
}

export default function(data) {
  const userId = __VU;
  const iteration = __ITER;
  
  // Simulate different referral scenarios based on probability
  const actionProbability = Math.random();
  
  if (actionProbability < 0.4) {
    // 40% - New referral registration
    registerNewReferral(data);
  } else if (actionProbability < 0.6) {
    // 20% - Track referral click/visit
    trackReferralActivity(data);
  } else if (actionProbability < 0.75) {
    // 15% - Convert referral to order
    convertReferralToOrder(data);
  } else if (actionProbability < 0.9) {
    // 15% - Check referral status
    checkReferralStatus(data);
  } else {
    // 10% - Process payout
    processReferralPayout(data);
  }
  
  LoadTestUtils.simulateUserBehavior();
}

/**
 * Register a new referral
 */
function registerNewReferral(data) {
  const referralData = DataGenerator.generateReferral();
  referralData.campaignId = data.campaignId;
  
  const startTime = Date.now();
  const response = http.post(
    `${BASE_CONFIG.apiUrl}/referrals`,
    JSON.stringify(referralData),
    { headers: data.authHeaders }
  );
  const endTime = Date.now();
  
  const duration = endTime - startTime;
  referralRegistrationTime.add(duration);
  referralProcessingTime.add(duration);
  referralsPerSecond.add(1);
  
  const isValid = ResponseValidator.validateReferralResponse(response);
  
  if (isValid) {
    successfulReferrals.add(1);
    
    const referralResponse = JSON.parse(response.body);
    data.existingReferrals.push({
      id: referralResponse.referralId,
      trackingCode: referralResponse.trackingCode
    });
    
    // Simulate immediate tracking code usage (20% chance)
    if (Math.random() < 0.2) {
      sleep(randomIntBetween(1, 5));
      simulateReferralClick(referralResponse.trackingCode, data);
    }
    
  } else {
    referralErrors.add(1);
    
    // Check if it's a duplicate referral error
    if (response.status === 409) {
      duplicateReferralBlocked.add(1);
    }
    
    LoadTestUtils.handleError(response, 'referral registration');
  }
}

/**
 * Track referral activity (clicks, visits)
 */
function trackReferralActivity(data) {
  // Use existing referral or generate random tracking code
  let trackingCode;
  if (data.existingReferrals.length > 0 && Math.random() < 0.7) {
    trackingCode = randomItem(data.existingReferrals).trackingCode;
  } else {
    trackingCode = `TRACK-${randomIntBetween(100000, 999999)}`;
  }
  
  const trackingData = {
    trackingCode: trackingCode,
    eventType: randomItem(['click', 'visit', 'view', 'interaction']),
    source: randomItem(['email', 'social', 'direct', 'search']),
    userAgent: 'k6-load-test',
    ipAddress: '127.0.0.1',
    timestamp: new Date().toISOString(),
    metadata: {
      page: randomItem(['homepage', 'product', 'signup', 'checkout']),
      sessionId: `session-${randomIntBetween(100000, 999999)}`
    }
  };
  
  const startTime = Date.now();
  const response = http.post(
    `${BASE_CONFIG.apiUrl}/referrals/track`,
    JSON.stringify(trackingData),
    { headers: data.authHeaders }
  );
  const endTime = Date.now();
  
  const duration = endTime - startTime;
  referralTrackingTime.add(duration);
  
  ResponseValidator.validateResponse(response, 200, {
    'tracking recorded': (r) => JSON.parse(r.body).tracked === true,
    'has event ID': (r) => JSON.parse(r.body).eventId !== undefined
  });
}

/**
 * Convert referral to actual order (simulate successful conversion)
 */
function convertReferralToOrder(data) {
  let referralId;
  if (data.existingReferrals.length > 0) {
    referralId = randomItem(data.existingReferrals).id;
  } else {
    referralId = randomIntBetween(1, 10000);
  }
  
  const orderData = DataGenerator.generatePurchaseOrder();
  const conversionData = {
    referralId: referralId,
    orderData: orderData,
    conversionType: 'purchase',
    conversionValue: orderData.totalAmount
  };
  
  const startTime = Date.now();
  const response = http.post(
    `${BASE_CONFIG.apiUrl}/referrals/${referralId}/convert`,
    JSON.stringify(conversionData),
    { headers: data.authHeaders }
  );
  const endTime = Date.now();
  
  const duration = endTime - startTime;
  referralConversionTime.add(duration);
  
  const isValid = ResponseValidator.validateResponse(response, 200, {
    'conversion recorded': (r) => JSON.parse(r.body).converted === true,
    'has incentive amount': (r) => JSON.parse(r.body).incentiveAmount !== undefined
  });
  
  if (isValid) {
    conversionRate.add(1);
    
    // Trigger incentive calculation
    const conversionResponse = JSON.parse(response.body);
    if (conversionResponse.incentiveAmount > 0) {
      sleep(randomIntBetween(1, 3));
      calculateReferralIncentive(referralId, conversionResponse.incentiveAmount, data);
    }
  }
}

/**
 * Check referral status and analytics
 */
function checkReferralStatus(data) {
  let referralId;
  if (data.existingReferrals.length > 0) {
    referralId = randomItem(data.existingReferrals).id;
  } else {
    referralId = randomIntBetween(1, 10000);
  }
  
  const response = http.get(
    `${BASE_CONFIG.apiUrl}/referrals/${referralId}/status`,
    { headers: data.authHeaders }
  );
  
  ResponseValidator.validateResponse(response, 200, {
    'has referral details': (r) => JSON.parse(r.body).referralId !== undefined,
    'has performance metrics': (r) => JSON.parse(r.body).metrics !== undefined,
    'has payout status': (r) => JSON.parse(r.body).payoutStatus !== undefined
  });
  
  // Also check referral analytics (30% chance)
  if (Math.random() < 0.3) {
    checkReferralAnalytics(referralId, data);
  }
}

/**
 * Calculate referral incentive
 */
function calculateReferralIncentive(referralId, conversionAmount, data) {
  const calculationData = {
    referralId: referralId,
    conversionAmount: conversionAmount,
    incentiveRate: randomItem(BASE_CONFIG.testData.referrals.incentiveRates),
    calculationType: 'percentage'
  };
  
  const startTime = Date.now();
  const response = http.post(
    `${BASE_CONFIG.apiUrl}/referrals/${referralId}/calculate-incentive`,
    JSON.stringify(calculationData),
    { headers: data.authHeaders }
  );
  const endTime = Date.now();
  
  const duration = endTime - startTime;
  incentiveCalculationTime.add(duration);
  
  ResponseValidator.validateResponse(response, 200, {
    'incentive calculated': (r) => JSON.parse(r.body).incentiveAmount !== undefined,
    'has calculation breakdown': (r) => JSON.parse(r.body).breakdown !== undefined
  });
}

/**
 * Process referral payout
 */
function processReferralPayout(data) {
  const referralId = data.existingReferrals.length > 0 ? 
    randomItem(data.existingReferrals).id : 
    randomIntBetween(1, 10000);
  
  const payoutData = {
    referralId: referralId,
    payoutMethod: randomItem(['bank_transfer', 'digital_wallet', 'credit']),
    bankDetails: {
      accountNumber: `ACC${randomIntBetween(100000, 999999)}`,
      ifscCode: 'BARB0TEST01',
      accountHolder: 'Test Referrer'
    }
  };
  
  const startTime = Date.now();
  const response = http.post(
    `${BASE_CONFIG.apiUrl}/referrals/${referralId}/payout`,
    JSON.stringify(payoutData),
    { headers: data.adminHeaders }
  );
  const endTime = Date.now();
  
  const duration = endTime - startTime;
  payoutProcessingTime.add(duration);
  
  ResponseValidator.validateResponse(response, 200, {
    'payout initiated': (r) => JSON.parse(r.body).payoutStatus === 'initiated',
    'has transaction ID': (r) => JSON.parse(r.body).transactionId !== undefined
  });
}

/**
 * Simulate referral click from tracking code
 */
function simulateReferralClick(trackingCode, data) {
  const clickData = {
    trackingCode: trackingCode,
    eventType: 'click',
    timestamp: new Date().toISOString()
  };
  
  const response = http.post(
    `${BASE_CONFIG.apiUrl}/referrals/track`,
    JSON.stringify(clickData),
    { headers: data.authHeaders }
  );
  
  ResponseValidator.validateResponse(response, 200);
}

/**
 * Check referral analytics and performance
 */
function checkReferralAnalytics(referralId, data) {
  const analyticsResponse = http.get(
    `${BASE_CONFIG.apiUrl}/referrals/${referralId}/analytics`,
    { headers: data.authHeaders }
  );
  
  ResponseValidator.validateResponse(analyticsResponse, 200, {
    'has click data': (r) => JSON.parse(r.body).clicks !== undefined,
    'has conversion data': (r) => JSON.parse(r.body).conversions !== undefined,
    'has revenue data': (r) => JSON.parse(r.body).revenue !== undefined
  });
}

/**
 * Stress test: Process multiple referrals simultaneously
 */
export function stressTest(data) {
  const batchSize = randomIntBetween(10, 25);
  console.log(`Processing batch of ${batchSize} referrals simultaneously`);
  
  for (let i = 0; i < batchSize; i++) {
    const referralData = DataGenerator.generateReferral();
    referralData.campaignId = data.campaignId;
    
    const response = http.post(
      `${BASE_CONFIG.apiUrl}/referrals`,
      JSON.stringify(referralData),
      { headers: data.authHeaders }
    );
    
    const isValid = ResponseValidator.validateReferralResponse(response);
    successfulReferrals.add(isValid ? 1 : 0);
    
    if (!isValid) {
      referralErrors.add(1);
    }
    
    sleep(0.05); // Very small delay between batch requests
  }
  
  referralsPerSecond.add(batchSize);
}

/**
 * Simulate viral referral spread
 */
export function viralSpreadTest(data) {
  // Simulate viral coefficient (each referrer generates 2-5 new referrals)
  const viralCoefficient = randomIntBetween(2, 5);
  
  console.log(`Simulating viral spread with coefficient ${viralCoefficient}`);
  
  for (let i = 0; i < viralCoefficient; i++) {
    const referralData = DataGenerator.generateReferral();
    referralData.source = 'viral_spread';
    referralData.campaignId = data.campaignId;
    
    const response = http.post(
      `${BASE_CONFIG.apiUrl}/referrals`,
      JSON.stringify(referralData),
      { headers: data.authHeaders }
    );
    
    ResponseValidator.validateReferralResponse(response);
    
    // Immediate activity simulation
    if (Math.random() < 0.4) {
      const trackingResponse = JSON.parse(response.body);
      simulateReferralClick(trackingResponse.trackingCode, data);
    }
    
    sleep(randomIntBetween(0.1, 0.5));
  }
}

export function teardown(data) {
  MonitoringUtils.logTestEnd('Referral Spike Load Test');
  
  const testDuration = (Date.now() - data.testStartTime) / 1000;
  console.log(`Test completed in ${testDuration} seconds`);
  
  // Cleanup test campaign
  if (data.campaignId && data.campaignId !== 'default-campaign') {
    http.delete(
      `${BASE_CONFIG.apiUrl}/referrals/campaigns/${data.campaignId}`,
      null,
      { headers: data.adminHeaders }
    );
  }
  
  // Log final metrics
  console.log('Referral Processing Performance Summary:');
  console.log(`- Average referral registration time: ${referralRegistrationTime.avg}ms`);
  console.log(`- Average incentive calculation time: ${incentiveCalculationTime.avg}ms`);
  console.log(`- Average payout processing time: ${payoutProcessingTime.avg}ms`);
  console.log(`- Total referral errors: ${referralErrors.count}`);
  console.log(`- Duplicate referrals blocked: ${duplicateReferralBlocked.count}`);
  console.log(`- Successful referrals rate: ${successfulReferrals.rate}`);
  console.log(`- Conversion rate: ${conversionRate.rate}`);
}

// Alternative scenarios
export const viralCampaignOptions = {
  stages: [
    { duration: '1m', target: 50 },   // Campaign launch
    { duration: '30s', target: 500 }, // Viral explosion
    { duration: '2m', target: 500 },  // Sustained viral activity
    { duration: '1m', target: 100 },  // Gradual decline
    { duration: '30s', target: 0 }    // End
  ],
  thresholds: {
    ...options.thresholds,
    'referrals_per_second': ['rate>20'], // Much higher during viral campaigns
    'successful_referrals': ['rate>0.85'] // Slightly lower due to high volume
  }
};
