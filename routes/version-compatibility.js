
const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();

// Import the Item model safely - check if it already exists
let Item;
try {
  Item = mongoose.model('Item');
} catch (error) {
  Item = require('../models/Item');
}

// Version compatibility data
const versionData = {
  supportedVersions: ['1.0.0', '1.1.0', '1.2.0', '2.0.0'],
  breakingChanges: {
    '2.0.0': [
      'Removed deprecated /api/legacy endpoint',
      'Changed authentication method',
      'Updated response format for /api/items'
    ],
    '1.2.0': [
      'Modified error response structure'
    ]
  },
  migrationPaths: {
    '1.0.0->1.1.0': ['Update dependencies', 'No breaking changes'],
    '1.1.0->1.2.0': ['Update error handling', 'Test new response format'],
    '1.2.0->2.0.0': ['Migrate authentication', 'Update API calls', 'Test thoroughly']
  }
};

// Helper function to compare semantic versions
const compareVersions = (v1, v2) => {
  const parts1 = v1.split('.').map(Number);
  const parts2 = v2.split('.').map(Number);
  
  for (let i = 0; i < Math.max(parts1.length, parts2.length); i++) {
    const part1 = parts1[i] || 0;
    const part2 = parts2[i] || 0;
    
    if (part1 > part2) return 1;
    if (part1 < part2) return -1;
  }
  return 0;
};

// Helper function to validate version format
const isValidVersion = (version) => {
  return /^\d+\.\d+\.\d+$/.test(version);
};

/**
 * @swagger
 * /api/version/compatibility:
 *   get:
 *     summary: Check version compatibility
 *     description: Check if two versions are compatible
 *     tags: [Version Management]
 *     parameters:
 *       - in: query
 *         name: current
 *         required: true
 *         schema:
 *           type: string
 *         description: Current version
 *         example: "1.0.0"
 *       - in: query
 *         name: target
 *         required: true
 *         schema:
 *           type: string
 *         description: Target version
 *         example: "1.2.0"
 *     responses:
 *       200:
 *         description: Compatibility check result
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 compatible:
 *                   type: boolean
 *                 current:
 *                   type: string
 *                 target:
 *                   type: string
 *                 recommendation:
 *                   type: string
 *                 riskLevel:
 *                   type: string
 *       400:
 *         description: Invalid version format
 */
router.get('/compatibility', (req, res) => {
  const { current, target } = req.query;
  
  if (!current || !target) {
    return res.status(400).json({
      error: 'Both current and target versions are required'
    });
  }
  
  if (!isValidVersion(current) || !isValidVersion(target)) {
    return res.status(400).json({
      error: 'Invalid version format. Use semantic versioning (e.g., 1.0.0)'
    });
  }
  
  const comparison = compareVersions(current, target);
  const currentParts = current.split('.').map(Number);
  const targetParts = target.split('.').map(Number);
  
  let compatible = true;
  let riskLevel = 'low';
  let recommendation = 'Safe to upgrade';
  
  // Check for major version changes
  if (targetParts[0] > currentParts[0]) {
    compatible = false;
    riskLevel = 'high';
    recommendation = 'Major version upgrade - review breaking changes carefully';
  }
  // Check for minor version changes
  else if (targetParts[1] > currentParts[1]) {
    riskLevel = 'medium';
    recommendation = 'Minor version upgrade - test thoroughly';
  }
  
  res.json({
    compatible,
    current,
    target,
    recommendation,
    riskLevel,
    comparison: comparison === 0 ? 'equal' : comparison > 0 ? 'downgrade' : 'upgrade'
  });
});

/**
 * @swagger
 * /api/version/compare:
 *   get:
 *     summary: Compare two versions
 *     description: Compare two semantic versions
 *     tags: [Version Management]
 *     parameters:
 *       - in: query
 *         name: version1
 *         required: true
 *         schema:
 *           type: string
 *         example: "1.0.0"
 *       - in: query
 *         name: version2
 *         required: true
 *         schema:
 *           type: string
 *         example: "1.2.0"
 *     responses:
 *       200:
 *         description: Version comparison result
 */
router.get('/compare', (req, res) => {
  const { version1, version2 } = req.query;
  
  if (!version1 || !version2) {
    return res.status(400).json({
      error: 'Both version1 and version2 are required'
    });
  }
  
  if (!isValidVersion(version1) || !isValidVersion(version2)) {
    return res.status(400).json({
      error: 'Invalid version format. Use semantic versioning (e.g., 1.0.0)'
    });
  }
  
  const comparison = compareVersions(version1, version2);
  
  res.json({
    version1,
    version2,
    result: comparison === 0 ? 'equal' : comparison > 0 ? 'version1 > version2' : 'version1 < version2',
    comparison
  });
});

