function process(reportId) {
  return {
    reportId: parseInt(reportId),
    status: 'initiated',
    transactionRef: 'TXN-' + Date.now(),
    message: 'Reimbursement payment queued for report ' + reportId
  };
}

module.exports = { process };
