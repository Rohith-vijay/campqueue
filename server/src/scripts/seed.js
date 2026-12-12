/* Seeds a demo admin, a volunteer and one active camp with a few patients.
 * Usage: npm run seed   (WARNING: wipes the CampQueue collections first) */
const env = require('../config/env');
const { connectDB, disconnectDB } = require('../config/db');
const User = require('../models/User');
const Camp = require('../models/Camp');
const Patient = require('../models/Patient');
const Counter = require('../models/Counter');
const { registerPatient, updateStatus } = require('../services/patientService');

async function seed() {
  await connectDB(env.mongoUri);
  await Promise.all([User.deleteMany({}), Camp.deleteMany({}), Patient.deleteMany({}), Counter.deleteMany({})]);

  const admin = await User.create({
    name: 'Camp Admin',
    email: 'admin@campqueue.dev',
    passwordHash: await User.hashPassword('Admin@1234'),
    role: 'admin',
  });
  await User.create({
    name: 'Front Desk Volunteer',
    email: 'volunteer@campqueue.dev',
    passwordHash: await User.hashPassword('Volunteer@1234'),
    role: 'volunteer',
  });

  const camp = await Camp.create({
    name: 'Free Health Check-up Camp',
    location: 'Community Hall, Vijayawada',
    date: new Date(),
    departments: ['General Medicine', 'Eye', 'Dental'],
    status: 'active',
    createdBy: admin._id,
  });
  await Camp.create({
    name: 'Rural Eye Screening Drive',
    location: 'Primary School, Guntur',
    date: new Date(Date.now() + 14 * 24 * 3600 * 1000),
    departments: ['Eye'],
    status: 'upcoming',
    createdBy: admin._id,
  });

  const people = [
    ['Lakshmi Devi', 62, 'female', '9876543210', 'General Medicine', 'BP check, dizziness'],
    ['Ravi Kumar', 45, 'male', '9123456780', 'Eye', 'Blurred vision'],
    ['Sita Rani', 34, 'female', '', 'Dental', 'Tooth pain'],
    ['Venkat Rao', 70, 'male', '9988776655', 'General Medicine', 'Sugar test'],
    ['Anjali', 12, 'female', '', 'Eye', 'Difficulty reading board'],
    ['Suresh Babu', 51, 'male', '9000011111', 'General Medicine', 'Knee pain'],
  ];
  const created = [];
  for (const [name, age, gender, phone, department, symptoms] of people) {
    created.push(
      await registerPatient(camp.id, { name, age, gender, phone: phone || undefined, department, symptoms }, admin._id)
    );
  }
  await updateStatus(created[0].id, 'in_consultation');
  await updateStatus(created[0].id, 'completed');
  await updateStatus(created[1].id, 'in_consultation');

  console.log('Seed complete.');
  console.log('  admin@campqueue.dev / Admin@1234');
  console.log('  volunteer@campqueue.dev / Volunteer@1234');
  await disconnectDB();
}

seed().catch(async (err) => {
  console.error(err);
  await disconnectDB();
  process.exit(1);
});
