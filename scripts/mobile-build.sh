#!/bin/bash

# APEnt Mobile Build and Release Script
# Handles Flutter app building for multiple platforms and deployment to app stores

set -e

# Default values
PLATFORM="all"
BUILD_TYPE="release"
FLAVOR="production"
DRY_RUN=false
DEPLOY_TO_STORES=false
BUILD_NUMBER=""
VERSION_NAME=""

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

log_info() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

log_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

log_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

usage() {
    cat << EOF
Usage: $0 [OPTIONS]

Build and deploy APEnt mobile applications

OPTIONS:
    -p, --platform PLATFORM        Target platform (android|ios|all) [default: all]
    -t, --build-type TYPE          Build type (debug|release) [default: release]
    -f, --flavor FLAVOR            Build flavor (development|staging|production) [default: production]
    -b, --build-number NUMBER      Build number (auto-generated if not provided)
    -v, --version-name VERSION     Version name (from pubspec.yaml if not provided)
    -d, --dry-run                  Build only, don't deploy
    -s, --deploy-to-stores         Deploy to app stores after successful build
    -h, --help                     Show this help message

EXAMPLES:
    $0 --platform android --build-type release --flavor production
    $0 --platform ios --deploy-to-stores
    $0 --dry-run --platform all

EOF
}

parse_args() {
    while [[ $# -gt 0 ]]; do
        case $1 in
            -p|--platform)
                PLATFORM="$2"
                shift 2
                ;;
            -t|--build-type)
                BUILD_TYPE="$2"
                shift 2
                ;;
            -f|--flavor)
                FLAVOR="$2"
                shift 2
                ;;
            -b|--build-number)
                BUILD_NUMBER="$2"
                shift 2
                ;;
            -v|--version-name)
                VERSION_NAME="$2"
                shift 2
                ;;
            -d|--dry-run)
                DRY_RUN=true
                shift
                ;;
            -s|--deploy-to-stores)
                DEPLOY_TO_STORES=true
                shift
                ;;
            -h|--help)
                usage
                exit 0
                ;;
            *)
                log_error "Unknown option: $1"
                usage
                exit 1
                ;;
        esac
    done
}

validate_environment() {
    log_info "Validating build environment..."
    
    # Check if we're in the mobile directory
    if [[ ! -f "pubspec.yaml" ]]; then
        log_error "pubspec.yaml not found. Please run this script from the mobile directory."
        exit 1
    fi
    
    # Check Flutter installation
    if ! command -v flutter &> /dev/null; then
        log_error "Flutter is not installed or not in PATH"
        exit 1
    fi
    
    # Check Flutter doctor
    log_info "Running Flutter doctor..."
    flutter doctor
    
    # Validate platform
    if [[ ! "$PLATFORM" =~ ^(android|ios|all)$ ]]; then
        log_error "Invalid platform: $PLATFORM. Must be 'android', 'ios', or 'all'"
        exit 1
    fi
    
    # Validate build type
    if [[ ! "$BUILD_TYPE" =~ ^(debug|release)$ ]]; then
        log_error "Invalid build type: $BUILD_TYPE. Must be 'debug' or 'release'"
        exit 1
    fi
    
    # Validate flavor
    if [[ ! "$FLAVOR" =~ ^(development|staging|production)$ ]]; then
        log_error "Invalid flavor: $FLAVOR. Must be 'development', 'staging', or 'production'"
        exit 1
    fi
    
    log_success "Environment validation passed"
}

setup_build_info() {
    log_info "Setting up build information..."
    
    # Auto-generate build number if not provided
    if [[ -z "$BUILD_NUMBER" ]]; then
        if [[ -n "$CI_PIPELINE_ID" ]]; then
            BUILD_NUMBER="$CI_PIPELINE_ID"
        elif [[ -n "$GITHUB_RUN_NUMBER" ]]; then
            BUILD_NUMBER="$GITHUB_RUN_NUMBER"
        else
            BUILD_NUMBER="$(date +%Y%m%d%H%M)"
        fi
    fi
    
    # Extract version name from pubspec.yaml if not provided
    if [[ -z "$VERSION_NAME" ]]; then
        VERSION_NAME=$(grep "version:" pubspec.yaml | sed 's/version: //' | sed 's/+.*//')
    fi
    
    log_info "Build Number: $BUILD_NUMBER"
    log_info "Version Name: $VERSION_NAME"
    log_info "Flavor: $FLAVOR"
    log_info "Build Type: $BUILD_TYPE"
}

