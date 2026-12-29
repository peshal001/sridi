import { AreaUnit, LandUseCategory, ListingStatus, Prisma, RoadType, Role } from '@prisma/client';
import { prisma } from '../config/prisma';
import { AppError } from '../utils/errors';
import { slugify } from '../utils/errors';
import { toSquareFeet } from '../utils/units';
import { districtMatchValues, normalizeProvince, resolveDistrict, validateLocationPair } from '../utils/locations';

export const PUBLIC_STATUSES: ListingStatus[] = ['APPROVED', 'RESERVED', 'SOLD'];

export const propertyInclude = {
  images: { orderBy: { sortOrder: 'asc' as const } },
  amenities: { include: { amenity: true } },
  houseDetail: true,
  landDetail: true,
  category: true,
  seller: {
    select: {
      id: true,
      email: true,
      role: true,
      createdAt: true,
      profile: {
        select: {
          fullName: true,
          phone: true,
          province: true,
          district: true,
          municipality: true,
          avatarUrl: true,
          bio: true,
        },
      },
    },
  },
  _count: { select: { favorites: true, inquiries: true, reports: true } },
} satisfies Prisma.PropertyInclude;

export type PropertyWithRelations = Prisma.PropertyGetPayload<{ include: typeof propertyInclude }>;

export function formatProperty(p: PropertyWithRelations) {
  return {
    id: p.id,
    slug: p.slug,
    title: p.title,
    description: p.description,
    province: p.province,
    district: p.district,
    municipality: p.municipality,
    wardNumber: p.wardNumber,
    address: p.address,
    landmark: p.landmark,
    priceNpr: Number(p.priceNpr),
    negotiable: p.negotiable,
    areaValue: Number(p.areaValue),
    areaUnit: p.areaUnit,
    areaSqft: Number(p.areaSqft),
    roadAccess: p.roadAccess,
    roadWidth: p.roadWidth ? Number(p.roadWidth) : null,
    sellerContactName: p.sellerContactName ?? p.seller.profile?.fullName ?? null,
    sellerContactPhone: p.sellerContactPhone,
    sellerContactEmail: p.sellerContactEmail,
    status: p.status,
    isFeatured: p.isFeatured,
    adminRemarks: p.adminRemarks,
    publishedAt: p.publishedAt,
    viewCount: p.viewCount,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
    category: { id: p.category.id, name: p.category.name, slug: p.category.slug, type: p.category.type },
    seller: {
      id: p.seller.id,
      fullName: p.seller.profile?.fullName ?? p.sellerContactName,
      avatarUrl: p.seller.profile?.avatarUrl ?? null,
      district: p.seller.profile?.district ?? p.district,
      memberSince: p.seller.createdAt,
      bio: p.seller.profile?.bio ?? null,
    },
    images: p.images.map((img) => ({ id: img.id, url: img.url, altText: img.altText, isPrimary: img.isPrimary })),
    amenities: p.amenities.map((pa) => ({ id: pa.amenity.id, name: pa.amenity.name, slug: pa.amenity.slug })),
    houseDetail: p.houseDetail
      ? {
          ...p.houseDetail,
          builtUpAreaSqft: p.houseDetail.builtUpAreaSqft ? Number(p.houseDetail.builtUpAreaSqft) : null,
        }
      : null,
    landDetail: p.landDetail,
    stats: { favorites: p._count.favorites, inquiries: p._count.inquiries },
  };
}

export async function generateUniqueSlug(title: string): Promise<string> {
  const base = slugify(title) || 'property';
  let candidate = base;
  let counter = 1;
  while (await prisma.property.findUnique({ where: { slug: candidate }, select: { id: true } })) {
    candidate = `${base}-${counter++}`;
  }
  return candidate;
}

export interface PropertyQueryInput {
  q?: string;
  category?: string;
  type?: string;
  province?: string;
  district?: string;
  municipality?: string;
  status?: 'APPROVED' | 'RESERVED' | 'SOLD';
  minPrice?: number;
  maxPrice?: number;
  minArea?: number; // sq ft
  maxArea?: number; // sq ft
  bedrooms?: number;
  bathrooms?: number;
  roadAccess?: 'true' | 'false';
  parking?: 'true' | 'false';
  furnishing?: 'UNFURNISHED' | 'SEMI_FURNISHED' | 'FURNISHED';
  landUse?: LandUseCategory;
  roadType?: RoadType;
  amenities?: string[];
  listedAfter?: string;
  sort?: string;
  featured?: 'true' | 'false';
  page?: number;
  limit?: number;
}

