# APEnt Load Testing Framework

A comprehensive load testing framework for the APEnt enterprise system using both k6 and Locust tools.

## 🎯 Overview

This framework provides automated load testing capabilities for three critical scenarios:
- **High-volume order bursts** - Procurement system stress testing
- **Referral spikes** - Incentive system viral growth simulation  
- **Dashboard queries** - Real-time analytics and reporting performance

## 🛠️ Prerequisites

### Option 1: k6 (JavaScript-based)
```bash
# Install k6
# Windows (Chocolatey)
choco install k6

# macOS (Homebrew)
brew install k6

# Linux (Debian/Ubuntu)
sudo apt-key adv --keyserver hkp://keyserver.ubuntu.com:80 --recv-keys C5AD17C747E3415A3642D57D77C6C491D6AC1D69
echo "deb https://dl.k6.io/deb stable main" | sudo tee /etc/apt/sources.list.d/k6.list
sudo apt-get update
sudo apt-get install k6
```

### Option 2: Locust (Python-based)
```bash
# Install Python 3.7+ and pip, then:
pip install locust

# Or using conda:
conda install -c conda-forge locust
```

### Additional Requirements
- **curl** - For system health checks
- **Node.js** (optional) - For k6 extensions

## 📁 Framework Structure

```
load-tests/
├── config/
│   └── base.js                 # k6 base configuration
├── utils/
│   └── common.js              # Shared utilities for k6
├── scenarios/
│   ├── order-burst.js         # High-volume order testing
│   ├── referral-spike.js      # Referral system spike testing
│   └── dashboard-queries.js   # Dashboard performance testing
├── locust/
│   └── locust_tests.py        # Complete Locust implementation
├── orchestrator.js            # k6 mixed scenario runner
├── .env.load-test            # Environment configuration
├── run-load-tests.sh         # Linux/macOS execution script
├── run-load-tests.bat        # Windows execution script
├── results/                  # Test results directory
└── reports/                  # Generated reports directory
```

## ⚙️ Configuration

### Environment Setup

1. **Copy and customize the environment file:**
   ```bash
   cp .env.load-test.example .env.load-test
   ```

2. **Edit `.env.load-test` with your settings:**
   ```bash
   # Target system
   BASE_URL=http://localhost:3000
   
   # Authentication
   TEST_USERNAME=loadtest@apent.com
   TEST_PASSWORD=LoadTest123!
   
   # Test intensity (light|medium|heavy|extreme)
   TEST_INTENSITY=medium
   
   # Tool preference (k6|locust)
   TOOL_PREFERENCE=k6
   ```

### Test Intensity Levels

| Level | Virtual Users | Duration | Use Case |
|-------|--------------|----------|----------|
| `light` | 10 | 2 minutes | Development testing |
| `medium` | 50 | 5 minutes | CI/CD pipeline |
| `heavy` | 200 | 15 minutes | Pre-production validation |
| `extreme` | 500 | 30 minutes | Capacity planning |

## 🚀 Running Tests

### Quick Start

```bash
# Linux/macOS
./run-load-tests.sh

# Windows
run-load-tests.bat
```

### Specific Scenarios

```bash
# Run individual scenarios
./run-load-tests.sh order-burst
./run-load-tests.sh referral-spike  
./run-load-tests.sh dashboard-queries

# Locust-specific scenarios
./run-load-tests.sh viral-referral
./run-load-tests.sh stress-test

# Run all scenarios sequentially
./run-load-tests.sh all
```

### Advanced Usage

```bash
# Heavy load testing with k6
./run-load-tests.sh -i heavy -t k6 order-burst

# Stress testing with Locust
./run-load-tests.sh -t locust -i extreme stress-test

# Custom target URL
./run-load-tests.sh -u https://staging.apent.com dashboard-queries
```

### Direct Tool Execution

#### Using k6 Directly
```bash
# Set environment variables
export BASE_URL=http://localhost:3000
export VUS=50
export DURATION=5m

# Run specific scenario
k6 run --vus 50 --duration 5m scenarios/order-burst.js

# Run with custom output
k6 run --vus 50 --duration 5m --out json=results.json scenarios/referral-spike.js
```

#### Using Locust Directly
```bash
cd locust/

# Web UI mode (recommended for development)
locust -f locust_tests.py --host=http://localhost:3000

# Headless mode
locust -f locust_tests.py --headless \
  --users 50 --spawn-rate 5 --run-time 5m \
  --host=http://localhost:3000 \
  --html results/report.html
```

