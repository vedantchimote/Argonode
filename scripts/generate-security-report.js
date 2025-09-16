const fs = require('fs');
const path = require('path');

class SecurityReportGenerator {
  constructor() {
    this.logFile = path.join(__dirname, '../patch-logs/security-patches.log');
    this.outputFile = path.join(__dirname, '../patch-logs/security-dashboard.html');
  }

  parseSecurityLogs() {
    try {
      if (!fs.existsSync(this.logFile)) {
        return [];
      }

      const content = fs.readFileSync(this.logFile, 'utf8');
      const scans = content.split('========================================\n')
        .filter(scan => scan.trim().length > 0)
        .map(scan => this.parseScanEntry(scan.trim()))
        .filter(scan => scan !== null)
        .reverse(); // Most recent first

      return scans;
    } catch (error) {
      console.error('Error parsing security logs:', error);
      return [];
    }
  }

  parseScanEntry(scanText) {
    try {
      const lines = scanText.split('\n');
      const scan = {
        timestamp: '',
        image: '',
        podMachine: '',
        vulnerabilities: [],
        summary: {
          total: 0,
          critical: 0,
          high: 0,
          medium: 0,
          low: 0
        },
        packagesNeedingUpdate: [],
        htmlReportSize: 0
      };

      let currentSection = '';
      
      for (const line of lines) {
        const trimmedLine = line.trim();
        
        if (trimmedLine.startsWith('SECURITY SCAN COMPLETED:')) {
          scan.timestamp = trimmedLine.split(': ')[1];
        } else if (trimmedLine.startsWith('Image:')) {
          scan.image = trimmedLine.split(': ')[1];
        } else if (trimmedLine.startsWith('Pod/Machine:')) {
          scan.podMachine = trimmedLine.split(': ')[1];
        } else if (trimmedLine === 'Vulnerabilities Found:') {
          currentSection = 'vulnerabilities';
        } else if (trimmedLine.startsWith('Summary:')) {
          const match = trimmedLine.match(/(\d+) total vulnerabilities/);
          if (match) scan.summary.total = parseInt(match[1]);
          currentSection = 'summary';
        } else if (trimmedLine === 'Packages needing updates:') {
          currentSection = 'packages';
        } else if (trimmedLine.startsWith('HTML report generated:')) {
          const match = trimmedLine.match(/(\d+) bytes/);
          if (match) scan.htmlReportSize = parseInt(match[1]);
        } else if (currentSection === 'vulnerabilities' && trimmedLine.startsWith('- ')) {
          const vulnMatch = trimmedLine.match(/- (.+?): (.+?) \((.+?)\)/);
          if (vulnMatch) {
            scan.vulnerabilities.push({
              package: vulnMatch[1],
              cve: vulnMatch[2],
              severity: vulnMatch[3]
            });
          }
        } else if (currentSection === 'summary') {
          const criticalMatch = trimmedLine.match(/- Critical: (\d+)/);
          const highMatch = trimmedLine.match(/- High: (\d+)/);
          const mediumMatch = trimmedLine.match(/- Medium: (\d+)/);
          const lowMatch = trimmedLine.match(/- Low: (\d+)/);
          
          if (criticalMatch) scan.summary.critical = parseInt(criticalMatch[1]);
          if (highMatch) scan.summary.high = parseInt(highMatch[1]);
          if (mediumMatch) scan.summary.medium = parseInt(mediumMatch[1]);
          if (lowMatch) scan.summary.low = parseInt(lowMatch[1]);
        } else if (currentSection === 'packages' && trimmedLine.startsWith('- ')) {
          const pkgMatch = trimmedLine.match(/- (.+?): (.+?) -> (.+)/);
          if (pkgMatch) {
            scan.packagesNeedingUpdate.push({
              package: pkgMatch[1],
              currentVersion: pkgMatch[2],
              fixedVersions: pkgMatch[3]
            });
          }
        }
      }

      return scan;
    } catch (error) {
      console.error('Error parsing scan entry:', error);
      return null;
    }
  }

