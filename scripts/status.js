#!/usr/bin/env node

// APEnt CI/CD Status Dashboard
// Quick overview of deployment status and health checks

const { execSync, exec } = require('child_process');
const fs = require('fs');
const path = require('path');

// Colors for terminal output
const colors = {
    reset: '\x1b[0m',
    bright: '\x1b[1m',
    red: '\x1b[31m',
    green: '\x1b[32m',
    yellow: '\x1b[33m',
    blue: '\x1b[34m',
    magenta: '\x1b[35m',
    cyan: '\x1b[36m'
};

const log = {
    info: (msg) => console.log(`${colors.blue}ℹ️  ${msg}${colors.reset}`),
    success: (msg) => console.log(`${colors.green}✅ ${msg}${colors.reset}`),
    warning: (msg) => console.log(`${colors.yellow}⚠️  ${msg}${colors.reset}`),
    error: (msg) => console.log(`${colors.red}❌ ${msg}${colors.reset}`),
    header: (msg) => console.log(`${colors.bright}${colors.cyan}🚀 ${msg}${colors.reset}`),
    divider: () => console.log(`${colors.cyan}${'='.repeat(80)}${colors.reset}`)
};

// Utility functions
function runCommand(cmd, options = {}) {
    try {
        const result = execSync(cmd, { 
            encoding: 'utf8', 
            stdio: options.silent ? 'pipe' : 'inherit',
            ...options 
        });
        return { success: true, output: result.trim() };
    } catch (error) {
        return { success: false, error: error.message, output: '' };
    }
}

function checkService(url, name) {
    return new Promise((resolve) => {
        const startTime = Date.now();
        const http = require(url.startsWith('https') ? 'https' : 'http');
        
        const req = http.get(url, (res) => {
            const responseTime = Date.now() - startTime;
            resolve({
                name,
                status: res.statusCode === 200 ? 'healthy' : 'unhealthy',
                responseTime: `${responseTime}ms`,
                statusCode: res.statusCode
            });
        });
        
        req.on('error', (error) => {
            resolve({
                name,
                status: 'down',
                error: error.message,
                responseTime: 'N/A'
            });
        });
        
        req.setTimeout(5000, () => {
            req.destroy();
            resolve({
                name,
                status: 'timeout',
                error: 'Request timeout',
                responseTime: '>5000ms'
            });
        });
    });
}

async function checkAllServices() {
    const services = [
        { name: 'API Gateway', url: 'http://localhost:3000/health' },
        { name: 'COI Service', url: 'http://localhost:3002/health' },
        { name: 'CRM Service', url: 'http://localhost:3003/health' },
        { name: 'Finance Service', url: 'http://localhost:3004/health' },
        { name: 'Incentive Service', url: 'http://localhost:3005/health' },
        { name: 'Dashboard', url: 'http://localhost:3001' }
    ];
    
    log.info('Checking service health...');
    const results = await Promise.all(services.map(service => 
        checkService(service.url, service.name)
    ));
    
    console.log('\n📊 Service Status:');
    console.log('─'.repeat(80));
    results.forEach(result => {
        const statusIcon = result.status === 'healthy' ? '✅' : 
                          result.status === 'down' ? '❌' : 
                          result.status === 'timeout' ? '⏱️' : '⚠️';
        
        console.log(`${statusIcon} ${result.name.padEnd(20)} ${result.status.toUpperCase().padEnd(10)} ${result.responseTime || 'N/A'}`);
        if (result.error) {
            console.log(`   ${colors.red}Error: ${result.error}${colors.reset}`);
        }
    });
    console.log();
}

function checkGitStatus() {
    log.info('Checking Git repository status...');
    
    const branch = runCommand('git branch --show-current', { silent: true });
    const status = runCommand('git status --porcelain', { silent: true });
    const lastCommit = runCommand('git log -1 --pretty=format:"%h - %s (%cr)"', { silent: true });
    
    console.log('📝 Git Status:');
    console.log('─'.repeat(80));
    
    if (branch.success) {
        console.log(`Current branch: ${colors.cyan}${branch.output}${colors.reset}`);
    }
    
    if (lastCommit.success) {
        console.log(`Last commit: ${lastCommit.output}`);
    }
    
    if (status.success) {
        const changes = status.output.split('\n').filter(line => line.trim());
        if (changes.length > 0) {
            log.warning(`${changes.length} uncommitted changes:`);
            changes.slice(0, 10).forEach(change => {
                console.log(`  ${change}`);
            });
            if (changes.length > 10) {
                console.log(`  ... and ${changes.length - 10} more`);
            }
        } else {
            log.success('No uncommitted changes');
        }
    }
    console.log();
}

function checkCICDFiles() {
    log.info('Checking CI/CD configuration...');
    
    const cicdFiles = [
        { path: '.github/workflows/ci-cd.yml', name: 'GitHub Actions Main Pipeline' },
        { path: '.github/workflows/hotfix-deployment.yml', name: 'Hotfix Pipeline' },
        { path: '.github/workflows/database-migration.yml', name: 'Database Migration Pipeline' },
        { path: '.gitlab-ci.yml', name: 'GitLab CI/CD Pipeline' },
        { path: 'docker/Dockerfile.api', name: 'API Dockerfile' },
        { path: 'docker/Dockerfile.coi', name: 'COI Service Dockerfile' },
        { path: 'docker/Dockerfile.dashboard', name: 'Dashboard Dockerfile' },
        { path: 'k8s/staging/deployment.yaml', name: 'Kubernetes Staging Config' },
        { path: 'scripts/deploy.sh', name: 'Deploy Script' }
    ];
    
    console.log('🔧 CI/CD Configuration:');
    console.log('─'.repeat(80));
    
    cicdFiles.forEach(file => {
        const exists = fs.existsSync(file.path);
        const icon = exists ? '✅' : '❌';
        const status = exists ? 'EXISTS' : 'MISSING';
        
        console.log(`${icon} ${file.name.padEnd(35)} ${status}`);
        
        if (exists) {
            const stats = fs.statSync(file.path);
            const size = Math.round(stats.size / 1024);
            console.log(`     Size: ${size}KB, Modified: ${stats.mtime.toLocaleDateString()}`);
        }
    });
    console.log();
}

