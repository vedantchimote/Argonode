
const mongoose = require('mongoose');

const itemSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Name is required'],
    trim: true,
    maxlength: [100, 'Name cannot exceed 100 characters']
  },
  description: {
    type: String,
    required: [true, 'Description is required'],
    trim: true,
    maxlength: [500, 'Description cannot exceed 500 characters']
  },
  // New fields to track patch information
  nodeVersion: {
    type: String,
    default: process.version, // Current Node.js version (e.g., "v24.0.0")
    required: true
  },
  patchInfo: {
    appliedAt: {
      type: Date,
      default: null // Will be set when patch is applied
    },
    patchId: {
      type: String,
      default: null // Reference to the patch that was applied
    },
    beforePatch: {
      type: Boolean,
      default: function() {
        // If this is a new record and no patch has been applied yet, mark as post-patch
        return false; // New records are considered post-patch (Node 24)
      }
    }
  },
  // Environment information
  environment: {
    nodeVersion: {
      type: String,
      default: process.version
    },
    platform: {
      type: String,
      default: process.platform
    },
    createdBy: {
      type: String,
      default: 'system'
    }
  }
}, {
  timestamps: true // Adds createdAt and updatedAt fields
});

// Index for efficient querying by patch status
itemSchema.index({ 'patchInfo.beforePatch': 1 });
itemSchema.index({ 'nodeVersion': 1 });
itemSchema.index({ 'patchInfo.appliedAt': 1 });

// Static method to mark existing data as pre-patch
itemSchema.statics.markExistingDataAsPrePatch = async function(patchId) {
  try {
    const result = await this.updateMany(
      { 'patchInfo.appliedAt': null }, // Records without patch info
      {
        $set: {
          'patchInfo.beforePatch': true,
          'patchInfo.appliedAt': new Date(),
          'patchInfo.patchId': patchId,
          'nodeVersion': 'v20.x.x' // Mark as Node 20
        }
      }
    );
    return result;
  } catch (error) {
    throw new Error(`Failed to mark existing data as pre-patch: ${error.message}`);
  }
};

// Static method to get data segregated by patch status
itemSchema.statics.getDataByPatchStatus = async function() {
  try {
    const prePatchData = await this.find({ 'patchInfo.beforePatch': true });
    const postPatchData = await this.find({ 'patchInfo.beforePatch': false });
    
    return {
      prePatch: {
        count: prePatchData.length,
        nodeVersion: 'v20.x.x',
        data: prePatchData
      },
      postPatch: {
        count: postPatchData.length,
        nodeVersion: process.version,
        data: postPatchData
      },
      summary: {
        total: prePatchData.length + postPatchData.length,
        prePatchCount: prePatchData.length,
        postPatchCount: postPatchData.length
      }
    };
  } catch (error) {
    throw new Error(`Failed to get data by patch status: ${error.message}`);
  }
};

// Static method to get data by Node version
itemSchema.statics.getDataByNodeVersion = async function(version) {
  try {
    const query = { nodeVersion: new RegExp(version, 'i') };
    const items = await this.find(query);
    return items;
  } catch (error) {
    throw new Error(`Failed to get data by Node version: ${error.message}`);
  }
};

// Export the model safely - check if it already exists
module.exports = mongoose.models.Item || mongoose.model('Item', itemSchema);
