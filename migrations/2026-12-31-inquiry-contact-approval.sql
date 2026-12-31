-- Run once against an existing Sridi database before restarting the server.
-- Existing OPEN/RESPONDED/CLOSED inquiries remain usable; new inquiries wait for review.
ALTER TABLE `Inquiry`
  MODIFY COLUMN `status` ENUM('PENDING_REVIEW', 'OPEN', 'RESPONDED', 'CLOSED', 'REJECTED') NOT NULL DEFAULT 'PENDING_REVIEW',
  ADD COLUMN `adminRemark` TEXT NULL,
  ADD COLUMN `reviewedAt` DATETIME(3) NULL;

CREATE INDEX `Inquiry_status_createdAt_idx` ON `Inquiry` (`status`, `createdAt`);
