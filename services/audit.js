function getHistory(reportId) {
  return [
    { event: 'created', reportId: parseInt(reportId), timestamp: new Date(Date.now() - 604800000).toISOString(), actor: 'system' },
    { event: 'submitted', reportId: parseInt(reportId), timestamp: new Date(Date.now() - 259200000).toISOString(), actor: 'employee' },
    { event: 'reviewed', reportId: parseInt(reportId), timestamp: new Date(Date.now() - 86400000).toISOString(), actor: 'system' }
  ];
}

module.exports = { getHistory };