export function buildPropertyWhere(query: PropertyQueryInput): Prisma.PropertyWhereInput {
  const and: Prisma.PropertyWhereInput[] = [
    { deletedAt: null },
    query.status ? { status: query.status } : { status: { in: PUBLIC_STATUSES } },
  ];

  if (query.q) {
    const resolvedQDistrict = resolveDistrict(query.q, query.province);
    and.push({
      OR: [
        { title: { contains: query.q } },
        { description: { contains: query.q } },
        { address: { contains: query.q } },
        { landmark: { contains: query.q } },
        { municipality: { contains: query.q } },
        { district: { contains: query.q } },
        ...(resolvedQDistrict ? [{ district: { in: districtMatchValues(query.q, query.province) } }] : []),
        { province: { contains: query.q } },
        { category: { is: { name: { contains: query.q } } } },
      ],
    });
  }

  // Apply both category and type together (AND) so category never bypasses a locked property type.
  const categoryFilter: Prisma.PropertyCategoryWhereInput = {};
  if (query.category) categoryFilter.slug = query.category;
  if (query.type) categoryFilter.type = query.type as Prisma.EnumCategoryTypeFilter['equals'];
  if (Object.keys(categoryFilter).length > 0) {
    and.push({ category: { is: categoryFilter } });
  }

  if (query.province) {
    const province = normalizeProvince(query.province) ?? query.province;
    and.push({ province: { equals: province } });
  }
  if (query.district) {
    and.push({ district: { in: districtMatchValues(query.district, query.province) } });
  }
  if (query.municipality) {
    and.push({ municipality: { contains: query.municipality } });
  }
  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    and.push({
      priceNpr: {
        ...(query.minPrice !== undefined ? { gte: query.minPrice } : {}),
        ...(query.maxPrice !== undefined ? { lte: query.maxPrice } : {}),
      },
    });
  }
  if (query.minArea !== undefined || query.maxArea !== undefined) {
    and.push({
      areaSqft: {
        ...(query.minArea !== undefined ? { gte: query.minArea } : {}),
        ...(query.maxArea !== undefined ? { lte: query.maxArea } : {}),
      },
    });
  }

  const houseWhere: Prisma.HouseDetailWhereInput = {};
  if (query.bedrooms !== undefined) houseWhere.bedrooms = { gte: query.bedrooms };
  if (query.bathrooms !== undefined) houseWhere.bathrooms = { gte: query.bathrooms };
  if (query.furnishing !== undefined) houseWhere.furnishingStatus = query.furnishing;
  if (Object.keys(houseWhere).length > 0) and.push({ houseDetail: { is: houseWhere } });

  if (query.parking === 'true' || query.parking === 'false') {
    const parkingMatch: Prisma.PropertyWhereInput = {
      OR: [
        { houseDetail: { is: { parkingSpaces: { gte: 1 } } } },
        { amenities: { some: { amenity: { slug: 'parking' } } } },
      ],
    };
    and.push(query.parking === 'true' ? parkingMatch : { NOT: parkingMatch });
  }

  const landWhere: Prisma.LandDetailWhereInput = {};
  if (query.landUse !== undefined) landWhere.landUseCategory = query.landUse;
  if (query.roadType !== undefined) landWhere.roadType = query.roadType;
  if (Object.keys(landWhere).length > 0) and.push({ landDetail: { is: landWhere } });

  // Every selected amenity slug must be attached to the property (ALL semantics).
  for (const slug of query.amenities ?? []) {
    and.push({ amenities: { some: { amenity: { slug, isActive: true } } } });
  }

  if (query.roadAccess !== undefined) and.push({ roadAccess: query.roadAccess === 'true' });
  if (query.listedAfter) {
    // Nepal Standard Time is UTC+05:45 — start from local midnight, not UTC midnight.
    and.push({ publishedAt: { gte: new Date(`${query.listedAfter}T00:00:00+05:45`) } });
  }
  if (query.featured === 'true') and.push({ isFeatured: true });

  return { AND: and };
}

