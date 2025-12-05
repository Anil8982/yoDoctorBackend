// services/patientService.js
const db = require('../db');
const dayjs = require('dayjs');

async function listSpecializations(){
  const [rows] = await db.query('SELECT id,name,description FROM specializations ORDER BY name');
  return rows;
}

async function getDoctors(specOrName, clinicId){
  // Accept specialization name or id
  let sql = `SELECT u.id as doctor_user_id, u.name as doctor_name, d.consulting_fee, s.name as specialization
             FROM doctors d
             JOIN users u ON u.id = d.id
             JOIN specializations s ON s.id = d.specialization_id
             WHERE 1=1`;
  const params = [];
  if(specOrName){
    if(Number.isInteger(parseInt(specOrName))) {
      sql += ' AND s.id = ?'; params.push(parseInt(specOrName));
    } else {
      sql += ' AND s.name LIKE ?'; params.push('%'+specOrName+'%');
    }
  }
  if(clinicId){
    sql += ' AND EXISTS (SELECT 1 FROM doctor_clinic dc WHERE dc.doctor_id = d.id AND dc.clinic_id = ?)';
    params.push(clinicId);
  }
  const [rows] = await db.query(sql, params);
  return rows;
}

async function getSlotsForDoctor(doctorId, dateStr){
  // Basic slot generation using doctor_clinic settings and existing appointments
  // Fetch clinic mapping (take first clinic for simplicity)
  const [dcRows] = await db.query('SELECT * FROM doctor_clinic WHERE doctor_id = ? LIMIT 1', [doctorId]);
  if(dcRows.length === 0) throw new Error('Doctor is not assigned to a clinic or clinic slots not configured');

  const dc = dcRows[0];
  const slotDuration = dc.slot_duration_minutes || 15;
  const start = dc.start_time;
  const end = dc.end_time;

  // generate time slots between start and end
  function timeToMinutes(t){ const [hh,mm] = t.split(':').map(Number); return hh*60 + mm; }
  function minutesToTime(m){ const hh = String(Math.floor(m/60)).padStart(2,'0'); const mm = String(m%60).padStart(2,'0'); return `${hh}:${mm}:00`; }

  const startMin = timeToMinutes(start);
  const endMin = timeToMinutes(end);
  const slots = [];
  for(let cur=startMin; cur+slotDuration<=endMin; cur+=slotDuration){
    slots.push(minutesToTime(cur));
  }

  // fetch appointments for that doctor on the date to mark booked slots
  const [appts] = await db.query('SELECT slot_time FROM appointments WHERE doctor_id = ? AND date = ?', [doctorId, dateStr]);
  const booked = new Set(appts.filter(r=>r.slot_time).map(r=>r.slot_time));

  const res = slots.map(s => ({ time: s, available: !booked.has(s) }));
  return res;
}

async function bookAppointment(payload){
  // payload: doctorId, patientId, date, time, reason, type ('online'|'physical')
  const { doctorId, patientId, date, time, reason, clinicLocation, type } = payload;
  if(!doctorId || !date) throw new Error('doctorId and date are required');

  // Validate doctor exists
  const [drows] = await db.query('SELECT * FROM doctors WHERE id = ?', [doctorId]);
  if(drows.length === 0) throw new Error('Doctor not found');

  // If time provided, check conflicts
  if(time){
    const [conf] = await db.query('SELECT id FROM appointments WHERE doctor_id = ? AND date = ? AND slot_time = ? AND status_id != 5', [doctorId, date, time]);
    if(conf.length > 0) throw new Error('Slot already booked');
  }

  // Determine type_id
  let type_id = (type === 'online') ? 1 : 2; // 1=online,2=physical
  const [res] = await db.query(
    `INSERT INTO appointments (patient_id, doctor_id, clinic_id, type_id, booking_source, date, slot_time, reason, status_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [patientId || null, doctorId, null, type_id, (type==='online'?'app':'app'), date, time || null, reason || null, 2]
  );
  const insertedId = res.insertId;
  const [rows] = await db.query('SELECT * FROM appointments WHERE id = ?', [insertedId]);
  return rows[0];
}

async function recordPayment({appointmentId, amount, paymentMethod, userId}){
  // For simplicity: create minimal payments table if not exists and insert
  await db.query(`CREATE TABLE IF NOT EXISTS payments_dummy (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, user_id BIGINT, appointment_id BIGINT, amount DECIMAL(10,2), payment_method VARCHAR(50), status VARCHAR(20), created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`);
  const [res] = await db.query('INSERT INTO payments_dummy (user_id, appointment_id, amount, payment_method, status) VALUES (?,?,?,?,?)', [userId || null, appointmentId || null, amount || 0, paymentMethod || 'card', 'success']);
  return { paymentId: res.insertId, status: 'success' };
}

async function getAppointmentById(id){
  const [rows] = await db.query('SELECT a.*, u.name as patient_name_real FROM appointments a LEFT JOIN users u ON u.id = a.patient_id WHERE a.id = ?', [id]);
  return rows[0];
}

async function cancelAppointment(id){
  const [rows] = await db.query('SELECT * FROM appointments WHERE id = ?', [id]);
  if(rows.length === 0) throw new Error('Appointment not found');
  await db.query('UPDATE appointments SET status_id = ? WHERE id = ?', [5, id]); // 5 = cancelled
  return { appointmentId: id, status: 'cancelled' };
}

module.exports = {
  listSpecializations,
  getDoctors,
  getSlotsForDoctor,
  bookAppointment,
  recordPayment,
  getAppointmentById,
  cancelAppointment
};