## 📊 Test Scenarios

### 1. Order Burst Testing (`order-burst`)

**Purpose:** Stress test procurement system with high-volume order processing

**Load Pattern:**
- Order creation (70%)
- Order modification (15%)  
- Order approval (10%)
- Order cancellation (5%)

**Performance Targets:**
- Order creation: < 2 seconds
- Three-way matching: < 200ms
- Success rate: > 95%
- Database connections: Monitor pool usage

**Test Flow:**
1. Authenticate as different user types
2. Create purchase orders with realistic data
3. Perform approval workflows
4. Execute modifications and cancellations
5. Monitor system resource utilization

### 2. Referral Spike Testing (`referral-spike`)

**Purpose:** Simulate viral referral growth and incentive processing

**Load Pattern:**
- User registration via referrals (40%)
- Referral tracking (20%)
- Conversion events (20%)
- Payout processing (20%)

**Performance Targets:**
- Registration: < 500ms
- Incentive calculation: < 1 second
- Success rate: > 95%
- Queue processing: Real-time

**Test Flow:**
1. Create referral links
2. Simulate user registrations
3. Track conversion events
4. Process incentive payouts
5. Monitor queue performance

### 3. Dashboard Queries (`dashboard-queries`)

**Purpose:** Test real-time analytics and reporting performance

**Load Pattern:**
- Dashboard widget loading (30%)
- Report generation (25%)
- Real-time updates (20%)
- Search operations (15%)
- Data export (10%)

**Performance Targets:**
- Dashboard load: < 3 seconds
- Report generation: < 5 seconds
- Cache hit rate: > 60%
- Memory usage: Stable

**Test Flow:**
1. Load various dashboard views
2. Generate complex reports
3. Execute search queries
4. Monitor real-time updates
5. Test data export functionality

### 4. Viral Referral Simulation (`viral-referral`, Locust only)

**Purpose:** Simulate exponential referral growth patterns

**Unique Features:**
- Exponential user spawn rates
- Viral coefficient simulation
- Network effect modeling
- Conversion funnel tracking

### 5. Stress Testing (`stress-test`, Locust only)

**Purpose:** Push system to breaking point

**Characteristics:**
- Rapid-fire API calls
- Maximum concurrent users
- Resource exhaustion testing
- Failure recovery validation

## 📈 Monitoring and Results

### Real-time Monitoring

The framework provides real-time monitoring through:
- **Custom metrics** - Business-specific KPIs
- **Resource monitoring** - CPU, memory, database
- **Error tracking** - Failure rates and patterns
- **Performance thresholds** - Automated pass/fail criteria

### Results and Reports

Results are automatically saved to:
- `results/` - Raw test data (JSON, CSV)
- `reports/` - Formatted HTML reports

#### k6 Results
- JSON output with detailed metrics
- Custom HTML reports with charts
- Performance threshold validation
- Error categorization

#### Locust Results  
- Interactive HTML dashboard
- CSV data exports
- Real-time charts during execution
- Failure analysis reports

### Key Metrics Tracked

**Response Time Metrics:**
- Average, median, 95th percentile, 99th percentile
- Per-endpoint breakdowns
- Error rate analysis

**Throughput Metrics:**
- Requests per second
- Data transfer rates
- Transaction completion rates

**Business Metrics:**
- Order processing rates
- Referral conversion rates
- Dashboard load times
- Cache hit ratios

**System Metrics:**
- Database connection pool usage
- Memory consumption patterns
- CPU utilization
- Queue processing rates

## 🔧 Customization

### Adding New Scenarios

1. **For k6:** Create new JavaScript file in `scenarios/`
2. **For Locust:** Add new user class in `locust_tests.py`
3. **Update orchestrator** to include new scenario
4. **Add configuration** in base config files

### Custom Metrics

```javascript
// k6 custom metric example
import { Counter, Trend } from 'k6/metrics';

export const orderProcessingTime = new Trend('order_processing_duration');
export const orderErrors = new Counter('order_errors_total');

// Use in test
orderProcessingTime.add(responseTime);
orderErrors.add(1);
```

### Test Data Customization

Modify the `DataGenerator` class in `utils/common.js` or the `APEntBaseUser.generate_*` methods in `locust_tests.py` to customize test data generation.

## 🐛 Troubleshooting

### Common Issues

1. **Connection refused errors**
   - Verify APEnt application is running
   - Check BASE_URL configuration
   - Validate network connectivity

