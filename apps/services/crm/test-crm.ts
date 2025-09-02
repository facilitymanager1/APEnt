// Simple test script to verify CRM service functionality
import { 
  LeadService, 
  CustomerProfileService, 
  EngagementLogService, 
  HealthScoringService 
} from './src/index';

async function testCRMServices() {
  console.log('🚀 Testing CRM Services...\n');

  // Initialize services
  const leadService = LeadService.getInstance();
  const customerService = CustomerProfileService.getInstance();
  const engagementService = EngagementLogService.getInstance();
  const healthScoringService = HealthScoringService.getInstance();

  try {
    // Test 1: Create a lead
    console.log('1. Testing Lead Creation...');
    const lead = await leadService.createLead({
      firstName: 'John',
      lastName: 'Doe',
      email: 'john.doe@example.com',
      phone: '+1234567890',
      company: 'Test Company',
      title: 'CEO',
      source: 'website' as any,
      priority: 'high' as any,
      estimatedValue: 50000,
      notes: 'High-value lead from website contact form'
    }, '192.168.1.1');
    console.log('✅ Lead created:', { id: lead.id, leadNumber: lead.leadNumber, qualificationScore: lead.qualificationScore });

    // Test 2: Create a customer
    console.log('\n2. Testing Customer Creation...');
    const customer = await customerService.createCustomer({
      firstName: 'Jane',
      lastName: 'Smith',
      email: 'jane.smith@example.com',
      phone: '+1987654321',
      company: 'Enterprise Corp',
      title: 'CTO',
      customerType: 'enterprise' as any,
      tags: ['vip', 'enterprise'],
      preferredContactMethod: 'email'
    });
    console.log('✅ Customer created:', { id: customer.id, customerNumber: customer.customerNumber, healthScore: customer.healthMetrics.healthScore });

    // Test 3: Log engagement
    console.log('\n3. Testing Engagement Logging...');
    const engagement = await engagementService.createEngagement({
      customerId: customer.id,
      type: 'email' as any,
      direction: 'outbound' as any,
      subject: 'Welcome to our platform',
      description: 'Sent welcome email with onboarding information',
      outcome: 'positive' as any,
      engagementScore: 8,
      sentiment: 'positive',
      followUpRequired: false,
      assignedTo: 'sales-rep-1'
    });
    console.log('✅ Engagement logged:', { id: engagement.id, type: engagement.type, score: engagement.engagementScore });

    // Test 4: Calculate health score
    console.log('\n4. Testing Health Score Calculation...');
    const healthMetrics = await healthScoringService.calculateHealthScore({
      customerId: customer.id,
      customerType: 'enterprise' as any,
      contractValue: 100000,
      paymentHistory: 'excellent',
      lastActivityDate: new Date(),
      engagementLevel: 8,
      supportTicketCount: 0,
      productUsage: 0.9,
      satisfactionRating: 9,
      featuresUsed: ['reporting', 'analytics', 'automation'],
      totalFeatures: 10
    });
    console.log('✅ Health score calculated:', { 
      healthScore: healthMetrics.healthScore, 
      churnRisk: healthMetrics.churnRisk,
      churnProbability: Math.round(healthMetrics.churnProbability * 100) + '%'
    });

    // Test 5: Search functionality
    console.log('\n5. Testing Search Functionality...');
    const leadSearchResults = await leadService.searchLeads({
      searchTerm: 'John'
    });
    console.log('✅ Lead search results:', { total: leadSearchResults.total });

    const customerSearchResults = await customerService.searchCustomers({
      searchTerm: 'Jane'
    });
    console.log('✅ Customer search results:', { total: customerSearchResults.total });

    // Test 6: Analytics
    console.log('\n6. Testing Analytics...');
    const engagementAnalytics = await engagementService.generateAnalytics();
    console.log('✅ Engagement analytics:', { 
      totalEngagements: engagementAnalytics.totalEngagements,
      averageScore: engagementAnalytics.averageEngagementScore
    });

    const healthAnalytics = await healthScoringService.generateAnalytics();
    console.log('✅ Health score analytics:', { 
      totalCustomers: healthAnalytics.totalCustomers,
      averageHealthScore: healthAnalytics.averageHealthScore
    });

    console.log('\n🎉 All CRM tests passed successfully!');
    console.log('\n📊 Summary:');
    console.log(`- Leads created: ${leadSearchResults.total}`);
    console.log(`- Customers created: ${customerSearchResults.total}`);
    console.log(`- Engagements logged: ${engagementAnalytics.totalEngagements}`);
    console.log(`- Health scores calculated: ${healthAnalytics.totalCustomers}`);

  } catch (error) {
    console.error('❌ Test failed:', error);
    throw error;
  }
}

// Run tests
testCRMServices()
  .then(() => {
    console.log('\n✨ CRM Service testing completed successfully!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n💥 CRM Service testing failed:', error);
    process.exit(1);
  });
