/**
 * Crée ou réinitialise un super-administrateur depuis le .env LOCAL :
 *   ADMIN_EMAIL=… ADMIN_PASSWORD=… npm run create-admin
 */
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDB } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import { AdminUser } from '../src/models/AdminUser.js';
import { checkPasswordStrength } from '../src/utils/password.js';

const { email, password } = env.admin;
if (!env.mongoUri || !email || !password) {
  console.error('MONGODB_URI, ADMIN_EMAIL et ADMIN_PASSWORD sont requis.');
  process.exit(1);
}
const issues = checkPasswordStrength(password);
if (issues.length) {
  console.error(`Mot de passe refusé : ${issues.join(', ')}.`);
  process.exit(1);
}
await connectDB();
const passwordHash = await bcrypt.hash(password, 12);
const existing = await AdminUser.findOne({ email });
if (existing) {
  existing.passwordHash = passwordHash;
  existing.tokenVersion += 1;
  existing.failedAttempts = 0;
  existing.lockUntil = null;
  existing.active = true;
  existing.role = 'superadmin';
  await existing.save();
  console.log(`Mot de passe de ${email} réinitialisé (super-administrateur).`);
} else {
  await AdminUser.create({ email, passwordHash, role: 'superadmin', name: 'Super-administrateur', createdBy: 'script' });
  console.log(`Super-administrateur ${email} créé.`);
}
await mongoose.disconnect();
