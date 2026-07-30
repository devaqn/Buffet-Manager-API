import { authService } from '../services/auth.service.js';
import { asyncHandler } from '../lib/asyncHandler.js';

export const authController = {
  register: asyncHandler(async (req, res) => {
    const result = await authService.register(req.body);
    res.status(201).json(result);
  }),

  login: asyncHandler(async (req, res) => {
    const result = await authService.login(req.body);
    res.json(result);
  }),

  logout: asyncHandler(async (req, res) => {
    await authService.logout(req.auth);
    res.status(204).end();
  }),
};
