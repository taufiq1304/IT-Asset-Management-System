const config = require('../config');
const warrantyService = require('./warranty.service');
const inventoryService = require('./inventory.service');
const operationsService = require('./operations.service');

let timer = null;

async function runAllScans() {
  const results = {};
  results.warranties = await warrantyService.runExpiryScan();
  results.lowStock = await inventoryService.scanLowStock();
  results.dueMaintenance = await operationsService.scanDueMaintenance();
  results.overdueAssignments = await operationsService.scanOverdueAssignments();
  return results;
}

function startScheduler() {
  if (config.isTest || timer) return;
  const intervalMs = 6 * 60 * 60 * 1000;
  setTimeout(() => {
    runAllScans().catch((err) => console.error('Initial scheduled scan failed:', err));
  }, 5000).unref();
  timer = setInterval(() => {
    runAllScans().catch((err) => console.error('Scheduled scan failed:', err));
  }, intervalMs);
  timer.unref();
}

function stopScheduler() {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}

module.exports = { runAllScans, startScheduler, stopScheduler };
