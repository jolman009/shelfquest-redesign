import { Router } from 'express';
import questService from '../services/questService.js';

export const questsRouter = (authenticateToken) => {
  const router = Router();
  router.use(authenticateToken);

  router.get('/today', async (req, res) => {
    try {
      const assignment = await questService.getToday(req.user.id, req.query.timezone);
      res.json({ assignment });
    } catch (error) {
      console.error('Quest retrieval failed:', error?.code || error?.message || 'unknown');
      res.status(error?.status || 500).json({ error: error?.status ? error.message : 'Today\'s quest is unavailable' });
    }
  });

  router.post('/:assignmentId/reroll', async (req, res) => {
    try {
      const assignment = await questService.reroll(req.user.id, req.params.assignmentId);
      res.json({ assignment });
    } catch (error) {
      console.error('Quest reroll failed:', error?.code || error?.message || 'unknown');
      res.status(error?.status || 500).json({ error: error?.status ? error.message : 'Quest reroll failed' });
    }
  });

  router.post('/:assignmentId/attempt', async (req, res) => {
    try {
      const assignment = await questService.recordAttempt(
        req.user.id,
        req.params.assignmentId,
        req.body?.response
      );
      res.json({ assignment });
    } catch (error) {
      console.error('Quest attempt failed:', error?.code || error?.message || 'unknown');
      res.status(error?.status || 500).json({ error: error?.status ? error.message : 'Quest attempt failed' });
    }
  });

  return router;
};
