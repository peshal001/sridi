import { Request, Response } from 'express';
import { prisma } from '../config/prisma';
import { asyncHandler, AppError } from '../utils/errors';
import { sendSuccess } from '../utils/response';
import { publicUser } from '../services/authService';
import { unlinkUnreferencedUpload } from '../services/uploadService';
import { removeUploadedFiles } from '../middleware/upload';
import { districtBelongsToProvince, normalizeProvince, provinceOfDistrict, resolveDistrict } from '../utils/locations';

const profileUserSelect = {
  id: true,
  email: true,
  role: true,
  isSuspended: true,
  createdAt: true,
  profile: true,
} as const;

export const getMyProfile = asyncHandler(async (req: Request, res: Response) => {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: req.user!.id },
    select: profileUserSelect,
  });
  return sendSuccess(res, { user: publicUser(user as any) });
});

export const updateMyProfile = asyncHandler(async (req: Request, res: Response) => {
  const data = { ...req.body };
  const previousProfile = await prisma.userProfile.findUnique({ where: { userId: req.user!.id } });

  if (data.province !== undefined || data.district !== undefined) {
    const clean = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null);
    const inputProvince = data.province !== undefined ? clean(data.province) : clean(previousProfile?.province);
    const inputDistrict = data.district !== undefined ? clean(data.district) : clean(previousProfile?.district);
    let province: string | null = inputProvince;
    let district: string | null = inputDistrict;

    if (province) {
      const canonicalProv = normalizeProvince(province);
      if (!canonicalProv) {
        throw new AppError('Validation failed', 422, [
          { field: 'province', message: 'Select a valid province of Nepal' },
        ]);
      }
      province = canonicalProv;
    }

    if (district) {
      const canonicalDist = resolveDistrict(district, province);
      if (!canonicalDist) {
        throw new AppError('Validation failed', 422, [
          { field: 'district', message: province ? `Select a valid district of ${province}` : 'Select a valid district of Nepal' },
        ]);
      }
      if (data.province !== undefined && data.district !== undefined && province && !districtBelongsToProvince(canonicalDist, province)) {
        throw new AppError('Validation failed', 422, [
          { field: 'district', message: `${canonicalDist} is not in ${province} province` },
        ]);
      }
      // District-only update infers the province; province-only update drops a stale district.
      if (province && !districtBelongsToProvince(canonicalDist, province)) {
        if (data.district !== undefined && data.province === undefined) province = provinceOfDistrict(canonicalDist);
        else district = null;
      }
      if (district) {
        district = canonicalDist;
        if (!province) province = provinceOfDistrict(district);
      }
    }
    data.province = province;
    data.district = district;
  }
  const user = await prisma.user.update({
    where: { id: req.user!.id },
    data: {
      profile: {
        upsert: {
          create: { fullName: data.fullName ?? 'Sridi Member', ...data },
          update: data,
        },
      },
    },
    select: profileUserSelect,
  });

  if (previousProfile?.avatarUrl && data.avatarUrl !== undefined && data.avatarUrl !== previousProfile.avatarUrl) {
    await unlinkUnreferencedUpload(previousProfile.avatarUrl);
  }

  return sendSuccess(res, { user: publicUser(user as any) }, 'Profile updated');
});

export const uploadMyAvatar = asyncHandler(async (req: Request, res: Response) => {
  if (!req.file) throw new AppError('Please select an image file to upload', 400);
  const avatarUrl = `/uploads/${req.file.filename}`;
  try {
    const previousProfile = await prisma.userProfile.findUnique({ where: { userId: req.user!.id } });
    const user = await prisma.user.update({
      where: { id: req.user!.id },
      data: {
        profile: {
          upsert: {
            create: { fullName: previousProfile?.fullName || 'Sridi Member', avatarUrl },
            update: { avatarUrl },
          },
        },
      },
      select: profileUserSelect,
    });

    if (previousProfile?.avatarUrl && previousProfile.avatarUrl !== avatarUrl) {
      await unlinkUnreferencedUpload(previousProfile.avatarUrl);
    }

    return sendSuccess(res, { user: publicUser(user as any) }, 'Profile photo updated');
  } catch (error) {
    removeUploadedFiles([req.file]);
    throw error;
  }
});

export const removeMyAvatar = asyncHandler(async (req: Request, res: Response) => {
  const previousProfile = await prisma.userProfile.findUnique({ where: { userId: req.user!.id } });
  const user = await prisma.user.update({
    where: { id: req.user!.id },
    data: { profile: { update: { avatarUrl: null } } },
    select: profileUserSelect,
  });
  if (previousProfile?.avatarUrl) await unlinkUnreferencedUpload(previousProfile.avatarUrl);
  return sendSuccess(res, { user: publicUser(user as any) }, 'Profile photo removed');
});
