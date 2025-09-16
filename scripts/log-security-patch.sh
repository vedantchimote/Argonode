#!/bin/bash

PATCH_LOG_DIR="./patch-logs"
SECURITY_LOG_FILE="$PATCH_LOG_DIR/security-patches.log"
TRIVY_REPORT="./report.json"

# Create patch-logs directory if it doesn't exist
mkdir -p "$PATCH_LOG_DIR"

# Function to log security patch
log_security_patch() {
    local timestamp=$(date '+%Y-%m-%d %H:%M:%S %Z')
    local image_name="$1"
    
    echo "========================================" >> "$SECURITY_LOG_FILE"
    echo "SECURITY SCAN COMPLETED: $timestamp" >> "$SECURITY_LOG_FILE"
    echo "Image: $image_name" >> "$SECURITY_LOG_FILE"
    
    # Parse Trivy JSON report if available
    if [ -f "$TRIVY_REPORT" ]; then
        echo "Vulnerabilities Found:" >> "$SECURITY_LOG_FILE"
        # Extract vulnerability information from JSON report
        jq -r '.Results[]? | select(.Vulnerabilities) | .Vulnerabilities[] | "  - \(.PkgName): \(.VulnerabilityID) (\(.Severity))"' "$TRIVY_REPORT" >> "$SECURITY_LOG_FILE" 2>/dev/null || echo "  Unable to parse vulnerability details" >> "$SECURITY_LOG_FILE"
    fi
    
    echo "" >> "$SECURITY_LOG_FILE"
}

# Usage: ./scripts/log-security-patch.sh "image-name"
IMAGE_NAME="${1:-hpcie-harbornode.pune.cdac.in/argonode/argonode:latest}"
log_security_patch "$IMAGE_NAME"
echo "Security patch scan logged in $SECURITY_LOG_FILE"