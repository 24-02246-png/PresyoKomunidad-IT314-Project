-- PresyoKomunidad schema. Coverage: Batangas City, Batangas, Philippines only.
CREATE DATABASE IF NOT EXISTS presyokomunidad CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE presyokomunidad;
SET FOREIGN_KEY_CHECKS=0;
DROP TABLE IF EXISTS email_log, system_settings, activity_logs, price_history, approved_prices, price_submissions,
  commodity_variants, commodities, commodity_categories, users, establishments, barangays, coverage_areas, roles;
SET FOREIGN_KEY_CHECKS=1;

CREATE TABLE roles (id TINYINT PRIMARY KEY AUTO_INCREMENT, name VARCHAR(20) NOT NULL UNIQUE);

CREATE TABLE coverage_areas (
  id INT PRIMARY KEY AUTO_INCREMENT, city VARCHAR(80) NOT NULL, province VARCHAR(80) NOT NULL,
  is_enabled TINYINT(1) NOT NULL DEFAULT 0, UNIQUE KEY uq_area (city, province));

CREATE TABLE barangays (
  id INT PRIMARY KEY AUTO_INCREMENT, coverage_area_id INT NOT NULL, name VARCHAR(100) NOT NULL,
  is_verified TINYINT(1) NOT NULL DEFAULT 0,
  UNIQUE KEY uq_brgy (coverage_area_id, name),
  FOREIGN KEY (coverage_area_id) REFERENCES coverage_areas(id));

CREATE TABLE establishments (
  id INT PRIMARY KEY AUTO_INCREMENT, barangay_id INT NOT NULL, name VARCHAR(150) NOT NULL,
  type ENUM('public_market','grocery','supermarket','sari_sari') NOT NULL,
  address VARCHAR(255) NOT NULL, contact VARCHAR(100) NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1, is_demo TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_est (barangay_id, name), FOREIGN KEY (barangay_id) REFERENCES barangays(id));

CREATE TABLE users (
  id INT PRIMARY KEY AUTO_INCREMENT, role_id TINYINT NOT NULL, establishment_id INT NULL,
  full_name VARCHAR(120) NOT NULL, email VARCHAR(150) NOT NULL UNIQUE, password_hash VARCHAR(100) NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1, is_demo TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (role_id) REFERENCES roles(id), FOREIGN KEY (establishment_id) REFERENCES establishments(id));

CREATE TABLE commodity_categories (id INT PRIMARY KEY AUTO_INCREMENT, name VARCHAR(80) NOT NULL UNIQUE);

CREATE TABLE commodities (
  id INT PRIMARY KEY AUTO_INCREMENT, category_id INT NOT NULL, name VARCHAR(120) NOT NULL, description TEXT NULL,
  image_url VARCHAR(500) NULL, availability ENUM('available','limited','unavailable') NOT NULL DEFAULT 'available',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_comm (category_id, name), FOREIGN KEY (category_id) REFERENCES commodity_categories(id));

-- A variant fixes specification + standard unit, so prices are only ever compared like-for-like.
CREATE TABLE commodity_variants (
  id INT PRIMARY KEY AUTO_INCREMENT, commodity_id INT NOT NULL, specification VARCHAR(120) NOT NULL,
  unit ENUM('kg','g','L','mL','piece','pack','bottle','can') NOT NULL,
  UNIQUE KEY uq_variant (commodity_id, specification, unit), FOREIGN KEY (commodity_id) REFERENCES commodities(id));

CREATE TABLE price_submissions (
  id INT PRIMARY KEY AUTO_INCREMENT, variant_id INT NOT NULL, establishment_id INT NOT NULL, submitted_by INT NOT NULL,
  price DECIMAL(10,2) NOT NULL CHECK (price > 0), observed_on DATE NOT NULL,
  status ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending', rejection_reason VARCHAR(500) NULL,
  reviewed_by INT NULL, reviewed_at DATETIME NULL, is_demo TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  KEY ix_status (status), KEY ix_dup (variant_id, establishment_id, observed_on),
  FOREIGN KEY (variant_id) REFERENCES commodity_variants(id), FOREIGN KEY (establishment_id) REFERENCES establishments(id),
  FOREIGN KEY (submitted_by) REFERENCES users(id), FOREIGN KEY (reviewed_by) REFERENCES users(id));

