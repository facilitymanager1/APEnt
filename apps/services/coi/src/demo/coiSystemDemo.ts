import axios from 'axios';
import { 
  DeclarationType, 
  FinancialInterestType, 
  RelationshipType, 
  EntityType,
  ApprovalAction,
  ResolutionType
} from '../types/coi';

const API_BASE_URL = 'http://localhost:3002/api/coi';

/**
 * Comprehensive COI System Demonstration
 * This script demonstrates all major features of the COI management system
 */
class COISystemDemo {
  private apiClient;

  constructor(baseUrl: string = API_BASE_URL) {
    this.apiClient = axios.create({
      baseURL: baseUrl,
      headers: {
        'Content-Type': 'application/json',
        'X-User-Role': 'admin'
      }
    });
  }

  /**
   * Run complete demonstration
   */
  async runCompleteDemo(): Promise<void> {
    console.log('\n🚀 Starting COI Management System Demonstration\n');

    try {
      // 1. Health Check
      await this.checkSystemHealth();

      // 2. User Setup and Monitoring
      await this.demonstrateUserSetup();

      // 3. Declaration Submission
      const declarationResults = await this.demonstrateDeclarationSubmission();

      // 4. Approval Workflows
      await this.demonstrateApprovalWorkflows(declarationResults);

      // 5. Conflict Detection
      await this.demonstrateConflictDetection();

      // 6. Transaction Analysis
      await this.demonstrateTransactionAnalysis();

      // 7. Automated Blocking
      await this.demonstrateAutomatedBlocking();

      // 8. Dashboard and Analytics
      await this.demonstrateDashboardAndAnalytics();

      console.log('\n✅ COI System Demonstration completed successfully!');
      console.log('📊 The system has demonstrated:');
      console.log('   - Declaration management with risk assessment');
      console.log('   - Multi-step approval workflows');
      console.log('   - Real-time conflict detection');
      console.log('   - Automated blocking based on undisclosed conflicts');
      console.log('   - Comprehensive compliance dashboard');

    } catch (error) {
      console.error('\n❌ Demo failed:', error);
      throw error;
    }
  }

  /**
   * 1. System Health Check
   */
  async checkSystemHealth(): Promise<void> {
    console.log('1️⃣ Checking System Health...');
    
    const health = await this.apiClient.get('/health');
    console.log('✅ System Status:', health.data.status);
    console.log('📅 Timestamp:', health.data.timestamp);
    
    const docs = await this.apiClient.get('/docs');
    console.log('📚 Available Endpoints:', Object.keys(docs.data.endpoints).length);
    console.log('🎯 System Features:', docs.data.features.length);
  }

  /**
   * 2. User Setup and Monitoring Initialization
   */
  async demonstrateUserSetup(): Promise<void> {
    console.log('\n2️⃣ Setting Up Users and Monitoring...');

    const testUsers = [
      'user-001-procurement-manager',
      'user-002-finance-director', 
      'user-003-vendor-relations',
      'user-004-compliance-officer'
    ];

    for (const userId of testUsers) {
      await this.apiClient.post(`/monitoring/${userId}/initialize`);
      console.log(`✅ Initialized monitoring for: ${userId}`);
    }

    console.log(`📊 Monitoring active for ${testUsers.length} users`);
  }

