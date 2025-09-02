#!/usr/bin/env node

/**
 * APEnt E2E Testing Setup Script
 * Automated setup for end-to-end testing environment
 */

const fs = require('fs');
const path = require('path');
const { execSync, spawn } = require('child_process');

class E2ETestSetup {
  constructor() {
    this.projectRoot = process.cwd();
    this.envTemplate = {
      // Database Configuration
      TEST_DATABASE_URL: 'postgresql://apent_user:apent_pass@localhost:5432/apent_test',
      DATABASE_URL: 'postgresql://apent_user:apent_pass@localhost:5432/apent_test',
      
      // Application URLs
      BASE_URL: 'http://localhost:3000',
      API_BASE_URL: 'http://localhost:3000',
      
      // External Service URLs (Test Mode)
      BOB_API_ENDPOINT: 'https://api-sandbox.bankofbaroda.in',
      BOB_API_KEY: 'test_bob_api_key_replace_with_real',
      BOB_CLIENT_ID: 'test_client_id',
      BOB_CLIENT_SECRET: 'test_client_secret',
      
      // Tally ERP Configuration
      TALLY_ENDPOINT: 'http://localhost:9000',
      TALLY_COMPANY_NAME: 'Test Company Ltd.',
      TALLY_USERNAME: 'admin',
      TALLY_PASSWORD: 'password',
      
      // JWT and Security
      JWT_SECRET: 'test_jwt_secret_key_for_e2e_testing_only',
      JWT_REFRESH_SECRET: 'test_refresh_secret_for_e2e_testing',
      WEBHOOK_SECRET: 'test_webhook_secret_123',
      
      // Test API Configuration
      TEST_API_TOKEN: 'test_api_token_for_e2e',
      
      // Redis Configuration
      REDIS_URL: 'redis://localhost:6379',
      
      // Environment
      NODE_ENV: 'test',
      
      // Logging
      LOG_LEVEL: 'info',
      
      // Test-specific Configuration
      HEADLESS: 'true',
      SLOW_MO: '0',
      TIMEOUT: '30000',
      RETRIES: '1',
      WORKERS: '2',
      
      // Feature Flags for Testing
      ENABLE_MOCK_BOB_API: 'true',
      ENABLE_MOCK_TALLY: 'true',
      ENABLE_TEST_FIXTURES: 'true',
      SKIP_EMAIL_NOTIFICATIONS: 'true'
    };
  }

  /**
   * Main setup process
   */
  async setup() {
    console.log('🚀 Setting up APEnt E2E Testing Environment...\n');
    
    try {
      await this.checkPrerequisites();
      await this.setupEnvironment();
      await this.installDependencies();
      await this.setupDatabase();
      await this.setupPlaywright();
      await this.validateSetup();
      this.showNextSteps();
    } catch (error) {
      console.error('❌ Setup failed:', error.message);
      this.showTroubleshooting();
      process.exit(1);
    }
  }

  /**
   * Check system prerequisites
   */
  async checkPrerequisites() {
    console.log('🔍 Checking prerequisites...');
    
    // Check Node.js version
    const nodeVersion = process.version;
    const majorVersion = parseInt(nodeVersion.substring(1).split('.')[0]);
    
    if (majorVersion < 18) {
      throw new Error(`Node.js 18+ required (current: ${nodeVersion})`);
    }
    console.log(`✅ Node.js ${nodeVersion} detected`);
    
    // Check npm
    try {
      const npmVersion = execSync('npm --version', { encoding: 'utf8' }).trim();
      console.log(`✅ npm ${npmVersion} detected`);
    } catch (error) {
      throw new Error('npm not found in PATH');
    }
    
    // Check if we're in the right directory
    if (!fs.existsSync('package.json')) {
      throw new Error('package.json not found. Run this script from the project root.');
    }
    
    const packageJson = JSON.parse(fs.readFileSync('package.json', 'utf8'));
    if (packageJson.name !== 'apent-monorepo') {
      console.log('⚠️  Warning: Not in APEnt monorepo root, continuing anyway...');
    }
    
    console.log('✅ Prerequisites check complete\n');
  }

