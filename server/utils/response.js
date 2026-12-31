"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendSuccess = sendSuccess;
exports.sendError = sendError;
exports.paginationMeta = paginationMeta;
function sendSuccess(res, data, message, status = 200, meta) {
    const body = { success: true, data };
    if (message)
        body.message = message;
    if (meta)
        body.meta = meta;
    return res.status(status).json(body);
}
function sendError(res, message, status = 400, errors) {
    const body = { success: false, message };
    if (errors !== undefined)
        body.errors = errors;
    return res.status(status).json(body);
}
function paginationMeta(total, page, limit) {
    const totalPages = Math.max(1, Math.ceil(total / limit));
    return {
        page,
        limit,
        total,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
    };
}