  /**
   * 3. Declaration Submission with Various Scenarios
   */
  async demonstrateDeclarationSubmission(): Promise<any[]> {
    console.log('\n3️⃣ Demonstrating Declaration Submissions...');

    const declarations = [
      // High-risk financial interest
      {
        userId: 'user-001-procurement-manager',
        userRole: 'procurement_manager',
        declaration: {
          declarationType: DeclarationType.FINANCIAL_INTEREST,
          entityName: 'Global Supplies Corp',
          entityType: EntityType.VENDOR,
          description: 'I own 15% equity stake in Global Supplies Corp, a potential vendor',
          financialInterest: {
            type: FinancialInterestType.EQUITY,
            amount: 250000,
            percentage: 15,
            description: 'Direct ownership through investment'
          },
          estimatedValue: 250000,
          potentialImpact: 'Direct influence on vendor selection decisions',
          mitigationMeasures: 'Will recuse from all procurement decisions involving this entity'
        }
      },

      // Relationship conflict
      {
        userId: 'user-002-finance-director',
        userRole: 'finance_director', 
        declaration: {
          declarationType: DeclarationType.FAMILY_RELATIONSHIP,
          entityName: 'Strategic Banking Solutions',
          entityType: EntityType.FINANCIAL_INSTITUTION,
          description: 'My spouse is Senior VP at our primary banking partner',
          relationship: {
            type: RelationshipType.FAMILY_MEMBER,
            personName: 'Sarah Johnson',
            position: 'Senior Vice President',
            relationshipDetails: 'Spouse works in commercial banking division'
          },
          potentialImpact: 'Could influence banking relationship and credit decisions',
          mitigationMeasures: 'Full disclosure to board, independent oversight of banking decisions'
        }
      },

      // Board position
      {
        userId: 'user-003-vendor-relations',
        userRole: 'vendor_manager',
        declaration: {
          declarationType: DeclarationType.BOARD_MEMBERSHIP,
          entityName: 'Industry Standards Committee',
          entityType: EntityType.NON_PROFIT,
          description: 'Board member of industry standards committee that sets procurement guidelines',
          boardPosition: {
            position: 'Board Member',
            organization: 'Industry Standards Committee',
            responsibilities: 'Setting procurement standards and vendor certification requirements',
            compensation: 5000
          },
          potentialImpact: 'Insider knowledge of upcoming standards changes',
          mitigationMeasures: 'Early disclosure of standards changes to compliance team'
        }
      }
    ];

    const results = [];

    for (let i = 0; i < declarations.length; i++) {
      const decl = declarations[i];
      console.log(`\n📝 Submitting Declaration ${i + 1}/${declarations.length}:`);
      console.log(`   User: ${decl.userId}`);
      console.log(`   Type: ${decl.declaration.declarationType}`);
      console.log(`   Entity: ${decl.declaration.entityName}`);

      // Create declaration
      const createResponse = await this.apiClient.post('/declarations', decl);
      const declaration = createResponse.data.data;
      console.log(`   ✅ Created: ${declaration.id}`);
      console.log(`   📊 Risk Level: ${declaration.riskLevel}`);
      console.log(`   🔄 Status: ${declaration.status}`);

      // Submit for approval
      const submitResponse = await this.apiClient.post(
        `/declarations/${declaration.id}/submit`,
        { userId: decl.userId }
      );
      
      console.log(`   🚀 Submitted for approval`);
      if (submitResponse.data.data.workflow) {
        console.log(`   📋 Workflow: ${submitResponse.data.data.workflow.type}`);
      }

      results.push({
        declaration: submitResponse.data.data.declaration,
        workflow: submitResponse.data.data.workflow,
        originalData: decl
      });

      // Add delay to simulate real-world timing
      await this.delay(500);
    }

    console.log(`\n✅ Successfully submitted ${results.length} declarations`);
    return results;
  }

  /**
   * 4. Approval Workflow Demonstration
   */
  async demonstrateApprovalWorkflows(declarationResults: any[]): Promise<void> {
    console.log('\n4️⃣ Demonstrating Approval Workflows...');

    for (let i = 0; i < declarationResults.length; i++) {
      const result = declarationResults[i];
      const workflow = result.workflow;
      
      if (!workflow) continue;

      console.log(`\n📋 Processing Workflow ${i + 1}:`);
      console.log(`   Workflow ID: ${workflow.id}`);
      console.log(`   Type: ${workflow.type}`);
      console.log(`   Status: ${workflow.status}`);

      // Get current step
      const currentStep = workflow.steps.find((s: any) => s.status === 'PENDING');
      if (currentStep) {
        console.log(`   Current Step: ${currentStep.stepType} (Assigned to: ${currentStep.assignedTo})`);

        // Simulate approval process
        const action = i === 0 ? ApprovalAction.APPROVE : 
                      i === 1 ? ApprovalAction.REQUEST_INFORMATION :
                      ApprovalAction.APPROVE;

        const comments = i === 0 ? 'Approved with adequate mitigation measures' :
                        i === 1 ? 'Please provide additional documentation on disclosure timeline' :
                        'Board position creates minimal conflict, approved';

        const processResponse = await this.apiClient.post(
          `/approvals/${workflow.id}/process`,
          {
            userId: 'compliance-officer-001',
            action: action,
            comments: comments
          }
        );

        const updatedWorkflow = processResponse.data.data.workflow;
        console.log(`   ✅ Action: ${action}`);
        console.log(`   📝 Comments: ${comments}`);
        console.log(`   🔄 New Status: ${updatedWorkflow.status}`);

        if (processResponse.data.data.declaration) {
          const updatedDeclaration = processResponse.data.data.declaration;
          console.log(`   📊 Declaration Status: ${updatedDeclaration.status}`);
        }
      }

      await this.delay(300);
    }

    console.log('\n✅ Approval workflow demonstrations completed');
  }