  /**
   * Setup environment variables
   */
  async setupEnvironment() {
    console.log('🔧 Setting up environment variables...');
    
    const envPath = '.env.test';
    let existingEnv = {};
    
    // Load existing .env.test if it exists
    if (fs.existsSync(envPath)) {
      console.log('📄 Found existing .env.test, merging with defaults...');
      const envContent = fs.readFileSync(envPath, 'utf8');
      
      envContent.split('\n').forEach(line => {
        const [key, ...valueParts] = line.split('=');
        if (key && valueParts.length > 0) {
          existingEnv[key.trim()] = valueParts.join('=').trim();
        }
      });
    }
    
    // Merge with template (existing values take precedence)
    const finalEnv = { ...this.envTemplate, ...existingEnv };
    
    // Generate .env.test content
    const envContent = Object.entries(finalEnv)
      .map(([key, value]) => `${key}=${value}`)
      .join('\n');
    
    fs.writeFileSync(envPath, envContent + '\n');
    console.log(`✅ Environment configuration written to ${envPath}`);
    
    // Create .env.test.example for reference
    const exampleContent = Object.entries(this.envTemplate)
      .map(([key, value]) => {
        // Mask sensitive values
        const maskedValue = this.isSensitiveKey(key) ? 'REPLACE_WITH_REAL_VALUE' : value;
        return `${key}=${maskedValue}`;
      })
      .join('\n');
    
    fs.writeFileSync('.env.test.example', exampleContent + '\n');
    console.log('✅ Example environment file created: .env.test.example\n');
  }

  /**
   * Check if environment key contains sensitive information
   */
  isSensitiveKey(key) {
    const sensitiveKeys = ['password', 'secret', 'key', 'token', 'client_secret'];
    return sensitiveKeys.some(sensitive => 
      key.toLowerCase().includes(sensitive)
    );
  }

  /**
   * Install dependencies
   */
  async installDependencies() {
    console.log('📦 Installing dependencies...');
    
    try {
      // Install main dependencies
      console.log('Installing npm dependencies...');
      execSync('npm ci', { stdio: 'pipe' });
      console.log('✅ npm dependencies installed');
      
      // Install workspaces
      console.log('Installing workspace dependencies...');
      execSync('npm run install:all', { stdio: 'pipe' });
      console.log('✅ Workspace dependencies installed');
      
    } catch (error) {
      console.log('⚠️  npm ci failed, trying npm install...');
      try {
        execSync('npm install', { stdio: 'pipe' });
        console.log('✅ Dependencies installed via npm install');
      } catch (fallbackError) {
        throw new Error('Failed to install dependencies');
      }
    }
    
    console.log('✅ All dependencies installed\n');
  }

  /**
   * Setup test database
   */
  async setupDatabase() {
    console.log('🗄️  Setting up test database...');
    
    try {
      // Check if PostgreSQL is available
      execSync('psql --version', { stdio: 'pipe' });
      console.log('✅ PostgreSQL client detected');
      
      // Try to create test database
      console.log('Creating test database...');
      try {
        execSync('createdb apent_test', { stdio: 'pipe' });
        console.log('✅ Test database created');
      } catch (error) {
        console.log('⚠️  Database might already exist, continuing...');
      }
      
      // Run migrations
      if (fs.existsSync('package.json')) {
        const packageJson = JSON.parse(fs.readFileSync('package.json', 'utf8'));
        
        if (packageJson.scripts && packageJson.scripts['db:migrate:test']) {
          console.log('Running test database migrations...');
          execSync('npm run db:migrate:test', { stdio: 'pipe', env: { ...process.env, NODE_ENV: 'test' } });
          console.log('✅ Database migrations completed');
        }
        
        if (packageJson.scripts && packageJson.scripts['db:seed:test']) {
          console.log('Seeding test database...');
          execSync('npm run db:seed:test', { stdio: 'pipe', env: { ...process.env, NODE_ENV: 'test' } });
          console.log('✅ Database seeded with test data');
        }
      }
      
    } catch (error) {
      console.log('⚠️  Database setup skipped - PostgreSQL not available or configured');
      console.log('   You may need to setup the database manually');
    }
    
    console.log('✅ Database setup complete\n');
  }

  /**
   * Setup Playwright
   */
  async setupPlaywright() {
    console.log('🎭 Setting up Playwright...');
    
    try {
      // Install Playwright browsers
      console.log('Installing Playwright browsers...');
      execSync('npx playwright install', { stdio: 'inherit' });
      console.log('✅ Playwright browsers installed');
      
      // Install system dependencies
      console.log('Installing system dependencies...');
      execSync('npx playwright install-deps', { stdio: 'pipe' });
      console.log('✅ System dependencies installed');
      
    } catch (error) {
      console.log('⚠️  Playwright browser installation failed');
      console.log('   You may need to install browsers manually with: npx playwright install');
    }
    
    console.log('✅ Playwright setup complete\n');
  }

