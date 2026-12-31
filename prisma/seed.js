"use strict";
const settings = require("../config.js");
process.env.DATABASE_URL = settings.DATABASE_URL;
process.env.NODE_ENV = settings.NODE_ENV || "development";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
/**
 * Sridi Real Estate - Demonstration seed data.
 * All accounts and listings below are DEMONSTRATION DATA for TU BCA project evaluation.
 * Demo passwords: Admin@123 (admin), Seller@123 (sellers), Buyer@123 (buyers)
 */
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const client_1 = require("@prisma/client");
const units_1 = require("../server/utils/units");
const prisma = new client_1.PrismaClient();
const demoPassword = async (plain) => bcryptjs_1.default.hash(plain, 10);
async function seedCategories() {
    const data = [
        { name: 'Residential House', slug: 'house', type: 'HOUSE', description: 'Independent houses and villas for sale across Nepal', icon: 'Home', sortOrder: 1 },
        { name: 'Land / Plot', slug: 'land', type: 'LAND', description: 'Residential, commercial and agricultural plots', icon: 'Map', sortOrder: 2 },
        { name: 'Apartment', slug: 'apartment', type: 'APARTMENT', description: 'Apartment units in multi-storey residential buildings', icon: 'Building2', sortOrder: 3 },
        { name: 'Commercial Property', slug: 'commercial', type: 'COMMERCIAL', description: 'Shops, offices and commercial spaces', icon: 'Store', sortOrder: 4 },
    ];
    const map = {};
    for (const c of data) {
        const row = await prisma.propertyCategory.upsert({
            where: { slug: c.slug },
            create: c,
            update: { name: c.name, type: c.type, description: c.description, icon: c.icon, sortOrder: c.sortOrder },
        });
        map[c.type] = row.id;
    }
    return map;
}
async function seedAmenities() {
    const names = [
        'Water Supply', 'Electricity', 'Drainage', 'Internet / Fiber', 'Parking',
        'Garden / Balcony', 'Blacktop Road', 'Security', 'Solar Backup', 'Community Hall',
    ];
    const map = {};
    for (const name of names) {
        const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
        const row = await prisma.amenity.upsert({
            where: { slug },
            create: { name, slug },
            update: { name },
        });
        map[name] = row.id;
    }
    return map;
}
async function seedUsers() {
    const specs = [
        {
            email: 'admin@sridi.example', password: 'Admin@123', role: 'ADMIN',
            fullName: 'Sridi Administrator (DEMO)', phone: '+977-9800000001', district: 'Kathmandu', province: 'Bagmati',
        },
        {
            email: 'seller@sridi.example', password: 'Seller@123', role: 'SELLER',
            fullName: 'Ramesh Shrestha (DEMO SELLER)', phone: '+977-9841234567', district: 'Lalitpur', province: 'Bagmati',
        },
        {
            email: 'seller2@sridi.example', password: 'Seller@123', role: 'SELLER',
            fullName: 'Sunita Gurung (DEMO SELLER)', phone: '+977-9851234567', district: 'Kaski', province: 'Gandaki',
        },
        {
            email: 'buyer@sridi.example', password: 'Buyer@123', role: 'BUYER',
            fullName: 'Anish Karki (DEMO BUYER)', phone: '+977-9861234567', district: 'Kathmandu', province: 'Bagmati',
        },
        {
            email: 'buyer2@sridi.example', password: 'Buyer@123', role: 'BUYER',
            fullName: 'Priya Thapa (DEMO BUYER)', phone: '+977-9871234567', district: 'Chitwan', province: 'Bagmati',
        },
    ];
    const map = {};
    for (const s of specs) {
        const legacyEmail = s.email.replace('@sridi.example', '@sridhi.example');
        if (legacyEmail !== s.email) {
            const legacyUser = await prisma.user.findUnique({ where: { email: legacyEmail }, select: { id: true } });
            const targetExists = await prisma.user.findUnique({ where: { email: s.email }, select: { id: true } });
            if (legacyUser && !targetExists) {
                await prisma.user.update({ where: { id: legacyUser.id }, data: { email: s.email } });
                console.log(`Renamed legacy demo account ${legacyEmail} -> ${s.email}`);
            }
        }
        const hash = await demoPassword(s.password);
        const user = await prisma.user.upsert({
            where: { email: s.email },
            create: {
                email: s.email, passwordHash: hash, role: s.role,
                profile: { create: { fullName: s.fullName, phone: s.phone, district: s.district, province: s.province } },
            },
            update: {},
        });
        const profile = await prisma.userProfile.findUnique({ where: { userId: user.id } });
        if (profile && /sridhi/i.test(profile.fullName)) {
            await prisma.userProfile.update({
                where: { userId: user.id },
                data: { fullName: profile.fullName.replace(/Sridhi/g, 'Sridi').replace(/SRIDHI/g, 'SRIDI').replace(/sridhi/g, 'sridi') },
            });
        }
        map[s.email] = user.id;
    }
    return map;
}
const properties = [
    {
        slug: 'modern-family-house-jhamsikhel-lalitpur',
        title: 'Modern 4-Bedroom Family House in Jhamsikhel, Lalitpur',
        description: 'A well-built contemporary family residence in the peaceful neighbourhood of Jhamsikhel. Features a wide frontage, landscaped garden, modular kitchen, two balconies, covered parking for two vehicles, and reliable water and electricity supply. Easy access to schools, hospitals and Labim Mall. Demonstration listing for Sridi.',
        category: 'HOUSE', province: 'Bagmati', district: 'Lalitpur', municipality: 'Lalitpur Metropolitan City', wardNumber: 3,
        address: 'Jhamsikhel, Lalitpur', landmark: 'Near Labim Mall', priceNpr: 38500000, negotiable: true,
        areaValue: 3.5, areaUnit: 'AANA', roadWidth: 20, status: 'APPROVED', featured: true, seller: 'seller@sridi.example',
        photoIndexes: [1, 2, 3], amenities: ['Water Supply', 'Electricity', 'Drainage', 'Internet / Fiber', 'Parking', 'Garden / Balcony', 'Blacktop Road'],
        house: { bedrooms: 4, bathrooms: 3, kitchens: 1, livingRooms: 2, floors: 3, builtUpAreaSqft: 3200, parkingSpaces: 2, furnishingStatus: 'SEMI_FURNISHED', waterSupply: true, electricity: true, drainage: true, internet: true, gardenOrBalcony: true },
    },
    {
        slug: 'corner-plot-budhanilkantha-kathmandu',
        title: 'Corner Residential Plot near Budhanilkantha, Kathmandu',
        description: 'A prime corner land parcel with blacktop road frontage on two sides, suitable for constructing a residential home or small apartment building. Clear access to water, electricity and drainage. Quiet residential surroundings with easy connectivity to Budhanilkantha School and Shivapuri foothills. Demonstration listing.',
        category: 'LAND', province: 'Bagmati', district: 'Kathmandu', municipality: 'Budhanilkantha Municipality', wardNumber: 5,
        address: 'Kapkanashal, Budhanilkantha', landmark: '5 minutes from Budhanilkantha School', priceNpr: 24500000, negotiable: true,
        areaValue: 5, areaUnit: 'AANA', roadWidth: 16, status: 'APPROVED', featured: true, seller: 'seller@sridi.example',
        photoIndexes: [4, 5], amenities: ['Blacktop Road', 'Water Supply', 'Electricity', 'Drainage'],
        land: { landShape: 'Rectangular', roadType: 'BLACKTOP', waterAvailability: true, electricityAvailability: true, landUseCategory: 'RESIDENTIAL' },
    },
    {
        slug: 'lakeside-villa-pokhara-kaski',
        title: 'Spacious Villa with Lake View in Pokhara, Kaski',
        description: 'An elegant three-storey villa located in a calm residential area of Pokhara with views towards the Annapurna range. Spacious living and dining areas, four bedrooms, a rooftop terrace, private garden and ample parking. Ideal as a family home or guest residence. Demonstration listing.',
        category: 'HOUSE', province: 'Gandaki', district: 'Kaski', municipality: 'Pokhara Metropolitan City', wardNumber: 18,
        address: 'Sarangkot Road, Pokhara', landmark: 'Near Sarangkot viewpoint road', priceNpr: 42000000, negotiable: false,
        areaValue: 6, areaUnit: 'AANA', roadWidth: 14, status: 'APPROVED', featured: true, seller: 'seller2@sridi.example',
        photoIndexes: [6, 7, 8], amenities: ['Water Supply', 'Electricity', 'Parking', 'Garden / Balcony', 'Internet / Fiber'],
        house: { bedrooms: 5, bathrooms: 4, kitchens: 1, livingRooms: 2, floors: 3, builtUpAreaSqft: 4100, parkingSpaces: 3, furnishingStatus: 'FURNISHED', waterSupply: true, electricity: true, drainage: true, internet: true, gardenOrBalcony: true },
    },
    {
        slug: 'residential-plot-bhaktapur-tachupal',
        title: 'Residential Plot in Traditional Bhaktapur Area',
        description: 'Well-located residential land with easy road access near Bhaktapur Durbar Square. Suitable for a traditional-style house or small residential compound. Utilities available along the frontage. Demonstration listing.',
        category: 'LAND', province: 'Bagmati', district: 'Bhaktapur', municipality: 'Bhaktapur Municipality', wardNumber: 7,
        address: 'Tachupal Tole, Bhaktapur', landmark: 'Near Bhaktapur Durbar Square', priceNpr: 9800000, negotiable: true,
        areaValue: 2, areaUnit: 'AANA', roadWidth: 10, status: 'APPROVED', seller: 'seller@sridi.example',
        photoIndexes: [9, 10], amenities: ['Blacktop Road', 'Electricity', 'Water Supply'],
        land: { landShape: 'Square', roadType: 'BLACKTOP', waterAvailability: true, electricityAvailability: true, landUseCategory: 'RESIDENTIAL' },
    },
    {
        slug: 'commercial-land-biratnagar-main-road',
        title: 'Commercial Land along Main Road in Biratnagar',
        description: 'High-visibility commercial plot along the main road in Biratnagar with strong footfall and proximity to markets and banks. Suitable for a showroom, office building or retail complex. Demonstration listing.',
        category: 'LAND', province: 'Koshi', district: 'Morang', municipality: 'Biratnagar Metropolitan City', wardNumber: 6,
        address: 'Main Road, Biratnagar', landmark: 'Near Biratnagar Bazar', priceNpr: 18000000, negotiable: true,
        areaValue: 4, areaUnit: 'KATTHA', roadWidth: 24, status: 'APPROVED', featured: true, seller: 'seller2@sridi.example',
        photoIndexes: [11, 12], amenities: ['Blacktop Road', 'Electricity', 'Water Supply'],
        land: { landShape: 'Rectangular', roadType: 'BLACKTOP', waterAvailability: true, electricityAvailability: true, landUseCategory: 'COMMERCIAL' },
    },
    {
        slug: 'townhouse-narayanghat-chitwan',
        title: 'Modern Townhouse with Garden in Narayanghat, Chitwan',
        description: 'A comfortable modern townhouse in a residential colony in Narayanghat. Includes three bedrooms, a functional kitchen, covered parking, garden space and reliable utility connections. Close to schools and hospitals. Demonstration listing.',
        category: 'HOUSE', province: 'Bagmati', district: 'Chitwan', municipality: 'Bharatpur Metropolitan City', wardNumber: 10,
        address: 'Hetauda Road, Narayanghat', landmark: 'Near Bharatpur Hospital', priceNpr: 19500000, negotiable: true,
        areaValue: 2400, areaUnit: 'SQFT', roadWidth: 12, status: 'APPROVED', seller: 'seller@sridi.example',
        photoIndexes: [13, 14, 15], amenities: ['Water Supply', 'Electricity', 'Drainage', 'Parking', 'Garden / Balcony'],
        house: { bedrooms: 3, bathrooms: 2, kitchens: 1, livingRooms: 1, floors: 2, builtUpAreaSqft: 2400, parkingSpaces: 1, furnishingStatus: 'UNFURNISHED', waterSupply: true, electricity: true, drainage: true, internet: false, gardenOrBalcony: true },
    },
    {
        slug: 'apartment-units-lazimpat-kathmandu',
        title: '2-Bedroom Apartment in Lazimpat, Kathmandu',
        description: 'Bright and well-maintained apartment unit on the third floor of a managed residential building in Lazimpat. Includes lift access, dedicated parking, 24-hour security and backup water. Convenient to embassies, cafes and city centres. Demonstration listing.',
        category: 'APARTMENT', province: 'Bagmati', district: 'Kathmandu', municipality: 'Kathmandu Metropolitan City', wardNumber: 2,
        address: 'Lazimpat, Kathmandu', landmark: 'Near Lazimpat Durbar', priceNpr: 16500000, negotiable: false,
        areaValue: 1250, areaUnit: 'SQFT', roadWidth: 16, status: 'APPROVED', seller: 'seller2@sridi.example',
        photoIndexes: [16, 17], amenities: ['Water Supply', 'Electricity', 'Parking', 'Internet / Fiber', 'Security', 'Garden / Balcony'],
        house: { bedrooms: 2, bathrooms: 2, kitchens: 1, livingRooms: 1, floors: 1, builtUpAreaSqft: 1250, parkingSpaces: 1, furnishingStatus: 'FURNISHED', waterSupply: true, electricity: true, drainage: true, internet: true, gardenOrBalcony: true },
    },
    {
        slug: 'agricultural-land-chitwan-rawatpur',
        title: 'Fertile Agricultural Land in Chitwan',
        description: 'Flat and fertile agricultural plot with irrigation access in Chitwan. Suitable for farming or long-term land investment. Road access available nearby. Demonstration listing.',
        category: 'LAND', province: 'Bagmati', district: 'Chitwan', municipality: 'Bharatpur Metropolitan City', wardNumber: 15,
        address: 'Rawatpur, Chitwan', landmark: 'Near East-West Highway', priceNpr: 6200000, negotiable: true,
        areaValue: 2, areaUnit: 'BIGHA', roadWidth: 8, status: 'APPROVED', seller: 'seller@sridi.example',
        photoIndexes: [18, 19], amenities: ['Water Supply'],
        land: { landShape: 'Rectangular', roadType: 'GRAVEL', waterAvailability: true, electricityAvailability: false, landUseCategory: 'AGRICULTURAL' },
    },
    {
        slug: 'family-home-patan-mangal-bazar',
        title: 'Renovated Family Home in Mangal Bazar, Patan',
        description: 'A renovated traditional-meets-modern home in the heart of Patan. Features woodwork accents, a courtyard, three bedrooms and easy access to local markets and cultural sites. Demonstration listing.',
        category: 'HOUSE', province: 'Bagmati', district: 'Lalitpur', municipality: 'Lalitpur Metropolitan City', wardNumber: 6,
        address: 'Mangal Bazar, Patan', landmark: 'Near Patan Dhoka', priceNpr: 29000000, negotiable: true,
        areaValue: 2.5, areaUnit: 'AANA', roadWidth: 12, status: 'RESERVED', seller: 'seller@sridi.example',
        photoIndexes: [20, 21], amenities: ['Water Supply', 'Electricity', 'Drainage', 'Internet / Fiber', 'Garden / Balcony'],
        house: { bedrooms: 3, bathrooms: 2, kitchens: 1, livingRooms: 2, floors: 2, builtUpAreaSqft: 2100, parkingSpaces: 1, furnishingStatus: 'SEMI_FURNISHED', waterSupply: true, electricity: true, drainage: true, internet: true, gardenOrBalcony: true },
    },
    {
        slug: 'sold-house-kalanki-kathmandu',
        title: 'Compact Family House in Kalanki, Kathmandu',
        description: 'A compact and affordable family house with reliable road access and nearby public transport. This demonstration listing has already been sold.',
        category: 'HOUSE', province: 'Bagmati', district: 'Kathmandu', municipality: 'Kathmandu Metropolitan City', wardNumber: 14,
        address: 'Kalanki, Kathmandu', landmark: 'Near Kalanki Chowk', priceNpr: 14500000, negotiable: false,
        areaValue: 1.5, areaUnit: 'AANA', roadWidth: 10, status: 'SOLD', seller: 'seller2@sridi.example',
        photoIndexes: [22, 23], amenities: ['Water Supply', 'Electricity', 'Blacktop Road'],
        house: { bedrooms: 2, bathrooms: 1, kitchens: 1, livingRooms: 1, floors: 2, builtUpAreaSqft: 1300, parkingSpaces: 0, furnishingStatus: 'UNFURNISHED', waterSupply: true, electricity: true, drainage: true, internet: false, gardenOrBalcony: false },
    },
    {
        slug: 'pending-house-swayambhu-kathmandu',
        title: 'Newly Constructed House near Swayambhu, Kathmandu',
        description: 'Newly constructed three-storey house with modern fittings, rooftop terrace and parking. Waiting for administrator review. Demonstration listing.',
        category: 'HOUSE', province: 'Bagmati', district: 'Kathmandu', municipality: 'Kathmandu Metropolitan City', wardNumber: 5,
        address: 'Swayambhu, Kathmandu', landmark: 'Near Swayambhu Stupa', priceNpr: 34000000, negotiable: true,
        areaValue: 3, areaUnit: 'AANA', roadWidth: 14, status: 'PENDING', seller: 'seller@sridi.example',
        photoIndexes: [2, 4], amenities: ['Water Supply', 'Electricity', 'Parking', 'Internet / Fiber'],
        house: { bedrooms: 4, bathrooms: 3, kitchens: 1, livingRooms: 2, floors: 3, builtUpAreaSqft: 2800, parkingSpaces: 2, furnishingStatus: 'UNFURNISHED', waterSupply: true, electricity: true, drainage: true, internet: false, gardenOrBalcony: true },
    },
    {
        slug: 'pending-land-lalitpur-sankhamul',
        title: 'Residential Plot at Sankhamul, Lalitpur',
        description: 'A levelled residential plot near the Manohara bridge with clear road access and utility connections. Awaiting approval. Demonstration listing.',
        category: 'LAND', province: 'Bagmati', district: 'Lalitpur', municipality: 'Lalitpur Metropolitan City', wardNumber: 1,
        address: 'Sankhamul, Lalitpur', landmark: 'Near Sankhamul Bridge', priceNpr: 21000000, negotiable: true,
        areaValue: 4, areaUnit: 'AANA', roadWidth: 14, status: 'PENDING', seller: 'seller2@sridi.example',
        photoIndexes: [5, 9], amenities: ['Blacktop Road', 'Water Supply', 'Electricity'],
        land: { landShape: 'Rectangular', roadType: 'BLACKTOP', waterAvailability: true, electricityAvailability: true, landUseCategory: 'RESIDENTIAL' },
    },
    {
        slug: 'rejected-listing-missing-details',
        title: 'Sample Listing Rejected for Missing Photographs (DEMO)',
        description: 'This demonstration listing was rejected by the administrator because the submitted information needed clarification and additional photographs.',
        category: 'LAND', province: 'Koshi', district: 'Morang', municipality: 'Biratnagar Metropolitan City', wardNumber: 3,
        address: 'Biratnagar, Morang', priceNpr: 4500000, negotiable: true,
        areaValue: 1, areaUnit: 'KATTHA', roadWidth: 6, status: 'REJECTED', seller: 'seller@sridi.example',
        photoIndexes: [12], amenities: [],
        land: { landUseCategory: 'RESIDENTIAL' },
    },
    {
        slug: 'draft-house-pokhara-bijayapur',
        title: 'Draft: Family House in Pokhara (DEMO)',
        description: 'An unfinished seller draft saved for later editing. This demonstration listing is not visible in the public marketplace.',
        category: 'HOUSE', province: 'Gandaki', district: 'Kaski', municipality: 'Pokhara Metropolitan City', wardNumber: 9,
        address: 'Pokhara, Kaski', priceNpr: 22000000, negotiable: true,
        areaValue: 2, areaUnit: 'AANA', roadWidth: 12, status: 'DRAFT', seller: 'seller2@sridi.example',
        photoIndexes: [7], amenities: [],
        house: { bedrooms: 3, bathrooms: 2, parkingSpaces: 1 },
    },
];
async function main() {
    console.log('Seeding Sridi Real Estate demonstration data...');
    const cats = await seedCategories();
    const amenities = await seedAmenities();
    const users = await seedUsers();
    const adminId = users['admin@sridi.example'];
    const sellerId = users['seller@sridi.example'];
    const seller2Id = users['seller2@sridi.example'];
    const buyerId = users['buyer@sridi.example'];
    const propertyMap = {};
    for (const p of properties) {
        const ownerId = p.seller === 'seller2@sridi.example' ? seller2Id : sellerId;
        const existing = await prisma.property.findUnique({ where: { slug: p.slug }, select: { id: true } });
        if (existing) {
            propertyMap[p.slug] = existing.id;
            continue;
        }
        const created = await prisma.property.create({
            data: {
                sellerId: ownerId,
                categoryId: cats[p.category],
                title: p.title,
                slug: p.slug,
                description: p.description,
                province: p.province,
                district: p.district,
                municipality: p.municipality,
                wardNumber: p.wardNumber,
                address: p.address,
                landmark: p.landmark,
                priceNpr: p.priceNpr,
                negotiable: p.negotiable,
                areaValue: p.areaValue,
                areaUnit: p.areaUnit,
                areaSqft: (0, units_1.toSquareFeet)(p.areaValue, p.areaUnit),
                roadAccess: true,
                roadWidth: p.roadWidth,
                sellerContactName: p.seller === 'seller2@sridi.example' ? 'Sunita Gurung (DEMO)' : 'Ramesh Shrestha (DEMO)',
                sellerContactPhone: p.seller === 'seller2@sridi.example' ? '+977-9851234567' : '+977-9841234567',
                status: p.status,
                isFeatured: Boolean(p.featured),
                adminRemarks: p.status === 'REJECTED' ? 'Please provide clearer photographs and confirm the exact plot boundaries.' : null,
                publishedAt: ['APPROVED', 'RESERVED', 'SOLD'].includes(p.status) ? new Date(Date.now() - Math.random() * 20 * 86400000) : null,
                viewCount: Math.floor(Math.random() * 240) + 15,
                images: {
                    create: p.photoIndexes.map((n, idx) => ({
                        url: `/uploads/seed-${n}.jpg`,
                        altText: p.title,
                        sortOrder: idx,
                        isPrimary: idx === 0,
                    })),
                },
                amenities: { create: p.amenities.filter((a) => amenities[a]).map((a) => ({ amenityId: amenities[a] })) },
                ...(p.house ? { houseDetail: { create: p.house } } : {}),
                ...(p.land ? { landDetail: { create: p.land } } : {}),
                statusHistory: {
                    create: [
                        { changedById: ownerId, fromStatus: null, toStatus: 'DRAFT', remarks: 'Draft created (DEMO)' },
                        ...(p.status === 'APPROVED' || p.status === 'RESERVED' || p.status === 'SOLD'
                            ? [{ changedById: adminId, fromStatus: 'PENDING', toStatus: 'APPROVED', remarks: 'Approved after review (DEMO)' }]
                            : []),
                        ...(p.status === 'REJECTED'
                            ? [{ changedById: adminId, fromStatus: 'PENDING', toStatus: 'REJECTED', remarks: 'Missing clear photographs (DEMO)' }]
                            : []),
                        ...(p.status !== 'DRAFT' && p.status !== 'REJECTED'
                            ? [{ changedById: ownerId, fromStatus: 'DRAFT', toStatus: 'PENDING', remarks: 'Submitted for review (DEMO)' }]
                            : []),
                    ],
                },
            },
        });
        propertyMap[p.slug] = created.id;
    }
    // Favorites, inquiries, conversation and messages (DEMO)
    const favoriteSlugs = ['modern-family-house-jhamsikhel-lalitpur', 'corner-plot-budhanilkantha-kathmandu', 'lakeside-villa-pokhara-kaski'];
    for (const slug of favoriteSlugs) {
        if (!propertyMap[slug])
            continue;
        await prisma.favorite.upsert({
            where: { userId_propertyId: { userId: buyerId, propertyId: propertyMap[slug] } },
            create: { userId: buyerId, propertyId: propertyMap[slug] },
            update: {},
        });
    }
    const inquirySlug = 'modern-family-house-jhamsikhel-lalitpur';
    if (propertyMap[inquirySlug]) {
        const propertyId = propertyMap[inquirySlug];
        const existingInquiry = await prisma.inquiry.findFirst({ where: { propertyId, buyerId } });
        if (!existingInquiry) {
            const inquiry = await prisma.inquiry.create({
                data: {
                    propertyId, buyerId, sellerId,
                    message: 'Hello, is the Jhamsikhel house still available? Could we schedule a site visit this weekend? (DEMO)',
                    status: 'RESPONDED',
                },
            });
            const conversation = await prisma.conversation.create({
                data: { inquiryId: inquiry.id, propertyId, buyerId, sellerId },
            });
            await prisma.message.createMany({
                data: [
                    { conversationId: conversation.id, senderId: buyerId, body: inquiry.message, isRead: true },
                    { conversationId: conversation.id, senderId: sellerId, body: 'Yes, it is available. Saturday morning at 10 AM works well for a visit. (DEMO)', isRead: false },
                ],
            });
            await prisma.notification.create({
                data: { userId: buyerId, type: 'NEW_MESSAGE', title: 'Seller replied to your inquiry', body: 'Ramesh Shrestha replied about Jhamsikhel house (DEMO)', link: `/dashboard/buyer/messages?conversation=${conversation.id}` },
            });
        }
        else {
            const conv = await prisma.conversation.findUnique({ where: { inquiryId: existingInquiry.id } });
            if (conv) {
                await prisma.notification.updateMany({
                    where: { userId: buyerId, link: '/dashboard/buyer/messages' },
                    data: { link: `/dashboard/buyer/messages?conversation=${conv.id}` },
                });
            }
        }
    }
    await prisma.propertyReport.upsert({
        where: { id: 'demo-report-0001' },
        create: {
            id: 'demo-report-0001',
            propertyId: propertyMap['corner-plot-budhanilkantha-kathmandu'],
            reporterId: users['buyer2@sridi.example'],
            reason: 'INCORRECT_PRICE',
            details: 'Demonstration report: buyer requested clarification on negotiability.',
            status: 'PENDING',
        },
        update: {},
    });
    const settings = {
        siteName: 'Sridi Real Estate Management System',
        contactEmail: 'info@sridi.example',
        contactPhone: '+977-9800000000',
        officeAddress: 'Lalitpur, Nepal',
        disclaimer: 'Sridi is a property discovery platform. Administrative listing approval does not verify legal ownership or replace official government land registration and transfer procedures.',
    };
    for (const [key, value] of Object.entries(settings)) {
        const current = await prisma.platformSetting.findUnique({ where: { key } });
        const hasLegacyBrand = typeof current?.value === 'string' && /sridhi/i.test(current.value);
        await prisma.platformSetting.upsert({
            where: { key },
            create: { key, value: value, updatedById: adminId },
            // Preserve genuine administrator edits, but replace stale legacy-brand text with Sridi defaults.
            update: hasLegacyBrand ? { value: value, updatedById: adminId } : {},
        });
    }
    // Clean any remaining legacy brand mentions in listing copy from older seed runs.
    const legacyListings = await prisma.property.findMany({
        where: { OR: [{ description: { contains: 'Sridhi' } }, { description: { contains: 'sridhi' } }, { title: { contains: 'Sridhi' } }] },
        select: { id: true, title: true, description: true },
    });
    for (const p of legacyListings) {
        const clean = (s) => s.replace(/SRIDHI/g, 'SRIDI').replace(/Sridhi/g, 'Sridi').replace(/sridhi/g, 'sridi');
        await prisma.property.update({ where: { id: p.id }, data: { title: clean(p.title), description: clean(p.description) } });
    }
    const existingSeedLog = await prisma.adminActivityLog.findFirst({
        where: { action: 'SEED_DEMO_DATA' },
        select: { id: true },
    });
    if (!existingSeedLog) {
        await prisma.adminActivityLog.create({
            data: {
                adminId,
                action: 'SEED_DEMO_DATA',
                entityType: 'System',
                metadata: { properties: properties.length, note: 'Demonstration data for TU BCA project' },
            },
        });
    }
    console.log(`Seed complete: ${properties.length} demo properties, ${Object.keys(users).length} demo users.`);
    console.log('DEMO ACCOUNTS -> admin@sridi.example / Admin@123 | seller@sridi.example / Seller@123 | buyer@sridi.example / Buyer@123');
}
main()
    .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
})
    .finally(async () => {
    await prisma.$disconnect();
});

