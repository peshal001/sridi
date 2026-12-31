-- Run once against an existing Sridi database to refresh seeded account names.
UPDATE `UserProfile` AS profile
JOIN `User` AS account ON account.`id` = profile.`userId`
SET profile.`fullName` = CASE account.`email`
    WHEN 'admin@sridi.example' THEN 'Dipika Dahal'
    WHEN 'seller@sridi.example' THEN 'Ramesh Shrestha'
    WHEN 'seller2@sridi.example' THEN 'Sunita Gurung'
    WHEN 'buyer@sridi.example' THEN 'Anish Karki'
    WHEN 'buyer2@sridi.example' THEN 'Priya Thapa'
    ELSE profile.`fullName`
END
WHERE account.`email` IN (
    'admin@sridi.example',
    'seller@sridi.example',
    'seller2@sridi.example',
    'buyer@sridi.example',
    'buyer2@sridi.example'
);

UPDATE `Property` AS listing
JOIN `User` AS seller ON seller.`id` = listing.`sellerId`
SET listing.`sellerContactName` = CASE seller.`email`
    WHEN 'seller@sridi.example' THEN 'Ramesh Shrestha'
    WHEN 'seller2@sridi.example' THEN 'Sunita Gurung'
    ELSE listing.`sellerContactName`
END
WHERE seller.`email` IN ('seller@sridi.example', 'seller2@sridi.example');

-- Clean legacy contact labels for existing listings and profiles as well.
UPDATE `Property`
SET `sellerContactName` = TRIM(REPLACE(`sellerContactName`, ' (DEMO)', ''))
WHERE `sellerContactName` LIKE '%(DEMO)%';

UPDATE `UserProfile`
SET `fullName` = TRIM(REPLACE(`fullName`, ' (DEMO)', ''))
WHERE `fullName` LIKE '%(DEMO)%';

UPDATE `Property`
SET `title` = 'Biratnagar Residential Plot',
    `description` = 'This listing needs clearer photographs and additional information before it can be reviewed again.'
WHERE `slug` = 'rejected-listing-missing-details';

UPDATE `Property`
SET `title` = 'Family House in Pokhara',
    `description` = 'A seller draft saved for later editing. This listing is not visible in the public marketplace.'
WHERE `slug` = 'draft-house-pokhara-bijayapur';

UPDATE `Property`
SET `description` = TRIM(REPLACE(REPLACE(`description`, ' Demonstration listing for Sridi.', ''), ' Demonstration listing.', ''))
WHERE `description` LIKE '%Demonstration listing%';

UPDATE `PropertyStatusHistory`
SET `remarks` = REPLACE(`remarks`, ' (DEMO)', '')
WHERE `remarks` LIKE '%(DEMO)%';

UPDATE `Inquiry`
SET `message` = REPLACE(`message`, ' (DEMO)', '')
WHERE `message` LIKE '%(DEMO)%';

UPDATE `Message`
SET `body` = REPLACE(`body`, ' (DEMO)', '')
WHERE `body` LIKE '%(DEMO)%';

UPDATE `Notification`
SET `title` = REPLACE(`title`, ' (DEMO)', ''),
    `body` = REPLACE(`body`, ' (DEMO)', '')
WHERE `title` LIKE '%(DEMO)%' OR `body` LIKE '%(DEMO)%';

UPDATE `PropertyReport`
SET `details` = 'The buyer requested clarification about whether the asking price is negotiable.'
WHERE `id` = 'demo-report-0001';

UPDATE `AdminActivityLog`
SET `action` = 'INITIAL_DATA_SETUP'
WHERE `action` = 'SEED_DEMO_DATA';
