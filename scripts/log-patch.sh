#!/bin/bash

PATCH_LOG_DIR="./patch-logs"
PATCH_LOG_FILE="$PATCH_LOG_DIR/patch-history.log"

# Create patch-logs directory if it doesn't exist
mkdir -p "$PATCH_LOG_DIR"

# Function to log patch information
log_patch() {
    local patch_description="$1"
    local timestamp=$(date '+%Y-%m-%d %H:%M:%S %Z')
    local commit_hash=$(git rev-parse HEAD 2>/dev/null || echo "N/A")
    local branch=$(git branch --show-current 2>/dev/null || echo "N/A")
    local author=$(git config user.name 2>/dev/null || echo "Unknown")
    
    echo "========================================" >> "$PATCH_LOG_FILE"
    echo "PATCH APPLIED: $timestamp" >> "$PATCH_LOG_FILE"
    echo "Description: $patch_description" >> "$PATCH_LOG_FILE"
    echo "Author: $author" >> "$PATCH_LOG_FILE"
    echo "Branch: $branch" >> "$PATCH_LOG_FILE"
    echo "Commit Hash: $commit_hash" >> "$PATCH_LOG_FILE"
    echo "Files Changed:" >> "$PATCH_LOG_FILE"
    
    # Log changed files from last commit
    if [ "$commit_hash" != "N/A" ]; then
        git diff --name-only HEAD~1 HEAD >> "$PATCH_LOG_FILE" 2>/dev/null || echo "  Unable to determine changed files" >> "$PATCH_LOG_FILE"
    fi
    
    echo "" >> "$PATCH_LOG_FILE"
}

# Usage: ./scripts/log-patch.sh "Description of the patch"
if [ $# -eq 0 ]; then
    echo "Usage: $0 'patch description'"
    exit 1
fi

log_patch "$1"
echo "Patch logged successfully in $PATCH_LOG_FILE"