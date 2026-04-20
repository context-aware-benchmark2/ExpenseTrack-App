const { buildSchema } = require('graphql');
const db = require('../db');

const schema = buildSchema(`
  type Query {
    report(id: Int!): Report
  }
  type Mutation {
    approveReport(reportId: Int!): Report
  }
  type Report {
    id: Int
    title: String
    status: String
    totalAmount: Float
    department: String
    employeeId: Int
    description: String
  }
`);

const resolvers = {
  report: ({ id }) => {
    return db.getReportById(id);
  },
  approveReport: ({ reportId }) => {
    db.setReportStatus(reportId, 'approved');
    return db.getReportById(reportId);
  }
};

module.exports = { schema, resolvers };
