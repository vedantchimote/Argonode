
const axios = require('axios');

const BASE_URL = 'http://10.208.39.158:30661';
const CONCURRENT_REQUESTS = 10;
const DURATION_SECONDS = 60;
const REQUEST_INTERVAL = 100; // milliseconds

class LoadTester {
  constructor() {
    this.results = [];
    this.startTime = Date.now();
  }

  async makeRequest() {
    const requestStart = Date.now();
    try {
      const response = await axios.post(`${BASE_URL}/api/loadtest`, {
        message: `Load test request at ${new Date().toISOString()}`,
        delay: Math.floor(Math.random() * 100) // Random delay 0-100ms
      });
      
      const responseTime = Date.now() - requestStart;
      this.results.push({
        success: true,
        responseTime,
        podName: response.data.podName,
        timestamp: new Date().toISOString()
      });
      
      console.log(`✅ Success - Pod: ${response.data.podName}, Time: ${responseTime}ms`);
    } catch (error) {
      const responseTime = Date.now() - requestStart;
      this.results.push({
        success: false,
        responseTime,
        error: error.message,
        timestamp: new Date().toISOString()
      });
      
      console.log(`❌ Error - Time: ${responseTime}ms, Error: ${error.message}`);
    }
  }

  async runLoadTest() {
    console.log(`🚀 Starting load test...`);
    console.log(`📊 Concurrent requests: ${CONCURRENT_REQUESTS}`);
    console.log(`⏱️  Duration: ${DURATION_SECONDS} seconds`);
    console.log(`🎯 Target URL: ${BASE_URL}`);
    console.log('─'.repeat(80));

    const endTime = this.startTime + (DURATION_SECONDS * 1000);
    const workers = [];

    // Start concurrent workers
    for (let i = 0; i < CONCURRENT_REQUESTS; i++) {
      workers.push(this.worker(endTime));
    }

    await Promise.all(workers);
    this.printResults();
  }

  async worker(endTime) {
    while (Date.now() < endTime) {
      await this.makeRequest();
      await new Promise(resolve => setTimeout(resolve, REQUEST_INTERVAL));
    }
  }

  printResults() {
    const totalRequests = this.results.length;
    const successfulRequests = this.results.filter(r => r.success).length;
    const failedRequests = totalRequests - successfulRequests;
    const avgResponseTime = this.results.reduce((sum, r) => sum + r.responseTime, 0) / totalRequests;
    
    // Pod distribution
    const podDistribution = {};
    this.results.filter(r => r.success).forEach(r => {
      podDistribution[r.podName] = (podDistribution[r.podName] || 0) + 1;
    });

    console.log('\n' + '='.repeat(80));
    console.log('📈 LOAD TEST RESULTS');
    console.log('='.repeat(80));
    console.log(`📊 Total Requests: ${totalRequests}`);
    console.log(`✅ Successful: ${successfulRequests} (${((successfulRequests/totalRequests)*100).toFixed(2)}%)`);
    console.log(`❌ Failed: ${failedRequests} (${((failedRequests/totalRequests)*100).toFixed(2)}%)`);
    console.log(`⏱️  Average Response Time: ${avgResponseTime.toFixed(2)}ms`);
    console.log(`🔄 Requests per Second: ${(totalRequests / DURATION_SECONDS).toFixed(2)}`);
    
    console.log('\n🏠 Pod Distribution:');
    Object.entries(podDistribution).forEach(([pod, count]) => {
      console.log(`   ${pod}: ${count} requests (${((count/successfulRequests)*100).toFixed(2)}%)`);
    });
    
    console.log('='.repeat(80));
  }
}

// Run the load test
const tester = new LoadTester();
tester.runLoadTest().catch(console.error);
