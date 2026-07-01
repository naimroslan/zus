import { Router } from 'express';
import { z } from 'zod';
import { getMenu, getMenuItem, setItemAvailability } from '../../domain/menu.js';
import { validate } from '../middleware/validate.js';

export const menuRouter = Router();

const idParams = z.object({ id: z.string().uuid('id must be a UUID') });

const availabilityBody = z.object({
  isAvailable: z.boolean(),
});

menuRouter.get('/menu', async (_req, res) => {
  const menu = await getMenu();
  res.json(menu);
});

menuRouter.get(
  '/menu/items/:id',
  validate({ params: idParams }),
  async (req, res) => {
    const item = await getMenuItem(req.params.id as string);
    res.json(item);
  },
);

// PATCH only changes availability.
menuRouter.patch(
  '/menu/items/:id',
  validate({ params: idParams, body: availabilityBody }),
  async (req, res) => {
    const item = await setItemAvailability(req.params.id as string, req.body.isAvailable);
    res.json(item);
  },
);