  generateTrendData(scans) {
    return scans.slice(0, 10).reverse().map((scan, index) => ({
      scanNumber: index + 1,
      timestamp: scan.timestamp,
      total: scan.summary.total,
      critical: scan.summary.critical,
      high: scan.summary.high,
      medium: scan.summary.medium,
      low: scan.summary.low
    }));
  }

  generateHTML(scans) {
    const trendData = this.generateTrendData(scans);
    const latestScan = scans[0] || {};
    const previousScan = scans[1] || {};
    
    // Calculate improvements
    const improvement = {
      total: (previousScan.summary?.total || 0) - (latestScan.summary?.total || 0),
      critical: (previousScan.summary?.critical || 0) - (latestScan.summary?.critical || 0),
      high: (previousScan.summary?.high || 0) - (latestScan.summary?.high || 0),
      medium: (previousScan.summary?.medium || 0) - (latestScan.summary?.medium || 0),
      low: (previousScan.summary?.low || 0) - (latestScan.summary?.low || 0)
    };

    return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Security Patch Dashboard - ArgoNode</title>
    <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }
        
        body {
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            min-height: 100vh;
            padding: 20px;
        }
        
        .container {
            max-width: 1400px;
            margin: 0 auto;
            background: white;
            border-radius: 15px;
            box-shadow: 0 20px 40px rgba(0,0,0,0.1);
            overflow: hidden;
        }
        
        .header {
            background: linear-gradient(135deg, #2c3e50 0%, #34495e 100%);
            color: white;
            padding: 30px;
            text-align: center;
        }
        
        .header h1 {
            font-size: 2.5em;
            margin-bottom: 10px;
        }
        
        .header p {
            font-size: 1.1em;
            opacity: 0.9;
        }
        
        .dashboard {
            padding: 30px;
        }
        
        .stats-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
            gap: 20px;
            margin-bottom: 30px;
        }
        
        .stat-card {
            background: white;
            border-radius: 10px;
            padding: 25px;
            box-shadow: 0 5px 15px rgba(0,0,0,0.08);
            border-left: 5px solid;
            transition: transform 0.3s ease;
        }
        
        .stat-card:hover {
            transform: translateY(-5px);
        }
        