  /**
   * Validate setup
   */
  async validateSetup() {
    console.log('🔍 Validating setup...');
    
    const validations = [];
    
    // Check test files exist
    const testFiles = [
      'tests/e2e/procurement-flow.spec.ts',
      'tests/e2e/performance-load.spec.ts',
      'tests/e2e/edge-cases.spec.ts'
    ];
    
    testFiles.forEach(file => {
      if (fs.existsSync(file)) {
        validations.push(`✅ ${file} exists`);
      } else {
        validations.push(`❌ ${file} missing`);
      }
    });
    
    // Check helper files
    const helperFiles = [
      'tests/helpers/procurement-flow.helper.ts',
      'tests/helpers/database.helper.ts',
      'tests/helpers/api.helper.ts'
    ];
    
    helperFiles.forEach(file => {
      if (fs.existsSync(file)) {
        validations.push(`✅ ${file} exists`);
      } else {
        validations.push(`❌ ${file} missing`);
      }
    });
    
    // Check configuration files
    const configFiles = [
      'playwright.config.ts',
      '.env.test'
    ];
    
    configFiles.forEach(file => {
      if (fs.existsSync(file)) {
        validations.push(`✅ ${file} exists`);
      } else {
        validations.push(`❌ ${file} missing`);
      }
    });
    
    // Try to compile TypeScript
    try {
      if (fs.existsSync('tsconfig.json')) {
        execSync('npx tsc --noEmit', { stdio: 'pipe' });
        validations.push('✅ TypeScript compilation successful');
      }
    } catch (error) {
      validations.push('⚠️  TypeScript compilation issues detected');
    }
    
    validations.forEach(validation => console.log(validation));
    
    const hasErrors = validations.some(v => v.includes('❌'));
    if (hasErrors) {
      throw new Error('Setup validation failed - see errors above');
    }
    
    console.log('✅ Setup validation complete\n');
  }

  /**
   * Show next steps
   */
  showNextSteps() {
    console.log('🎉 E2E Testing Environment Setup Complete!\n');
    
    console.log('📋 Next Steps:');
    console.log('1. Review and update .env.test with your actual API keys and endpoints');
    console.log('2. Start your application: npm run dev');
    console.log('3. Run a single test: npm run test:e2e:single tests/e2e/procurement-flow.spec.ts');
    console.log('4. Run all E2E tests: npm run test:e2e');
    console.log('5. Run tests with UI: npm run test:e2e:headed\n');
    
    console.log('🔧 Available Test Commands:');
    console.log('• npm run test:e2e                    - Run all E2E tests');
    console.log('• npm run test:e2e:headed             - Run with browser UI');
    console.log('• npm run test:e2e:debug              - Run in debug mode');
    console.log('• npm run test:e2e:performance        - Run only performance tests');
    console.log('• npm run test:e2e:edge-cases         - Run only edge case tests');
    console.log('• npm run test:e2e:ci                 - Run in CI mode');
    console.log('• npm run test:e2e:cross-browser      - Test across all browsers\n');
    
    console.log('📚 Documentation:');
    console.log('• Test Documentation: tests/README.md');
    console.log('• Configuration: playwright.config.ts');
    console.log('• Environment: .env.test.example\n');
    
    console.log('🚀 Happy Testing!');
  }

  /**
   * Show troubleshooting information
   */
  showTroubleshooting() {
    console.log('\n🔧 Troubleshooting:');
    console.log('1. Ensure Node.js 18+ is installed');
    console.log('2. Check PostgreSQL is running and accessible');
    console.log('3. Verify all environment variables in .env.test');
    console.log('4. Try running: npm run clean && npm install');
    console.log('5. Check firewall settings for local ports');
    console.log('6. Ensure all microservices are running');
    console.log('\n📞 Need help? Check the documentation or create an issue.');
  }
}

// Create helper functions for package.json scripts
const helper = {
  /**
   * Quick test run
   */
  async quickTest() {
    console.log('🧪 Running quick E2E test...');
    execSync('npx playwright test tests/e2e/procurement-flow.spec.ts --workers=1 --timeout=60000', { stdio: 'inherit' });
  },

  /**
   * Check test environment
   */
  async checkEnv() {
    console.log('🔍 Checking test environment...');
    
    // Check if services are running
    const services = [
      { name: 'Main API', url: 'http://localhost:3000/health' },
      { name: 'Database', url: process.env.TEST_DATABASE_URL || 'postgresql://localhost:5432/apent_test' }
    ];
    
    console.log('Service Status:');
    for (const service of services) {
      try {
        if (service.url.startsWith('http')) {
          // Check HTTP services
          const response = await fetch(service.url);
          console.log(`✅ ${service.name}: ${response.status}`);
        } else {
          console.log(`⚠️  ${service.name}: Manual check required`);
        }
      } catch (error) {
        console.log(`❌ ${service.name}: Not available`);
      }
    }
  }
};

// Command line interface
if (require.main === module) {
  const command = process.argv[2];
  
  switch (command) {
    case 'setup':
    case undefined:
      new E2ETestSetup().setup();
      break;
    case 'quick-test':
      helper.quickTest();
      break;
    case 'check-env':
      helper.checkEnv();
      break;
    default:
      console.log('Usage: node setup-e2e.js [command]');
      console.log('Commands:');
      console.log('  setup       - Full E2E testing environment setup (default)');
      console.log('  quick-test  - Run a quick test to validate setup');
      console.log('  check-env   - Check if test environment is ready');
  }
}

module.exports = { E2ETestSetup, helper };
