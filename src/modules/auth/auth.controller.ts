import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { AuthService } from './auth.service';

const authService = new AuthService();

export const loginSchema = z.object({
  email: z.string().email('Invalid email address format'),
  password: z.string().min(6, 'Password must be at least 6 characters long'),
});

export class AuthController {
  /**
   * Handles POST /login
   */
  async login(req: Request, res: Response, next: NextFunction) {
    try {
      const parsedBody = loginSchema.parse(req.body);
      const result = await authService.login(parsedBody.email, parsedBody.password);

      return res.status(200).json({
        data: result,
      });
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return next(error);
      }
      return res.status(401).json({
        error: error.message || 'Invalid credentials',
      });
    }
  }

  /**
   * Handles POST /logout
   */
  async logout(req: Request, res: Response, next: NextFunction) {
    try {
      return res.status(200).json({
        data: {
          message: 'Logged out successfully',
        },
      });
    } catch (error) {
      return next(error);
    }
  }
}
