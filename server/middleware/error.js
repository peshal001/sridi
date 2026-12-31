"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.notFoundHandler = notFoundHandler;
exports.errorHandler = errorHandler;
const client_1 = require("@prisma/client");
const zod_1 = require("zod");
const errors_1 = require("../utils/errors");
const response_1 = require("../utils/response");
const upload_1 = require("./upload");
function notFoundHandler(_req, res) {
    return (0, response_1.sendError)(res, 'Endpoint not found', 404);
}
function errorHandler(error, req, res, _next) {
    // Remove any uploaded files from disk when a request fails before persisting them (e.g. 422 validation errors).
    const files = req.files ? (Array.isArray(req.files) ? req.files : Object.values(req.files).flat()) : req.file ? [req.file] : [];
    if (files.length > 0)
        (0, upload_1.removeUploadedFiles)(files);
    if (error instanceof errors_1.AppError) {
        return (0, response_1.sendError)(res, error.message, error.statusCode, error.errors);
    }
    if (error instanceof zod_1.ZodError) {
        return (0, response_1.sendError)(res, 'Validation failed', 422, error.issues);
    }
    if (error instanceof client_1.Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2002') {
            const target = error.meta?.target?.join(', ') ?? 'field';
            return (0, response_1.sendError)(res, `A record with this ${target} already exists`, 409);
        }
        if (error.code === 'P2025')
            return (0, response_1.sendError)(res, 'Record not found', 404);
        if (error.code === 'P2003')
            return (0, response_1.sendError)(res, 'Referenced record does not exist', 400);
    }
    if (error instanceof SyntaxError && 'body' in error) {
        return (0, response_1.sendError)(res, 'Malformed JSON request body', 400);
    }
    console.error('[Unhandled error]', error);
    return (0, response_1.sendError)(res, 'Internal server error', 500);
}

