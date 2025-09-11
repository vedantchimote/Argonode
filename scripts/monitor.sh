
#!/bin/bash

echo "🔍 ArgoNode Monitoring Dashboard"
echo "================================"

while true; do
    clear
    echo "🔍 ArgoNode Monitoring Dashboard - $(date)"
    echo "================================"
    
    echo "📊 Pod Status:"
    kubectl get pods -n argonode -o wide
    
    echo -e "\n🌐 Service Status:"
    kubectl get svc -n argonode
    
    echo -e "\n📈 Resource Usage:"
    kubectl top pods -n argonode 2>/dev/null || echo "Metrics server not available"
    
    echo -e "\n🔄 Recent Pod Events:"
    kubectl get events -n argonode --sort-by='.lastTimestamp' | tail -5
    
    echo -e "\n⏱️  Next update in 30 seconds... (Ctrl+C to exit)"
    sleep 30
done
