const fs = require('fs');
const path = require('path');

function createSecurityDashboard() {
  const dashboardHTML = `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Security Dashboard - ArgoNode</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 20px; background: #f5f5f5; }
        .container { max-width: 1200px; margin: 0 auto; background: white; padding: 20px; border-radius: 8px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
        .header { text-align: center; margin-bottom: 30px; }
        .header h1 { color: #2c3e50; margin-bottom: 10px; }
        .status-cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 20px; margin-bottom: 30px; }
        .card { padding: 20px; border-radius: 8px; text-align: center; color: white; }
        .card.safe { background: #27ae60; }
        .card.warning { background: #f39c12; }
        .card.danger { background: #e74c3c; }
        .card h3 { margin: 0 0 10px 0; font-size: 2em; }
        .card p { margin: 0; }
        .actions { margin-top: 30px; text-align: center; }
        .btn { display: inline-block; padding: 12px 24px; margin: 0 10px; background: #3498db; color: white; text-decoration: none; border-radius: 5px; border: none; cursor: pointer; }
        .btn:hover { background: #2980b9; }
        .btn.danger { background: #e74c3c; }
        .btn.success { background: #27ae60; }
        .logs { margin-top: 30px; }
        .log-entry { background: #f8f9fa; padding: 15px; margin: 10px 0; border-left: 4px solid #3498db; border-radius: 4px; }
        .timestamp { color: #6c757d; font-size: 0.9em; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🛡️ Security Dashboard</h1>
            <p>ArgoNode Security Monitoring & Patch Management</p>
            <p class="timestamp">Last Updated: ${new Date().toLocaleString()}</p>
        </div>
        
        <div class="status-cards">
            <div class="card safe">
                <h3>0</h3>
                <p>Critical Vulnerabilities</p>
            </div>
            <div class="card warning">
                <h3>2</h3>
                <p>High Priority Issues</p>
            </div>
            <div class="card safe">
                <h3>5</h3>
                <p>Patches Applied Today</p>
            </div>
            <div class="card safe">
                <h3>98%</h3>
                <p>Security Score</p>
            </div>
        </div>
        
        <div class="actions">
            <button class="btn" onclick="runSecurityScan()">🔍 Run Security Scan</button>
            <button class="btn success" onclick="applyPatches()">🔧 Apply Patches</button>
            <button class="btn" onclick="location.reload()">🔄 Refresh Dashboard</button>
            <a href="/api" class="btn">📊 View API</a>
        </div>
        
        <div class="logs">
            <h3>Recent Security Activities</h3>
            <div class="log-entry">
                <div class="timestamp">${new Date().toLocaleString()}</div>
                <div>Security dashboard initialized</div>
            </div>
            <div class="log-entry">
                <div class="timestamp">${new Date(Date.now() - 3600000).toLocaleString()}</div>
                <div>System ready for security demonstration</div>
            </div>
        </div>
    </div>
    
    <script>
        async function runSecurityScan() {
            try {
                const response = await fetch('/api/security/scan', { method: 'POST' });
                const result = await response.json();
                alert('Security scan completed! Found ' + result.vulnerabilities.length + ' vulnerabilities.');
                location.reload();
            } catch (error) {
                alert('Security scan failed: ' + error.message);
            }
        }
        
        async function applyPatches() {
            if (confirm('Apply security patches? This will update vulnerable packages.')) {
                try {
                    const response = await fetch('/api/security/patch', { method: 'POST' });
                    const result = await response.json();
                    alert('Patches applied successfully! Fixed ' + result.cveFixed.length + ' CVEs.');
                    location.reload();
                } catch (error) {
                    alert('Patch application failed: ' + error.message);
                }
            }
        }
        
        // Auto-refresh every 30 seconds
        setTimeout(() => location.reload(), 30000);
    </script>
</body>
</html>`;

  // Ensure patch-logs directory exists
  const patchLogsDir = path.join(__dirname, '..', 'patch-logs');
  if (!fs.existsSync(patchLogsDir)) {
    fs.mkdirSync(patchLogsDir, { recursive: true });
  }

  // Write dashboard file
  const dashboardPath = path.join(patchLogsDir, 'security-dashboard.html');
  fs.writeFileSync(dashboardPath, dashboardHTML);
  
  console.log('✅ Security dashboard created at:', dashboardPath);
  return dashboardPath;
}

if (require.main === module) {
  createSecurityDashboard();
}

module.exports = { createSecurityDashboard };
