# ServiceHub — Setup Guide

A full-stack service booking web application using plain HTML/CSS/JS + Supabase.

---

## 📁 Project Structure

```
ServiceHub/
├── index.html          ← Landing page (browse & book)
├── dashboard.html      ← User dashboard (bookings + reviews)
├── admin.html          ← Admin panel (manage providers, etc.)
├── css/
│   └── style.css       ← All styles
├── js/
│   ├── config.js       ← Supabase config + shared helpers
│   ├── auth.js         ← Login / Signup / Logout
│   ├── main.js         ← Categories, Providers, Booking
│   ├── dashboard.js    ← User dashboard logic
│   └── admin.js        ← Admin panel logic
└── README.md           ← This file
```

---

## 🚀 Quick Start

### 1. Create a Supabase project

1. Go to [https://supabase.com](https://supabase.com) and create a free account
2. Click **"New Project"** and fill in the details
3. Wait for the project to be provisioned (~1–2 minutes)

### 2. Run the SQL Schema

1. In your Supabase dashboard, go to **SQL Editor**
2. Click **"New Query"**
3. Paste the entire SQL block from the section below and click **Run**

### 3. Add your credentials

Open `js/config.js` and replace the placeholders:

```js
const SUPABASE_URL  = 'https://YOUR_PROJECT_ID.supabase.co';
const SUPABASE_KEY  = 'YOUR_ANON_PUBLIC_KEY';
```

Find these values in:
**Supabase Dashboard → Settings → API → Project URL & anon/public key**

### 4. Open in VS Code with Live Server

1. Install the **Live Server** extension in VS Code
   (Extensions panel → search "Live Server" → Install)
2. Right-click `index.html` → **"Open with Live Server"**
3. The app opens at `http://127.0.0.1:5500`

> ⚠️ **Do NOT** open HTML files directly (file://) — Supabase auth requires a real HTTP server.

---

## 🗄️ Supabase SQL Schema

Run this entire block in your Supabase SQL Editor:

```sql
-- ============================================================
-- ServiceHub Schema
-- ============================================================

-- 1. Profiles (extends Supabase auth.users)
CREATE TABLE IF NOT EXISTS profiles (
  id          UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  full_name   TEXT,
  email       TEXT,
  phone       TEXT,
  role        TEXT DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Service Categories
CREATE TABLE IF NOT EXISTS service_categories (
  id          SERIAL PRIMARY KEY,
  name        TEXT NOT NULL,
  icon        TEXT DEFAULT 'fas fa-tools',
  description TEXT,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Service Providers
CREATE TABLE IF NOT EXISTS service_providers (
  id            SERIAL PRIMARY KEY,
  name          TEXT NOT NULL,
  category_id   INT REFERENCES service_categories(id) ON DELETE SET NULL,
  price         NUMERIC(10,2) NOT NULL DEFAULT 0,
  experience    INT DEFAULT 0,
  description   TEXT,
  image_url     TEXT,
  rating        NUMERIC(3,2) DEFAULT 0,
  total_reviews INT DEFAULT 0,
  is_active     BOOLEAN DEFAULT TRUE,
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Bookings
CREATE TABLE IF NOT EXISTS bookings (
  id           SERIAL PRIMARY KEY,
  user_id      UUID REFERENCES profiles(id) ON DELETE CASCADE,
  provider_id  INT  REFERENCES service_providers(id) ON DELETE CASCADE,
  booking_date DATE NOT NULL,
  time_slot    TEXT NOT NULL,
  status       TEXT DEFAULT 'pending' CHECK (status IN ('pending','confirmed','completed','cancelled')),
  address      TEXT NOT NULL,
  notes        TEXT,
  created_at   TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Reviews
CREATE TABLE IF NOT EXISTS reviews (
  id          SERIAL PRIMARY KEY,
  user_id     UUID REFERENCES profiles(id) ON DELETE CASCADE,
  provider_id INT  REFERENCES service_providers(id) ON DELETE CASCADE,
  booking_id  INT  REFERENCES bookings(id) ON DELETE CASCADE,
  rating      INT  NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment     TEXT NOT NULL,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- Row Level Security (RLS)
-- ============================================================

ALTER TABLE profiles         ENABLE ROW LEVEL SECURITY;
ALTER TABLE service_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE service_providers  ENABLE ROW LEVEL SECURITY;
ALTER TABLE bookings           ENABLE ROW LEVEL SECURITY;
ALTER TABLE reviews            ENABLE ROW LEVEL SECURITY;

-- Profiles: users can see & edit their own profile
CREATE POLICY "profiles_own"
  ON profiles FOR ALL
  USING (auth.uid() = id);

-- Service categories: public read, admin write
CREATE POLICY "categories_read"
  ON service_categories FOR SELECT
  USING (true);

CREATE POLICY "categories_admin"
  ON service_categories FOR ALL
  USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
  );

-- Providers: public read, admin write
CREATE POLICY "providers_read"
  ON service_providers FOR SELECT
  USING (true);

CREATE POLICY "providers_admin"
  ON service_providers FOR ALL
  USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
  );

-- Bookings: users manage their own; admins see all
CREATE POLICY "bookings_own"
  ON bookings FOR ALL
  USING (
    auth.uid() = user_id
    OR EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
  );

-- Reviews: users manage their own; public read; admins delete
CREATE POLICY "reviews_read"
  ON reviews FOR SELECT
  USING (true);

CREATE POLICY "reviews_own"
  ON reviews FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "reviews_admin"
  ON reviews FOR DELETE
  USING (
    auth.uid() = user_id
    OR EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
  );

-- ============================================================
-- Trigger: Auto-create profile on signup
-- ============================================================

CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  INSERT INTO profiles (id, full_name, email, role)
  VALUES (
    NEW.id,
    NEW.raw_user_meta_data->>'full_name',
    NEW.email,
    'user'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- ============================================================
-- Seed Data — Service Categories
-- ============================================================

INSERT INTO service_categories (name, icon, description) VALUES
  ('Cleaning',     'fas fa-broom',         'Home and office cleaning services'),
  ('Plumbing',     'fas fa-faucet',         'Pipe repair, installations & leaks'),
  ('Electrical',   'fas fa-bolt',           'Wiring, switches, fuse boxes'),
  ('Carpentry',    'fas fa-hammer',         'Furniture, doors & wooden fixtures'),
  ('Painting',     'fas fa-paint-roller',   'Interior and exterior painting'),
  ('AC & Cooling', 'fas fa-snowflake',      'AC service, repair & installation'),
  ('Pest Control', 'fas fa-bug',            'Termite & pest extermination'),
  ('Moving',       'fas fa-truck',          'Packing, loading & moving help')
ON CONFLICT DO NOTHING;

-- ============================================================
-- Seed Data — Sample Providers
-- ============================================================

INSERT INTO service_providers (name, category_id, price, experience, description, is_active, rating, total_reviews) VALUES
  ('Rajesh Kumar',    1, 450,  8, 'Expert in deep cleaning, sanitization & floor polishing.', true, 4.8, 124),
  ('Suresh Mehta',    1, 350,  5, 'Affordable home cleaning with eco-friendly products.', true, 4.5, 87),
  ('Amit Sharma',     2, 600, 12, 'Licensed plumber specializing in bathroom & kitchen repairs.', true, 4.9, 203),
  ('Priya Singh',     3, 700, 10, 'Certified electrician for residential & commercial wiring.', true, 4.7, 156),
  ('Vikram Patel',    3, 550,  7, 'AC installations, switchboard upgrades, and fault-finding.', true, 4.4, 92),
  ('Ravi Carpenter',  4, 500,  9, 'Custom furniture, door & window repairs, wooden flooring.', true, 4.6, 74),
  ('Anita Paints',    5, 400,  6, 'Interior & exterior painting with premium, long-lasting paints.', true, 4.3, 61),
  ('Cool Air Tech',   6, 800, 11, 'All brands AC servicing, gas top-up, deep cleaning.', true, 4.8, 178),
  ('PestFree Pro',    7, 900,  8, 'Government-certified pest control for homes & offices.', true, 4.7, 143),
  ('SwiftMoves',      8, 1200,  5, 'Careful packing & moving service with insurance cover.', true, 4.5, 68)
ON CONFLICT DO NOTHING;
```

---

## 👤 Creating an Admin Account

After running the SQL:

1. Sign up normally through the app (creates a regular user account)
2. Go to **Supabase Dashboard → Table Editor → profiles**
3. Find your user row and change `role` from `user` to `admin`
4. Log out and log back in — the Admin link will appear in the nav

---

## 🎨 Features

| Feature | Location |
|---------|----------|
| Sign up / Login / Logout | `index.html` (modal) |
| Browse service categories | `index.html` |
| Search & filter providers | `index.html` |
| Book a service | `index.html` (modal) |
| View & cancel bookings | `dashboard.html` |
| Leave star reviews | `dashboard.html` |
| Add / edit / remove providers | `admin.html` |
| Toggle provider active/inactive | `admin.html` |
| Update booking status | `admin.html` |
| Manage categories | `admin.html` |
| Delete reviews | `admin.html` |

---

## 🔧 Tech Stack

- **Frontend**: HTML5, CSS3 (Flexbox + Grid), Vanilla JS (ES6+)
- **Backend**: Supabase (PostgreSQL + Auth + RLS)
- **Icons**: Font Awesome 6
- **Fonts**: Google Fonts (Inter)

---

## ❗ Troubleshooting

**"Failed to load providers"** — Check your Supabase URL and anon key in `config.js`

**Auth not working on file://** — Must run through Live Server (http://localhost)

**Admin link not showing** — Make sure `role = 'admin'` in the profiles table for your user

**RLS errors** — Re-run the full SQL schema to ensure all policies are applied
