import { Request, Response, NextFunction } from 'express';
import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';

export const errorHandler = (
  err: any,
  req: Request,
  res: Response,
  next: NextFunction
) => {
  // Log error details in development
  if (process.env.NODE_ENV === 'development' || process.env.NODE_ENV === undefined) {
    console.error('Error handler caught:', err);
  }

  // 1. Zod validation error
  if (err instanceof ZodError) {
    const fieldErrors = err.errors.map((e) => ({
      field: e.path.join('.'),
      message: e.message,
    }));
    return res.status(400).json({
      error: 'Validation error',
      details: fieldErrors,
    });
  }

  // 2. Prisma Database Errors
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    switch (err.code) {
      case 'P2002': {
        const fields = (err.meta?.target as string[] | undefined)?.join(', ') || 'fields';
        return res.status(409).json({
          error: `Duplicate entry: A record with this ${fields} already exists.`,
        });
      }
      case 'P2025': {
        return res.status(404).json({
          error: (err.meta?.cause as string) || 'Requested record not found.',
        });
      }
      case 'P2003': {
        return res.status(400).json({
          error: 'Foreign key constraint violation. The referenced relation does not exist or is restricted.',
        });
      }
      default:
        return res.status(400).json({
          error: `Database error (${err.code}): ${err.message}`,
        });
    }
  }

  // 3. Other generic errors
  return res.status(500).json({
    error: err.message || 'Internal server error',
  });
};
