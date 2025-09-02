# APEnt PostgreSQL Backup System - PowerShell Launcher
# This script allows running the backup scripts on Windows using PowerShell

param(
    [Parameter(Position=0)]
    [ValidateSet("backup", "restore", "assess", "verify", "setup", "help", "")]
    [string]$Command = "",
    
    [Parameter(Position=1)]
    [string]$SubCommand = "",
    
    [Parameter(ValueFromRemainingArguments)]
    [string[]]$RemainingArgs = @()
)

function Show-Help {
    Write-Host "================================" -ForegroundColor Green
    Write-Host "APEnt PostgreSQL Backup System" -ForegroundColor Green  
    Write-Host "================================" -ForegroundColor Green
    Write-Host ""
    Write-Host "Usage: .\backup.ps1 [command] [options]" -ForegroundColor Yellow
    Write-Host ""
    Write-Host "Available commands:" -ForegroundColor Cyan
    Write-Host "  backup [full|incremental|wal]    - Run backup" -ForegroundColor White
    Write-Host "  restore [options]                 - Run restore" -ForegroundColor White
    Write-Host "  assess                           - Disaster assessment" -ForegroundColor White
    Write-Host "  verify                           - Verify backups" -ForegroundColor White
    Write-Host "  setup                            - Setup cron jobs" -ForegroundColor White
    Write-Host "  help                             - Show help" -ForegroundColor White
    Write-Host ""
    Write-Host "Examples:" -ForegroundColor Cyan
    Write-Host "  .\backup.ps1 backup full" -ForegroundColor Gray
    Write-Host "  .\backup.ps1 restore --dry-run --mode immediate" -ForegroundColor Gray
    Write-Host "  .\backup.ps1 assess" -ForegroundColor Gray
    Write-Host "  .\backup.ps1 verify" -ForegroundColor Gray
    Write-Host ""
}

function Test-BashAvailability {
    try {
        $bashPath = Get-Command bash -ErrorAction Stop
        return $bashPath.Source
    }
    catch {
        Write-Error "Bash is not available. Please install Git Bash, WSL, or run on Linux production server."
        Write-Host ""
        Write-Host "Options to get bash on Windows:" -ForegroundColor Yellow
        Write-Host "1. Install Git for Windows (includes Git Bash)" -ForegroundColor White
        Write-Host "2. Install Windows Subsystem for Linux (WSL)" -ForegroundColor White
        Write-Host "3. Use these scripts directly on your Linux production server" -ForegroundColor White
        return $null
    }
}

function Invoke-BackupScript {
    param(
        [string]$ScriptName,
        [string[]]$Arguments
    )
    
    $bashPath = Test-BashAvailability
    if (-not $bashPath) {
        return $false
    }
    
    $scriptDir = Split-Path -Parent $MyInvocation.ScriptName
    $scriptPath = Join-Path $scriptDir "backup\$ScriptName"
    
    if (-not (Test-Path $scriptPath)) {
        Write-Error "Script not found: $scriptPath"
        return $false
    }
    
    Write-Host "Executing: $ScriptName" -ForegroundColor Green
    Write-Host "Arguments: $($Arguments -join ' ')" -ForegroundColor Gray
    Write-Host ""
    
    # Convert Windows path to WSL/bash compatible path if needed
    $scriptPathBash = $scriptPath -replace '\\', '/' -replace 'C:', '/mnt/c'
    
    try {
        & $bashPath $scriptPathBash @Arguments
        $exitCode = $LASTEXITCODE
        
        if ($exitCode -eq 0) {
            Write-Host ""
            Write-Host "✅ Script completed successfully" -ForegroundColor Green
        } else {
            Write-Host ""
            Write-Host "❌ Script failed with exit code: $exitCode" -ForegroundColor Red
        }
        
        return $exitCode -eq 0
    }
    catch {
        Write-Error "Failed to execute script: $_"
        return $false
    }
}

# Main script logic
if ($Command -eq "" -or $Command -eq "help") {
    Show-Help
    return
}

$scriptDir = Split-Path -Parent $MyInvocation.ScriptName

switch ($Command) {
    "backup" {
        $backupType = if ($SubCommand) { $SubCommand } else { "full" }
        $args = @("--type", $backupType) + $RemainingArgs
        Invoke-BackupScript "postgres-backup.sh" $args
    }
    
    "restore" {
        $args = if ($SubCommand) { @($SubCommand) + $RemainingArgs } else { $RemainingArgs }
        Invoke-BackupScript "postgres-restore.sh" $args
    }
    
    "assess" {
        $args = if ($SubCommand) { @($SubCommand) + $RemainingArgs } else { $RemainingArgs }
        Invoke-BackupScript "disaster-assessment.sh" $args
    }
    
    "verify" {
        $args = if ($SubCommand) { @($SubCommand) + $RemainingArgs } else { $RemainingArgs }
        Invoke-BackupScript "verify-backup.sh" $args
    }
    
    "setup" {
        $args = if ($SubCommand) { @($SubCommand) + $RemainingArgs } else { $RemainingArgs }
        Invoke-BackupScript "setup-backup-cron.sh" $args
    }
    
    default {
        Write-Error "Unknown command: $Command"
        Show-Help
    }
}

Write-Host ""
Write-Host "For detailed documentation, see:" -ForegroundColor Cyan
Write-Host "  scripts/backup/README.md" -ForegroundColor White
Write-Host "  docs/DISASTER_RECOVERY_PLAYBOOK.md" -ForegroundColor White