  /**
   * 5. Conflict Detection Demonstration
   */
  async demonstrateConflictDetection(): Promise<void> {
    console.log('\n5️⃣ Demonstrating Conflict Detection...');

    // Scan individual user for conflicts
    const userId = 'user-001-procurement-manager';
    console.log(`🔍 Scanning conflicts for: ${userId}`);
    
    const userConflicts = await this.apiClient.post(`/users/${userId}/scan-conflicts`);
    console.log(`   Found: ${userConflicts.data.data.length} potential conflicts`);

    if (userConflicts.data.data.length > 0) {
      const conflict = userConflicts.data.data[0];
      console.log(`   📍 Example Conflict: ${conflict.description}`);
      console.log(`   ⚠️  Risk Level: ${conflict.riskLevel}`);
      console.log(`   📊 Confidence: ${conflict.confidence}`);
    }

    // Scan all users
    console.log(`\n🌐 Scanning all users for conflicts...`);
    const allConflicts = await this.apiClient.post('/scan-all-conflicts');
    const totalConflicts = Object.values(allConflicts.data.data)
      .reduce((sum: number, conflicts: any) => sum + conflicts.length, 0);
    
    console.log(`   📊 Total conflicts detected: ${totalConflicts}`);
    console.log(`   👥 Users with conflicts: ${Object.keys(allConflicts.data.data).length}`);

    // Demonstrate conflict investigation
    if (userConflicts.data.data.length > 0) {
      const conflictId = userConflicts.data.data[0].id;
      console.log(`\n🔍 Investigating conflict: ${conflictId}`);

      const investigateResponse = await this.apiClient.post(
        `/conflicts/${conflictId}/investigate`,
        {
          investigatorId: 'compliance-officer-001',
          findings: 'Investigation confirms potential conflict but adequate mitigation measures are in place. Declared relationship is properly documented and disclosed.'
        }
      );

      console.log(`   ✅ Investigation completed`);
      console.log(`   📋 Status: ${investigateResponse.data.data.status}`);

      // Resolve the conflict
      const resolveResponse = await this.apiClient.post(
        `/conflicts/${conflictId}/resolve`,
        {
          resolutionType: ResolutionType.NO_ACTION_REQUIRED,
          description: 'Conflict resolved through proper disclosure and mitigation measures',
          resolvedBy: 'compliance-officer-001',
          actionTaken: 'Formal disclosure recorded, mitigation plan approved, ongoing monitoring enabled'
        }
      );

      console.log(`   ✅ Conflict resolved: ${resolveResponse.data.data.resolution.type}`);
    }
  }

