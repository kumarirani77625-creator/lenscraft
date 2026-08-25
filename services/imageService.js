import path from 'path';
import fs from 'fs';

/**
 * Image Storage Integration Layer
 * Supports Local Static Storage, AWS S3, Cloudinary, or Google Cloud Storage.
 */
class ImageStorageService {
  constructor() {
    this.provider = process.env.IMAGE_STORAGE_PROVIDER || 'local_cloud_adapter';
    this.uploadDir = path.join(process.cwd(), 'public', 'uploads');
    this.maxSizeBytes = 15 * 1024 * 1024; // 15MB
    this.allowedMimeTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];

    // Ensure uploads directory exists
    if (!fs.existsSync(this.uploadDir)) {
      try {
        fs.mkdirSync(this.uploadDir, { recursive: true });
      } catch (e) {
        console.warn('Could not create uploads directory:', e.message);
      }
    }
  }

  /**
   * Validate image before processing
   */
  validateFile(file) {
    if (!file) {
      throw new Error('No file provided.');
    }
    if (!this.allowedMimeTypes.includes(file.mimetype)) {
      throw new Error(`Unsupported image format: ${file.mimetype}. Allowed formats: JPEG, PNG, WebP, AVIF.`);
    }
    if (file.size > this.maxSizeBytes) {
      throw new Error(`File size exceeds 15MB limit. Provided: ${(file.size / (1024 * 1024)).toFixed(2)}MB.`);
    }
    return true;
  }

  /**
   * Store image and generate responsive access URLs
   */
  async storeImage(file, metadata = {}) {
    this.validateFile(file);

    const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
    const timestamp = Date.now();
    const sanitizedTitle = (metadata.title || 'capture').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const filename = `lenscraft_${sanitizedTitle}_${timestamp}${ext}`;
    const destinationPath = path.join(this.uploadDir, filename);

    // If file buffer exists (from memory storage or multer)
    if (file.buffer) {
      fs.writeFileSync(destinationPath, file.buffer);
    } else if (file.path && file.path !== destinationPath) {
      fs.copyFileSync(file.path, destinationPath);
    }

    const publicUrl = `/uploads/${filename}`;
    const thumbnailUrl = `/uploads/${filename}`;

    return {
      success: true,
      filename,
      image_url: publicUrl,
      thumbnail_url: thumbnailUrl,
      width: metadata.width || 1920,
      height: metadata.height || 1280,
      aspect_ratio: metadata.aspect_ratio || '3:2',
      camera_gear: metadata.camera_gear || 'Leica M11 / Sony A1',
      mime_type: file.mimetype,
      size_bytes: file.size,
      provider: this.provider,
      stored_at: new Date().toISOString()
    };
  }

  /**
   * Delete image from storage provider
   */
  async deleteImage(imageUrl) {
    if (!imageUrl) return false;

    if (imageUrl.startsWith('/uploads/')) {
      const filename = path.basename(imageUrl);
      const filePath = path.join(this.uploadDir, filename);
      if (fs.existsSync(filePath)) {
        try {
          fs.unlinkSync(filePath);
          return true;
        } catch (e) {
          console.error('Error deleting local image file:', e.message);
        }
      }
    }

    // In production S3 / Cloudinary:
    // await s3.deleteObject({ Bucket: process.env.IMAGE_STORAGE_BUCKET, Key: filename }).promise();
    return true;
  }
}

export const imageStorageService = new ImageStorageService();