setup_environment_config() {
    log_info "Setting up environment configuration for flavor: $FLAVOR"
    
    # Set environment-specific variables
    case $FLAVOR in
        development)
            export API_BASE_URL="http://localhost:3001"
            export APP_NAME="APEnt Dev"
            export APP_SUFFIX=".dev"
            ;;
        staging)
            export API_BASE_URL="https://staging-api.apent.com"
            export APP_NAME="APEnt Staging"
            export APP_SUFFIX=".staging"
            ;;
        production)
            export API_BASE_URL="https://api.apent.com"
            export APP_NAME="APEnt"
            export APP_SUFFIX=""
            ;;
    esac
    
    # Create environment config file
    cat > lib/config/environment.dart << EOF
// Auto-generated environment configuration
// DO NOT EDIT MANUALLY

class Environment {
  static const String flavor = '$FLAVOR';
  static const String apiBaseUrl = '$API_BASE_URL';
  static const String appName = '$APP_NAME';
  static const String buildNumber = '$BUILD_NUMBER';
  static const String version = '$VERSION_NAME';
  static const bool isProduction = $([[ "$FLAVOR" == "production" ]] && echo "true" || echo "false");
  static const bool isDevelopment = $([[ "$FLAVOR" == "development" ]] && echo "true" || echo "false");
}
EOF
    
    log_success "Environment configuration created"
}

install_dependencies() {
    log_info "Installing Flutter dependencies..."
    
    flutter clean
    flutter pub get
    
    # Generate code if needed
    if grep -q "build_runner" pubspec.yaml; then
        log_info "Running code generation..."
        flutter packages pub run build_runner build --delete-conflicting-outputs
    fi
    
    log_success "Dependencies installed"
}

run_tests() {
    if [[ "$BUILD_TYPE" == "release" ]]; then
        log_info "Running Flutter tests..."
        
        flutter analyze
        flutter test --coverage
        
        log_success "Tests passed"
    else
        log_info "Skipping tests for debug build"
    fi
}

build_android() {
    if [[ "$PLATFORM" != "android" ]] && [[ "$PLATFORM" != "all" ]]; then
        return
    fi
    
    log_info "Building Android application..."
    
    local build_args=("--$BUILD_TYPE")
    build_args+=("--build-number=$BUILD_NUMBER")
    build_args+=("--build-name=$VERSION_NAME")
    build_args+=("--flavor=$FLAVOR")
    
    if [[ "$DRY_RUN" == true ]]; then
        log_info "[DRY RUN] Would run: flutter build apk ${build_args[*]}"
        log_info "[DRY RUN] Would run: flutter build appbundle ${build_args[*]}"
        return
    fi
    
    # Build APK
    log_info "Building APK..."
    flutter build apk "${build_args[@]}"
    
    # Build App Bundle for Play Store
    if [[ "$BUILD_TYPE" == "release" ]]; then
        log_info "Building App Bundle..."
        flutter build appbundle "${build_args[@]}"
    fi
    
    # List built files
    log_success "Android build completed. Files:"
    find build/app/outputs -name "*.apk" -o -name "*.aab" | while read -r file; do
        log_info "  📱 $file ($(du -h "$file" | cut -f1))"
    done
}

build_ios() {
    if [[ "$PLATFORM" != "ios" ]] && [[ "$PLATFORM" != "all" ]]; then
        return
    fi
    
    # Check if we're on macOS
    if [[ "$OSTYPE" != "darwin"* ]]; then
        log_warning "iOS builds require macOS. Skipping iOS build."
        return
    fi
    
    log_info "Building iOS application..."
    
    local build_args=("--$BUILD_TYPE")
    build_args+=("--build-number=$BUILD_NUMBER")
    build_args+=("--build-name=$VERSION_NAME")
    
    if [[ "$DRY_RUN" == true ]]; then
        log_info "[DRY RUN] Would run: flutter build ios ${build_args[*]}"
        return
    fi
    
    # Build iOS
    flutter build ios "${build_args[@]}" --no-codesign
    
    # Build IPA if release
    if [[ "$BUILD_TYPE" == "release" ]]; then
        log_info "Building IPA..."
        flutter build ipa "${build_args[@]}"
        
        log_success "iOS build completed. Files:"
        find build/ios -name "*.ipa" | while read -r file; do
            log_info "  📱 $file ($(du -h "$file" | cut -f1))"
        done
    fi
}

deploy_to_google_play() {
    if [[ "$DEPLOY_TO_STORES" != true ]] || [[ "$PLATFORM" == "ios" ]] || [[ "$BUILD_TYPE" != "release" ]]; then
        return
    fi
    
    log_info "Deploying to Google Play Store..."
    
    local aab_file="build/app/outputs/bundle/${FLAVOR}Release/app-${FLAVOR}-release.aab"
    
    if [[ ! -f "$aab_file" ]]; then
        log_error "App Bundle not found: $aab_file"
        return 1
    fi
    
    if [[ "$DRY_RUN" == true ]]; then
        log_info "[DRY RUN] Would deploy $aab_file to Google Play"
        return
    fi
    
    # Check if Google Play CLI is available
    if ! command -v google-play-cli &> /dev/null; then
        log_warning "Google Play CLI not found. Please deploy manually."
        return
    fi
    
    # Deploy to internal testing track
    google-play-cli upload \
        --package-name "com.apent.mobile${APP_SUFFIX}" \
        --aab "$aab_file" \
        --track internal \
        --release-notes "Automated build $BUILD_NUMBER"
    
    log_success "Deployed to Google Play internal testing track"
}

