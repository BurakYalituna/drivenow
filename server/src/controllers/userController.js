const service = require('../services/userService');

exports.me = async (req, res) => res.json(await service.getProfile(req.user.id));
exports.exportData = async (req, res) => {
  res.setHeader('Content-Disposition', 'attachment; filename="drivenow-my-data.json"');
  res.json(await service.exportData(req.user.id));
};
exports.deleteAccount = async (req, res) => { await service.deleteAccount(req.user.id); res.json({ message: 'Your account and all your data have been deleted.' }); };