function checkDockerStatus() {
    log.info('Checking Docker status...');
    
    const dockerVersion = runCommand('docker --version', { silent: true });
    
    console.log('🐳 Docker Status:');
    console.log('─'.repeat(80));
    
    if (dockerVersion.success) {
        console.log(`${colors.green}✅ Docker available: ${dockerVersion.output}${colors.reset}`);
        
        const containers = runCommand('docker ps --format "table {{.Names}}\\t{{.Status}}\\t{{.Ports}}"', { silent: true });
        if (containers.success && containers.output) {
            console.log('\nRunning containers:');
            console.log(containers.output);
        } else {
            console.log('No Docker containers currently running');
        }
        
        const images = runCommand('docker images --filter "reference=apent*" --format "table {{.Repository}}\\t{{.Tag}}\\t{{.Size}}"', { silent: true });
        if (images.success && images.output) {
            console.log('\nAPEnt Docker images:');
            console.log(images.output);
        }
    } else {
        console.log(`${colors.red}❌ Docker not available${colors.reset}`);
    }
    console.log();
}

function checkKubernetesStatus() {
    log.info('Checking Kubernetes status...');
    
    const kubectlVersion = runCommand('kubectl version --client --short', { silent: true });
    
    console.log('☸️  Kubernetes Status:');
    console.log('─'.repeat(80));
    
    if (kubectlVersion.success) {
        console.log(`${colors.green}✅ kubectl available: ${kubectlVersion.output}${colors.reset}`);
        
        const clusterInfo = runCommand('kubectl cluster-info', { silent: true });
        if (clusterInfo.success) {
            console.log('✅ Connected to cluster');
            
            const namespaces = runCommand('kubectl get namespaces apent-staging apent-production -o name 2>/dev/null', { silent: true });
            if (namespaces.success && namespaces.output) {
                console.log('✅ APEnt namespaces exist');
                
                const pods = runCommand('kubectl get pods -n apent-staging --no-headers 2>/dev/null', { silent: true });
                if (pods.success && pods.output) {
                    const podCount = pods.output.split('\n').filter(line => line.trim()).length;
                    console.log(`ℹ️  ${podCount} pods in staging namespace`);
                }
            } else {
                console.log('⚠️  APEnt namespaces not found');
            }
        } else {
            console.log('⚠️  Not connected to a cluster');
        }
    } else {
        console.log(`${colors.red}❌ kubectl not available${colors.reset}`);
    }
    console.log();
}

function checkEnvironment() {
    log.info('Checking environment configuration...');
    
    console.log('🌍 Environment Configuration:');
    console.log('─'.repeat(80));
    
    const envFiles = ['.env.local', '.env.staging', '.env.production'];
    envFiles.forEach(file => {
        const exists = fs.existsSync(file);
        const icon = exists ? '✅' : '❌';
        const status = exists ? 'EXISTS' : 'MISSING';
        
        console.log(`${icon} ${file.padEnd(20)} ${status}`);
    });
    
    console.log('\nNode.js environment:');
    console.log(`Node version: ${process.version}`);
    console.log(`Platform: ${process.platform}`);
    console.log(`Architecture: ${process.arch}`);
    console.log(`Working directory: ${process.cwd()}`);
    console.log();
}

function showQuickCommands() {
    console.log('🔧 Quick Commands:');
    console.log('─'.repeat(80));
    console.log(`${colors.cyan}# Start all services${colors.reset}`);
    console.log('npm run dev');
    console.log();
    console.log(`${colors.cyan}# Start specific service${colors.reset}`);
    console.log('npm run dev -w apps/services/coi');
    console.log();
    console.log(`${colors.cyan}# Run tests${colors.reset}`);
    console.log('npm run test:unit');
    console.log();
    console.log(`${colors.cyan}# Deploy to staging${colors.reset}`);
    console.log('npm run deploy:staging');
    console.log();
    console.log(`${colors.cyan}# Check CI/CD pipeline syntax${colors.reset}`);
    console.log('npm run lint:ci');
    console.log();
    console.log(`${colors.cyan}# Build Docker images${colors.reset}`);
    console.log('npm run docker:build');
    console.log();
    console.log(`${colors.cyan}# Setup CI/CD pipeline${colors.reset}`);
    console.log('scripts/setup-cicd.bat  # Windows');
    console.log('./scripts/setup-cicd.sh # Linux/Mac');
    console.log();
}

// Main dashboard function
async function showDashboard() {
    console.clear();
    
    log.header('APEnt CI/CD Status Dashboard');
    log.divider();
    console.log();
    
    // Check all components
    await checkAllServices();
    checkGitStatus();
    checkCICDFiles();
    checkDockerStatus();
    checkKubernetesStatus();
    checkEnvironment();
    showQuickCommands();
    
    log.divider();
    console.log(`${colors.bright}Dashboard generated at: ${new Date().toLocaleString()}${colors.reset}`);
    console.log(`${colors.cyan}💡 Run 'node scripts/status.js' to refresh this dashboard${colors.reset}`);
    log.divider();
}

// Run dashboard
if (require.main === module) {
    showDashboard().catch(console.error);
}

module.exports = { showDashboard, checkAllServices };