  /**
   * 6. Transaction Analysis Demonstration
   */
  async demonstrateTransactionAnalysis(): Promise<void> {
    console.log('\n6️⃣ Demonstrating Transaction Analysis...');

    const testTransactions = [
      {
        userId: 'user-001-procurement-manager',
        transactionData: {
          entityName: 'Global Supplies Corp',
          amount: 50000,
          type: 'PURCHASE_ORDER',
          date: new Date(),
          description: 'Office supplies procurement contract'
        }
      },
      {
        userId: 'user-002-finance-director', 
        transactionData: {
          entityName: 'Strategic Banking Solutions',
          amount: 1000000,
          type: 'BANKING_SERVICE',
          date: new Date(),
          description: 'Credit facility arrangement'
        }
      },
      {
        userId: 'user-003-vendor-relations',
        transactionData: {
          entityName: 'New Vendor Corp',
          amount: 25000,
          type: 'VENDOR_ONBOARDING',
          date: new Date(),
          description: 'New vendor certification process'
        }
      }
    ];

    for (let i = 0; i < testTransactions.length; i++) {
      const transaction = testTransactions[i];
      console.log(`\n💰 Analyzing Transaction ${i + 1}:`);
      console.log(`   User: ${transaction.userId}`);
      console.log(`   Entity: ${transaction.transactionData.entityName}`);
      console.log(`   Amount: $${transaction.transactionData.amount.toLocaleString()}`);
      console.log(`   Type: ${transaction.transactionData.type}`);

      const analysis = await this.apiClient.post('/analyze-transaction', transaction);
      const result = analysis.data.data;

      console.log(`   🔍 Conflicts Found: ${result.conflicts.length}`);
      console.log(`   🚫 Blocked: ${result.blocked ? 'YES' : 'NO'}`);
      
      if (result.blocked) {
        console.log(`   ⚠️  Blocking Reason: ${result.blockingReason}`);
      }
      
      if (result.requiredApprovals.length > 0) {
        console.log(`   📋 Required Approvals: ${result.requiredApprovals.join(', ')}`);
      }

      await this.delay(200);
    }

    console.log('\n✅ Transaction analysis demonstrations completed');
  }

  /**
   * 7. Automated Blocking Demonstration
   */
  async demonstrateAutomatedBlocking(): Promise<void> {
    console.log('\n7️⃣ Demonstrating Automated Blocking...');

    // Check for undisclosed conflicts
    console.log('🔍 Checking for undisclosed conflicts...');
    
    const undisclosedCheck = await this.apiClient.post('/check-undisclosed-conflicts', {
      userId: 'user-001-procurement-manager',
      entityName: 'Global Supplies Corp'
    });

    const result = undisclosedCheck.data.data;
    console.log(`   Has Conflict: ${result.hasConflict}`);
    console.log(`   Should Block: ${result.shouldBlock}`);
    
    if (result.blockingReason) {
      console.log(`   Blocking Reason: ${result.blockingReason}`);
    }

    // Evaluate operation
    console.log('\n⚖️ Evaluating operation permission...');
    const evaluation = await this.apiClient.post('/evaluate-operation', {
      userId: 'user-002-finance-director',
      userRole: 'finance_director',
      operation: 'approve_banking_contract',
      operationData: {
        entityName: 'Strategic Banking Solutions',
        contractValue: 2000000,
        contractType: 'banking_service'
      }
    });

    const evalResult = evaluation.data.data;
    console.log(`   Operation Allowed: ${evalResult.allowed}`);
    console.log(`   Warnings: ${evalResult.warnings.length}`);
    console.log(`   Required Approvals: ${evalResult.requiredApprovals.length}`);

    if (evalResult.warnings.length > 0) {
      console.log(`   Warning Details: ${evalResult.warnings.join('; ')}`);
    }

    // Create a custom blocking rule
    console.log('\n📜 Creating custom blocking rule...');
    const blockingRule = await this.apiClient.post('/blocking-rules', {
      ruleName: 'High-Value Vendor Transaction Block',
      description: 'Block transactions over $100K with vendors where employee has declared financial interest',
      conditions: [
        {
          type: 'transaction_amount',
          operator: 'greater_than',
          value: 100000
        },
        {
          type: 'declared_financial_interest',
          operator: 'exists',
          entityMatch: true
        }
      ],
      actions: [
        {
          type: 'block_transaction',
          severity: 'HIGH',
          requireApproval: ['compliance_officer', 'cfo']
        }
      ],
      createdBy: 'admin-001',
      options: {
        allowOverride: true,
        notifyCompliance: true
      }
    });

    console.log(`   ✅ Created Rule: ${blockingRule.data.data.id}`);
    console.log(`   📋 Rule Name: ${blockingRule.data.data.name}`);

    console.log('\n✅ Automated blocking demonstrations completed');
  }

