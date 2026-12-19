const express = require('express');
const { authenticate } = require('../middleware/auth');
const { getWorkloadSnapshot } = require('../services/workloadService');

const router = express.Router();

router.use(authenticate);

router.get('/', (req, res) => {
  // Team leaders default to seeing their department unless ?all=true is requested,
  // while Admin and AMs see all departments
  let deptFilter = req.query.departmentId ? Number(req.query.departmentId) : null;
  if (!deptFilter && req.user.role === 'team_leader' && req.query.all !== 'true') {
    deptFilter = req.user.departmentId;
  }

  const snapshot = getWorkloadSnapshot(deptFilter);
  res.json(snapshot);
});

module.exports = router;