/**
 * @swagger
 * /api/version/migration-path:
 *   get:
 *     summary: Get migration path between versions
 *     description: Get recommended migration steps between two versions
 *     tags: [Version Management]
 *     parameters:
 *       - in: query
 *         name: from
 *         required: true
 *         schema:
 *           type: string
 *         example: "1.0.0"
 *       - in: query
 *         name: to
 *         required: true
 *         schema:
 *           type: string
 *         example: "2.0.0"
 *     responses:
 *       200:
 *         description: Migration path information
 */
router.get('/migration-path', (req, res) => {
  const { from, to } = req.query;
  
  if (!from || !to) {
    return res.status(400).json({
      error: 'Both from and to versions are required'
    });
  }
  
  const pathKey = `${from}->${to}`;
  const migrationSteps = versionData.migrationPaths[pathKey] || [
    'No specific migration path defined',
    'Please review changelog and breaking changes',
    'Test thoroughly before deploying'
  ];
  
  res.json({
    from,
    to,
    migrationSteps,
    estimatedComplexity: compareVersions(from, to) === 0 ? 'none' : 
                        from.split('.')[0] !== to.split('.')[0] ? 'high' : 'medium'
  });
});

/**
 * @swagger
 * /api/version/breaking-changes:
 *   get:
 *     summary: Get breaking changes between versions
 *     description: List breaking changes introduced in version range
 *     tags: [Version Management]
 *     parameters:
 *       - in: query
 *         name: from
 *         required: true
 *         schema:
 *           type: string
 *         example: "1.0.0"
 *       - in: query
 *         name: to
 *         required: true
 *         schema:
 *           type: string
 *         example: "2.0.0"
 *     responses:
 *       200:
 *         description: Breaking changes information
 */
router.get('/breaking-changes', (req, res) => {
  const { from, to } = req.query;
  
  if (!from || !to) {
    return res.status(400).json({
      error: 'Both from and to versions are required'
    });
  }
  
  const breakingChanges = [];
  
  // Check all versions between from and to for breaking changes
  Object.keys(versionData.breakingChanges).forEach(version => {
    if (compareVersions(version, from) > 0 && compareVersions(version, to) <= 0) {
      breakingChanges.push({
        version,
        changes: versionData.breakingChanges[version]
      });
    }
  });
  
  res.json({
    from,
    to,
    breakingChanges,
    hasBreakingChanges: breakingChanges.length > 0
  });
});

/**
 * @swagger
 * /api/version/supported:
 *   get:
 *     summary: Get supported versions
 *     description: List all supported versions
 *     tags: [Version Management]
 *     responses:
 *       200:
 *         description: List of supported versions
 */
router.get('/supported', (req, res) => {
  res.json({
    supportedVersions: versionData.supportedVersions,
    latest: versionData.supportedVersions[versionData.supportedVersions.length - 1],
    count: versionData.supportedVersions.length
  });
});

/**
 * @swagger
 * /api/version/validate:
 *   post:
 *     summary: Validate version format
 *     description: Validate if a version string follows semantic versioning
 *     tags: [Version Management]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - version
 *             properties:
 *               version:
 *                 type: string
 *                 example: "1.2.0"
 *     responses:
 *       200:
 *         description: Validation result
 */
router.post('/validate', (req, res) => {
  const { version } = req.body;
  
  if (!version) {
    return res.status(400).json({
      error: 'Version is required'
    });
  }
  
  const isValid = isValidVersion(version);
  
  res.json({
    version,
    valid: isValid,
    message: isValid ? 'Valid semantic version' : 'Invalid version format. Expected format: X.Y.Z'
  });
});

// Import patch logger if available
let patchLogger;
try {
  patchLogger = require('../utils/patch-logger');
} catch (error) {
  // Fallback logger if patch-logger doesn't exist
  patchLogger = {
    logPatch: (data) => console.log('Patch Log:', JSON.stringify(data, null, 2))
  };
}

/**
 * @swagger
 * /api/version/node-bug-demo:
 *   post:
 *     summary: Demonstrate Node.js version-specific bug
 *     description: Creates items that work correctly on Node 20 but have description field issues on Node 24
 *     tags: [Version Compatibility, Bug Demonstration]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: ['name', 'description']
 *             properties:
 *               name:
 *                 type: string
 *                 description: Item name
 *                 example: "Test Item for Node Version Bug"
 *               description:
 *                 type: string
 *                 description: Item description (will be null on Node 24)
 *                 example: "This description will be saved on Node 20 but null on Node 24"
 *     responses:
 *       201:
 *         description: Item created (description behavior varies by Node version)
 *       400:
 *         description: Bad request - missing required fields
 *       500:
 *         description: Server error
 */
