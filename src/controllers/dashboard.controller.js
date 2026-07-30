import { dashboardService } from '../services/dashboard.service.js';
import { asyncHandler } from '../lib/asyncHandler.js';

export const dashboardController = {
  /** GET /dashboard?horizonDays=30 */
  summary: asyncHandler(async (req, res) => {
    const horizonDays = req.query.horizonDays ? Number(req.query.horizonDays) : 30;
    res.json(
      await dashboardService.summary(req.auth.companyId, {
        horizonDays: Number.isFinite(horizonDays) && horizonDays > 0 ? horizonDays : 30,
      }),
    );
  }),
};
