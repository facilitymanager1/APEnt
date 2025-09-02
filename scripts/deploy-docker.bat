@echo off
REM APEnt Docker Compose Deployment Script for Windows

echo.
echo ===================================
echo    APEnt Docker Deployment
echo ===================================
echo.

REM Check if Docker is running
docker info >nul 2>&1
if errorlevel 1 (
    echo ❌ Docker is not running. Please start Docker Desktop.
    pause
    exit /b 1
)

REM Check if Docker Compose is available
docker compose version >nul 2>&1
if errorlevel 1 (
    echo ❌ Docker Compose is not available. Please install Docker Compose.
    pause
    exit /b 1
)

echo ✅ Docker prerequisites check passed
echo.

REM Check if .env file exists
if not exist ".env" (
    echo ⚠️  .env file not found. Creating from template...
    copy "docker-compose.env" ".env"
    echo.
    echo ⚠️  Please update the .env file with your actual configuration values
    echo    especially passwords, secrets, and API keys before proceeding.
    echo.
    pause
)

echo 🏗️  Building and starting APEnt services...
echo.

REM Build and start services
docker compose up --build -d

if errorlevel 1 (
    echo ❌ Failed to start APEnt services
    pause
    exit /b 1
)

echo.
echo 🎉 APEnt services are starting up!
echo.

REM Wait a moment for services to initialize
echo ⏳ Waiting for services to initialize...
timeout /t 30 /nobreak >nul

REM Check service status
echo 📊 Checking service status...
echo.
docker compose ps

echo.
echo 🔍 Service URLs:
echo   API Gateway: http://localhost:3000
echo   Finance Service: http://localhost:3001
echo   Procurement Service: http://localhost:3002
echo   CRM Service: http://localhost:3003
echo   Audit Service: http://localhost:3004
echo   Tally Sync Service: http://localhost:3005
echo   PostgreSQL: localhost:5432
echo   PostgreSQL Replica: localhost:5433
echo   Redis Cache: localhost:6379
echo   Redis Queue: localhost:6380
echo.

echo 📋 Useful Docker Commands:
echo   View logs: docker compose logs -f [service-name]
echo   Stop services: docker compose down
echo   Restart service: docker compose restart [service-name]
echo   View all logs: docker compose logs
echo.

echo 🏥 Health checks will be performed automatically.
echo    Services may take a few minutes to be fully ready.
echo.

REM Run health checks
echo 🏥 Running initial health checks...
timeout /t 10 /nobreak >nul

REM Check API health
echo Testing API Gateway health...
curl -f http://localhost:3000/health >nul 2>&1
if errorlevel 1 (
    echo ⚠️  API Gateway health check failed - it may still be starting up
) else (
    echo ✅ API Gateway is healthy
)

REM Check database connectivity
echo Testing PostgreSQL connectivity...
docker compose exec postgres-primary pg_isready -U apent_user -d apent >nul 2>&1
if errorlevel 1 (
    echo ⚠️  PostgreSQL connectivity check failed - it may still be starting up
) else (
    echo ✅ PostgreSQL is ready
)

REM Check Redis connectivity
echo Testing Redis connectivity...
docker compose exec redis redis-cli ping >nul 2>&1
if errorlevel 1 (
    echo ⚠️  Redis connectivity check failed - it may still be starting up
) else (
    echo ✅ Redis is ready
)

echo.
echo 🎯 Next Steps:
echo   1. Wait for all services to complete startup (check with: docker compose logs)
echo   2. Run database migrations if needed
echo   3. Access the API at http://localhost:3000
echo   4. Monitor logs with: docker compose logs -f
echo.

echo ✅ APEnt Docker deployment completed!
echo.
pause
