CREATE DATABASE IF NOT EXISTS surplus_food_portal
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE surplus_food_portal;

-- 1. Users table (Donor, NGO, Volunteer, Admin)
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('donor', 'ngo', 'volunteer', 'admin') NOT NULL,
  phone VARCHAR(30) DEFAULT NULL,
  address VARCHAR(255) DEFAULT NULL,
  availability_status ENUM('available', 'busy', 'offline') NOT NULL DEFAULT 'available',
  account_status ENUM('active', 'inactive', 'suspended') NOT NULL DEFAULT 'active',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_users_role (role),
  INDEX idx_users_status (account_status)
) ENGINE=InnoDB;

-- 2. Organizations table (NGOs & institutional donors)
CREATE TABLE IF NOT EXISTS organizations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL UNIQUE,
  organization_name VARCHAR(180) NOT NULL,
  org_type ENUM('ngo', 'donor_institution') NOT NULL DEFAULT 'ngo',
  registration_number VARCHAR(100) DEFAULT NULL,
  address VARCHAR(255) NOT NULL,
  contact_phone VARCHAR(30) NOT NULL,
  contact_email VARCHAR(160) DEFAULT NULL,
  document_notes TEXT DEFAULT NULL,
  verification_status ENUM('pending', 'verified', 'rejected') NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_org_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_org_verification (verification_status)
) ENGINE=InnoDB;

-- 3. Food Categories table
CREATE TABLE IF NOT EXISTS food_categories (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE,
  description VARCHAR(255) DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 4. Food Listings table
CREATE TABLE IF NOT EXISTS food_listings (
  id INT AUTO_INCREMENT PRIMARY KEY,
  donor_id INT NOT NULL,
  category_id INT NOT NULL,
  food_name VARCHAR(160) NOT NULL,
  description TEXT DEFAULT NULL,
  quantity DECIMAL(10, 2) NOT NULL,
  unit VARCHAR(40) NOT NULL DEFAULT 'meal portions',
  prepared_at DATETIME NOT NULL,
  collection_deadline DATETIME NOT NULL,
  pickup_location VARCHAR(255) NOT NULL,
  latitude DECIMAL(10, 7) DEFAULT NULL,
  longitude DECIMAL(10, 7) DEFAULT NULL,
  storage_notes VARCHAR(255) DEFAULT NULL,
  status ENUM('Available', 'Claimed', 'Assigned', 'Picked Up', 'Delivered', 'Cancelled', 'Expired') NOT NULL DEFAULT 'Available',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_listing_donor FOREIGN KEY (donor_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_listing_category FOREIGN KEY (category_id) REFERENCES food_categories(id) ON DELETE RESTRICT,
  CONSTRAINT chk_listing_qty CHECK (quantity > 0),
  INDEX idx_listing_status (status),
  INDEX idx_listing_deadline (collection_deadline),
  INDEX idx_listing_donor (donor_id)
) ENGINE=InnoDB;

-- 5. Food Images table
CREATE TABLE IF NOT EXISTS food_images (
  id INT AUTO_INCREMENT PRIMARY KEY,
  listing_id INT NOT NULL,
  image_url VARCHAR(500) NOT NULL,
  caption VARCHAR(160) DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_image_listing FOREIGN KEY (listing_id) REFERENCES food_listings(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 6. Claim Requests table
CREATE TABLE IF NOT EXISTS claim_requests (
  id INT AUTO_INCREMENT PRIMARY KEY,
  listing_id INT NOT NULL,
  ngo_id INT NOT NULL,
  organization_id INT NOT NULL,
  claim_time TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  claim_status ENUM('Active', 'Completed', 'Cancelled') NOT NULL DEFAULT 'Active',
  notes VARCHAR(255) DEFAULT NULL,
  confirmed_at DATETIME DEFAULT NULL,
  CONSTRAINT fk_claim_listing FOREIGN KEY (listing_id) REFERENCES food_listings(id) ON DELETE CASCADE,
  CONSTRAINT fk_claim_ngo FOREIGN KEY (ngo_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_claim_org FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE,
  INDEX idx_claim_listing (listing_id),
  INDEX idx_claim_ngo (ngo_id),
  INDEX idx_claim_status (claim_status)
) ENGINE=InnoDB;

-- 7. Pickup Logistics table
CREATE TABLE IF NOT EXISTS pickup_logistics (
  id INT AUTO_INCREMENT PRIMARY KEY,
  claim_id INT NOT NULL UNIQUE,
  volunteer_id INT NOT NULL,
  assigned_by INT NOT NULL,
  assignment_time TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  pickup_time DATETIME DEFAULT NULL,
  delivery_time DATETIME DEFAULT NULL,
  pickup_notes TEXT DEFAULT NULL,
  status ENUM('Assigned', 'Picked Up', 'Delivered', 'Cancelled') NOT NULL DEFAULT 'Assigned',
  CONSTRAINT fk_logistics_claim FOREIGN KEY (claim_id) REFERENCES claim_requests(id) ON DELETE CASCADE,
  CONSTRAINT fk_logistics_volunteer FOREIGN KEY (volunteer_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_logistics_admin FOREIGN KEY (assigned_by) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_logistics_volunteer (volunteer_id),
  INDEX idx_logistics_status (status)
) ENGINE=InnoDB;

-- 8. Verification Logs table
CREATE TABLE IF NOT EXISTS verification_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  organization_id INT NOT NULL,
  reviewer_id INT NOT NULL,
  decision ENUM('verified', 'rejected', 'pending') NOT NULL,
  remarks VARCHAR(255) DEFAULT NULL,
  decision_time TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_verif_org FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE,
  CONSTRAINT fk_verif_reviewer FOREIGN KEY (reviewer_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_verif_org (organization_id)
) ENGINE=InnoDB;

-- 9. Notifications table
CREATE TABLE IF NOT EXISTS notifications (
  id INT AUTO_INCREMENT PRIMARY KEY,
  recipient_id INT NOT NULL,
  title VARCHAR(160) NOT NULL,
  message TEXT NOT NULL,
  type ENUM('claim', 'assignment', 'pickup', 'delivery', 'verification', 'listing', 'system') NOT NULL DEFAULT 'system',
  related_listing_id INT DEFAULT NULL,
  is_read TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_notif_recipient FOREIGN KEY (recipient_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_notif_listing FOREIGN KEY (related_listing_id) REFERENCES food_listings(id) ON DELETE SET NULL,
  INDEX idx_notif_recipient_read (recipient_id, is_read)
) ENGINE=InnoDB;

-- 10. Reports table
CREATE TABLE IF NOT EXISTS reports (
  id INT AUTO_INCREMENT PRIMARY KEY,
  reporter_id INT NOT NULL,
  listing_id INT NOT NULL,
  reason TEXT NOT NULL,
  review_status ENUM('open', 'reviewed', 'resolved', 'dismissed') NOT NULL DEFAULT 'open',
  admin_notes VARCHAR(255) DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_report_user FOREIGN KEY (reporter_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_report_listing FOREIGN KEY (listing_id) REFERENCES food_listings(id) ON DELETE CASCADE,
  INDEX idx_report_status (review_status)
) ENGINE=InnoDB;