-- Current official price per variant per establishment.
CREATE TABLE approved_prices (
  id INT PRIMARY KEY AUTO_INCREMENT, variant_id INT NOT NULL, establishment_id INT NOT NULL,
  price DECIMAL(10,2) NOT NULL, observed_on DATE NOT NULL, submission_id INT NOT NULL,
  approved_at DATETIME NOT NULL, is_demo TINYINT(1) NOT NULL DEFAULT 0,
  UNIQUE KEY uq_current (variant_id, establishment_id),
  FOREIGN KEY (variant_id) REFERENCES commodity_variants(id), FOREIGN KEY (establishment_id) REFERENCES establishments(id),
  FOREIGN KEY (submission_id) REFERENCES price_submissions(id));

-- Append-only log of every approved observation (never updated or overwritten).
CREATE TABLE price_history (
  id INT PRIMARY KEY AUTO_INCREMENT, variant_id INT NOT NULL, establishment_id INT NOT NULL,
  price DECIMAL(10,2) NOT NULL, observed_on DATE NOT NULL, submission_id INT NOT NULL UNIQUE,
  approved_at DATETIME NOT NULL, approved_by INT NOT NULL, is_demo TINYINT(1) NOT NULL DEFAULT 0,
  KEY ix_hist (variant_id, establishment_id, observed_on),
  FOREIGN KEY (variant_id) REFERENCES commodity_variants(id), FOREIGN KEY (establishment_id) REFERENCES establishments(id),
  FOREIGN KEY (submission_id) REFERENCES price_submissions(id), FOREIGN KEY (approved_by) REFERENCES users(id));

CREATE TABLE activity_logs (
  id INT PRIMARY KEY AUTO_INCREMENT, user_id INT NULL, action VARCHAR(60) NOT NULL, entity VARCHAR(40) NULL,
  entity_id INT NULL, details VARCHAR(500) NULL, ip VARCHAR(60) NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  KEY ix_created (created_at));

CREATE TABLE system_settings (setting_key VARCHAR(60) PRIMARY KEY, setting_value VARCHAR(500) NOT NULL);

CREATE TABLE email_log (
  id INT PRIMARY KEY AUTO_INCREMENT, recipient VARCHAR(150) NOT NULL, event VARCHAR(60) NOT NULL,
  status ENUM('sent','failed','not_configured') NOT NULL, error VARCHAR(300) NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP);

-- Base reference data
INSERT INTO roles (name) VALUES ('consumer'),('store_rep'),('admin');
INSERT INTO coverage_areas (city, province, is_enabled) VALUES ('Batangas City','Batangas',1);
-- Barangay names are seeded UNVERIFIED (is_verified=0). Confirm against the official city list, then mark verified in Admin > Settings.
INSERT INTO barangays (coverage_area_id, name, is_verified)
SELECT 1, n, 0 FROM (SELECT 'Alangilan' n UNION SELECT 'Balagtas' UNION SELECT 'Bolbok' UNION SELECT 'Calicanto'
 UNION SELECT 'Cuta' UNION SELECT 'Gulod Labac' UNION SELECT 'Kumintang Ibaba' UNION SELECT 'Kumintang Ilaya'
 UNION SELECT 'Libjo' UNION SELECT 'Pallocan Kanluran' UNION SELECT 'Pallocan Silangan' UNION SELECT 'Sampaga'
 UNION SELECT 'San Isidro' UNION SELECT 'Sico' UNION SELECT 'Tinga Labac' UNION SELECT 'Wawa') t;
INSERT INTO commodity_categories (name) VALUES ('Rice and Grains'),('Meat and Poultry'),('Fish and Seafood'),('Vegetables'),
 ('Fruits'),('Eggs and Dairy'),('Sugar and Sweeteners'),('Cooking Oil and Condiments'),('Other Basic Household Commodities');
INSERT INTO system_settings VALUES
 ('system_name','PresyoKomunidad'),('tagline','Community commodity price monitoring for Batangas City'),
 ('contact_email','presyokomunidad@example.com'),('contact_phone','Not provided'),
 ('contact_address','Batangas City, Batangas, Philippines'),
 ('coverage_notice','Only establishments registered with PresyoKomunidad are shown. This is not a list of every store or market in Batangas City.');
