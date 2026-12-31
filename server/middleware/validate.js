"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validate = validate;
exports.getValidatedQuery = getValidatedQuery;
const zod_1 = require("zod");
const errors_1 = require("../utils/errors");
function validate(schema, source = 'body') {
    return (req, _res, next) => {
        try {
            const parsed = schema.parse(req[source]);
            if (source === 'query') {
                req.validatedQuery = parsed;
            }
            else {
                req[source] = parsed;
            }
            next();
        }
        catch (error) {
            if (error instanceof zod_1.ZodError) {
                const errors = error.issues.map((issue) => ({
                    field: issue.path.join('.'),
                    message: issue.message,
                }));
                next(new errors_1.AppError('Validation failed', 422, errors));
            }
            else {
                next(error);
            }
        }
    };
}
function getValidatedQuery(req) {
    return req.validatedQuery;
}