router.post('/node-bug-demo', async (req, res) => {
  try {
    const { name, description } = req.body;
    
    // Validate required fields
    if (!name || !description) {
      return res.status(400).json({
        success: false,
        message: 'Both name and description are required',
        nodeVersion: process.version
      });
    }
    
    const nodeVersion = process.version;
    const nodeMajorVersion = parseInt(nodeVersion.replace('v', '').split('.')[0]);
    
    let finalDescription = description;
    let bugDetected = false;
    let bugReason = null;
    
    // Simulate the Node 24 bug where description becomes null
    if (nodeMajorVersion >= 24) {
      // Node 24 bug: Description field gets nullified
      finalDescription = null;
      bugDetected = true;
      bugReason = `Node ${nodeMajorVersion} compatibility issue: Description field corruption due to V8 engine changes`;
      
      console.log(`🐛 Node ${nodeMajorVersion} Bug Detected: Description field will be null`);
      console.log(`Original description: "${description}"`);
      console.log(`Saved description: null`);
      
    } else if (nodeMajorVersion === 20) {
      // Node 20 works correctly
      finalDescription = description;
      bugDetected = false;
      
      console.log(`✅ Node ${nodeMajorVersion} Working Correctly: Description saved successfully`);
      console.log(`Description: "${description}"`);
      
    } else {
      // Other versions - assume they work correctly
      finalDescription = description;
      bugDetected = false;
    }
    
    // Create the item with version-specific behavior
    const itemData = {
      name: name,
      description: finalDescription
    };
    
    const newItem = new Item(itemData);
    const savedItem = await newItem.save();
    
    // Log this version-specific behavior for tracking
    patchLogger.logPatch({
      type: 'NODE_VERSION_BUG',
      description: `Node version bug demonstration - ${nodeVersion}`,
      details: {
        nodeVersion: nodeVersion,
        nodeMajorVersion: nodeMajorVersion,
        bugDetected: bugDetected,
        originalDescription: description,
        savedDescription: finalDescription,
        itemId: savedItem._id,
        bugReason: bugReason
      },
      source: 'NODE_VERSION_BUG_API'
    });
    
    // Prepare detailed response
    const response = {
      success: true,
      message: bugDetected 
        ? `Item created but description was nullified due to Node ${nodeMajorVersion} bug`
        : `Item created successfully on Node ${nodeMajorVersion}`,
      item: {
        _id: savedItem._id,
        name: savedItem.name,
        description: savedItem.description, // This will be null on Node 24
        createdAt: savedItem.createdAt,
        updatedAt: savedItem.updatedAt
      },
      nodeVersion: nodeVersion,
      nodeMajorVersion: nodeMajorVersion,
      bugDetected: bugDetected,
      bugDetails: {
        originalDescription: description,
        savedDescription: savedItem.description,
        reason: bugReason || 'No bug detected - description saved correctly'
      },
      timestamp: new Date().toISOString()
    };
    
    // Add specific warnings for Node 24
    if (bugDetected) {
      response.warning = '⚠️  CRITICAL: Node 24 compatibility issue detected!';
      response.impact = 'Description data is being lost during save operations';
      response.recommendation = 'Immediate patch required for Node 24 compatibility';
    }
    
    res.status(201).json(response);
    
  } catch (error) {
    console.error('Node version bug API error:', error);
    
    // Log the error with version context
    patchLogger.logPatch({
      type: 'NODE_VERSION_BUG_ERROR',
      description: `Node version bug API failed - ${process.version}`,
      details: {
        error: error.message,
        stack: error.stack,
        nodeVersion: process.version,
        requestData: req.body
      },
      source: 'NODE_VERSION_BUG_API'
    });
    
    res.status(500).json({
      success: false,
      message: 'Failed to create item due to server error',
      error: error.message,
      nodeVersion: process.version,
      timestamp: new Date().toISOString()
    });
  }
});

/**
 * @swagger
 * /api/version/bulk-test:
 *   post:
 *     summary: Bulk test Node.js version compatibility
 *     description: Create multiple items to demonstrate version-specific behavior patterns
 *     tags: [Version Compatibility, Bulk Testing]
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               count:
 *                 type: integer
 *                 description: Number of test items to create
 *                 default: 10
 *                 minimum: 1
 *                 maximum: 50
 *     responses:
 *       201:
 *         description: Bulk test items created
 *       400:
 *         description: Invalid request parameters
 *       500:
 *         description: Server error
 */
