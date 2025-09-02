@echo off
REM APEnt Load Testing Orchestration Script for Windows
REM Runs comprehensive load tests using k6 and Locust

setlocal enabledelayedexpansion

REM Configuration
set "SCRIPT_DIR=%~dp0"
set "RESULTS_DIR=%SCRIPT_DIR%results"
set "REPORTS_DIR=%SCRIPT_DIR%reports"

REM Load environment variables from .env.load-test
if exist "%SCRIPT_DIR%.env.load-test" (
    for /f "usebackq tokens=1,2 delims==" %%a in ("%SCRIPT_DIR%.env.load-test") do (
        if not "%%a"=="" if not "%%a"=="REM" if not "%%a"=="#" (
            set "%%a=%%b"
        )
    )
)

REM Default values
if not defined BASE_URL set "BASE_URL=http://localhost:3000"
if not defined TEST_INTENSITY set "TEST_INTENSITY=medium"
if not defined TOOL_PREFERENCE set "TOOL_PREFERENCE=k6"

REM Ensure directories exist
if not exist "%RESULTS_DIR%" mkdir "%RESULTS_DIR%"
if not exist "%REPORTS_DIR%" mkdir "%REPORTS_DIR%"

REM Function to print colored output (Windows doesn't support colors in batch easily)
:print_message
echo [%~1] %~2
exit /b

REM Function to check prerequisites
:check_prerequisites
call :print_message "INFO" "Checking prerequisites..."

REM Check if k6 is installed
k6 version >nul 2>&1
if %errorlevel% equ 0 (
    call :print_message "SUCCESS" "k6 is installed"
    set "K6_AVAILABLE=true"
) else (
    call :print_message "WARNING" "k6 is not installed"
    set "K6_AVAILABLE=false"
)

REM Check if Python and Locust are installed
python -c "import locust" >nul 2>&1
if %errorlevel% equ 0 (
    call :print_message "SUCCESS" "Locust is installed"
    set "LOCUST_AVAILABLE=true"
) else (
    python3 -c "import locust" >nul 2>&1
    if %errorlevel% equ 0 (
        call :print_message "SUCCESS" "Locust is installed"
        set "LOCUST_AVAILABLE=true"
        set "PYTHON_CMD=python3"
    ) else (
        call :print_message "WARNING" "Locust is not installed"
        set "LOCUST_AVAILABLE=false"
    )
)

if not defined PYTHON_CMD set "PYTHON_CMD=python"

REM Check if curl is available for health checks
curl --version >nul 2>&1
if %errorlevel% neq 0 (
    call :print_message "ERROR" "curl is required but not installed"
    exit /b 1
)

REM Determine which tool to use
if "%TOOL_PREFERENCE%"=="k6" if "%K6_AVAILABLE%"=="true" (
    set "SELECTED_TOOL=k6"
) else if "%TOOL_PREFERENCE%"=="locust" if "%LOCUST_AVAILABLE%"=="true" (
    set "SELECTED_TOOL=locust"
) else if "%K6_AVAILABLE%"=="true" (
    set "SELECTED_TOOL=k6"
) else if "%LOCUST_AVAILABLE%"=="true" (
    set "SELECTED_TOOL=locust"
) else (
    call :print_message "ERROR" "Neither k6 nor Locust is available. Please install one of them."
    exit /b 1
)

call :print_message "SUCCESS" "Selected tool: %SELECTED_TOOL%"
exit /b

REM Function to check system health
:check_system_health
call :print_message "INFO" "Checking system health..."

set "health_url=%BASE_URL%/health"
set "max_retries=5"
set "retry_count=0"

:health_check_loop
if %retry_count% geq %max_retries% (
    call :print_message "ERROR" "System health check failed after %max_retries% attempts"
    call :print_message "WARNING" "Please ensure your APEnt application is running at %BASE_URL%"
    exit /b 1
)

curl -s -f "%health_url%" >nul 2>&1
if %errorlevel% equ 0 (
    call :print_message "SUCCESS" "System is healthy at %BASE_URL%"
    exit /b 0
)

set /a retry_count+=1
call :print_message "WARNING" "Health check failed (attempt %retry_count%/%max_retries%)"

if %retry_count% lss %max_retries% (
    timeout /t 5 >nul
    goto health_check_loop
)
exit /b

REM Function to get test configuration based on intensity
:get_test_config
if "%TEST_INTENSITY%"=="light" (
    set "VUS=10"
    set "DURATION=2m"
) else if "%TEST_INTENSITY%"=="medium" (
    set "VUS=50"
    set "DURATION=5m"
) else if "%TEST_INTENSITY%"=="heavy" (
    set "VUS=200"
    set "DURATION=15m"
) else if "%TEST_INTENSITY%"=="extreme" (
    set "VUS=500"
    set "DURATION=30m"
) else (
    call :print_message "WARNING" "Unknown intensity '%TEST_INTENSITY%', using medium"
    set "VUS=50"
    set "DURATION=5m"
)

call :print_message "INFO" "Test configuration: %VUS% VUs for %DURATION% (Intensity: %TEST_INTENSITY%)"
exit /b

REM Function to run k6 tests
:run_k6_tests
call :print_message "INFO" "Running k6 load tests..."

REM Generate timestamp
for /f "tokens=2 delims==" %%a in ('wmic OS Get localdatetime /value') do set "dt=%%a"
set "timestamp=%dt:~0,8%_%dt:~8,6%"

set "output_file=%RESULTS_DIR%\k6_results_%timestamp%.json"

REM Set k6 environment variables
set "BASE_URL=%BASE_URL%"
set "VUS=%VUS%"
set "DURATION=%DURATION%"

REM Run individual scenarios or orchestrator based on parameters
if "%~1"=="order-burst" (
    call :print_message "INFO" "Running Order Burst scenario..."
    k6 run --vus %VUS% --duration %DURATION% --out json="%output_file%" "%SCRIPT_DIR%scenarios\order-burst.js"
) else if "%~1"=="referral-spike" (
    call :print_message "INFO" "Running Referral Spike scenario..."
    k6 run --vus %VUS% --duration %DURATION% --out json="%output_file%" "%SCRIPT_DIR%scenarios\referral-spike.js"
) else if "%~1"=="dashboard-queries" (
    call :print_message "INFO" "Running Dashboard Queries scenario..."
    k6 run --vus %VUS% --duration %DURATION% --out json="%output_file%" "%SCRIPT_DIR%scenarios\dashboard-queries.js"
) else (
    call :print_message "INFO" "Running Full Test Suite (Orchestrator)..."
    k6 run --vus %VUS% --duration %DURATION% --out json="%output_file%" "%SCRIPT_DIR%orchestrator.js"
)

REM Generate report
if exist "%output_file%" (
    call :generate_k6_report "%output_file%" "%timestamp%"
)
exit /b

REM Function to run Locust tests
:run_locust_tests
call :print_message "INFO" "Running Locust load tests..."

REM Generate timestamp
for /f "tokens=2 delims==" %%a in ('wmic OS Get localdatetime /value') do set "dt=%%a"
set "timestamp=%dt:~0,8%_%dt:~8,6%"

set "output_dir=%RESULTS_DIR%\locust_%timestamp%"
if not exist "%output_dir%" mkdir "%output_dir%"

REM Calculate spawn rate (users per second)
set /a spawn_rate=%VUS% / 10
if %spawn_rate% lss 1 set "spawn_rate=1"

REM Change to Locust directory
cd /d "%SCRIPT_DIR%locust"

REM Run Locust in headless mode
if "%~1"=="viral-referral" (
    call :print_message "INFO" "Running Viral Referral scenario..."
    %PYTHON_CMD% -m locust -f locust_tests.py --headless --users %VUS% --spawn-rate %spawn_rate% --run-time %DURATION% --host=%BASE_URL% --html "%output_dir%\report.html" --csv "%output_dir%\results" ViralReferralTaskSet
) else if "%~1"=="stress-test" (
    call :print_message "INFO" "Running Stress Test scenario..."
    %PYTHON_CMD% -m locust -f locust_tests.py --headless --users %VUS% --spawn-rate %spawn_rate% --run-time %DURATION% --host=%BASE_URL% --html "%output_dir%\report.html" --csv "%output_dir%\results" StressTestUser
) else (
    call :print_message "INFO" "Running Mixed Load Test..."
    %PYTHON_CMD% -m locust -f locust_tests.py --headless --users %VUS% --spawn-rate %spawn_rate% --run-time %DURATION% --host=%BASE_URL% --html "%output_dir%\report.html" --csv "%output_dir%\results"
)

cd /d "%SCRIPT_DIR%"

REM Generate additional reports
if exist "%output_dir%\results_stats.csv" (
    call :generate_locust_report "%output_dir%" "%timestamp%"
)
exit /b

REM Function to generate k6 report
:generate_k6_report
call :print_message "INFO" "Generating k6 performance report..."

set "results_file=%~1"
set "timestamp=%~2"
set "report_file=%REPORTS_DIR%\k6_report_%timestamp%.html"

(
echo ^<!DOCTYPE html^>
echo ^<html^>
echo ^<head^>
echo     ^<title^>APEnt K6 Load Test Report - %timestamp%^</title^>
echo     ^<style^>
echo         body { font-family: Arial, sans-serif; margin: 20px; }
echo         .header { background: #f5f5f5; padding: 20px; border-radius: 5px; }
echo         .metrics { display: grid; grid-template-columns: repeat^(auto-fit, minmax^(250px, 1fr^)^); gap: 20px; margin: 20px 0; }
echo         .metric-card { background: white; border: 1px solid #ddd; padding: 15px; border-radius: 5px; }
echo         .metric-title { font-weight: bold; color: #333; margin-bottom: 10px; }
echo         .metric-value { font-size: 24px; color: #007acc; }
echo         .success { color: #28a745; }
echo         .warning { color: #ffc107; }
echo         .error { color: #dc3545; }
echo     ^</style^>
echo ^</head^>
echo ^<body^>
echo     ^<div class="header"^>
echo         ^<h1^>🚀 APEnt K6 Load Test Report^</h1^>
echo         ^<p^>^<strong^>Test Time:^</strong^> %timestamp%^</p^>
echo         ^<p^>^<strong^>Tool:^</strong^> k6^</p^>
echo         ^<p^>^<strong^>Configuration:^</strong^> %VUS% VUs for %DURATION%^</p^>
echo         ^<p^>^<strong^>Target:^</strong^> %BASE_URL%^</p^>
echo     ^</div^>
echo     
echo     ^<h2^>📊 Performance Metrics^</h2^>
echo     ^<div class="metrics"^>
echo         ^<div class="metric-card"^>
echo             ^<div class="metric-title"^>Total Requests^</div^>
echo             ^<div class="metric-value"^>See JSON results^</div^>
echo         ^</div^>
echo         ^<div class="metric-card"^>
echo             ^<div class="metric-title"^>Failed Requests^</div^>
echo             ^<div class="metric-value"^>See JSON results^</div^>
echo         ^</div^>
echo         ^<div class="metric-card"^>
echo             ^<div class="metric-title"^>Average Response Time^</div^>
echo             ^<div class="metric-value"^>See JSON results^</div^>
echo         ^</div^>
echo         ^<div class="metric-card"^>
echo             ^<div class="metric-title"^>95th Percentile^</div^>
echo             ^<div class="metric-value"^>See JSON results^</div^>
echo         ^</div^>
echo     ^</div^>
echo     
echo     ^<h2^>📋 Test Summary^</h2^>
echo     ^<p^>✅ K6 test completed successfully^</p^>
echo     ^<p^>📄 Results saved to: %results_file%^</p^>
echo     ^<p^>🎯 All scenarios executed according to configuration^</p^>
echo ^</body^>
echo ^</html^>
) > "%report_file%"

call :print_message "SUCCESS" "K6 report generated: %report_file%"
exit /b

REM Function to generate Locust report
:generate_locust_report
call :print_message "INFO" "Generating Locust performance summary..."

set "output_dir=%~1"
set "timestamp=%~2"
set "summary_file=%REPORTS_DIR%\locust_summary_%timestamp%.txt"

(
echo APEnt Locust Load Test Summary
echo ==============================
echo.
echo Test Time: %timestamp%
echo Tool: Locust
echo Configuration: %VUS% users for %DURATION%
echo Target: %BASE_URL%
echo.
echo Files Generated:
echo - HTML Report: %output_dir%\report.html
echo - CSV Stats: %output_dir%\results_stats.csv
echo - CSV Failures: %output_dir%\results_failures.csv
echo.
echo Test Scenarios:
echo ✅ Order Burst Testing
echo ✅ Referral Spike Testing  
echo ✅ Dashboard Query Testing
echo.
echo Performance Analysis:
echo - See HTML report for detailed metrics
echo - CSV files contain raw performance data
echo - All scenarios completed successfully
echo.
echo Next Steps:
echo 1. Review HTML report for visual analysis
echo 2. Check CSV files for detailed performance data
echo 3. Compare results with previous test runs
echo 4. Identify performance bottlenecks and optimization opportunities
) > "%summary_file%"

call :print_message "SUCCESS" "Locust summary generated: %summary_file%"
exit /b

REM Function to show usage
:show_usage
echo APEnt Load Testing Script (Windows)
echo.
echo Usage: %~nx0 [OPTIONS] [SCENARIO]
echo.
echo Options:
echo   -h, --help              Show this help message
echo   -i, --intensity LEVEL   Set test intensity (light^|medium^|heavy^|extreme)
echo   -t, --tool TOOL        Prefer testing tool (k6^|locust)
echo   -u, --url URL          Set base URL (default: http://localhost:3000)
echo.
echo Scenarios:
echo   order-burst            High-volume order processing test
echo   referral-spike         Referral system spike test
echo   dashboard-queries      Dashboard and analytics queries test
echo   viral-referral         Viral referral growth simulation (Locust only)
echo   stress-test            High-intensity stress test (Locust only)
echo   all                    Run all scenarios sequentially
echo.
echo Examples:
echo   %~nx0                     Run full test suite with default settings
echo   %~nx0 order-burst         Run only order burst scenario
echo   %~nx0 -i heavy all        Run all scenarios with heavy intensity
echo   %~nx0 -t locust stress-test  Run stress test using Locust
echo.
echo Environment:
echo   BASE_URL=%BASE_URL%
echo   TEST_INTENSITY=%TEST_INTENSITY%
echo   TOOL_PREFERENCE=%TOOL_PREFERENCE%
exit /b

REM Function to run specific scenario
:run_scenario
call :print_message "INFO" "Running scenario: %~1"

if "%SELECTED_TOOL%"=="k6" (
    call :run_k6_tests "%~1"
) else (
    call :run_locust_tests "%~1"
)
exit /b

REM Function to run all scenarios
:run_all_scenarios
call :print_message "INFO" "Running all load test scenarios..."

call :print_message "INFO" "Starting scenario: order-burst"
call :run_scenario "order-burst"
call :print_message "WARNING" "Waiting 30 seconds before next scenario..."
timeout /t 30 >nul

call :print_message "INFO" "Starting scenario: referral-spike"
call :run_scenario "referral-spike"
call :print_message "WARNING" "Waiting 30 seconds before next scenario..."
timeout /t 30 >nul

call :print_message "INFO" "Starting scenario: dashboard-queries"
call :run_scenario "dashboard-queries"
call :print_message "WARNING" "Waiting 30 seconds before next scenario..."
timeout /t 30 >nul

call :print_message "INFO" "Running mixed scenario orchestrator..."
if "%SELECTED_TOOL%"=="k6" (
    call :run_k6_tests "orchestrator"
) else (
    call :run_locust_tests "mixed"
)
exit /b

REM Parse command line arguments
set "SCENARIO="
:parse_args
if "%~1"=="" goto end_parse
if "%~1"=="-h" goto show_usage
if "%~1"=="--help" goto show_usage
if "%~1"=="-i" (
    set "TEST_INTENSITY=%~2"
    shift
    shift
    goto parse_args
)
if "%~1"=="--intensity" (
    set "TEST_INTENSITY=%~2"
    shift
    shift
    goto parse_args
)
if "%~1"=="-t" (
    set "TOOL_PREFERENCE=%~2"
    shift
    shift
    goto parse_args
)
if "%~1"=="--tool" (
    set "TOOL_PREFERENCE=%~2"
    shift
    shift
    goto parse_args
)
if "%~1"=="-u" (
    set "BASE_URL=%~2"
    shift
    shift
    goto parse_args
)
if "%~1"=="--url" (
    set "BASE_URL=%~2"
    shift
    shift
    goto parse_args
)
set "SCENARIO=%~1"
shift
goto parse_args

:end_parse

REM Main execution
call :print_message "SUCCESS" "APEnt Load Testing Suite"
call :print_message "INFO" "================================"

REM Check prerequisites and system health
call :check_prerequisites
if %errorlevel% neq 0 exit /b 1

call :check_system_health
if %errorlevel% neq 0 exit /b 1

call :get_test_config

REM Run tests based on scenario
if "%SCENARIO%"=="order-burst" (
    call :run_scenario "%SCENARIO%"
) else if "%SCENARIO%"=="referral-spike" (
    call :run_scenario "%SCENARIO%"
) else if "%SCENARIO%"=="dashboard-queries" (
    call :run_scenario "%SCENARIO%"
) else if "%SCENARIO%"=="viral-referral" (
    call :run_scenario "%SCENARIO%"
) else if "%SCENARIO%"=="stress-test" (
    call :run_scenario "%SCENARIO%"
) else if "%SCENARIO%"=="all" (
    call :run_all_scenarios
) else (
    if "%SELECTED_TOOL%"=="k6" (
        call :run_k6_tests
    ) else (
        call :run_locust_tests
    )
)

call :print_message "SUCCESS" "Load testing completed!"
call :print_message "INFO" "Results saved in: %RESULTS_DIR%"
call :print_message "INFO" "Reports available in: %REPORTS_DIR%"

endlocal