  /**
   * 8. Dashboard and Analytics
   */
  async demonstrateDashboardAndAnalytics(): Promise<void> {
    console.log('\n8️⃣ Demonstrating Dashboard and Analytics...');

    // Get system-wide statistics
    console.log('📊 Fetching system statistics...');
    const stats = await this.apiClient.get('/statistics');
    const statistics = stats.data.data;

    console.log(`\n📈 System-wide COI Statistics:`);
    console.log(`   Total Declarations: ${statistics.totalDeclarations}`);
    console.log(`   Active Declarations: ${statistics.activeDeclarations}`);
    console.log(`   Pending Approvals: ${statistics.pendingApprovals}`);
    console.log(`   High Risk Declarations: ${statistics.highRiskDeclarations}`);
    console.log(`   Potential Conflicts: ${statistics.potentialConflicts}`);
    console.log(`   Compliance Rate: ${statistics.complianceRate.toFixed(1)}%`);
    console.log(`   Avg Approval Time: ${statistics.averageApprovalTime} days`);

    console.log(`\n📊 Status Breakdown:`);
    Object.entries(statistics.statusBreakdown).forEach(([status, count]) => {
      console.log(`   ${status}: ${count}`);
    });

    console.log(`\n⚠️ Risk Level Breakdown:`);
    Object.entries(statistics.riskLevelBreakdown).forEach(([risk, count]) => {
      console.log(`   ${risk}: ${count}`);
    });

    // Get user dashboard
    console.log('\n👤 User Dashboard Example:');
    const userId = 'user-001-procurement-manager';
    const dashboard = await this.apiClient.get(`/users/${userId}/dashboard`);
    const userDashboard = dashboard.data.data;

    console.log(`   User: ${userId}`);
    console.log(`   Declarations: ${userDashboard.userDeclarations.length}`);
    console.log(`   Pending Approvals: ${userDashboard.pendingApprovals.length}`);
    console.log(`   Potential Conflicts: ${userDashboard.potentialConflicts.length}`);
    console.log(`   Active Blocks: ${userDashboard.activeBlocks.length}`);
    console.log(`   Compliant: ${userDashboard.complianceStatus.compliant ? 'YES' : 'NO'}`);
    console.log(`   Overdue Declarations: ${userDashboard.complianceStatus.overdueDeclarations}`);
    console.log(`   Unresolved Conflicts: ${userDashboard.complianceStatus.unresolvedConflicts}`);

    console.log('\n✅ Dashboard and analytics demonstration completed');
  }

  /**
   * Utility method to add delays
   */
  private async delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Quick demo for testing basic functionality
   */
  async runQuickDemo(): Promise<void> {
    console.log('\n⚡ Running Quick COI System Demo...\n');

    try {
      // Health check
      await this.checkSystemHealth();

      // Create one declaration
      const quickDeclaration = {
        userId: 'demo-user-001',
        userRole: 'manager',
        declaration: {
          declarationType: DeclarationType.FINANCIAL_INTEREST,
          entityName: 'Demo Vendor Inc',
          entityType: EntityType.VENDOR,
          description: 'Demo financial interest for testing',
          estimatedValue: 50000
        }
      };

      console.log('\n📝 Creating demo declaration...');
      const createResponse = await this.apiClient.post('/declarations', quickDeclaration);
      const declaration = createResponse.data.data;
      console.log(`✅ Created declaration: ${declaration.id}`);

      // Submit for approval  
      const submitResponse = await this.apiClient.post(
        `/declarations/${declaration.id}/submit`,
        { userId: 'demo-user-001' }
      );
      console.log(`✅ Submitted for approval`);

      // Get statistics
      console.log('\n📊 Getting system statistics...');
      const stats = await this.apiClient.get('/statistics');
      console.log(`✅ Total declarations: ${stats.data.data.totalDeclarations}`);

      console.log('\n✅ Quick demo completed successfully!');

    } catch (error) {
      console.error('\n❌ Quick demo failed:', error);
      throw error;
    }
  }
}

// Export for external use
export default COISystemDemo;

// Main execution if run directly
if (require.main === module) {
  const demo = new COISystemDemo();
  
  // Check command line arguments
  const args = process.argv.slice(2);
  const runQuick = args.includes('--quick');
  
  if (runQuick) {
    demo.runQuickDemo()
      .then(() => process.exit(0))
      .catch(() => process.exit(1));
  } else {
    demo.runCompleteDemo()
      .then(() => process.exit(0))
      .catch(() => process.exit(1));
  }
}
