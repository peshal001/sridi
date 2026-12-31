"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.removeMyAvatar = exports.uploadMyAvatar = exports.updateMyProfile = exports.getMyProfile = void 0;
const prisma_1 = require("../config/prisma");
const errors_1 = require("../utils/errors");
const response_1 = require("../utils/response");
const authService_1 = require("../services/authService");
const uploadService_1 = require("../services/uploadService");
const upload_1 = require("../middleware/upload");
const locations_1 = require("../utils/locations");
const profileUserSelect = {
    id: true,
    email: true,
    role: true,
    isSuspended: true,
    createdAt: true,
    profile: true,
};
exports.getMyProfile = (0, errors_1.asyncHandler)(async (req, res) => {
    const user = await prisma_1.prisma.user.findUniqueOrThrow({
        where: { id: req.user.id },
        select: profileUserSelect,
    });
    return (0, response_1.sendSuccess)(res, { user: (0, authService_1.publicUser)(user) });
});
exports.updateMyProfile = (0, errors_1.asyncHandler)(async (req, res) => {
    const data = { ...req.body };
    const previousProfile = await prisma_1.prisma.userProfile.findUnique({ where: { userId: req.user.id } });
    if (data.province !== undefined || data.district !== undefined) {
        const clean = (v) => (typeof v === 'string' && v.trim() ? v.trim() : null);
        const inputProvince = data.province !== undefined ? clean(data.province) : clean(previousProfile?.province);
        const inputDistrict = data.district !== undefined ? clean(data.district) : clean(previousProfile?.district);
        let province = inputProvince;
        let district = inputDistrict;
        if (province) {
            const canonicalProv = (0, locations_1.normalizeProvince)(province);
            if (!canonicalProv) {
                throw new errors_1.AppError('Validation failed', 422, [
                    { field: 'province', message: 'Select a valid province of Nepal' },
                ]);
            }
            province = canonicalProv;
        }
        if (district) {
            const canonicalDist = (0, locations_1.resolveDistrict)(district, province);
            if (!canonicalDist) {
                throw new errors_1.AppError('Validation failed', 422, [
                    { field: 'district', message: province ? `Select a valid district of ${province}` : 'Select a valid district of Nepal' },
                ]);
            }
            if (data.province !== undefined && data.district !== undefined && province && !(0, locations_1.districtBelongsToProvince)(canonicalDist, province)) {
                throw new errors_1.AppError('Validation failed', 422, [
                    { field: 'district', message: `${canonicalDist} is not in ${province} province` },
                ]);
            }
            // District-only update infers the province; province-only update drops a stale district.
            if (province && !(0, locations_1.districtBelongsToProvince)(canonicalDist, province)) {
                if (data.district !== undefined && data.province === undefined)
                    province = (0, locations_1.provinceOfDistrict)(canonicalDist);
                else
                    district = null;
            }
            if (district) {
                district = canonicalDist;
                if (!province)
                    province = (0, locations_1.provinceOfDistrict)(district);
            }
        }
        data.province = province;
        data.district = district;
    }
    const user = await prisma_1.prisma.user.update({
        where: { id: req.user.id },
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
        await (0, uploadService_1.unlinkUnreferencedUpload)(previousProfile.avatarUrl);
    }
    return (0, response_1.sendSuccess)(res, { user: (0, authService_1.publicUser)(user) }, 'Profile updated');
});
exports.uploadMyAvatar = (0, errors_1.asyncHandler)(async (req, res) => {
    if (!req.file)
        throw new errors_1.AppError('Please select an image file to upload', 400);
    const avatarUrl = `/uploads/${req.file.filename}`;
    try {
        const previousProfile = await prisma_1.prisma.userProfile.findUnique({ where: { userId: req.user.id } });
        const user = await prisma_1.prisma.user.update({
            where: { id: req.user.id },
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
            await (0, uploadService_1.unlinkUnreferencedUpload)(previousProfile.avatarUrl);
        }
        return (0, response_1.sendSuccess)(res, { user: (0, authService_1.publicUser)(user) }, 'Profile photo updated');
    }
    catch (error) {
        (0, upload_1.removeUploadedFiles)([req.file]);
        throw error;
    }
});
exports.removeMyAvatar = (0, errors_1.asyncHandler)(async (req, res) => {
    const previousProfile = await prisma_1.prisma.userProfile.findUnique({ where: { userId: req.user.id } });
    const user = await prisma_1.prisma.user.update({
        where: { id: req.user.id },
        data: { profile: { update: { avatarUrl: null } } },
        select: profileUserSelect,
    });
    if (previousProfile?.avatarUrl)
        await (0, uploadService_1.unlinkUnreferencedUpload)(previousProfile.avatarUrl);
    return (0, response_1.sendSuccess)(res, { user: (0, authService_1.publicUser)(user) }, 'Profile photo removed');
});

