-- Run once against an existing Sridi database before restarting the server.
-- Existing OPEN/RESPONDED/CLOSED inquiries remain usable; new inquiries wait for review.
ALTER TABLE `Inquiry`
  MODIFY COLUMN `status` ENUM('PENDING_REVIEW', 'OPEN', 'RESPONDED', 'CLOSED', 'REJECTED') NOT NULL DEFAULT 'PENDING_REVIEW',
  ADD COLUMN `adminRemark` TEXT NULL,
  ADD COLUMN `reviewedAt` DATETIME(3) NULL;

CREATE INDEX `Inquiry_status_createdAt_idx` ON `Inquiry` (`status`, `createdAt`);

-- Remove the old seeded buyer connection, which was created without admin review.
DELETE conversation
FROM `Conversation` AS conversation
JOIN `Inquiry` AS inquiry ON inquiry.`id` = conversation.`inquiryId`
JOIN `Property` AS listing ON listing.`id` = inquiry.`propertyId`
JOIN `User` AS buyer ON buyer.`id` = inquiry.`buyerId`
WHERE listing.`slug` = 'modern-family-house-jhamsikhel-lalitpur'
  AND buyer.`email` = 'buyer@sridi.example'
  AND inquiry.`reviewedAt` IS NULL;

UPDATE `Inquiry` AS inquiry
JOIN `Property` AS listing ON listing.`id` = inquiry.`propertyId`
JOIN `User` AS buyer ON buyer.`id` = inquiry.`buyerId`
SET inquiry.`status` = 'PENDING_REVIEW', inquiry.`adminRemark` = NULL
WHERE listing.`slug` = 'modern-family-house-jhamsikhel-lalitpur'
  AND buyer.`email` = 'buyer@sridi.example'
  AND inquiry.`reviewedAt` IS NULL;
