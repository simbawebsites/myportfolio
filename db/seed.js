const bcrypt = require('bcryptjs');
const db = require('./database');

const CATEGORIES = [
  { slug: 'photographers', name: 'Photographers', icon: '📷', description: 'Portrait, event, product, and lifestyle photography.' },
  { slug: 'videographers', name: 'Videographers', icon: '🎥', description: 'Films, promos, weddings, and social content.' },
  { slug: 'drone-pilots',  name: 'Drone Pilots',  icon: '🚁', description: 'Aerial photo and video capture.' },
  { slug: 'editors',       name: 'Editors',       icon: '✂️', description: 'Photo retouching and video post-production.' },
  { slug: 'djs',           name: 'DJs',           icon: '🎧', description: 'Parties, weddings, clubs, and corporate events.' },
  { slug: 'actors',        name: 'Actors',        icon: '🎭', description: 'Film, commercial, theatre, and voice talent.' },
  { slug: 'models',        name: 'Models',        icon: '💃', description: 'Fashion, commercial, and promotional modeling.' },
];

function img(id, w = 800, h = 600) {
  return `https://picsum.photos/seed/${id}/${w}/${h}`;
}

const SAMPLE_TALENT = [
  {
    email: 'maya.photo@example.com', name: 'Maya Rivera', category: 'photographers', location: 'Austin, TX',
    bio: 'Award-winning portrait and event photographer with 8+ years capturing weddings, brands, and editorial shoots. Natural light specialist with a warm, candid style.',
    starting_rate: '$250 / session', availability: 'Weekends + weekday evenings. Booking 2 weeks out.',
    services: 'Portraits, Weddings, Events, Brand Shoots, Headshots',
    instagram: 'https://instagram.com/mayariveraphoto', website: 'https://mayarivera.example.com',
    contact_email: 'maya.photo@example.com', phone: '(512) 555-0142', featured: 1, approved: 1, seed: 'maya',
  },
  {
    email: 'leo.films@example.com', name: 'Leo Nakamura', category: 'videographers', location: 'Los Angeles, CA',
    bio: 'Cinematic videographer & storyteller. From brand films to music videos, I bring a film-grade look to every project. Full RED + lighting kit.',
    starting_rate: '$800 / day', availability: 'Open most weekdays. Travel friendly.',
    services: 'Brand Films, Music Videos, Event Coverage, Social Reels',
    instagram: 'https://instagram.com/leonakamurafilms', website: 'https://leonakamura.example.com',
    contact_email: 'leo.films@example.com', phone: '(323) 555-0190', featured: 1, approved: 1, seed: 'leo',
  },
  {
    email: 'sky.drone@example.com', name: 'Skyler Ben-Ami', category: 'drone-pilots', location: 'Denver, CO',
    bio: 'FAA Part 107 certified drone pilot delivering breathtaking aerial photo and 4K video for real estate, weddings, and outdoor brands.',
    starting_rate: '$300 / flight', availability: 'Weather permitting, 7 days a week.',
    services: 'Aerial Photo, 4K Aerial Video, Real Estate, Mapping',
    instagram: 'https://instagram.com/skyaerials', website: '',
    contact_email: 'sky.drone@example.com', phone: '(720) 555-0177', featured: 1, approved: 1, seed: 'sky',
  },
  {
    email: 'nadia.edit@example.com', name: 'Nadia Okoro', category: 'editors', location: 'Remote',
    bio: 'Detail-obsessed photo & video editor. Color grading, retouching, and fast-turnaround social cuts. Adobe Certified.',
    starting_rate: '$45 / hour', availability: 'Remote, 48-hour turnaround available.',
    services: 'Color Grading, Photo Retouching, Video Editing, Social Cuts',
    instagram: '', website: 'https://nadiaedits.example.com',
    contact_email: 'nadia.edit@example.com', phone: '', featured: 0, approved: 1, seed: 'nadia',
  },
  {
    email: 'dj.pulse@example.com', name: 'Marcus "Pulse" Lee', category: 'djs', location: 'Chicago, IL',
    bio: 'High-energy open-format DJ for weddings, clubs, and corporate events. Pro sound + lighting available. Reading the room is my superpower.',
    starting_rate: '$500 / event', availability: 'Friday & Saturday nights book fast.',
    services: 'Weddings, Clubs, Corporate, Private Parties',
    instagram: 'https://instagram.com/djpulse', website: '',
    contact_email: 'dj.pulse@example.com', phone: '(312) 555-0123', featured: 1, approved: 1, seed: 'pulse',
  },
  {
    email: 'aria.actor@example.com', name: 'Aria Donnelly', category: 'actors', location: 'New York, NY',
    bio: 'Versatile screen & stage actor. Commercial, indie film, and voiceover. SAG-AFTRA eligible. Reel available on request.',
    starting_rate: '$400 / day', availability: 'Flexible, NYC + remote self-tapes.',
    services: 'Commercial, Film, Theatre, Voiceover',
    instagram: 'https://instagram.com/ariadonnelly', website: 'https://ariadonnelly.example.com',
    contact_email: 'aria.actor@example.com', phone: '', featured: 0, approved: 1, seed: 'aria',
  },
  {
    email: 'theo.model@example.com', name: 'Theo Vance', category: 'models', location: 'Miami, FL',
    bio: 'Commercial & fashion model. Runway, lookbooks, and campaign work. 6\'1", agency-experienced, reliable and camera-ready.',
    starting_rate: '$350 / shoot', availability: 'Available for local + travel bookings.',
    services: 'Fashion, Commercial, Runway, Promotional',
    instagram: 'https://instagram.com/theovance', website: '',
    contact_email: 'theo.model@example.com', phone: '(305) 555-0166', featured: 1, approved: 1, seed: 'theo',
  },
  {
    email: 'pending.photo@example.com', name: 'Jordan Pell', category: 'photographers', location: 'Seattle, WA',
    bio: 'Up-and-coming product and food photographer. Building my portfolio and ready to help your brand shine.',
    starting_rate: '$150 / session', availability: 'Open weekdays.',
    services: 'Product, Food, Lifestyle',
    instagram: '', website: '',
    contact_email: 'pending.photo@example.com', phone: '', featured: 0, approved: 0, seed: 'jordan',
  },
];

