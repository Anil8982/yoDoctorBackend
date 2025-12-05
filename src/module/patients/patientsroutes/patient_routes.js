// routes/patient.js
const express = require('express');
const router = express.Router();
const controller = require('../patientsControllers /patientController');

router.get('/specializations', controller.getSpecializations);
router.get('/doctors', controller.getDoctorsBySpecialization);
router.get('/doctor/:doctorId/slots', controller.getDoctorSlots);

router.post('/appointment/online', controller.bookOnlineAppointment);
router.post('/appointment/physical', controller.bookPhysicalAppointment);
router.post('/appointment/payment', controller.appointmentPayment);

router.get('/appointment/:appointmentId', controller.getAppointment);
router.put('/appointment/cancel/:appointmentId', controller.cancelAppointment);

module.exports = router;