deploy_to_app_store() {
    if [[ "$DEPLOY_TO_STORES" != true ]] || [[ "$PLATFORM" == "android" ]] || [[ "$BUILD_TYPE" != "release" ]]; then
        return
    fi
    
    if [[ "$OSTYPE" != "darwin"* ]]; then
        log_warning "iOS deployment requires macOS. Skipping App Store deployment."
        return
    fi
    
    log_info "Deploying to Apple App Store..."
    
    local ipa_file="build/ios/ipa/apent_mobile.ipa"
    
    if [[ ! -f "$ipa_file" ]]; then
        log_error "IPA file not found: $ipa_file"
        return 1
    fi
    
    if [[ "$DRY_RUN" == true ]]; then
        log_info "[DRY RUN] Would deploy $ipa_file to App Store Connect"
        return
    fi
    
    # Upload to App Store Connect
    xcrun altool --upload-app \
        --type ios \
        --file "$ipa_file" \
        --username "$APPLE_ID_EMAIL" \
        --password "$APPLE_APP_SPECIFIC_PASSWORD"
    
    log_success "Uploaded to App Store Connect"
}

create_build_artifacts() {
    log_info "Creating build artifacts..."
    
    local artifacts_dir="build-artifacts-$(date +%Y%m%d-%H%M%S)"
    mkdir -p "$artifacts_dir"
    
    # Copy Android artifacts
    if [[ -d "build/app/outputs" ]]; then
        cp -r build/app/outputs "$artifacts_dir/android-outputs"
    fi
    
    # Copy iOS artifacts
    if [[ -d "build/ios" ]] && [[ "$OSTYPE" == "darwin"* ]]; then
        mkdir -p "$artifacts_dir/ios-outputs"
        find build/ios -name "*.ipa" -exec cp {} "$artifacts_dir/ios-outputs/" \;
    fi
    
    # Create build info file
    cat > "$artifacts_dir/build-info.json" << EOF
{
    "buildNumber": "$BUILD_NUMBER",
    "versionName": "$VERSION_NAME",
    "flavor": "$FLAVOR",
    "buildType": "$BUILD_TYPE",
    "platform": "$PLATFORM",
    "timestamp": "$(date -u +%Y-%m-%dT%H:%M:%SZ)",
    "gitCommit": "$(git rev-parse HEAD)",
    "gitBranch": "$(git rev-parse --abbrev-ref HEAD)"
}
EOF
    
    log_success "Build artifacts created in: $artifacts_dir"
    
    # Create archive if not in CI
    if [[ -z "$CI" ]]; then
        tar -czf "${artifacts_dir}.tar.gz" "$artifacts_dir"
        rm -rf "$artifacts_dir"
        log_success "Archive created: ${artifacts_dir}.tar.gz"
    fi
}

send_notification() {
    local status=$1
    local emoji="📱"
    
    case $status in
        success) emoji="✅" ;;
        failure) emoji="❌" ;;
    esac
    
    if [[ -n "$SLACK_WEBHOOK_URL" ]]; then
        curl -X POST -H 'Content-type: application/json' \
            --data "{
                \"text\":\"$emoji APEnt Mobile Build $status\",
                \"attachments\":[{
                    \"color\":\"$([[ $status == "success" ]] && echo "good" || echo "danger")\",
                    \"fields\":[
                        {\"title\":\"Platform\",\"value\":\"$PLATFORM\",\"short\":true},
                        {\"title\":\"Flavor\",\"value\":\"$FLAVOR\",\"short\":true},
                        {\"title\":\"Build Number\",\"value\":\"$BUILD_NUMBER\",\"short\":true},
                        {\"title\":\"Version\",\"value\":\"$VERSION_NAME\",\"short\":true}
                    ]
                }]
            }" \
            "$SLACK_WEBHOOK_URL" &> /dev/null || true
    fi
}

main() {
    log_info "Starting APEnt mobile build process"
    
    parse_args "$@"
    validate_environment
    setup_build_info
    setup_environment_config
    install_dependencies
    run_tests
    build_android
    build_ios
    deploy_to_google_play
    deploy_to_app_store
    create_build_artifacts
    
    send_notification "success"
    log_success "Mobile build process completed successfully"
}

# Trap errors
trap 'send_notification "failure"; log_error "Mobile build failed"' ERR

# Change to mobile directory if not already there
if [[ -d "mobile" ]] && [[ ! -f "pubspec.yaml" ]]; then
    cd mobile
fi

# Run main function
main "$@"
