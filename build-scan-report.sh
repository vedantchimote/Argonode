#!/bin/bash
# File: /c/Users/hp/Desktop/Argo/argonode/scripts/build-scan-report.sh

# Rebuild Docker image
docker build -t hpcie-harbornode.pune.cdac.in/argonode/argonode:latest .

# Scan again to verify fix
npm run scan:security

# Generate full HTML dashboard
node scripts/generate-security-report.js