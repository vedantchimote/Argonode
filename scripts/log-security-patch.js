const fs = require('fs');
const path = require('path');

class SecurityPatchLogger {
  constructor() {
    this.patchLogDir = path.join(__dirname, '../patch-logs');
    this.securityLogFile = path.join(this.patchLogDir, 'security-patches.log');
    this.trivyReportJson = path.join(__dirname, '../report.json');
    this.trivyReportHtml = path.join(__dirname, '../report.html');
    this.ensureLogDirectory();
  }

  ensureLogDirectory() {
    if (!fs.existsSync(this.patchLogDir)) {
      fs.mkdirSync(this.patchLogDir, { recursive: true });
    }
  }

  logSecurityScan(imageName = 'hpcie-harbornode.pune.cdac.in/argonode/argonode:latest') {
    const timestamp = new Date().toISOString().replace('T', ' ').substring(0, 19);
    const podName = process.env.HOSTNAME || 'local-machine';
    
    let logEntry = `========================================\n`;
    logEntry += `SECURITY SCAN COMPLETED: ${timestamp}\n`;
    logEntry += `Image: ${imageName}\n`;
    logEntry += `Pod/Machine: ${podName}\n`;
    
    // Parse JSON report if available
    if (fs.existsSync(this.trivyReportJson)) {
      try {
        const reportData = JSON.parse(fs.readFileSync(this.trivyReportJson, 'utf8'));
        logEntry += `Vulnerabilities Found:\n`;
        
        let totalVulns = 0;
        let criticalCount = 0;
        let highCount = 0;
        let mediumCount = 0;
        let lowCount = 0;
        
        if (reportData.Results) {
          reportData.Results.forEach(result => {
            if (result.Vulnerabilities) {
              result.Vulnerabilities.forEach(vuln => {
                totalVulns++;
                logEntry += `  - ${vuln.PkgName}: ${vuln.VulnerabilityID} (${vuln.Severity})\n`;
                
                switch(vuln.Severity) {
                  case 'CRITICAL': criticalCount++; break;
                  case 'HIGH': highCount++; break;
                  case 'MEDIUM': mediumCount++; break;
                  case 'LOW': lowCount++; break;
                }
              });
            }
          });
        }
        
        logEntry += `Summary: ${totalVulns} total vulnerabilities\n`;
        logEntry += `  - Critical: ${criticalCount}\n`;
        logEntry += `  - High: ${highCount}\n`;
        logEntry += `  - Medium: ${mediumCount}\n`;
        logEntry += `  - Low: ${lowCount}\n`;
        
        // Log packages that need updates
        const packagesNeedingUpdate = this.getPackagesNeedingUpdate(reportData);
        if (packagesNeedingUpdate.length > 0) {
          logEntry += `Packages needing updates:\n`;
          packagesNeedingUpdate.forEach(pkg => {
            logEntry += `  - ${pkg.name}: ${pkg.currentVersion} -> ${pkg.fixedVersion}\n`;
          });
        }
        
      } catch (error) {
        logEntry += `Error parsing JSON report: ${error.message}\n`;
      }
    } else {
      logEntry += `No JSON report found at ${this.trivyReportJson}\n`;
    }
    
    // Check HTML report
    if (fs.existsSync(this.trivyReportHtml)) {
      const stats = fs.statSync(this.trivyReportHtml);
      logEntry += `HTML report generated: ${stats.size} bytes\n`;
    }
    
    logEntry += `\n`;
    
    // Append to log file
    fs.appendFileSync(this.securityLogFile, logEntry);
    
    console.log('Security scan logged successfully!');
    console.log(`Log file: ${this.securityLogFile}`);
    
    return {
      timestamp,
      imageName,
      logFile: this.securityLogFile,
      reportExists: fs.existsSync(this.trivyReportJson)
    };
  }

  getPackagesNeedingUpdate(reportData) {
    const packages = [];
    
    if (reportData.Results) {
      reportData.Results.forEach(result => {
        if (result.Vulnerabilities) {
          result.Vulnerabilities.forEach(vuln => {
            if (vuln.FixedVersion && vuln.FixedVersion !== '') {
              packages.push({
                name: vuln.PkgName,
                currentVersion: vuln.InstalledVersion,
                fixedVersion: vuln.FixedVersion,
                vulnerability: vuln.VulnerabilityID,
                severity: vuln.Severity
              });
            }
          });
        }
      });
    }
    
    return packages;
  }

  getRecentScans(limit = 10) {
    try {
      if (!fs.existsSync(this.securityLogFile)) {
        return [];
      }
      
      const content = fs.readFileSync(this.securityLogFile, 'utf8');
      const scans = content.split('========================================\n')
        .filter(scan => scan.trim().length > 0)
        .slice(-limit);
      
      return scans.map(scan => {
        const lines = scan.trim().split('\n');
        const timestampLine = lines.find(line => line.startsWith('SECURITY SCAN COMPLETED:'));
        const imageLine = lines.find(line => line.startsWith('Image:'));
        
        return {
          timestamp: timestampLine ? timestampLine.split(': ')[1] : 'Unknown',
          image: imageLine ? imageLine.split(': ')[1] : 'Unknown',
          content: scan.trim()
        };
      });
    } catch (error) {
      console.error('Error reading security logs:', error);
      return [];
    }
  }
}

// If run directly
if (require.main === module) {
  const logger = new SecurityPatchLogger();
  const imageName = process.argv[2] || 'hpcie-harbornode.pune.cdac.in/argonode/argonode:latest';
  logger.logSecurityScan(imageName);
}

module.exports = SecurityPatchLogger;