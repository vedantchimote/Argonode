const fs = require('fs');
const path = require('path');

class PatchLogger {
  constructor() {
    this.logDir = path.join(__dirname, '../patch-logs');
    this.logFile = path.join(this.logDir, 'application-patches.log');
    this.ensureLogDirectory();
  }

  ensureLogDirectory() {
    if (!fs.existsSync(this.logDir)) {
      fs.mkdirSync(this.logDir, { recursive: true });
    }
  }

  logPatch(patchInfo) {
    const timestamp = new Date().toISOString();
    const podName = process.env.HOSTNAME || 'unknown-pod';
    const version = process.env.APP_VERSION || '1.0.0';
    
    const logEntry = {
      timestamp,
      podName,
      version,
      ...patchInfo
    };

    const logLine = `${timestamp} | ${podName} | ${JSON.stringify(logEntry)}\n`;
    
    fs.appendFileSync(this.logFile, logLine);
    console.log('Patch logged:', logEntry);
  }

  logSecurityPatch(vulnerabilities, fixedPackages) {
    this.logPatch({
      type: 'SECURITY_PATCH',
      vulnerabilities,
      fixedPackages,
      description: `Security patch applied - Fixed ${fixedPackages.length} packages`
    });
  }

  logFeaturePatch(feature, changes) {
    this.logPatch({
      type: 'FEATURE_PATCH',
      feature,
      changes,
      description: `Feature patch applied - ${feature}`
    });
  }

  logBugFix(bugId, description, affectedFiles) {
    this.logPatch({
      type: 'BUG_FIX',
      bugId,
      description,
      affectedFiles
    });
  }

  getRecentPatches(limit = 10) {
    try {
      const logs = fs.readFileSync(this.logFile, 'utf8');
      const lines = logs.trim().split('\n').slice(-limit);
      return lines.map(line => {
        const parts = line.split(' | ');
        if (parts.length >= 3) {
          return {
            timestamp: parts[0],
            podName: parts[1],
            data: JSON.parse(parts.slice(2).join(' | '))
          };
        }
        return null;
      }).filter(Boolean);
    } catch (error) {
      console.error('Error reading patch logs:', error);
      return [];
    }
  }
}

module.exports = new PatchLogger();