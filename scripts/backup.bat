@echo off
REM APEnt PostgreSQL Backup System - Windows Launcher
REM This batch file allows running the backup scripts on Windows

setlocal EnableDelayedExpansion

REM Check if bash is available
where bash >nul 2>&1
if %ERRORLEVEL% neq 0 (
    echo ERROR: Bash is not available. Please install Git Bash or WSL.
    echo You can also run these scripts on your Linux production server.
    pause
    exit /b 1
)

REM Set script directory
set SCRIPT_DIR=%~dp0
set BACKUP_DIR=%SCRIPT_DIR%backup

echo ================================
echo APEnt PostgreSQL Backup System
echo ================================
echo.

if "%1"=="" (
    echo Usage: %0 [command] [options]
    echo.
    echo Available commands:
    echo   backup [full^|incremental^|wal]    - Run backup
    echo   restore [options]                   - Run restore
    echo   assess                             - Disaster assessment
    echo   verify                             - Verify backups
    echo   setup                              - Setup cron jobs
    echo   help                               - Show help
    echo.
    echo Examples:
    echo   %0 backup full
    echo   %0 restore --dry-run --mode immediate
    echo   %0 assess
    echo   %0 verify
    echo.
    goto :end
)

if "%1"=="backup" (
    if "%2"=="" (
        set BACKUP_TYPE=full
    ) else (
        set BACKUP_TYPE=%2
    )
    echo Running !BACKUP_TYPE! backup...
    bash "%BACKUP_DIR%\postgres-backup.sh" --type !BACKUP_TYPE! %3 %4 %5 %6 %7 %8 %9
    goto :end
)

if "%1"=="restore" (
    echo Running PostgreSQL restore...
    bash "%BACKUP_DIR%\postgres-restore.sh" %2 %3 %4 %5 %6 %7 %8 %9
    goto :end
)

if "%1"=="assess" (
    echo Running disaster assessment...
    bash "%BACKUP_DIR%\disaster-assessment.sh" %2 %3 %4 %5 %6 %7 %8 %9
    goto :end
)

if "%1"=="verify" (
    echo Running backup verification...
    bash "%BACKUP_DIR%\verify-backup.sh" %2 %3 %4 %5 %6 %7 %8 %9
    goto :end
)

if "%1"=="setup" (
    echo Setting up automated backups...
    bash "%BACKUP_DIR%\setup-backup-cron.sh" %2 %3 %4 %5 %6 %7 %8 %9
    goto :end
)

if "%1"=="help" (
    echo Showing detailed help...
    bash "%BACKUP_DIR%\postgres-backup.sh" --help
    goto :end
)

echo Unknown command: %1
echo Run '%0' without arguments to see available commands.

:end
echo.
echo Script execution completed.
if "%1" neq "help" pause
