import assert from 'node:assert/strict';
import test from 'node:test';
import {
  evaluatePasswordStrength,
  isValidEmail,
  isValidIdentifier,
  isValidIranianNationalId,
  normalizeEmail,
  toEnglishDigits,
  validateAdminSetupForm,
  validateFullRegisterForm,
  validateLoginForm,
  validateRegisterAcademicStep,
  validateRegisterForm,
  validateRegisterIdentityStep,
} from './authValidation.ts';

test('normalizeEmail trims and lowercases input', () => {
  assert.equal(normalizeEmail('  Researcher@University.EDU  '), 'researcher@university.edu');
});

test('isValidEmail validates basic email format', () => {
  assert.equal(isValidEmail('author@journal.org'), true);
  assert.equal(isValidEmail('invalid-email'), false);
  assert.equal(isValidEmail('missing@domain'), false);
  assert.equal(isValidEmail(''), false);
});

test('isValidIdentifier accepts both emails and simple usernames like admin', () => {
  assert.equal(isValidIdentifier('admin'), true);
  assert.equal(isValidIdentifier('lead_editor.2026'), true);
  assert.equal(isValidIdentifier('author@journal.org'), true);
  assert.equal(isValidIdentifier('a'), false);
  assert.equal(isValidIdentifier('invalid user'), false);
});

test('toEnglishDigits converts Persian and Arabic digits cleanly', () => {
  assert.equal(toEnglishDigits('۰۹۱۲۳۴۵۶۷۸۹'), '09123456789');
  assert.equal(toEnglishDigits('١٤٠٢'), '1402');
});

test('isValidIranianNationalId validates checksum and rejects repeated digits', () => {
  assert.equal(isValidIranianNationalId('0499370899'), true);
  assert.equal(isValidIranianNationalId('۰۴۹۹۳۷۰۸۹۹'), true);
  assert.equal(isValidIranianNationalId('0000000000'), false);
  assert.equal(isValidIranianNationalId('1111111111'), false);
  assert.equal(isValidIranianNationalId('1234567890'), false);
  assert.equal(isValidIranianNationalId('12345'), false);
});

test('evaluatePasswordStrength scores weak, fair, and strong passwords', () => {
  assert.equal(evaluatePasswordStrength('').score, 0);
  assert.equal(evaluatePasswordStrength('short').level, 'weak');
  assert.equal(evaluatePasswordStrength('abcdefgh').level, 'weak');
  assert.equal(evaluatePasswordStrength('lowercase8').level, 'fair');
  assert.equal(evaluatePasswordStrength('Abcdef12').level, 'fair');
  assert.equal(evaluatePasswordStrength('Academic!2026#Paper').level, 'strong');
});

test('validateLoginForm accepts username or email and any non-empty password', () => {
  const empty = validateLoginForm('', '');
  assert.ok(empty.email);
  assert.ok(empty.password);

  assert.deepEqual(validateLoginForm('admin', 'secret'), {});
  assert.deepEqual(validateLoginForm('user@example.com', 'secret123'), {});
  assert.ok(validateLoginForm('bad user!', 'secret').email);
});

test('validateAdminSetupForm enforces identifier, minimum length, and confirmation', () => {
  assert.ok(validateAdminSetupForm('', '', '').email);
  assert.ok(validateAdminSetupForm('admin', '12', '12').password);
  assert.ok(validateAdminSetupForm('admin', '1234', '5678').confirmPassword);
  assert.deepEqual(validateAdminSetupForm('admin', '1234', '1234'), {});
});

test('validateRegisterForm verifies name, identifier, length, and password confirmation', () => {
  const bad = validateRegisterForm('ا', 'bad space', '1234', '5678');
  assert.ok(bad.name);
  assert.ok(bad.email);
  assert.ok(bad.password);
  assert.ok(bad.confirmPassword);

  const mismatch = validateRegisterForm('پژوهشگر نمونه', 'user@example.com', 'StrongPass9', 'StrongPass0');
  assert.ok(mismatch.confirmPassword);

  const ok = validateRegisterForm('پژوهشگر نمونه', 'user@example.com', 'StrongPass9', 'StrongPass9');
  assert.deepEqual(ok, {});
});

test('validateRegisterIdentityStep validates full name, national ID, and phone', () => {
  const empty = validateRegisterIdentityStep({ name: '', nationalId: '', phone: '' });
  assert.ok(empty.name);
  assert.ok(empty.nationalId);
  assert.ok(empty.phone);

  const ok = validateRegisterIdentityStep({
    name: 'علیرضا رضایی',
    nationalId: '0499370899',
    phone: '۰۹۱۲۳۴۵۶۷۸۹',
  });
  assert.deepEqual(ok, {});
});

test('validateRegisterAcademicStep requires level, university, major, specialization, status, and year', () => {
  const bad = validateRegisterAcademicStep({
    academicLevel: '',
    university: '',
    major: '',
    specialization: '',
    educationStatus: '',
    entryYear: '1200',
    academicCode: '',
  });
  assert.ok(bad.academicLevel);
  assert.ok(bad.university);
  assert.ok(bad.major);
  assert.ok(bad.specialization);
  assert.ok(bad.educationStatus);
  assert.ok(bad.entryYear);

  const ok = validateRegisterAcademicStep({
    academicLevel: 'کارشناسی ارشد',
    university: 'دانشگاه تهران',
    major: 'مهندسی کامپیوتر',
    specialization: 'هوش مصنوعی',
    educationStatus: 'در حال تحصیل',
    entryYear: '۱۴۰۲',
    academicCode: '402123456',
  });
  assert.deepEqual(ok, {});
});

test('validateFullRegisterForm enforces notRobot, captchaAnswer, and acceptedLegal', () => {
  const missingChecks = validateFullRegisterForm({
    accountType: 'student',
    name: 'علیرضا رضایی',
    nationalId: '0499370899',
    phone: '09123456789',
    academicLevel: 'کارشناسی ارشد',
    university: 'دانشگاه تهران',
    major: 'مهندسی کامپیوتر',
    specialization: 'هوش مصنوعی',
    educationStatus: 'در حال تحصیل',
    entryYear: '1402',
    academicCode: '',
    identifier: 'alireza@ut.ac.ir',
    password: 'StrongPassword!9',
    confirmPassword: 'StrongPassword!9',
    notRobot: false,
    captchaAnswer: '',
    acceptedLegal: false,
  });
  assert.ok(missingChecks.notRobot);
  assert.ok(missingChecks.captchaAnswer);
  assert.ok(missingChecks.acceptedLegal);

  const valid = validateFullRegisterForm({
    accountType: 'researcher',
    name: 'دکتر سارا کریمی',
    nationalId: '0499370899',
    phone: '09123456789',
    academicLevel: 'استادیار',
    university: 'دانشگاه صنعتی شریف',
    major: 'علوم داده',
    specialization: 'یادگیری عمیق',
    educationStatus: 'عضو هیئت علمی (رسمی / پیمانی)',
    entryYear: '2022',
    academicCode: '0000-0002-1825-0097',
    identifier: 's.karimi@sharif.edu',
    password: 'StrongPassword!9',
    confirmPassword: 'StrongPassword!9',
    notRobot: true,
    captchaAnswer: 'AB34CD',
    acceptedLegal: true,
  });
  assert.deepEqual(valid, {});
});
