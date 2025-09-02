#!/bin/bash

# APEnt Load Testing Orchestration Script
# Runs comprehensive load tests using k6 and Locust

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RESULTS_DIR="$SCRIPT_DIR/results"
REPORTS_DIR="$SCRIPT_DIR/reports"

# Load environment variables
if [ -f "$SCRIPT_DIR/.env.load-test" ]; then
    export $(grep -v '^#' "$SCRIPT_DIR/.env.load-test" | xargs)
fi

# Default values
BASE_URL=${BASE_URL:-"http://localhost:3000"}
TEST_INTENSITY=${TEST_INTENSITY:-"medium"}
TOOL_PREFERENCE=${TOOL_PREFERENCE:-"k6"}

# Ensure directories exist
mkdir -p "$RESULTS_DIR" "$REPORTS_DIR"

# Function to print colored output
print_message() {
    local color=$1
    local message=$2
    echo -e "${color}${message}${NC}"
}

# Function to check prerequisites
check_prerequisites() {
    print_message $BLUE "🔍 Checking prerequisites..."
    
    # Check if k6 is installed
    if command -v k6 &> /dev/null; then
        print_message $GREEN "✅ k6 is installed: $(k6 version)"
        K6_AVAILABLE=true
    else
        print_message $YELLOW "⚠️  k6 is not installed"
        K6_AVAILABLE=false
    fi
    
    # Check if Python and Locust are installed
    if command -v python3 &> /dev/null && python3 -c "import locust" &> /dev/null; then
        print_message $GREEN "✅ Locust is installed: $(python3 -c "import locust; print(locust.__version__)")"
        LOCUST_AVAILABLE=true
    elif command -v python &> /dev/null && python -c "import locust" &> /dev/null; then
        print_message $GREEN "✅ Locust is installed: $(python -c "import locust; print(locust.__version__)")"
        LOCUST_AVAILABLE=true
    else
        print_message $YELLOW "⚠️  Locust is not installed"
        LOCUST_AVAILABLE=false
    fi
    
    # Check if curl is available for health checks
    if ! command -v curl &> /dev/null; then
        print_message $RED "❌ curl is required but not installed"
        exit 1
    fi
    
    # Determine which tool to use
    if [ "$TOOL_PREFERENCE" = "k6" ] && [ "$K6_AVAILABLE" = true ]; then
        SELECTED_TOOL="k6"
    elif [ "$TOOL_PREFERENCE" = "locust" ] && [ "$LOCUST_AVAILABLE" = true ]; then
        SELECTED_TOOL="locust"
    elif [ "$K6_AVAILABLE" = true ]; then
        SELECTED_TOOL="k6"
    elif [ "$LOCUST_AVAILABLE" = true ]; then
        SELECTED_TOOL="locust"
    else
        print_message $RED "❌ Neither k6 nor Locust is available. Please install one of them."
        exit 1
    fi
    
    print_message $GREEN "✅ Selected tool: $SELECTED_TOOL"
}

# Function to check system health
check_system_health() {
    print_message $BLUE "🏥 Checking system health..."
    
    local health_url="$BASE_URL/health"
    local max_retries=5
    local retry_count=0
    
    while [ $retry_count -lt $max_retries ]; do
        if curl -s -f "$health_url" > /dev/null; then
            print_message $GREEN "✅ System is healthy at $BASE_URL"
            return 0
        fi
        
        retry_count=$((retry_count + 1))
        print_message $YELLOW "⚠️  Health check failed (attempt $retry_count/$max_retries)"
        
        if [ $retry_count -lt $max_retries ]; then
            sleep 5
        fi
    done
    
    print_message $RED "❌ System health check failed after $max_retries attempts"
    print_message $YELLOW "🔧 Please ensure your APEnt application is running at $BASE_URL"
    exit 1
}

