-- Enforce one inquiry thread per buyer per property so repeat messages append to the same conversation.
CREATE UNIQUE INDEX `Inquiry_propertyId_buyerId_key` ON `Inquiry`(`propertyId`, `buyerId`);
