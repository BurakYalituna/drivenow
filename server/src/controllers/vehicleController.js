const vehicleService = require('../services/vehicleService');

exports.search = async (req, res) => res.json(await vehicleService.search(req.validQuery));
exports.getById = async (req, res) => res.json(await vehicleService.getById(req.validParams.id));
exports.branches = async (req, res) => res.json(await vehicleService.listBranches());
exports.categories = async (req, res) => res.json(await vehicleService.listCategories());
