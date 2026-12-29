import { Request, Response, NextFunction } from 'express';
import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';
import { AppError } from '../utils/errors';
import { sendError } from '../utils/response';
import { removeUploadedFiles } from './upload';

export function notFoundHandler(_req: Request, res: Response) {
  return sendError(res, 'Endpoint not found', 404);
}

export function errorHandler(error: unknown, req: Request, res: Response, _next: NextFunction) {
  // Remove any uploaded files from disk when a request fails before persisting them (e.g. 422 validation errors).
  const files = req.files ? (Array.isArray(req.files) ? req.files : Object.values(req.files).flat()) : req.file ? [req.file] : [];
  if (files.length > 0) removeUploadedFiles(files);

  if (error instanceof AppError) {
    return sendError(res, error.message, error.statusCode, error.errors);
  }
  if (error instanceof ZodError) {
    return sendError(res, 'Validation failed', 422, error.issues);
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002') {
      const target = (error.meta?.target as string[])?.join(', ') ?? 'field';
      return sendError(res, `A record with this ${target} already exists`, 409);
    }
    if (error.code === 'P2025') return sendError(res, 'Record not found', 404);
    if (error.code === 'P2003') return sendError(res, 'Referenced record does not exist', 400);
  }
  if (error instanceof SyntaxError && 'body' in error) {
    return sendError(res, 'Malformed JSON request body', 400);
  }
  console.error('[Unhandled error]', error);
  return sendError(res, 'Internal server error', 500);
}
