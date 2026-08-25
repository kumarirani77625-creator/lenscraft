import express from 'express';
import multer from 'multer';
import { db } from '../database/db.js';
import { authenticateAdmin } from '../middleware/auth.js';
import { imageStorageService } from '../services/imageService.js';

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 } // 15MB max
});

// Categories definition
const CATEGORIES = [
  'Wedding',
  'Pre Wedding',
  'Portrait',
  'Fashion',
  'Events',
  'Travel',
  'Commercial'
];

/**
 * GET /api/portfolio/categories
 */
router.get('/categories', (req, res) => {
  res.json({ success: true, categories: CATEGORIES });
});

/**
 * GET /api/portfolio/galleries
 */
router.get('/galleries', async (req, res) => {
  try {
    const { category } = req.query;
    const galleries = await db.getGalleries(category);
    res.json({ success: true, count: galleries.length, galleries });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * GET /api/portfolio/galleries/:slugOrId
 */
router.get('/galleries/:slugOrId', async (req, res) => {
  try {
    const { slugOrId } = req.params;
    let gallery = null;

    if (/^\d+$/.test(slugOrId)) {
      gallery = await db.getGalleryById(Number(slugOrId));
    } else {
      gallery = await db.getGalleryBySlug(slugOrId);
    }

    if (!gallery) {
      return res.status(404).json({ success: false, message: 'Gallery not found' });
    }

    res.json({ success: true, gallery });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * GET /api/portfolio/featured
 */
router.get('/featured', async (req, res) => {
  try {
    const allGalleries = await db.getGalleries();
    const featuredGalleries = allGalleries.filter(g => g.featured);
    const reviews = await db.getReviews();
    const services = await db.getServices();

    res.json({
      success: true,
      featured_galleries: featuredGalleries,
      services: services.slice(0, 4),
      reviews
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * GET /api/portfolio/services
 */
router.get('/services', async (req, res) => {
  try {
    const services = await db.getServices();
    res.json({ success: true, services });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// -------------------------------------------------------------------
// Protected Admin Portfolio & Gallery Management Endpoints
// -------------------------------------------------------------------

/**
 * POST /api/portfolio/galleries - Add new gallery
 */
router.post('/galleries', authenticateAdmin, async (req, res) => {
  try {
    const { title, category, subtitle, description, location, shoot_date, cover_image_url, featured } = req.body;
    if (!title || !category) {
      return res.status(400).json({ success: false, message: 'Title and category are required.' });
    }

    const newGallery = await db.createGallery({
      title,
      category,
      subtitle,
      description,
      location,
      shoot_date,
      cover_image_url,
      featured
    });

    res.status(201).json({ success: true, gallery: newGallery, message: 'Gallery created successfully.' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * PUT /api/portfolio/galleries/:id - Update gallery
 */
router.put('/galleries/:id', authenticateAdmin, async (req, res) => {
  try {
    const updated = await db.updateGallery(req.params.id, req.body);
    if (!updated) {
      return res.status(404).json({ success: false, message: 'Gallery not found' });
    }
    res.json({ success: true, gallery: updated, message: 'Gallery updated successfully.' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * DELETE /api/portfolio/galleries/:id - Delete gallery
 */
router.delete('/galleries/:id', authenticateAdmin, async (req, res) => {
  try {
    const deleted = await db.deleteGallery(req.params.id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Gallery not found' });
    }
    res.json({ success: true, message: 'Gallery deleted successfully.' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * POST /api/portfolio/galleries/:id/images - Upload/add image to gallery
 */
router.post('/galleries/:id/images', authenticateAdmin, upload.single('image'), async (req, res) => {
  try {
    const galleryId = req.params.id;
    let imageUrl = req.body.image_url;
    let thumbnailUrl = req.body.thumbnail_url;

    // If file uploaded via form-data
    if (req.file) {
      const stored = await imageStorageService.storeImage(req.file, {
        title: req.body.title || 'Portfolio Image',
        camera_gear: req.body.camera_gear
      });
      imageUrl = stored.image_url;
      thumbnailUrl = stored.thumbnail_url;
    }

    if (!imageUrl) {
      return res.status(400).json({ success: false, message: 'Image file or image_url is required.' });
    }

    const newImage = await db.addImageToGallery(galleryId, {
      title: req.body.title,
      caption: req.body.caption,
      image_url: imageUrl,
      thumbnail_url: thumbnailUrl || imageUrl,
      camera_gear: req.body.camera_gear,
      is_featured: req.body.is_featured === 'true' || req.body.is_featured === true
    });

    res.status(201).json({ success: true, image: newImage, message: 'Image added to gallery.' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * DELETE /api/portfolio/images/:id - Delete image
 */
router.delete('/images/:id', authenticateAdmin, async (req, res) => {
  try {
    const deleted = await db.deleteImage(req.params.id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Image not found' });
    }
    res.json({ success: true, message: 'Image removed successfully.' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * POST /api/portfolio/services - Add service (Admin)
 */
router.post('/services', authenticateAdmin, async (req, res) => {
  try {
    const { title, category, description, duration_hours, price_cents, deposit_percentage, deliverables } = req.body;
    if (!title || !price_cents) {
      return res.status(400).json({ success: false, message: 'Title and price_cents are required.' });
    }

    const newService = await db.addService({
      title,
      category,
      description,
      duration_hours,
      price_cents,
      deposit_percentage,
      deliverables: Array.isArray(deliverables) ? deliverables : (deliverables ? deliverables.split('\n').filter(Boolean) : [])
    });

    res.status(201).json({ success: true, service: newService, message: 'Service package created.' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * PUT /api/portfolio/services/:id - Update service (Admin)
 */
router.put('/services/:id', authenticateAdmin, async (req, res) => {
  try {
    const payload = { ...req.body };
    if (typeof payload.deliverables === 'string') {
      payload.deliverables = payload.deliverables.split('\n').map(d => d.trim()).filter(Boolean);
    }
    if (payload.price_cents) payload.price_cents = Number(payload.price_cents);
    if (payload.deposit_percentage) payload.deposit_percentage = Number(payload.deposit_percentage);
    if (payload.duration_hours) payload.duration_hours = Number(payload.duration_hours);

    const updated = await db.updateService(req.params.id, payload);
    if (!updated) {
      return res.status(404).json({ success: false, message: 'Service not found' });
    }
    res.json({ success: true, service: updated, message: 'Service updated successfully.' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

export default router;