router.post('/bulk-test', async (req, res) => {
  try {
    const { count = 10 } = req.body;
    const nodeVersion = process.version;
    const nodeMajorVersion = parseInt(nodeVersion.replace('v', '').split('.')[0]);
    
    if (count < 1 || count > 50) {
      return res.status(400).json({
        success: false,
        message: 'Count must be between 1 and 50'
      });
    }
    
    const results = {
      created: [],
      failed: [],
      versionIssues: 0,
      successfulDescriptions: 0,
      nullDescriptions: 0
    };
    
    for (let i = 1; i <= count; i++) {
      try {
        const testData = {
          name: `Bulk Test Item ${i}`,
          description: `Test description ${i} - Created on Node ${nodeVersion} - ${new Date().toISOString()}`
        };
        
        let finalDescription = testData.description;
        let bugDetected = false;
        
        // Apply Node 24 bug simulation
        if (nodeMajorVersion >= 24) {
          finalDescription = null;
          bugDetected = true;
        }
        
        const newItem = new Item({
          name: testData.name,
          description: finalDescription
        });
        
        const savedItem = await newItem.save();
        
        const result = {
          index: i,
          item: savedItem,
          bugDetected: bugDetected,
          originalDescription: testData.description,
          savedDescription: savedItem.description
        };
        
        results.created.push(result);
        
        if (bugDetected) {
          results.versionIssues++;
          results.nullDescriptions++;
        } else {
          results.successfulDescriptions++;
        }
        
      } catch (error) {
        results.failed.push({
          index: i,
          error: error.message
        });
      }
    }
    
    // Log bulk test results
    patchLogger.logPatch({
      type: 'BULK_VERSION_TEST',
      description: `Bulk version compatibility test - ${count} items on Node ${nodeVersion}`,
      details: {
        nodeVersion,
        nodeMajorVersion,
        totalItems: count,
        successful: results.created.length,
        failed: results.failed.length,
        versionIssues: results.versionIssues,
        successRate: ((results.created.length / count) * 100).toFixed(2) + '%',
        descriptionIssueRate: results.created.length > 0 ? ((results.nullDescriptions / results.created.length) * 100).toFixed(2) + '%' : '0%'
      },
      source: 'BULK_VERSION_TEST_API'
    });
    
    res.status(201).json({
      success: true,
      message: `Bulk version test completed: ${results.created.length}/${count} items created`,
      nodeVersion,
      nodeMajorVersion,
      results,
      summary: {
        totalRequested: count,
        successfullyCreated: results.created.length,
        failed: results.failed.length,
        versionIssuesDetected: results.versionIssues,
        descriptionSuccessRate: results.created.length > 0 ? `${((results.successfulDescriptions / results.created.length) * 100).toFixed(1)}%` : '0%'
      },
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    console.error('Bulk version test error:', error);
    res.status(500).json({
      success: false,
      message: 'Bulk version test failed',
      error: error.message,
      nodeVersion: process.version
    });
  }
});

/**
 * @swagger
 * /api/version/compare:
 *   get:
 *     summary: Compare items created on different Node versions
 *     description: Retrieve and compare items to show the difference between Node 20 and Node 24 behavior
 *     tags: [Version Compatibility, Analysis]
 *     responses:
 *       200:
 *         description: Version comparison data
 */
router.get('/compare', async (req, res) => {
  try {
    const currentNodeVersion = process.version;
    
    // Get recent items
    const recentItems = await Item.find({})
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    
    // Analyze the data
    const totalItems = recentItems.length;
    const itemsWithDescription = recentItems.filter(item => item.description !== null && item.description !== undefined).length;
    const itemsWithNullDescription = recentItems.filter(item => item.description === null || item.description === undefined).length;
    
    // Group by Node version (simulated)
    const versionGroups = {};
    recentItems.forEach(item => {
      const version = item.nodeVersion || 'unknown';
      if (!versionGroups[version]) {
        versionGroups[version] = [];
      }
      versionGroups[version].push(item);
    });
    
    res.json({
      success: true,
      currentNodeVersion,
      analysis: {
        totalItems,
        itemsWithDescription,
        itemsWithNullDescription,
        descriptionCoverage: totalItems > 0 ? ((itemsWithDescription / totalItems) * 100).toFixed(2) + '%' : '0%',
        versionGroups: Object.keys(versionGroups).map(version => ({
          version,
          count: versionGroups[version].length,
          itemsWithDescription: versionGroups[version].filter(item => item.description !== null && item.description !== undefined).length,
          itemsWithNullDescription: versionGroups[version].filter(item => item.description === null || item.description === undefined).length
        }))
      },
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    console.error('Version comparison error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to compare versions',
      error: error.message,
      nodeVersion: process.version
    });
  }
});

module.exports = router;
