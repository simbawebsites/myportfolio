require('dotenv').config();
const path = require('path');
const fs = require('fs');
const express = require('express');
const session = require('express-session');
const SQLiteStore = require('connect-sqlite3')(session);
const bcrypt = require('bcryptjs');
const multer = require('multer');

const db = require('./db/database');

const app = express();
const PORT = process.env.PORT || 3000;

// ---------- Uploads ----------
const UPLOAD_DIR = path.join(__dirname, 'public', 'uploads');
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const safe = file.originalname.replace(/[^a-zA-Z0-9.\-_]/g, '_');
    cb(null, `${Date.now()}-${Math.round(Math.random() * 1e6)}-${safe}`);
  },
});
const upload = multer({
  storage,
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (/^image\//.test(file.mimetype)) cb(null, true);
    else cb(null, false);
  },
});

// ---------- View engine ----------
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// ---------- Middleware ----------
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));
app.use(
  session({
    store: new SQLiteStore({ db: 'sessions.db', dir: path.join(__dirname, 'data') }),
    secret: process.env.SESSION_SECRET || 'change-me-in-production-creative-talent',
    resave: false,
    saveUninitialized: false,
    cookie: { maxAge: 1000 * 60 * 60 * 24 * 7 },
  })
);

// Expose common data to all views
app.use((req, res, next) => {
  res.locals.currentUser = req.session.user || null;
  res.locals.categories = db.prepare('SELECT * FROM categories ORDER BY id').all();
  res.locals.flash = req.session.flash || null;
  delete req.session.flash;
  res.locals.path = req.path;
  next();
});

function flash(req, type, message) {
  req.session.flash = { type, message };
}

// ---------- Auth guards ----------
function requireAuth(req, res, next) {
  if (!req.session.user) {
    flash(req, 'error', 'Please log in to continue.');
    return res.redirect('/login');
  }
  next();
}
function requireAdmin(req, res, next) {
  if (!req.session.user || req.session.user.role !== 'admin') {
    flash(req, 'error', 'Admin access required.');
    return res.redirect('/login');
  }
  next();
}

