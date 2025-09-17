
const fs = require('fs');
const path = require('path');

class PatchLogger {
  constructor() {
    this.logDir = path.join(__dirname, '..', 'patch-logs');
    this.logFile = path.join(this.logDir, 'patch-history.json');
    this.ensureLogDirectory();
  }

  ensureLogDirectory() {
    if (!fs.existsSync(this.logDir)) {
      fs.mkdirSync(this.logDir, { recursive: true });
    }
  }

  logPatch(patchInfo) {
    try {
      const logEntry = {
        timestamp: new Date().toISOString(),
        nodeVersion: process.version,
        platform: process.platform,
        ...patchInfo
      };

      let logs = [];
      if (fs.existsSync(this.logFile)) {
        const existingLogs = fs.readFileSync(this.logFile, 'utf8');
        logs = JSON.parse(existingLogs);
      }

      logs.push(logEntry);
      fs.writeFileSync(this.logFile, JSON.stringify(logs, null, 2));
      
      console.log(`Patch logged: ${patchInfo.type} - ${patchInfo.description}`);
    } catch (error) {
      console.error('Error logging patch:', error);
    }
  }

  getPatchHistory() {
    try {
      if (fs.existsSync(this.logFile)) {
        const logs = fs.readFileSync(this.logFile, 'utf8');
        return JSON.parse(logs);
      }
      return [];
    } catch (error) {
      console.error('Error reading patch history:', error);
      return [];
    }
  }
}

module.exports = new PatchLogger();
