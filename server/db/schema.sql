-- DriveNow database schema (PostgreSQL)
-- 8 tables: users, branches, vehicle_categories, vehicles, reservations,
-- payments, maintenance_records, reviews

-- btree_gist lets us use "=" on vehicle_id inside a GiST exclusion constraint
CREATE EXTENSION IF NOT EXISTS btree_gist;

DROP TABLE IF EXISTS reviews, payments, maintenance_records, reservations,
                     vehicles, vehicle_categories, branches, users CASCADE;

CREATE TABLE users (
  user_id           SERIAL PRIMARY KEY,
  full_name         VARCHAR(100) NOT NULL,
  email             VARCHAR(120) NOT NULL UNIQUE,              -- FR-02
  password_hash     VARCHAR(60)  NOT NULL,                     -- bcrypt hash only (NFR-02)
  phone             VARCHAR(20)  NOT NULL,
  driver_license_no VARCHAR(30)  NOT NULL,
  role              VARCHAR(10)  NOT NULL DEFAULT 'customer'
                    CHECK (role IN ('customer', 'admin')),     -- FR-04
  marketing_opt_in  BOOLEAN      NOT NULL DEFAULT FALSE,       -- opt-in, unchecked by default
  created_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE branches (
  branch_id  SERIAL PRIMARY KEY,
  name       VARCHAR(80)  NOT NULL,
  city       VARCHAR(50)  NOT NULL,
  address    VARCHAR(200) NOT NULL,
  phone      VARCHAR(20)  NOT NULL,
  is_active  BOOLEAN      NOT NULL DEFAULT TRUE
);

CREATE TABLE vehicle_categories (
  category_id SERIAL PRIMARY KEY,
  name        VARCHAR(40)   NOT NULL UNIQUE,
  daily_rate  NUMERIC(10,2) NOT NULL CHECK (daily_rate > 0)
);

CREATE TABLE vehicles (
  vehicle_id   SERIAL PRIMARY KEY,
  category_id  INT NOT NULL REFERENCES vehicle_categories(category_id),
  branch_id    INT NOT NULL REFERENCES branches(branch_id),
  plate        VARCHAR(15) NOT NULL UNIQUE,
  brand        VARCHAR(40) NOT NULL,
  model        VARCHAR(40) NOT NULL,
  year         INT NOT NULL CHECK (year BETWEEN 1990 AND 2100),
  fuel_type    VARCHAR(10) NOT NULL CHECK (fuel_type IN ('gasoline', 'diesel', 'hybrid', 'electric')),
  transmission VARCHAR(10) NOT NULL CHECK (transmission IN ('manual', 'automatic')),
  seats        INT NOT NULL DEFAULT 5 CHECK (seats BETWEEN 2 AND 9),
  mileage      INT NOT NULL DEFAULT 0 CHECK (mileage >= 0),
  status       VARCHAR(12) NOT NULL DEFAULT 'available'
               CHECK (status IN ('available', 'rented', 'maintenance', 'inactive')),
  image_url    TEXT
);

CREATE TABLE reservations (
  reservation_id     SERIAL PRIMARY KEY,
  user_id            INT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  vehicle_id         INT NOT NULL REFERENCES vehicles(vehicle_id),
  pickup_branch_id   INT NOT NULL REFERENCES branches(branch_id),
  return_branch_id   INT NOT NULL REFERENCES branches(branch_id),
  start_date         DATE NOT NULL,
  end_date           DATE NOT NULL,
  total_price        NUMERIC(10,2) NOT NULL CHECK (total_price > 0),
  status             VARCHAR(10) NOT NULL DEFAULT 'pending'
                     CHECK (status IN ('pending', 'confirmed', 'active', 'completed', 'cancelled')),
  pickup_mileage     INT,
  return_mileage     INT,
  actual_return_date DATE,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (end_date > start_date),                                   -- FR-10
  -- FR-11: the database itself refuses two overlapping confirmed/active
  -- reservations for the same vehicle. '[)' = end date is the return day.
  CONSTRAINT no_double_booking EXCLUDE USING gist (
    vehicle_id WITH =,
    daterange(start_date, end_date, '[)') WITH &&
  ) WHERE (status IN ('confirmed', 'active'))
);

CREATE TABLE payments (
  payment_id     SERIAL PRIMARY KEY,
  reservation_id INT NOT NULL REFERENCES reservations(reservation_id) ON DELETE CASCADE,
  amount         NUMERIC(10,2) NOT NULL CHECK (amount > 0),
  method         VARCHAR(10) NOT NULL CHECK (method IN ('card', 'cash')),
  card_last4     CHAR(4),                -- the full card number is never stored
  paid_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  status         VARCHAR(10) NOT NULL DEFAULT 'paid' CHECK (status IN ('paid', 'refunded'))
);

CREATE TABLE maintenance_records (
  record_id    SERIAL PRIMARY KEY,
  vehicle_id   INT NOT NULL REFERENCES vehicles(vehicle_id),
  service_date DATE NOT NULL,
  description  TEXT NOT NULL,
  cost         NUMERIC(10,2) NOT NULL CHECK (cost >= 0),
  completed    BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE reviews (
  review_id      SERIAL PRIMARY KEY,
  reservation_id INT NOT NULL UNIQUE REFERENCES reservations(reservation_id) ON DELETE CASCADE, -- FR-15: one review per rental
  user_id        INT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  rating         SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment        TEXT NOT NULL,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_reservations_vehicle ON reservations(vehicle_id);
CREATE INDEX idx_reservations_user    ON reservations(user_id);
CREATE INDEX idx_vehicles_branch      ON vehicles(branch_id);