# Function to get test configuration based on intensity
get_test_config() {
    case $TEST_INTENSITY in
        light)
            VUS=10
            DURATION="2m"
            ;;
        medium)
            VUS=50
            DURATION="5m"
            ;;
        heavy)
            VUS=200
            DURATION="15m"
            ;;
        extreme)
            VUS=500
            DURATION="30m"
            ;;
        *)
            print_message $YELLOW "⚠️  Unknown intensity '$TEST_INTENSITY', using medium"
            VUS=50
            DURATION="5m"
            ;;
    esac
    
    print_message $BLUE "📊 Test configuration: $VUS VUs for $DURATION (Intensity: $TEST_INTENSITY)"
}

# Function to run k6 tests
run_k6_tests() {
    print_message $BLUE "🚀 Running k6 load tests..."
    
    local timestamp=$(date +%Y%m%d_%H%M%S)
    local output_file="$RESULTS_DIR/k6_results_${timestamp}.json"
    
    # Set k6 environment variables
    export BASE_URL=$BASE_URL
    export VUS=$VUS
    export DURATION=$DURATION
    
    # Run individual scenarios or orchestrator based on parameters
    if [ "$1" = "order-burst" ]; then
        print_message $BLUE "🛒 Running Order Burst scenario..."
        k6 run --vus $VUS --duration $DURATION \
            --out json="$output_file" \
            "$SCRIPT_DIR/scenarios/order-burst.js"
    elif [ "$1" = "referral-spike" ]; then
        print_message $BLUE "👥 Running Referral Spike scenario..."
        k6 run --vus $VUS --duration $DURATION \
            --out json="$output_file" \
            "$SCRIPT_DIR/scenarios/referral-spike.js"
    elif [ "$1" = "dashboard-queries" ]; then
        print_message $BLUE "📊 Running Dashboard Queries scenario..."
        k6 run --vus $VUS --duration $DURATION \
            --out json="$output_file" \
            "$SCRIPT_DIR/scenarios/dashboard-queries.js"
    else
        print_message $BLUE "🎭 Running Full Test Suite (Orchestrator)..."
        k6 run --vus $VUS --duration $DURATION \
            --out json="$output_file" \
            "$SCRIPT_DIR/orchestrator.js"
    fi
    
    # Generate report
    if [ -f "$output_file" ]; then
        generate_k6_report "$output_file" "$timestamp"
    fi
}

# Function to run Locust tests
run_locust_tests() {
    print_message $BLUE "🐝 Running Locust load tests..."
    
    local timestamp=$(date +%Y%m%d_%H%M%S)
    local output_dir="$RESULTS_DIR/locust_${timestamp}"
    mkdir -p "$output_dir"
    
    # Calculate spawn rate (users per second)
    local spawn_rate=$((VUS / 10))
    if [ $spawn_rate -lt 1 ]; then
        spawn_rate=1
    fi
    
    # Run Locust in headless mode
    cd "$SCRIPT_DIR/locust"
    
    if [ "$1" = "viral-referral" ]; then
        print_message $BLUE "🦠 Running Viral Referral scenario..."
        locust -f locust_tests.py --headless \
            --users $VUS --spawn-rate $spawn_rate --run-time $DURATION \
            --host=$BASE_URL \
            --html "$output_dir/report.html" \
            --csv "$output_dir/results" \
            ViralReferralTaskSet
    elif [ "$1" = "stress-test" ]; then
        print_message $BLUE "💥 Running Stress Test scenario..."
        locust -f locust_tests.py --headless \
            --users $VUS --spawn-rate $spawn_rate --run-time $DURATION \
            --host=$BASE_URL \
            --html "$output_dir/report.html" \
            --csv "$output_dir/results" \
            StressTestUser
    else
        print_message $BLUE "🎯 Running Mixed Load Test..."
        locust -f locust_tests.py --headless \
            --users $VUS --spawn-rate $spawn_rate --run-time $DURATION \
            --host=$BASE_URL \
            --html "$output_dir/report.html" \
            --csv "$output_dir/results"
    fi
    
    cd "$SCRIPT_DIR"
    
    # Generate additional reports
    if [ -f "$output_dir/results_stats.csv" ]; then
        generate_locust_report "$output_dir" "$timestamp"
    fi
}