        .stat-card.total { border-left-color: #3498db; }
        .stat-card.critical { border-left-color: #e74c3c; }
        .stat-card.high { border-left-color: #f39c12; }
        .stat-card.medium { border-left-color: #f1c40f; }
        .stat-card.low { border-left-color: #2ecc71; }
        
        .stat-number {
            font-size: 2.5em;
            font-weight: bold;
            margin-bottom: 5px;
        }
        
        .stat-label {
            color: #7f8c8d;
            font-size: 0.9em;
            text-transform: uppercase;
            letter-spacing: 1px;
        }
        
        .improvement {
            font-size: 0.8em;
            margin-top: 5px;
            padding: 3px 8px;
            border-radius: 12px;
            display: inline-block;
        }
        
        .improvement.positive {
            background: #d5f4e6;
            color: #27ae60;
        }
        
        .improvement.negative {
            background: #fadbd8;
            color: #e74c3c;
        }
        
        .improvement.neutral {
            background: #f8f9fa;
            color: #6c757d;
        }
        
        .charts-section {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 30px;
            margin-bottom: 30px;
        }
        
        .chart-container {
            background: white;
            border-radius: 10px;
            padding: 25px;
            box-shadow: 0 5px 15px rgba(0,0,0,0.08);
        }
        
        .chart-title {
            font-size: 1.3em;
            margin-bottom: 20px;
            color: #2c3e50;
            text-align: center;
        }
        
        .scans-table {
            background: white;
            border-radius: 10px;
            box-shadow: 0 5px 15px rgba(0,0,0,0.08);
            overflow: hidden;
        }
        
        .table-header {
            background: #34495e;
            color: white;
            padding: 20px;
            font-size: 1.2em;
        }
        
        table {
            width: 100%;
            border-collapse: collapse;
        }
        
        th, td {
            padding: 15px;
            text-align: left;
            border-bottom: 1px solid #ecf0f1;
        }
        
        th {
            background: #f8f9fa;
            font-weight: 600;
            color: #2c3e50;
        }
        
        tr:hover {
            background: #f8f9fa;
        }
        
        .severity-badge {
            padding: 4px 8px;
            border-radius: 12px;
            font-size: 0.8em;
            font-weight: bold;
            text-transform: uppercase;
        }
        
        .severity-critical { background: #e74c3c; color: white; }
        .severity-high { background: #f39c12; color: white; }
        .severity-medium { background: #f1c40f; color: #2c3e50; }
        .severity-low { background: #2ecc71; color: white; }
        
        .vulnerability-list {
            max-height: 200px;
            overflow-y: auto;
            font-size: 0.9em;
        }
        
        .vulnerability-item {
            margin-bottom: 5px;
            padding: 5px;
            background: #f8f9fa;
            border-radius: 5px;
        }
        
                .package-updates {
            font-size: 0.9em;
            max-height: 150px;
            overflow-y: auto;
        }
        
        .package-item {
            margin-bottom: 8px;
            padding: 8px;
            background: #fff3cd;
            border-left: 3px solid #ffc107;
            border-radius: 3px;
        }
        
        .package-name {
            font-weight: bold;
            color: #856404;
        }
        
        .version-info {
            font-size: 0.8em;
            color: #6c757d;
            margin-top: 2px;
        }
        
        .timestamp {
            font-size: 0.9em;
            color: #6c757d;
        }
        
        .no-data {
            text-align: center;
            color: #6c757d;
            font-style: italic;
            padding: 40px;
        }
        
        @media (max-width: 768px) {
            .charts-section {
                grid-template-columns: 1fr;
            }
            
            .stats-grid {
                grid-template-columns: 1fr;
            }
            
            .container {
                margin: 10px;
                border-radius: 10px;
            }
            
            .dashboard {
                padding: 20px;
            }
        }
        
        .refresh-info {
            background: #e8f4fd;
            border: 1px solid #bee5eb;
            border-radius: 8px;
            padding: 15px;
            margin-bottom: 20px;
            text-align: center;
            color: #0c5460;
        }
        
        .export-buttons {
            text-align: center;
            margin-bottom: 20px;
        }
        
        .btn {
            background: #3498db;
            color: white;
            border: none;
            padding: 10px 20px;
            border-radius: 5px;
            cursor: pointer;
            margin: 0 5px;
            font-size: 0.9em;
            transition: background 0.3s ease;
        }
        
        .btn:hover {
            background: #2980b9;
        }
        
        .btn.secondary {
            background: #95a5a6;
        }
        
        .btn.secondary:hover {
            background: #7f8c8d;
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🛡️ Security Patch Dashboard</h1>
            <p>ArgoNode Security Vulnerability Tracking & Patch Management</p>
            <p class="timestamp">Last Updated: ${new Date().toLocaleString()}</p>
        </div>
        
        <div class="dashboard">
            <div class="refresh-info">
                📊 This dashboard shows security scan history from your patch logs. 
                Run <code>npm run scan:security</code> to update with latest scan results.
            </div>
            
            <div class="export-buttons">
                <button class="btn" onclick="window.print()">🖨️ Print Report</button>
                <button class="btn secondary" onclick="exportToCSV()">📊 Export CSV</button>
                <button class="btn secondary" onclick="location.reload()">🔄 Refresh</button>
            </div>
            
            <!-- Current Status Cards -->
            <div class="stats-grid">
                <div class="stat-card total">
                    <div class="stat-number" style="color: #3498db;">${latestScan.summary?.total || 0}</div>
                    <div class="stat-label">Total Vulnerabilities</div>
                    ${this.getImprovementBadge(improvement.total)}
                </div>
                <div class="stat-card critical">
                    <div class="stat-number" style="color: #e74c3c;">${latestScan.summary?.critical || 0}</div>
                    <div class="stat-label">Critical</div>
                    ${this.getImprovementBadge(improvement.critical)}
                </div>
                <div class="stat-card high">
                    <div class="stat-number" style="color: #f39c12;">${latestScan.summary?.high || 0}</div>
                    <div class="stat-label">High</div>
                    ${this.getImprovementBadge(improvement.high)}
                </div>
                <div class="stat-card medium">
                    <div class="stat-number" style="color: #f1c40f;">${latestScan.summary?.medium || 0}</div>
                    <div class="stat-label">Medium</div>
                    ${this.getImprovementBadge(improvement.medium)}
                </div>
                <div class="stat-card low">
                    <div class="stat-number" style="color: #2ecc71;">${latestScan.summary?.low || 0}</div>
                    <div class="stat-label">Low</div>
                    ${this.getImprovementBadge(improvement.low)}
                </div>
            </div>
            
            <!-- Charts Section -->
            <div class="charts-section">
                <div class="chart-container">
                    <div class="chart-title">📈 Vulnerability Trends (Last 10 Scans)</div>
                    <canvas id="trendChart" width="400" height="200"></canvas>
                </div>
                <div class="chart-container">
                    <div class="chart-title">🎯 Current Severity Distribution</div>
                    <canvas id="severityChart" width="400" height="200"></canvas>
                </div>
            </div>
            
            <!-- Detailed Scans Table -->
            <div class="scans-table">
                <div class="table-header">
                    📋 Security Scan History (${scans.length} scans)
                </div>
                ${scans.length > 0 ? `
                <table>
                    <thead>
                        <tr>
                            <th>Timestamp</th>
                            <th>Image</th>
                            <th>Vulnerabilities</th>
                            <th>Packages to Update</th>
                            <th>Summary</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${scans.slice(0, 20).map(scan => `
                        <tr>
                            <td class="timestamp">${scan.timestamp}</td>
                            <td style="font-size: 0.8em; max-width: 200px; word-break: break-all;">${scan.image}</td>
                            <td>
                                <div class="vulnerability-list">
                                    ${scan.vulnerabilities.length > 0 ? 
                                        scan.vulnerabilities.map(vuln => `
                                        <div class="vulnerability-item">
                                            <strong>${vuln.package}</strong>: ${vuln.cve}
                                            <span class="severity-badge severity-${vuln.severity.toLowerCase()}">${vuln.severity}</span>
                                        </div>
                                        `).join('') 
                                        : '<div class="no-data">No vulnerabilities found</div>'
                                    }
                                </div>
                            </td>
                            <td>
                                <div class="package-updates">
                                    ${scan.packagesNeedingUpdate.length > 0 ? 
                                        scan.packagesNeedingUpdate.map(pkg => `
                                        <div class="package-item">
                                            <div class="package-name">${pkg.package}</div>
                                            <div class="version-info">${pkg.currentVersion} → ${pkg.fixedVersions}</div>
                                        </div>
                                        `).join('') 
                                        : '<div class="no-data">All packages up to date</div>'
                                    }
                                </div>
                            </td>
                            <td>
                                <div style="font-size: 0.9em;">
                                    <div><strong>Total:</strong> ${scan.summary.total}</div>
                                    ${scan.summary.critical > 0 ? `<div style="color: #e74c3c;"><strong>Critical:</strong> ${scan.summary.critical}</div>` : ''}
                                    ${scan.summary.high > 0 ? `<div style="color: #f39c12;"><strong>High:</strong> ${scan.summary.high}</div>` : ''}
                                    ${scan.summary.medium > 0 ? `<div style="color: #f1c40f;"><strong>Medium:</strong> ${scan.summary.medium}</div>` : ''}
                                    ${scan.summary.low > 0 ? `<div style="color: #2ecc71;"><strong>Low:</strong> ${scan.summary.low}</div>` : ''}
                                </div>
                            </td>
                        </tr>
                        `).join('')}
                    </tbody>
                </table>
                ` : '<div class="no-data">No security scans found. Run <code>npm run scan:security</code> to generate your first scan.</div>'}
            </div>
        </div>
    </div>
    
    <script>
        // Trend Chart
        const trendCtx = document.getElementById('trendChart').getContext('2d');
        const trendData = ${JSON.stringify(trendData)};
        
        new Chart(trendCtx, {
            type: 'line',
            data: {
                labels: trendData.map(d => d.timestamp.split(' ')[0]), // Just date part
                datasets: [
                    {
                        label: 'Critical',
                        data: trendData.map(d => d.critical),
                        borderColor: '#e74c3c',
                        backgroundColor: 'rgba(231, 76, 60, 0.1)',
                        tension: 0.4
                    },
                    {
                        label: 'High',
                        data: trendData.map(d => d.high),
                        borderColor: '#f39c12',
                        backgroundColor: 'rgba(243, 156, 18, 0.1)',
                        tension: 0.4
                    },
                    {
                        label: 'Medium',
                        data: trendData.map(d => d.medium),
                        borderColor: '#f1c40f',
                        backgroundColor: 'rgba(241, 196, 15, 0.1)',
                        tension: 0.4
                    },
                    {
                        label: 'Low',
                        data: trendData.map(d => d.low),
                        borderColor: '#2ecc71',
                        backgroundColor: 'rgba(46, 204, 113, 0.1)',
                        tension: 0.4
                    }
                ]
            },
            options: {
                responsive: true,
                plugins: {
                    legend: {
                        position: 'bottom'
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            stepSize: 1
                        }
                    }
                }
            }
        });
        
        // Severity Distribution Chart
        const severityCtx = document.getElementById('severityChart').getContext('2d');
        const latestScan = ${JSON.stringify(latestScan)};
        
        new Chart(severityCtx, {
            type: 'doughnut',
            data: {
                                labels: ['Critical', 'High', 'Medium', 'Low'],
                datasets: [{
                    data: [
                        latestScan.summary?.critical || 0,
                        latestScan.summary?.high || 0,
                        latestScan.summary?.medium || 0,
                        latestScan.summary?.low || 0
                    ],
                    backgroundColor: [
                        '#e74c3c',
                        '#f39c12',
                        '#f1c40f',
                        '#2ecc71'
                    ],
                    borderWidth: 2,
                    borderColor: '#fff'
                }]
            },
            options: {
                responsive: true,
                plugins: {
                    legend: {
                        position: 'bottom'
                    }
                }
            }
        });
        
        // Export to CSV function
        function exportToCSV() {
            const scans = ${JSON.stringify(scans)};
            let csv = 'Timestamp,Image,Total Vulnerabilities,Critical,High,Medium,Low,Packages Needing Update\\n';
            
            scans.forEach(scan => {
                csv += \`"\${scan.timestamp}","\${scan.image}",\${scan.summary.total},\${scan.summary.critical},\${scan.summary.high},\${scan.summary.medium},\${scan.summary.low},\${scan.packagesNeedingUpdate.length}\\n\`;
            });
            
            const blob = new Blob([csv], { type: 'text/csv' });
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'security-scan-report.csv';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            window.URL.revokeObjectURL(url);
        }
        
        // Auto-refresh every 5 minutes
        setTimeout(() => {
            location.reload();
        }, 300000);
        
        console.log('Security Dashboard loaded with', ${scans.length}, 'scans');
    </script>
</body>
</html>`;
  }

  getImprovementBadge(improvement) {
    if (improvement > 0) {
      return `<div class="improvement positive">↓ ${improvement} fixed</div>`;
    } else if (improvement < 0) {
      return `<div class="improvement negative">↑ ${Math.abs(improvement)} new</div>`;
    } else {
      return `<div class="improvement neutral">→ no change</div>`;
    }
  }

  generateReport() {
    try {
      // Ensure output directory exists
      const outputDir = path.dirname(this.outputFile);
      if (!fs.existsSync(outputDir)) {
        fs.mkdirSync(outputDir, { recursive: true });
      }

      const scans = this.parseSecurityLogs();
      const html = this.generateHTML(scans);
      
      fs.writeFileSync(this.outputFile, html);
      
      console.log('✅ Security dashboard generated successfully!');
      console.log(`📊 Dashboard location: ${this.outputFile}`);
      console.log(`📈 Processed ${scans.length} security scans`);
      
      if (scans.length > 0) {
        const latest = scans[0];
        console.log(`🔍 Latest scan: ${latest.timestamp}`);
        console.log(`🛡️  Total vulnerabilities: ${latest.summary.total}`);
        console.log(`🚨 Critical: ${latest.summary.critical}, High: ${latest.summary.high}, Medium: ${latest.summary.medium}, Low: ${latest.summary.low}`);
      }
      
      return this.outputFile;
    } catch (error) {
      console.error('❌ Error generating security report:', error);
      throw error;
    }
  }

  // Method to get summary statistics
  getSummaryStats(scans) {
    if (scans.length === 0) {
      return {
        totalScans: 0,
        averageVulnerabilities: 0,
        trendDirection: 'stable',
        mostCommonSeverity: 'none',
        packagesNeedingUpdates: 0
      };
    }

    const totalVulns = scans.reduce((sum, scan) => sum + scan.summary.total, 0);
    const averageVulns = Math.round(totalVulns / scans.length);
    
    // Calculate trend (comparing first 3 and last 3 scans)
    const recentScans = scans.slice(0, 3);
    const olderScans = scans.slice(-3);
    
    const recentAvg = recentScans.reduce((sum, scan) => sum + scan.summary.total, 0) / recentScans.length;
    const olderAvg = olderScans.reduce((sum, scan) => sum + scan.summary.total, 0) / olderScans.length;
    
    let trendDirection = 'stable';
    if (recentAvg < olderAvg - 1) trendDirection = 'improving';
    else if (recentAvg > olderAvg + 1) trendDirection = 'worsening';
    
    // Find most common severity
    const severityCounts = { critical: 0, high: 0, medium: 0, low: 0 };
    scans.forEach(scan => {
      severityCounts.critical += scan.summary.critical;
      severityCounts.high += scan.summary.high;
      severityCounts.medium += scan.summary.medium;
      severityCounts.low += scan.summary.low;
    });
    
    const mostCommonSeverity = Object.keys(severityCounts).reduce((a, b) => 
      severityCounts[a] > severityCounts[b] ? a : b
    );
    
    const totalPackagesNeedingUpdates = scans.reduce((sum, scan) => 
      sum + scan.packagesNeedingUpdate.length, 0
    );

    return {
      totalScans: scans.length,
      averageVulnerabilities: averageVulns,
      trendDirection,
      mostCommonSeverity,
      packagesNeedingUpdates: totalPackagesNeedingUpdates
    };
  }

  // Method to generate a quick CLI summary
  printSummary() {
    const scans = this.parseSecurityLogs();
    const stats = this.getSummaryStats(scans);
    
    console.log('\n🛡️  SECURITY SCAN SUMMARY');
    console.log('========================');
    console.log(`📊 Total scans: ${stats.totalScans}`);
    console.log(`📈 Average vulnerabilities per scan: ${stats.averageVulnerabilities}`);
    console.log(`📉 Trend: ${stats.trendDirection}`);
    console.log(`⚠️  Most common severity: ${stats.mostCommonSeverity}`);
    console.log(`📦 Packages needing updates: ${stats.packagesNeedingUpdates}`);
    
    if (scans.length > 0) {
      const latest = scans[0];
      console.log('\n🔍 LATEST SCAN DETAILS');
      console.log('======================');
      console.log(`⏰ Timestamp: ${latest.timestamp}`);
      console.log(`🐳 Image: ${latest.image}`);
      console.log(`🚨 Critical: ${latest.summary.critical}`);
      console.log(`⚠️  High: ${latest.summary.high}`);
      console.log(`⚡ Medium: ${latest.summary.medium}`);
      console.log(`ℹ️  Low: ${latest.summary.low}`);
      console.log(`📦 Packages to update: ${latest.packagesNeedingUpdate.length}`);
    }
    
    console.log(`\n📋 Full dashboard: ${this.outputFile}`);
  }
}

// CLI usage
if (require.main === module) {
  const generator = new SecurityReportGenerator();
  
  const args = process.argv.slice(2);
  
  if (args.includes('--summary') || args.includes('-s')) {
    generator.printSummary();
  } else {
    generator.generateReport();
  }
}

module.exports = SecurityReportGenerator;