2. **Authentication failures**
   - Verify test user credentials
   - Check JWT token expiration
   - Validate authentication endpoints

3. **High error rates**
   - Reduce test intensity
   - Check system resources
   - Review application logs

4. **Tool installation issues**
   - Verify system requirements
   - Check PATH configuration
   - Install missing dependencies

### Debug Mode

Enable verbose logging by setting:
```bash
export DEBUG=true
export LOG_LEVEL=debug
```

### Performance Optimization

For better performance:
1. **Increase system resources** (CPU, memory)
2. **Optimize database connections** 
3. **Enable response caching**
4. **Use connection pooling**
5. **Monitor garbage collection**

## 🔄 CI/CD Integration

### GitHub Actions Example

```yaml
name: Load Testing
on:
  schedule:
    - cron: '0 2 * * *'  # Daily at 2 AM
  workflow_dispatch:

jobs:
  load-test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      
      - name: Install k6
        run: |
          sudo apt-key adv --keyserver hkp://keyserver.ubuntu.com:80 --recv-keys C5AD17C747E3415A3642D57D77C6C491D6AC1D69
          echo "deb https://dl.k6.io/deb stable main" | sudo tee /etc/apt/sources.list.d/k6.list
          sudo apt-get update
          sudo apt-get install k6
      
      - name: Run Load Tests
        run: |
          cd load-tests
          ./run-load-tests.sh -i medium all
        env:
          BASE_URL: ${{ secrets.STAGING_URL }}
          TEST_USERNAME: ${{ secrets.LOAD_TEST_USER }}
          TEST_PASSWORD: ${{ secrets.LOAD_TEST_PASSWORD }}
      
      - name: Upload Results
        uses: actions/upload-artifact@v3
        with:
          name: load-test-results
          path: load-tests/results/
```

### Jenkins Pipeline

```groovy
pipeline {
    agent any
    
    parameters {
        choice(name: 'INTENSITY', choices: ['light', 'medium', 'heavy'], description: 'Test intensity level')
        choice(name: 'SCENARIO', choices: ['all', 'order-burst', 'referral-spike', 'dashboard-queries'], description: 'Test scenario')
    }
    
    stages {
        stage('Setup') {
            steps {
                sh 'curl -s https://dl.k6.io/key.gpg | sudo apt-key add -'
                sh 'sudo apt-get update && sudo apt-get install k6'
            }
        }
        
        stage('Load Test') {
            steps {
                dir('load-tests') {
                    sh "./run-load-tests.sh -i ${params.INTENSITY} ${params.SCENARIO}"
                }
            }
            post {
                always {
                    archiveArtifacts artifacts: 'load-tests/results/**', fingerprint: true
                    publishHTML([
                        allowMissing: false,
                        alwaysLinkToLastBuild: true,
                        keepAll: true,
                        reportDir: 'load-tests/reports',
                        reportFiles: '*.html',
                        reportName: 'Load Test Report'
                    ])
                }
            }
        }
    }
}
```

## 📚 Additional Resources

### k6 Documentation
- [Official k6 Docs](https://k6.io/docs/)
- [JavaScript API Reference](https://k6.io/docs/javascript-api/)
- [Performance Testing Best Practices](https://k6.io/docs/testing-guides/)

### Locust Documentation  
- [Official Locust Docs](https://docs.locust.io/)
- [Writing Locust Tests](https://docs.locust.io/en/stable/writing-a-locustfile.html)
- [Distributed Testing](https://docs.locust.io/en/stable/running-locust-distributed.html)

### Performance Testing Resources
- [Performance Testing Fundamentals](https://martinfowler.com/articles/practical-test-pyramid.html#PerformanceTests)
- [Load Testing Best Practices](https://developers.google.com/web/fundamentals/performance/rail)
- [APM and Monitoring](https://newrelic.com/resources/ebooks/what-is-application-performance-monitoring)

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/new-scenario`)
3. Add your test scenario with documentation
4. Test thoroughly with different intensities
5. Submit a pull request

### Coding Standards

- **k6 scripts:** Follow ES6+ standards with proper error handling
- **Locust scripts:** Follow PEP 8 Python style guide
- **Documentation:** Include scenario descriptions and performance targets
- **Testing:** Validate all scenarios at different load levels

---

**🔥 Ready to stress test your APEnt system? Choose your weapon (k6 or Locust) and unleash the load! 🔥**
