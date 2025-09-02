# APEnt Backup System - Windows Usage Guide

## Running Backup Scripts on Windows

Since you're on Windows, here are several ways to use the PostgreSQL backup system:

### Option 1: PowerShell Launcher (Recommended)
Use the PowerShell script for easy Windows integration:

```powershell
# Show help and available commands
.\scripts\backup.ps1 help

# Run a dry-run backup test
.\scripts\backup.ps1 backup full --dry-run

# Run disaster assessment
.\scripts\backup.ps1 assess

# Verify backup integrity
.\scripts\backup.ps1 verify --skip-restore
```

### Option 2: Batch File Launcher
Use the Windows batch file:

```batch
# Show available commands
scripts\backup.bat

# Run backup
scripts\backup.bat backup full --dry-run

# Run assessment
scripts\backup.bat assess
```

### Option 3: Direct Git Bash Execution
If you have Git Bash installed:

```bash
# Navigate to script directory
cd /c/Users/prade/APEnt/scripts/backup

# Run scripts directly
bash postgres-backup.sh --help
bash postgres-backup.sh --dry-run --type full
bash disaster-assessment.sh
```

### Option 4: WSL (Windows Subsystem for Linux)
If you have WSL installed:

```bash
# Copy scripts to WSL environment
cp -r /mnt/c/Users/prade/APEnt/scripts/backup ~/apent-backup

# Run in WSL
cd ~/apent-backup
chmod +x *.sh
./postgres-backup.sh --help
```

## Quick Test Commands

### Test the System (Windows PowerShell)
```powershell
# Test PowerShell launcher
.\scripts\backup.ps1 help

# Test script accessibility  
Get-ChildItem scripts\backup\*.sh | ForEach-Object { Write-Host "✅ $_" -ForegroundColor Green }

# Check if bash is available
where.exe bash
```

### Test Backup Script (Dry Run)
```powershell
# Test backup script without actually running
.\scripts\backup.ps1 backup full --dry-run --verbose
```

## Production Deployment

**Important**: These scripts are designed to run on your Linux production servers, not on Windows development machines.

### For Production Use:
1. Copy the `scripts/backup/` directory to your Linux production server
2. Set up the environment configuration:
   ```bash
   cp scripts/backup/.env.example scripts/backup/.env
   # Edit .env with your production database credentials
   ```
3. Make scripts executable:
   ```bash
   chmod +x scripts/backup/*.sh
   ```
4. Set up automated backups:
   ```bash
   ./scripts/backup/setup-backup-cron.sh
   ```

## Windows Development Testing

For development and testing on Windows, you can:

### 1. Use Docker for Testing
```powershell
# Run PostgreSQL in Docker for testing
docker run --name postgres-test -e POSTGRES_PASSWORD=test123 -p 5432:5432 -d postgres:15

# Test backup scripts against Docker database
$env:DB_HOST="localhost"
$env:DB_PASSWORD="test123" 
.\scripts\backup.ps1 backup full --dry-run
```

### 2. Test Script Logic Only
```powershell
# Test script parameters and help
.\scripts\backup.ps1 backup full --help
.\scripts\backup.ps1 restore --help
.\scripts\backup.ps1 assess
```

## Troubleshooting Windows Issues

### If "bash not found":
1. Install Git for Windows (includes Git Bash)
2. Or install Windows Subsystem for Linux (WSL)
3. Or use these scripts directly on your Linux server

### If scripts don't execute:
1. Check PowerShell execution policy:
   ```powershell
   Get-ExecutionPolicy
   # If Restricted, run as Administrator:
   Set-ExecutionPolicy RemoteSigned
   ```

2. Use full paths if needed:
   ```powershell
   & "C:\Users\prade\APEnt\scripts\backup.ps1" help
   ```

## Next Steps

1. **For Development**: Use the PowerShell/batch launchers to test script logic
2. **For Production**: Deploy the shell scripts to your Linux database servers
3. **For Testing**: Use Docker PostgreSQL instance for safe testing

The backup system is complete and ready for production deployment on your Linux servers!
