CREATE TABLE IF NOT EXISTS contact_messages (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(191) NOT NULL,
  email VARCHAR(191) NOT NULL,
  org VARCHAR(191) NULL,
  project_type VARCHAR(32) NOT NULL DEFAULT '',
  budget VARCHAR(191) NULL,
  timeline VARCHAR(191) NULL,
  message TEXT NOT NULL,
  locale VARCHAR(8) NOT NULL DEFAULT 'fr',
  created_at DATETIME NOT NULL,
  PRIMARY KEY (id),
  KEY idx_contact_messages_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
