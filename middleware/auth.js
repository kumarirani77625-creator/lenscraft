import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'lenscraft_super_secret_jwt_key_2026';

/**
 * Middleware to authenticate and protect Admin routes
 */
export function authenticateAdmin(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      message: 'Access denied. Administrator authentication token is required.'
    });
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.admin = decoded;
    next();
  } catch (err) {
    return res.status(403).json({
      success: false,
      message: 'Invalid or expired administrative token. Please log in again.'
    });
  }
}

export function generateAdminToken(adminUser) {
  return jwt.sign(
    {
      id: adminUser.id,
      email: adminUser.email,
      role: adminUser.role || 'admin',
      name: adminUser.full_name
    },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
}