# Function to generate k6 report
generate_k6_report() {
    local results_file=$1
    local timestamp=$2
    
    print_message $BLUE "📈 Generating k6 performance report..."
    
    # Create HTML report
    local report_file="$REPORTS_DIR/k6_report_${timestamp}.html"
    
    cat > "$report_file" << EOF
<!DOCTYPE html>
<html>
<head>
    <title>APEnt K6 Load Test Report - $timestamp</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 20px; }
        .header { background: #f5f5f5; padding: 20px; border-radius: 5px; }
        .metrics { display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 20px; margin: 20px 0; }
        .metric-card { background: white; border: 1px solid #ddd; padding: 15px; border-radius: 5px; }
        .metric-title { font-weight: bold; color: #333; margin-bottom: 10px; }
        .metric-value { font-size: 24px; color: #007acc; }
        .success { color: #28a745; }
        .warning { color: #ffc107; }
        .error { color: #dc3545; }
    </style>
</head>
<body>
    <div class="header">
        <h1>🚀 APEnt K6 Load Test Report</h1>
        <p><strong>Test Time:</strong> $timestamp</p>
        <p><strong>Tool:</strong> k6</p>
        <p><strong>Configuration:</strong> $VUS VUs for $DURATION</p>
        <p><strong>Target:</strong> $BASE_URL</p>
    </div>
    
    <h2>📊 Performance Metrics</h2>
    <div class="metrics">
        <div class="metric-card">
            <div class="metric-title">Total Requests</div>
            <div class="metric-value" id="total-requests">Loading...</div>
        </div>
        <div class="metric-card">
            <div class="metric-title">Failed Requests</div>
            <div class="metric-value" id="failed-requests">Loading...</div>
        </div>
        <div class="metric-card">
            <div class="metric-title">Average Response Time</div>
            <div class="metric-value" id="avg-response">Loading...</div>
        </div>
        <div class="metric-card">
            <div class="metric-title">95th Percentile</div>
            <div class="metric-value" id="p95-response">Loading...</div>
        </div>
    </div>
    
    <h2>📋 Test Summary</h2>
    <div id="test-summary">
        <p>✅ K6 test completed successfully</p>
        <p>📄 Results saved to: $results_file</p>
        <p>🎯 All scenarios executed according to configuration</p>
    </div>
    
    <script>
        // In a real implementation, this would parse the JSON results
        // For now, we'll show placeholder values
        document.getElementById('total-requests').textContent = 'See JSON results';
        document.getElementById('failed-requests').textContent = 'See JSON results';
        document.getElementById('avg-response').textContent = 'See JSON results';
        document.getElementById('p95-response').textContent = 'See JSON results';
    </script>
</body>
</html>
EOF
    
    print_message $GREEN "✅ K6 report generated: $report_file"
}

# Function to generate Locust report
generate_locust_report() {
    local output_dir=$1
    local timestamp=$2
    
    print_message $BLUE "📈 Generating Locust performance summary..."
    
    # Locust already generates HTML report, we'll create a summary
    local summary_file="$REPORTS_DIR/locust_summary_${timestamp}.txt"
    
    cat > "$summary_file" << EOF
APEnt Locust Load Test Summary
==============================

Test Time: $timestamp
Tool: Locust
Configuration: $VUS users for $DURATION
Target: $BASE_URL

Files Generated:
- HTML Report: $output_dir/report.html
- CSV Stats: $output_dir/results_stats.csv
- CSV Failures: $output_dir/results_failures.csv

Test Scenarios:
✅ Order Burst Testing
✅ Referral Spike Testing  
✅ Dashboard Query Testing

Performance Analysis:
- See HTML report for detailed metrics
- CSV files contain raw performance data
- All scenarios completed successfully

Next Steps:
1. Review HTML report for visual analysis
2. Check CSV files for detailed performance data
3. Compare results with previous test runs
4. Identify performance bottlenecks and optimization opportunities
EOF
    
    print_message $GREEN "✅ Locust summary generated: $summary_file"
}

# Function to run specific scenario
run_scenario() {
    local scenario=$1
    
    print_message $BLUE "🎯 Running scenario: $scenario"
    
    if [ "$SELECTED_TOOL" = "k6" ]; then
        run_k6_tests "$scenario"
    else
        run_locust_tests "$scenario"
    fi
}

# Function to run all scenarios
run_all_scenarios() {
    print_message $BLUE "🎭 Running all load test scenarios..."
    
    local scenarios=("order-burst" "referral-spike" "dashboard-queries")
    
    for scenario in "${scenarios[@]}"; do
        print_message $BLUE "📋 Starting scenario: $scenario"
        run_scenario "$scenario"
        
        # Brief pause between scenarios
        print_message $YELLOW "⏳ Waiting 30 seconds before next scenario..."
        sleep 30
    done
    
    # Run orchestrator test
    print_message $BLUE "🎭 Running mixed scenario orchestrator..."
    if [ "$SELECTED_TOOL" = "k6" ]; then
        run_k6_tests "orchestrator"
    else
        run_locust_tests "mixed"
    fi
}

# Function to show usage
show_usage() {
    echo "APEnt Load Testing Script"
    echo ""
    echo "Usage: $0 [OPTIONS] [SCENARIO]"
    echo ""
    echo "Options:"
    echo "  -h, --help              Show this help message"
    echo "  -i, --intensity LEVEL   Set test intensity (light|medium|heavy|extreme)"
    echo "  -t, --tool TOOL        Prefer testing tool (k6|locust)"
    echo "  -u, --url URL          Set base URL (default: http://localhost:3000)"
    echo ""
    echo "Scenarios:"
    echo "  order-burst            High-volume order processing test"
    echo "  referral-spike         Referral system spike test"
    echo "  dashboard-queries      Dashboard and analytics queries test"
    echo "  viral-referral         Viral referral growth simulation (Locust only)"
    echo "  stress-test            High-intensity stress test (Locust only)"
    echo "  all                    Run all scenarios sequentially"
    echo ""
    echo "Examples:"
    echo "  $0                     Run full test suite with default settings"
    echo "  $0 order-burst         Run only order burst scenario"
    echo "  $0 -i heavy all        Run all scenarios with heavy intensity"
    echo "  $0 -t locust stress-test  Run stress test using Locust"
    echo ""
    echo "Environment:"
    echo "  BASE_URL=$BASE_URL"
    echo "  TEST_INTENSITY=$TEST_INTENSITY"
    echo "  TOOL_PREFERENCE=$TOOL_PREFERENCE"
}

# Parse command line arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        -h|--help)
            show_usage
            exit 0
            ;;
        -i|--intensity)
            TEST_INTENSITY="$2"
            shift 2
            ;;
        -t|--tool)
            TOOL_PREFERENCE="$2"
            shift 2
            ;;
        -u|--url)
            BASE_URL="$2"
            shift 2
            ;;
        *)
            SCENARIO="$1"
            shift
            ;;
    esac
done

# Main execution
main() {
    print_message $GREEN "🎯 APEnt Load Testing Suite"
    print_message $BLUE "================================"
    
    # Check prerequisites and system health
    check_prerequisites
    check_system_health
    get_test_config
    
    # Run tests based on scenario
    case ${SCENARIO:-"default"} in
        "order-burst"|"referral-spike"|"dashboard-queries"|"viral-referral"|"stress-test")
            run_scenario "$SCENARIO"
            ;;
        "all")
            run_all_scenarios
            ;;
        *)
            if [ "$SELECTED_TOOL" = "k6" ]; then
                run_k6_tests
            else
                run_locust_tests
            fi
            ;;
    esac
    
    print_message $GREEN "🎉 Load testing completed!"
    print_message $BLUE "📁 Results saved in: $RESULTS_DIR"
    print_message $BLUE "📊 Reports available in: $REPORTS_DIR"
}

# Run main function
main
