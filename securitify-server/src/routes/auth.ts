import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { db } from '../lib/db.js';
import { generateToken, AuthenticatedRequest } from '../middleware/auth.js';
import os from 'os';

const router = Router();

// Get local IP addresses
function getLocalIPs(): string[] {
  const ips: string[] = [];
  try {
    const interfaces = os.networkInterfaces();
    Object.values(interfaces).forEach((iface) => {
      for (const info of iface) {
        if (info.family === 'IPv4' && !info.internal) {
          ips.push(info.address);
        }
      }
    });
  } catch {
    ips.push('localhost');
  }
  return ips.length > 0 ? ips : ['localhost'];
}

// Login
router.post('/login', async (req: Request, res: Response) => {
  try {
    const { email, password, deviceId } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Email and password are required' }
      });
    }

    // Find user by email within tenant context
    const user = await db.user.findFirst({
      where: {
        email,
        deletedAt: null
      },
      include: {
        tenant: true
      }
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' }
      });
    }

    // Verify password
    const validPassword = user.password ? await bcrypt.compare(password, user.password) : false;
    if (!validPassword) {
      return res.status(401).json({
        success: false,
        error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' }
      });
    }

    // Check user status
    if (user.status !== 'active') {
      return res.status(403).json({
        success: false,
        error: { code: 'ACCOUNT_DISABLED', message: 'Account is not active' }
      });
    }

    // Update last login
    await db.user.update({
      where: { id: user.id },
      data: { lastLogin: new Date() }
    });

    // Generate token
    const token = generateToken({
      id: user.id,
      email: user.email,
      role: user.role,
      tenantId: user.tenantId
    });

    // Get guard profile if user is a guard
    const guard = await db.guard.findFirst({
      where: { userId: user.id }
    });

    // Get server info
    const localIPs = getLocalIPs();
    const serverInfo = {
      version: process.env.npm_package_version || '1.0.0',
      name: 'Securitify LocalHub',
      localIp: localIPs[0] || 'localhost',
      port: parseInt(process.env.PORT || '3000'),
      features: [
        'Real-time location tracking',
        'SOS alerts',
        'Geofence monitoring',
        'Attendance management',
        'Offline-first operation'
      ],
      syncStatus: {
        pendingChanges: 0,
        lastSyncAt: user.tenant.lastSyncedAt,
        cloudConnected: false
      }
    };

    // Log audit
    await db.auditLog.create({
      data: {
        action: 'LOGIN',
        entityType: 'User',
        entityId: user.id,
        userId: user.id,
        tenantId: user.tenantId
      }
    });

    res.json({
      success: true,
      data: {
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          status: user.status,
          tenantId: user.tenantId
        },
        guard: guard ? {
          id: guard.id,
          name: guard.name,
          phone: guard.phone,
          status: guard.status
        } : null,
        tokens: {
          accessToken: token,
          expiresIn: 86400 // 24 hours
        },
        serverInfo
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'An error occurred during login' }
    });
  }
});

// Register (first user creates tenant)
router.post('/register', async (req: Request, res: Response) => {
  try {
    const { email, password, name, agencyName, phone } = req.body;

    if (!email || !password || !agencyName) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Email, password, and agency name are required' }
      });
    }

    // Check if any tenant exists (first user creates the system)
    const tenantCount = await db.tenant.count();
    if (tenantCount > 0) {
      return res.status(403).json({
        success: false,
        error: { code: 'REGISTRATION_CLOSED', message: 'System already initialized. Please login.' }
      });
    }

    // Create tenant
    const tenant = await db.tenant.create({
      data: {
        name: agencyName,
        subdomain: agencyName.toLowerCase().replace(/\s+/g, '-'),
        plan: 'professional',
        country: 'IN',
        currency: 'INR',
        timezone: 'Asia/Kolkata',
        language: 'en'
      }
    });

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create admin user
    const user = await db.user.create({
      data: {
        email,
        name: name || 'Administrator',
        password: hashedPassword,
        role: 'admin',
        status: 'active',
        tenantId: tenant.id
      }
    });

    // Create guard profile for the admin if phone provided
    if (phone) {
      await db.guard.create({
        data: {
          name: name || 'Administrator',
          phone,
          email: email,
          status: 'active',
          salary: 0,
          userId: user.id
        }
      });
    }

    // Generate token
    const token = generateToken({
      id: user.id,
      email: user.email,
      role: user.role,
      tenantId: user.tenantId
    });

    res.status(201).json({
      success: true,
      data: {
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          status: user.status,
          tenantId: user.tenantId
        },
        tokens: {
          accessToken: token,
          expiresIn: 86400
        }
      }
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'An error occurred during registration' }
    });
  }
});

// Get current user
router.get('/me', async (req: Request, res: Response) => {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
      return res.status(401).json({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Authentication required' }
      });
    }

    const jwt = await import('jsonwebtoken');
    const JWT_SECRET = process.env.JWT_SECRET || 'securitify-localhub-secret-key-2024';
    
    const decoded = jwt.default.verify(token, JWT_SECRET) as { id: string; tenantId: string };
    
    const user = await db.user.findFirst({
      where: { id: decoded.id, tenantId: decoded.tenantId },
      include: { tenant: true }
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'User not found' }
      });
    }

    const guard = await db.guard.findFirst({
      where: { userId: user.id }
    });

    res.json({
      success: true,
      data: {
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          status: user.status,
          tenantId: user.tenantId,
          tenant: {
            id: user.tenant.id,
            name: user.tenant.name,
            plan: user.tenant.plan
          }
        },
        guard: guard ? {
          id: guard.id,
          name: guard.name,
          phone: guard.phone,
          status: guard.status
        } : null
      }
    });
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'An error occurred' }
    });
  }
});

// Change password
router.post('/change-password', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Current and new password are required' }
      });
    }

    const user = await db.user.findUnique({
      where: { id: req.user!.id }
    });

    if (!user || !user.password) {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_OPERATION', message: 'Cannot change password' }
      });
    }

    const validPassword = await bcrypt.compare(currentPassword, user.password);
    if (!validPassword) {
      return res.status(401).json({
        success: false,
        error: { code: 'INVALID_PASSWORD', message: 'Current password is incorrect' }
      });
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    
    await db.user.update({
      where: { id: user.id },
      data: { password: hashedPassword }
    });

    res.json({
      success: true,
      message: 'Password changed successfully'
    });
  } catch (error) {
    console.error('Change password error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'An error occurred' }
    });
  }
});

export { router as authRoutes };