function buildPortfolio(seed) {
  return JSON.stringify([
    { type: 'image', url: img(`${seed}-1`), caption: 'Featured work' },
    { type: 'image', url: img(`${seed}-2`), caption: 'Recent project' },
    { type: 'image', url: img(`${seed}-3`), caption: 'Behind the scenes' },
    { type: 'link', url: 'https://example.com/portfolio', caption: 'Full portfolio' },
  ]);
}

function run() {
  const catCount = db.prepare('SELECT COUNT(*) AS c FROM categories').get().c;
  const insertCat = db.prepare(
    'INSERT OR IGNORE INTO categories (slug, name, description, icon) VALUES (@slug, @name, @description, @icon)'
  );
  for (const c of CATEGORIES) insertCat.run(c);
  console.log(`Categories ready (${db.prepare('SELECT COUNT(*) AS c FROM categories').get().c}).`);

  // Admin user
  const adminEmail = process.env.ADMIN_EMAIL || 'admin@marketplace.test';
  const adminPass = process.env.ADMIN_PASSWORD || 'admin123';
  const existingAdmin = db.prepare('SELECT id FROM users WHERE email = ?').get(adminEmail);
  if (!existingAdmin) {
    db.prepare('INSERT INTO users (email, password_hash, role) VALUES (?, ?, ?)')
      .run(adminEmail, bcrypt.hashSync(adminPass, 10), 'admin');
    console.log(`Admin created -> ${adminEmail} / ${adminPass}`);
  } else {
    console.log(`Admin already exists -> ${adminEmail}`);
  }

  // Sample talent (only if none exist yet)
  const talentCount = db.prepare('SELECT COUNT(*) AS c FROM talent_profiles').get().c;
  if (talentCount === 0) {
    const getCat = db.prepare('SELECT id FROM categories WHERE slug = ?');
    const insertUser = db.prepare('INSERT INTO users (email, password_hash, role) VALUES (?, ?, ?)');
    const insertProfile = db.prepare(`
      INSERT INTO talent_profiles
        (user_id, name, category_id, location, bio, profile_photo, portfolio, services,
         starting_rate, availability, instagram, website, contact_email, phone, approved, featured)
      VALUES
        (@user_id, @name, @category_id, @location, @bio, @profile_photo, @portfolio, @services,
         @starting_rate, @availability, @instagram, @website, @contact_email, @phone, @approved, @featured)
    `);
    for (const t of SAMPLE_TALENT) {
      const userId = insertUser.run(t.email, bcrypt.hashSync('password123', 10), 'talent').lastInsertRowid;
      const catId = getCat.get(t.category).id;
      insertProfile.run({
        user_id: userId, name: t.name, category_id: catId, location: t.location, bio: t.bio,
        profile_photo: img(`${t.seed}-avatar`, 600, 600), portfolio: buildPortfolio(t.seed),
        services: t.services, starting_rate: t.starting_rate, availability: t.availability,
        instagram: t.instagram, website: t.website, contact_email: t.contact_email, phone: t.phone,
        approved: t.approved, featured: t.featured,
      });
    }
    console.log(`Seeded ${SAMPLE_TALENT.length} sample talent profiles (login with password123).`);

    // A couple of sample inquiries
    const firstTalent = db.prepare('SELECT id FROM talent_profiles ORDER BY id LIMIT 1').get();
    db.prepare(`
      INSERT INTO booking_inquiries
        (customer_name, email, phone, project_type, date_needed, budget, location, message, talent_id, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('Dana Smith', 'dana@example.com', '(555) 010-2020', 'Wedding', '2026-08-15', '$1,500',
      'Austin, TX', 'Looking for full-day wedding coverage. Are you available?', firstTalent.id, 'new');
  } else {
    console.log(`Talent profiles already present (${talentCount}). Skipping sample data.`);
  }

  console.log('Seed complete.');
}

run();
