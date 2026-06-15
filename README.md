# Creative Talent Marketplace

A simple two-sided marketplace MVP where local creative talent can create profiles and
customers can browse, search, and submit booking inquiries — a mix of Airbnb, Fiverr, and a
premium talent agency.

Categories: **Photographers, Videographers, Drone Pilots, Editors, DJs, Actors, Models.**

## Features

- **Homepage** — hero, category cards, featured talent, and a "How it works" section.
- **Browse Talent** — responsive grid with search (name/category/location) and category filters.
- **Talent Profile** — full details, portfolio gallery, services/rates, and a booking CTA.
- **Talent Signup / Profile Management** — talent sign up, upload photos & portfolio, and edit
  their profile from a dashboard. New profiles require admin approval before going live.
- **Booking Inquiry Form** — customers (no account needed) submit inquiries tied to a specific
  talent or a category; saved to the database with a success confirmation.
- **Admin Dashboard** — view all talent and inquiries, approve/unapprove, feature, edit, and
  delete profiles, and mark inquiries as new/contacted/closed.

## Tech stack

- **Node.js + Express** (server-rendered **EJS** views)
- **SQLite** via `better-sqlite3` (file-based, zero external setup)
- **express-session** + `bcryptjs` for auth
- **multer** for image uploads

## Database tables

`users`, `categories`, `talent_profiles`, `booking_inquiries`.

## Getting started

```bash
npm install      # install dependencies
npm run seed     # create tables + seed categories, an admin, and sample talent
npm start        # start the server (http://localhost:3000)
```

For live-reload during development: `npm run dev`.

### Demo logins (created by the seed script)

| Role   | Email                       | Password      |
| ------ | --------------------------- | ------------- |
| Admin  | `admin@marketplace.test`    | `admin123`    |
| Talent | `maya.photo@example.com`    | `password123` |

> Override the admin credentials with the `ADMIN_EMAIL` / `ADMIN_PASSWORD` env vars (see `.env.example`).

## Configuration

Copy `.env.example` to `.env` to customize `PORT`, `SESSION_SECRET`, and admin credentials.

## Notes / scope

Per the MVP brief, the following are intentionally **out of scope**: chat, payments, reviews,
ratings, community, AI matching, a mobile app, venues, podcast studios, and event staff.
