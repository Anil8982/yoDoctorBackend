// controllers/patientController.js
const service = require('../services/patientService');

exports.getSpecializations = async (req,res) => {
  try{
    const rows = await service.listSpecializations();
    res.status(200).json({success:true, data: rows});
  }catch(err){
    console.error(err);
    res.status(500).json({success:false, error: err.message});
  }
};

exports.getDoctorsBySpecialization = async (req,res) => {
  try{
    const spec = req.query.specialization || req.query.specializationId;
    const clinicId = req.query.clinicId || null;
    const rows = await service.getDoctors(spec, clinicId);
    res.status(200).json({success:true, data: rows});
  }catch(err){
    console.error(err);
    res.status(500).json({success:false, error: err.message});
  }
};

exports.getDoctorSlots = async (req,res) => {
  try{
    const doctorId = parseInt(req.params.doctorId);
    const date = req.query.date;
    if(!doctorId || !date) return res.status(400).json({success:false, error:'doctorId and date required'});
    const slots = await service.getSlotsForDoctor(doctorId, date);
    res.status(200).json({success:true, data: slots});
  }catch(err){
    console.error(err);
    res.status(500).json({success:false, error: err.message});
  }
};

exports.bookOnlineAppointment = async (req,res) => {
  try{
    const payload = req.body;
    const appt = await service.bookAppointment({...payload, type:'online'});
    res.status(201).json({success:true, data: appt});
  }catch(err){
    console.error(err);
    res.status(400).json({success:false, error: err.message});
  }
};

exports.bookPhysicalAppointment = async (req,res) => {
  try{
    const payload = req.body;
    const appt = await service.bookAppointment({...payload, type:'physical'});
    res.status(201).json({success:true, data: appt});
  }catch(err){
    console.error(err);
    res.status(400).json({success:false, error: err.message});
  }
};

exports.appointmentPayment = async (req,res) => {
  try{
    const payload = req.body; // appointmentId, amount, paymentMethod
    const result = await service.recordPayment(payload);
    res.status(200).json({success:true, data: result});
  }catch(err){
    console.error(err);
    res.status(500).json({success:false, error: err.message});
  }
};

exports.getAppointment = async (req,res) => {
  try{
    const id = parseInt(req.params.appointmentId);
    const appt = await service.getAppointmentById(id);
    if(!appt) return res.status(404).json({success:false, error:'Appointment not found'});
    res.status(200).json({success:true, data: appt});
  }catch(err){
    console.error(err);
    res.status(500).json({success:false, error: err.message});
  }
};

exports.cancelAppointment = async (req,res) => {
  try{
    const id = parseInt(req.params.appointmentId);
    const result = await service.cancelAppointment(id);
    res.status(200).json({success:true, data: result});
  }catch(err){
    console.error(err);
    res.status(500).json({success:false, error: err.message});
  }
};
