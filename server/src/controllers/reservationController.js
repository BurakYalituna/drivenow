const service = require('../services/reservationService');

exports.create = async (req, res) => res.status(201).json(await service.create(req.user.id, req.body));
exports.pay = async (req, res) => res.json({ ...(await service.pay(req.user.id, req.validParams.id, req.body.payment)), message: 'Payment received. Your reservation is confirmed.' });
exports.cancel = async (req, res) => { await service.cancel(req.user.id, req.validParams.id); res.json({ message: 'Reservation cancelled and payment refunded.' }); };
exports.mine = async (req, res) => res.json(await service.listMine(req.user.id));
exports.review = async (req, res) => { await service.addReview(req.user.id, req.validParams.id, req.body); res.status(201).json({ message: 'Thank you for your review.' }); };
