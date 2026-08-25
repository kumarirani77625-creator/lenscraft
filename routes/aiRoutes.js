import express from 'express';
import { geminiService } from '../services/geminiService.js';
import { db } from '../database/db.js';

const router = express.Router();

/**
 * POST /api/ai/chat
 * Gemini AI Concierge for LensCraft Photography
 */
router.post('/chat', async (req, res) => {
  try {
    const { message, history } = req.body;
    
    if (!message || typeof message !== 'string') {
      return res.status(400).json({
        success: false,
        message: 'A message string is required.'
      });
    }

    const aiResponse = await geminiService.processChat(message, history || []);
    
    res.json({
      success: true,
      ...aiResponse
    });
  } catch (err) {
    console.error('AI Route error:', err);
    res.status(500).json({
      success: false,
      reply: 'I am temporarily unable to connect with our intelligent concierge engine. Please explore our galleries or open our live booking calendar directly.',
      intent: 'error',
      suggestedActions: [
        { label: 'View Portfolio', url: '/portfolio.html', type: 'link' },
        { label: 'Check Booking Calendar', url: '/booking.html', type: 'link' }
      ]
    });
  }
});

/**
 * POST /api/ai/click-photo
 * Click/Shoot photo using Gemini API & Camera Shutter Simulator
 */
router.post('/click-photo', async (req, res) => {
  try {
    const {
      mode = 'camera_click', // 'camera_click' | 'studio_prompt'
      imageData, // base64 camera snapshot
      prompt,
      style = 'editorial_vogue',
      aspectRatio = '3:4',
      gearPreset = 'Leica M11 + 50mm Noctilux f/0.95',
      lightingSetup = 'Chiaroscuro Window Light'
    } = req.body;

    if (imageData) {
      // User snapped a photo from webcam/camera
      const [enhanced, critique] = await Promise.all([
        geminiService.enhanceClickedPhoto({ imageData, style, prompt, gearPreset, lightingSetup }),
        geminiService.critiquePhoto({ imageData })
      ]);

      return res.json({
        success: true,
        mode: 'camera_click',
        imageUrl: enhanced.enhancedImageUrl || imageData,
        originalImageUrl: imageData,
        critique,
        style,
        gearPreset,
        lightingSetup,
        cameraExif: {
          camera: gearPreset.split('+')[0]?.trim() || 'Leica M11',
          lens: gearPreset.split('+')[1]?.trim() || '50mm Noctilux f/0.95',
          aperture: 'f/1.2',
          iso: '100',
          shutterSpeed: '1/500s',
          focalLength: '50mm',
          metering: 'Spot Evaluative',
          colorProfile: 'Alexander Vance Fine-Art Tone Curve'
        },
        timestamp: new Date().toISOString()
      });
    }

    // AI Studio Shoot via Gemini Prompt & Style Generator
    const shootResult = await geminiService.generateStudioPhoto({
      prompt,
      style,
      aspectRatio,
      gearPreset,
      lightingSetup
    });

    const critique = await geminiService.critiquePhoto({
      imageData: shootResult.imageUrl,
      title: prompt || 'Studio Fine-Art Shoot'
    });

    return res.json({
      success: true,
      mode: 'studio_prompt',
      ...shootResult,
      critique,
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    console.error('Click Photo error:', err);
    res.status(500).json({
      success: false,
      message: 'Failed to capture photo with AI engine: ' + err.message
    });
  }
});

/**
 * POST /api/ai/critique-photo
 * Master Photographer Multimodal Critique using Gemini
 */
router.post('/critique-photo', async (req, res) => {
  try {
    const { imageData, title } = req.body;
    if (!imageData) {
      return res.status(400).json({ success: false, message: 'Image data is required for analysis.' });
    }

    const critique = await geminiService.critiquePhoto({ imageData, title });
    res.json({
      success: true,
      critique
    });
  } catch (err) {
    console.error('Critique route error:', err);
    res.status(500).json({
      success: false,
      message: 'Critique analysis unavailable.'
    });
  }
});

export default router;