// ---------- Helpers ----------
function parsePortfolio(raw) {
  if (!raw) return [];
  try {
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

function getTalentWithCategory(id) {
  const t = db
    .prepare(
      `SELECT tp.*, c.name AS category_name, c.slug AS category_slug, c.icon AS category_icon
       FROM talent_profiles tp LEFT JOIN categories c ON c.id = tp.category_id
       WHERE tp.id = ?`
    )
    .get(id);
  if (t) t.portfolioItems = parsePortfolio(t.portfolio);
  return t;
}

function buildPortfolioFromRequest(req, existing = []) {
  const items = [...existing];
  // Uploaded files
  const files = (req.files && req.files.portfolio_images) || [];
  for (const f of files) {
    items.push({ type: 'image', url: `/uploads/${f.filename}`, caption: '' });
  }
  // Link / video URLs (newline separated)
  const links = (req.body.portfolio_links || '')
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  for (const url of links) {
    const type = /youtube|youtu\.be|vimeo|\.mp4|\.mov|\.webm/i.test(url) ? 'video' : 'link';
    items.push({ type, url, caption: '' });
  }
  return items;
}

const profileUpload = upload.fields([
  { name: 'profile_photo', maxCount: 1 },
  { name: 'portfolio_images', maxCount: 12 },
]);

// =================================================================
// PUBLIC ROUTES
// =================================================================

// Homepage
app.get('/', (req, res) => {
  const featured = db
    .prepare(
      `SELECT tp.*, c.name AS category_name, c.slug AS category_slug
       FROM talent_profiles tp LEFT JOIN categories c ON c.id = tp.category_id
       WHERE tp.approved = 1 AND tp.featured = 1
       ORDER BY tp.created_at DESC LIMIT 6`
    )
    .all();
  // Fallback: if not enough featured, show recent approved
  let showcase = featured;
  if (showcase.length < 3) {
    showcase = db
      .prepare(
        `SELECT tp.*, c.name AS category_name, c.slug AS category_slug
         FROM talent_profiles tp LEFT JOIN categories c ON c.id = tp.category_id
         WHERE tp.approved = 1 ORDER BY tp.created_at DESC LIMIT 6`
      )
      .all();
  }
  res.render('home', { title: 'Book Local Creative Talent Fast', featured: showcase });
});

// Browse Talent
app.get('/browse', (req, res) => {
  const q = (req.query.q || '').trim();
  const category = (req.query.category || '').trim();

  let sql = `SELECT tp.*, c.name AS category_name, c.slug AS category_slug
             FROM talent_profiles tp LEFT JOIN categories c ON c.id = tp.category_id
             WHERE tp.approved = 1`;
  const params = [];

  if (category) {
    sql += ' AND c.slug = ?';
    params.push(category);
  }
  if (q) {
    sql += ' AND (tp.name LIKE ? OR tp.location LIKE ? OR c.name LIKE ?)';
    const like = `%${q}%`;
    params.push(like, like, like);
  }
  sql += ' ORDER BY tp.featured DESC, tp.created_at DESC';

  const talent = db.prepare(sql).all(...params);
  res.render('browse', { title: 'Browse Talent', talent, q, category });
});

// Talent profile page
app.get('/talent/:id', (req, res) => {
  const talent = getTalentWithCategory(req.params.id);
  if (!talent || (!talent.approved && !(req.session.user && (req.session.user.role === 'admin' || req.session.user.id === talent.user_id)))) {
    return res.status(404).render('404', { title: 'Not Found' });
  }
  res.render('profile', { title: talent.name, talent });
});

// Booking inquiry form
app.get('/inquiry', (req, res) => {
  let talent = null;
  if (req.query.talent) talent = getTalentWithCategory(req.query.talent);
  res.render('inquiry', {
    title: 'Booking Inquiry',
    talent,
    selectedCategory: req.query.category || (talent ? talent.category_slug : ''),
  });
});

app.post('/inquiry', (req, res) => {
  const {
    customer_name, email, phone, project_type, date_needed,
    budget, location, message, talent_id, category,
  } = req.body;

  if (!customer_name || !email) {
    flash(req, 'error', 'Name and email are required.');
    return res.redirect('back');
  }

  let categoryId = null;
  if (category) {
    const c = db.prepare('SELECT id FROM categories WHERE slug = ?').get(category);
    if (c) categoryId = c.id;
  }

  db.prepare(
    `INSERT INTO booking_inquiries
      (customer_name, email, phone, project_type, date_needed, budget, location, message, talent_id, category_id, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'new')`
  ).run(
    customer_name, email, phone || null, project_type || null, date_needed || null,
    budget || null, location || null, message || null,
    talent_id ? Number(talent_id) : null, categoryId
  );

  res.render('inquiry-success', { title: 'Inquiry Sent' });
});

// =================================================================
// AUTH ROUTES
// =================================================================

app.get('/login', (req, res) => {
  if (req.session.user) return res.redirect(req.session.user.role === 'admin' ? '/admin' : '/dashboard');
  res.render('login', { title: 'Log In' });
});

app.post('/login', (req, res) => {
  const { email, password } = req.body;
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get((email || '').trim().toLowerCase());
  if (!user || !bcrypt.compareSync(password || '', user.password_hash)) {
    flash(req, 'error', 'Invalid email or password.');
    return res.redirect('/login');
  }
  req.session.user = { id: user.id, email: user.email, role: user.role };
  flash(req, 'success', `Welcome back, ${user.email}!`);
  res.redirect(user.role === 'admin' ? '/admin' : '/dashboard');
});

app.get('/logout', (req, res) => {
  req.session.destroy(() => res.redirect('/'));
});

// Talent signup -> create user + profile
app.get('/signup', (req, res) => {
  res.render('signup', { title: 'Join as Talent', form: {}, errors: [] });
});

app.post('/signup', profileUpload, (req, res) => {
  const b = req.body;
  const email = (b.email || '').trim().toLowerCase();
  const errors = [];

  if (!b.name) errors.push('Name is required.');
  if (!email) errors.push('Email is required.');
  if (!b.password || b.password.length < 6) errors.push('Password must be at least 6 characters.');
  if (!b.category_id) errors.push('Please choose a category.');

  const existing = email ? db.prepare('SELECT id FROM users WHERE email = ?').get(email) : null;
  if (existing) errors.push('An account with this email already exists.');

  if (errors.length) {
    return res.status(400).render('signup', { title: 'Join as Talent', form: b, errors });
  }

  const userId = db
    .prepare('INSERT INTO users (email, password_hash, role) VALUES (?, ?, ?)')
    .run(email, bcrypt.hashSync(b.password, 10), 'talent').lastInsertRowid;

  const photoFile = req.files && req.files.profile_photo && req.files.profile_photo[0];
  const profilePhoto = photoFile ? `/uploads/${photoFile.filename}` : (b.profile_photo_url || '').trim() || null;
  const portfolio = buildPortfolioFromRequest(req);

  db.prepare(
    `INSERT INTO talent_profiles
      (user_id, name, category_id, location, bio, profile_photo, portfolio, services,
       starting_rate, availability, instagram, website, contact_email, phone, approved, featured)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0)`
  ).run(
    userId, b.name, Number(b.category_id), b.location || null, b.bio || null,
    profilePhoto, JSON.stringify(portfolio), b.services || null, b.starting_rate || null,
    b.availability || null, b.instagram || null, b.website || null,
    b.contact_email || email, b.phone || null
  );

  req.session.user = { id: userId, email, role: 'talent' };
  flash(req, 'success', 'Profile created! It will be visible once an admin approves it.');
  res.redirect('/dashboard');
});

// =================================================================
// TALENT DASHBOARD (manage own profile)
// =================================================================

app.get('/dashboard', requireAuth, (req, res) => {
  if (req.session.user.role === 'admin') return res.redirect('/admin');
  const profile = db.prepare('SELECT * FROM talent_profiles WHERE user_id = ?').get(req.session.user.id);
  if (!profile) {
    flash(req, 'error', 'No profile found for this account.');
    return res.redirect('/signup');
  }
  profile.portfolioItems = parsePortfolio(profile.portfolio);
  const inquiries = db
    .prepare('SELECT * FROM booking_inquiries WHERE talent_id = ? ORDER BY created_at DESC')
    .all(profile.id);
  res.render('dashboard', { title: 'My Profile', profile, inquiries });
});

app.post('/dashboard', requireAuth, profileUpload, (req, res) => {
  if (req.session.user.role === 'admin') return res.redirect('/admin');
  const profile = db.prepare('SELECT * FROM talent_profiles WHERE user_id = ?').get(req.session.user.id);
  if (!profile) return res.redirect('/signup');

  const b = req.body;
  const photoFile = req.files && req.files.profile_photo && req.files.profile_photo[0];
  let profilePhoto = profile.profile_photo;
  if (photoFile) profilePhoto = `/uploads/${photoFile.filename}`;
  else if ((b.profile_photo_url || '').trim()) profilePhoto = b.profile_photo_url.trim();

  // Keep existing portfolio items not removed, plus new ones
  let existing = parsePortfolio(profile.portfolio);
  const removeIdx = []
    .concat(b.remove_portfolio || [])
    .map((n) => Number(n));
  existing = existing.filter((_, i) => !removeIdx.includes(i));
  const portfolio = buildPortfolioFromRequest(req, existing);

  db.prepare(
    `UPDATE talent_profiles SET
      name=?, category_id=?, location=?, bio=?, profile_photo=?, portfolio=?, services=?,
      starting_rate=?, availability=?, instagram=?, website=?, contact_email=?, phone=?
     WHERE id=?`
  ).run(
    b.name || profile.name, Number(b.category_id) || profile.category_id, b.location || null,
    b.bio || null, profilePhoto, JSON.stringify(portfolio), b.services || null,
    b.starting_rate || null, b.availability || null, b.instagram || null, b.website || null,
    b.contact_email || null, b.phone || null, profile.id
  );

  flash(req, 'success', 'Profile updated.');
  res.redirect('/dashboard');
});

// =================================================================
// ADMIN DASHBOARD
// =================================================================

app.get('/admin', requireAdmin, (req, res) => {
  const talent = db
    .prepare(
      `SELECT tp.*, c.name AS category_name, u.email AS user_email
       FROM talent_profiles tp
       LEFT JOIN categories c ON c.id = tp.category_id
       LEFT JOIN users u ON u.id = tp.user_id
       ORDER BY tp.approved ASC, tp.created_at DESC`
    )
    .all();
  const inquiries = db
    .prepare(
      `SELECT bi.*, tp.name AS talent_name, c.name AS category_name
       FROM booking_inquiries bi
       LEFT JOIN talent_profiles tp ON tp.id = bi.talent_id
       LEFT JOIN categories c ON c.id = bi.category_id
       ORDER BY bi.created_at DESC`
    )
    .all();

  const stats = {
    talent: talent.length,
    pending: talent.filter((t) => !t.approved).length,
    inquiries: inquiries.length,
    newInquiries: inquiries.filter((i) => i.status === 'new').length,
  };
  res.render('admin', { title: 'Admin Dashboard', talent, inquiries, stats });
});

app.post('/admin/talent/:id/approve', requireAdmin, (req, res) => {
  db.prepare('UPDATE talent_profiles SET approved = 1 WHERE id = ?').run(req.params.id);
  flash(req, 'success', 'Talent profile approved.');
  res.redirect('/admin');
});

app.post('/admin/talent/:id/unapprove', requireAdmin, (req, res) => {
  db.prepare('UPDATE talent_profiles SET approved = 0 WHERE id = ?').run(req.params.id);
  flash(req, 'success', 'Talent profile unapproved.');
  res.redirect('/admin');
});

app.post('/admin/talent/:id/feature', requireAdmin, (req, res) => {
  const t = db.prepare('SELECT featured FROM talent_profiles WHERE id = ?').get(req.params.id);
  if (t) db.prepare('UPDATE talent_profiles SET featured = ? WHERE id = ?').run(t.featured ? 0 : 1, req.params.id);
  res.redirect('/admin');
});

app.post('/admin/talent/:id/delete', requireAdmin, (req, res) => {
  const t = db.prepare('SELECT user_id FROM talent_profiles WHERE id = ?').get(req.params.id);
  db.prepare('DELETE FROM talent_profiles WHERE id = ?').run(req.params.id);
  if (t && t.user_id) db.prepare('DELETE FROM users WHERE id = ? AND role = \'talent\'').run(t.user_id);
  flash(req, 'success', 'Talent profile deleted.');
  res.redirect('/admin');
});

app.get('/admin/talent/:id/edit', requireAdmin, (req, res) => {
  const profile = getTalentWithCategory(req.params.id);
  if (!profile) return res.status(404).render('404', { title: 'Not Found' });
  res.render('admin-edit', { title: `Edit ${profile.name}`, profile });
});

app.post('/admin/talent/:id/edit', requireAdmin, profileUpload, (req, res) => {
  const profile = db.prepare('SELECT * FROM talent_profiles WHERE id = ?').get(req.params.id);
  if (!profile) return res.status(404).render('404', { title: 'Not Found' });

  const b = req.body;
  const photoFile = req.files && req.files.profile_photo && req.files.profile_photo[0];
  let profilePhoto = profile.profile_photo;
  if (photoFile) profilePhoto = `/uploads/${photoFile.filename}`;
  else if ((b.profile_photo_url || '').trim()) profilePhoto = b.profile_photo_url.trim();

  let existing = parsePortfolio(profile.portfolio);
  const removeIdx = [].concat(b.remove_portfolio || []).map((n) => Number(n));
  existing = existing.filter((_, i) => !removeIdx.includes(i));
  const portfolio = buildPortfolioFromRequest(req, existing);

  db.prepare(
    `UPDATE talent_profiles SET
      name=?, category_id=?, location=?, bio=?, profile_photo=?, portfolio=?, services=?,
      starting_rate=?, availability=?, instagram=?, website=?, contact_email=?, phone=?, approved=?, featured=?
     WHERE id=?`
  ).run(
    b.name || profile.name, Number(b.category_id) || profile.category_id, b.location || null,
    b.bio || null, profilePhoto, JSON.stringify(portfolio), b.services || null,
    b.starting_rate || null, b.availability || null, b.instagram || null, b.website || null,
    b.contact_email || null, b.phone || null,
    b.approved ? 1 : 0, b.featured ? 1 : 0, profile.id
  );

  flash(req, 'success', 'Profile saved.');
  res.redirect('/admin');
});

app.post('/admin/inquiry/:id/status', requireAdmin, (req, res) => {
  const status = ['new', 'contacted', 'closed'].includes(req.body.status) ? req.body.status : 'new';
  db.prepare('UPDATE booking_inquiries SET status = ? WHERE id = ?').run(status, req.params.id);
  flash(req, 'success', 'Inquiry status updated.');
  res.redirect('/admin');
});

app.post('/admin/inquiry/:id/delete', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM booking_inquiries WHERE id = ?').run(req.params.id);
  flash(req, 'success', 'Inquiry deleted.');
  res.redirect('/admin');
});

// ---------- 404 ----------
app.use((req, res) => {
  res.status(404).render('404', { title: 'Not Found' });
});

app.listen(PORT, () => {
  console.log(`Creative Talent Marketplace running at http://localhost:${PORT}`);
});
