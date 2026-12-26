const s = require('../services/adminService');
const id = (req) => req.validParams.id;

exports.dashboard = async (req, res) => res.json(await s.dashboard());

exports.listVehicles = async (req, res) => res.json(await s.listVehicles());
exports.createVehicle = async (req, res) => res.status(201).json(await s.createVehicle(req.body));
exports.updateVehicle = async (req, res) => { await s.updateVehicle(id(req), req.body); res.json({ message: 'Vehicle updated.' }); };
exports.setVehicleStatus = async (req, res) => { await s.setVehicleStatus(id(req), req.body.status); res.json({ message: 'Vehicle status updated.' }); };
exports.listMaintenance = async (req, res) => res.json(await s.listMaintenance(id(req)));
exports.addMaintenance = async (req, res) => { await s.addMaintenance(id(req), req.body); res.status(201).json({ message: 'Maintenance recorded. The vehicle is now in maintenance.' }); };
exports.finishMaintenance = async (req, res) => { await s.finishMaintenance(id(req)); res.json({ message: 'Maintenance finished. The vehicle is available again.' }); };

exports.listBranches = async (req, res) => res.json(await s.listAllBranches());
exports.createBranch = async (req, res) => res.status(201).json(await s.createBranch(req.body));
exports.updateBranch = async (req, res) => { await s.updateBranch(id(req), req.body); res.json({ message: 'Branch updated.' }); };
exports.createCategory = async (req, res) => res.status(201).json(await s.createCategory(req.body));
exports.updateCategory = async (req, res) => { await s.updateCategory(id(req), req.body); res.json({ message: 'Category updated.' }); };

exports.searchReservations = async (req, res) => res.json(await s.searchReservations(req.validQuery));
exports.checkOut = async (req, res) => { await s.checkOut(id(req), req.body); res.json({ message: 'Car handed over. The rental is now active.' }); };
exports.checkIn = async (req, res) => {
  const late = await s.checkIn(id(req), req.body);
  res.json({ message: late.fee > 0 ? `Rental closed. Late return: ${late.lateDays} day(s), extra fee ${late.fee} TRY recorded.` : 'Rental closed. The car is available again.', ...late });
};
exports.cancelNoShow = async (req, res) => { await s.cancelNoShow(id(req)); res.json({ message: 'Reservation cancelled (no refund).' }); };