export function buildPropertyOrder(sort?: string): Prisma.PropertyOrderByWithRelationInput[] {
  switch (sort) {
    case 'oldest':
      return [{ publishedAt: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }];
    case 'price_asc':
      return [{ priceNpr: 'asc' }, { publishedAt: 'desc' }, { id: 'asc' }];
    case 'price_desc':
      return [{ priceNpr: 'desc' }, { publishedAt: 'desc' }, { id: 'asc' }];
    case 'area_desc':
      return [{ areaSqft: 'desc' }, { publishedAt: 'desc' }, { id: 'asc' }];
    case 'area_asc':
      return [{ areaSqft: 'asc' }, { publishedAt: 'desc' }, { id: 'asc' }];
    case 'popular':
      return [{ viewCount: 'desc' }, { publishedAt: 'desc' }, { id: 'asc' }];
    default:
      return [{ publishedAt: 'desc' }, { createdAt: 'desc' }, { id: 'asc' }];
  }
}

export interface PropertyInput {
  title: string;
  description: string;
  categoryId: string;
  province: string;
  district: string;
  municipality: string;
  wardNumber?: number;
  address: string;
  landmark?: string;
  priceNpr: number;
  negotiable?: boolean;
  areaValue: number;
  areaUnit: AreaUnit;
  roadAccess?: boolean;
  roadWidth?: number;
  sellerContactName: string;
  sellerContactPhone: string;
  sellerContactEmail?: string;
  amenityIds?: string[];
  houseDetail?: any;
  landDetail?: any;
}

export async function createPropertyRecord(
  sellerId: string,
  input: PropertyInput,
  files: Express.Multer.File[] = [],
  status: ListingStatus = 'DRAFT',
) {
  const uploadFiles = files ?? [];
  const category = await prisma.propertyCategory.findUnique({ where: { id: input.categoryId } });
  if (!category) throw new AppError('Selected category does not exist', 400);
  if (!category.isActive) throw new AppError('Selected category is currently inactive', 400);
  const amenityIds = Array.from(new Set(input.amenityIds ?? []));
  if (amenityIds.length > 0) {
    const activeCount = await prisma.amenity.count({ where: { id: { in: amenityIds }, isActive: true } });
    if (activeCount !== amenityIds.length) {
      throw new AppError('One or more selected amenities are invalid or inactive', 400);
    }
  }
  const location = validateLocationPair(input.province, input.district);
  const areaSqft = toSquareFeet(Number(input.areaValue), input.areaUnit);
  const slug = await generateUniqueSlug(input.title);

  return prisma.property.create({
    data: {
      sellerId,
      categoryId: input.categoryId,
      title: input.title,
      slug,
      description: input.description,
      province: location.province,
      district: location.district,
      municipality: input.municipality,
      wardNumber: input.wardNumber,
      address: input.address,
      landmark: input.landmark,
      priceNpr: input.priceNpr,
      negotiable: input.negotiable ?? false,
      areaValue: input.areaValue,
      areaUnit: input.areaUnit,
      areaSqft,
      roadAccess: input.roadAccess ?? true,
      roadWidth: input.roadWidth,
      sellerContactName: input.sellerContactName,
      sellerContactPhone: input.sellerContactPhone,
      sellerContactEmail: input.sellerContactEmail || null,
      status,
      publishedAt: status === 'APPROVED' ? new Date() : null,
      images: {
        create: uploadFiles.map((f, index) => ({
          url: `/uploads/${f.filename}`,
          sortOrder: index,
          isPrimary: index === 0,
          altText: input.title,
        })),
      },
      ...(amenityIds.length
        ? { amenities: { create: amenityIds.map((amenityId) => ({ amenityId })) } }
        : {}),
      ...(category.type === 'HOUSE' || category.type === 'APARTMENT' || category.type === 'COMMERCIAL'
        ? { houseDetail: { create: input.houseDetail ?? {} } }
        : {}),
      ...(category.type === 'LAND' ? { landDetail: { create: input.landDetail ?? {} } } : {}),
      statusHistory: {
        create: { changedById: sellerId, fromStatus: null, toStatus: status, remarks: 'Listing created' },
      },
    },
    include: propertyInclude,
  });
}

export async function assertCanAccessProperty(
  propertyId: string,
  userId: string,
  role: Role,
): Promise<PropertyWithRelations> {
  const property = await prisma.property.findFirst({
    where: { id: propertyId, deletedAt: null },
    include: propertyInclude,
  });
  if (!property) throw new AppError('Property not found', 404);
  if (role !== 'ADMIN' && property.sellerId !== userId) {
    throw new AppError('You do not have permission to modify this property', 403);
  }
  return property;
}
