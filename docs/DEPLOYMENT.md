# Deployment Guide

This guide covers deployment options and configurations for Pro Boost in various environments.

## Overview

Pro Boost is a Next.js application designed to be deployed on modern hosting platforms. This guide covers:
- Platform-specific deployment instructions
- Environment configuration
- Performance optimization
- Security considerations
- Monitoring and maintenance

## Deployment Platforms

### Vercel (Recommended)

Vercel is the recommended platform as it's built by the Next.js team and offers seamless integration.

#### Quick Deploy to Vercel

1. **Connect Repository**
   ```bash
   # Install Vercel CLI (optional)
   npm i -g vercel
   
   # Login to Vercel
   vercel login
   
   # Deploy
   cd pro-boost
   vercel
   ```

2. **Automatic Deployment**
   - Connect your GitHub repository to Vercel
   - Automatic deployments on every push to main branch
   - Preview deployments for pull requests

#### Environment Variables Setup

In your Vercel dashboard, add these environment variables:

```env
# Required - Google AI API Key
GOOGLE_GENERATIVE_AI_API_KEY=your_production_google_ai_key

# Required - Stripe Keys (Production)
STRIPE_SECRET_KEY=sk_live_your_production_stripe_secret
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_live_your_production_stripe_publishable

# Optional - App URL
NEXT_PUBLIC_APP_URL=https://your-domain.vercel.app
```

#### Vercel Configuration

Create `vercel.json` in the pro-boost directory:

```json
{
  "version": 2,
  "builds": [
    {
      "src": "package.json",
      "use": "@vercel/next"
    }
  ],
  "routes": [
    {
      "src": "/api/(.*)",
      "dest": "/api/$1"
    },
    {
      "src": "/(.*)",
      "dest": "/$1"
    }
  ],
  "functions": {
    "app/api/generate-document/route.ts": {
      "maxDuration": 60
    }
  },
  "env": {
    "GOOGLE_GENERATIVE_AI_API_KEY": "@google_ai_key",
    "STRIPE_SECRET_KEY": "@stripe_secret_key"
  }
}
```

---

### Netlify

#### Deploy to Netlify

1. **Build Configuration**
   Create `netlify.toml` in project root:
   ```toml
   [build]
     command = "cd pro-boost && npm run build"
     publish = "pro-boost/.next"
   
   [build.environment]
     NODE_VERSION = "18"
   
   [[redirects]]
     from = "/api/*"
     to = "/.netlify/functions/:splat"
     status = 200
   
   [[redirects]]
     from = "/*"
     to = "/index.html"
     status = 200
   ```

2. **Environment Variables**
   Add in Netlify dashboard under Site Settings > Environment Variables:
   ```
   GOOGLE_GENERATIVE_AI_API_KEY
   STRIPE_SECRET_KEY
   NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
   NEXT_PUBLIC_APP_URL
   ```

3. **Deployment**
   ```bash
   # Install Netlify CLI
   npm install -g netlify-cli
   
   # Login and deploy
   netlify login
   cd pro-boost
   netlify deploy --prod
   ```

---

### Railway

#### Deploy to Railway

1. **Connect Repository**
   - Go to [Railway](https://railway.app)
   - Click "Start a New Project"
   - Connect your GitHub repository

2. **Configure Settings**
   - Set root directory to `pro-boost`
   - Set build command: `npm run build`
   - Set start command: `npm start`

3. **Environment Variables**
   Add in Railway dashboard:
   ```
   GOOGLE_GENERATIVE_AI_API_KEY
   STRIPE_SECRET_KEY  
   NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
   NEXT_PUBLIC_APP_URL
   ```

---

### DigitalOcean App Platform

#### Deploy to DigitalOcean

1. **App Specification**
   Create `.do/app.yaml`:
   ```yaml
   name: pro-boost
   services:
   - name: web
     source_dir: pro-boost
     github:
       repo: your-username/personal-branding-package
       branch: main
     run_command: npm start
     build_command: npm run build
     environment_slug: node-js
     instance_count: 1
     instance_size_slug: basic-xxs
     envs:
     - key: GOOGLE_GENERATIVE_AI_API_KEY
       scope: RUN_AND_BUILD_TIME
       type: SECRET
     - key: STRIPE_SECRET_KEY
       scope: RUN_AND_BUILD_TIME
       type: SECRET
     - key: NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
       scope: RUN_AND_BUILD_TIME
       type: SECRET
   ```

2. **Deploy via CLI**
   ```bash
   # Install doctl
   # Follow DigitalOcean documentation for installation
   
   # Deploy
   doctl apps create .do/app.yaml
   ```

---

### Docker Deployment

#### Dockerfile

Create `Dockerfile` in pro-boost directory:

```dockerfile
# Build stage
FROM node:18-alpine AS builder

WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production && npm cache clean --force

COPY . .
RUN npm run build

# Production stage  
FROM node:18-alpine AS runner

WORKDIR /app

# Create non-root user
RUN addgroup -g 1001 -S nodejs
RUN adduser -S nextjs -u 1001

# Copy built application
COPY --from=builder --chown=nextjs:nodejs /app/.next ./.next
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/public ./public

USER nextjs

EXPOSE 3000

ENV PORT 3000
ENV NODE_ENV production

CMD ["npm", "start"]
```

#### Docker Compose (Development)

Create `docker-compose.yml`:

```yaml
version: '3.8'
services:
  pro-boost:
    build:
      context: ./pro-boost
      dockerfile: Dockerfile
    ports:
      - "3000:3000"
    environment:
      - GOOGLE_GENERATIVE_AI_API_KEY=${GOOGLE_GENERATIVE_AI_API_KEY}
      - STRIPE_SECRET_KEY=${STRIPE_SECRET_KEY}
      - NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=${NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY}
      - NEXT_PUBLIC_APP_URL=http://localhost:3000
    volumes:
      - ./pro-boost:/app
      - /app/node_modules
      - /app/.next
```

#### Deploy with Docker

```bash
# Build and run
docker build -t pro-boost ./pro-boost
docker run -p 3000:3000 \
  -e GOOGLE_GENERATIVE_AI_API_KEY=your_key \
  -e STRIPE_SECRET_KEY=your_key \
  -e NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=your_key \
  pro-boost
```

---

### AWS (EC2 + Application Load Balancer)

#### EC2 Deployment

1. **Launch EC2 Instance**
   - Choose Ubuntu 22.04 LTS
   - Instance type: t3.small or larger
   - Configure security groups (ports 22, 80, 443, 3000)

2. **Setup Script**
   ```bash
   #!/bin/bash
   # Update system
   sudo apt update && sudo apt upgrade -y
   
   # Install Node.js 18
   curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
   sudo apt-get install -y nodejs
   
   # Install PM2 for process management
   sudo npm install -g pm2
   
   # Clone repository
   git clone https://github.com/your-username/personal-branding-package.git
   cd personal-branding-package/pro-boost
   
   # Install dependencies and build
   npm install
   npm run build
   
   # Create ecosystem file for PM2
   cat > ecosystem.config.js << EOF
   module.exports = {
     apps: [{
       name: 'pro-boost',
       script: 'npm',
       args: 'start',
       cwd: '/home/ubuntu/personal-branding-package/pro-boost',
       env: {
         NODE_ENV: 'production',
         PORT: 3000,
         GOOGLE_GENERATIVE_AI_API_KEY: 'your_key_here',
         STRIPE_SECRET_KEY: 'your_key_here',
         NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: 'your_key_here'
       }
     }]
   }
   EOF
   
   # Start application with PM2
   pm2 start ecosystem.config.js
   pm2 startup
   pm2 save
   ```

3. **Nginx Configuration**
   ```nginx
   server {
       listen 80;
       server_name your-domain.com;
       
       location / {
           proxy_pass http://localhost:3000;
           proxy_http_version 1.1;
           proxy_set_header Upgrade $http_upgrade;
           proxy_set_header Connection 'upgrade';
           proxy_set_header Host $host;
           proxy_set_header X-Real-IP $remote_addr;
           proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
           proxy_set_header X-Forwarded-Proto $scheme;
           proxy_cache_bypass $http_upgrade;
       }
   }
   ```

---

## Environment Configuration

### Required Environment Variables

```env
# Google AI API Key (Required)
GOOGLE_GENERATIVE_AI_API_KEY=your_google_ai_api_key

# Stripe API Keys (Required)  
STRIPE_SECRET_KEY=sk_live_your_production_stripe_secret_key
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_live_your_production_stripe_publishable_key

# Application URL (Recommended)
NEXT_PUBLIC_APP_URL=https://your-production-domain.com
```

### Optional Environment Variables

```env
# Node Environment
NODE_ENV=production

# Custom Port (for manual deployments)
PORT=3000

# Logging Level
LOG_LEVEL=info

# Feature Flags
ENABLE_DEBUG_LOGGING=false
ENABLE_ANALYTICS=true
```

### Environment Variable Security

1. **Never commit secrets to version control**
   ```bash
   # Add to .gitignore
   .env.local
   .env.production.local
   ```

2. **Use platform-specific secret management**
   - Vercel: Environment Variables dashboard
   - Railway: Variables tab
   - AWS: Parameter Store or Secrets Manager
   - Docker: Environment files with restricted permissions

3. **Rotate keys regularly**
   - Set reminders to rotate API keys quarterly
   - Monitor key usage in respective dashboards
   - Have backup keys ready for seamless rotation

## Performance Optimization

### Build Optimization

1. **Next.js Configuration**
   Create `next.config.mjs`:
   ```javascript
   /** @type {import('next').NextConfig} */
   const nextConfig = {
     // Enable compression
     compress: true,
     
     // Optimize images
     images: {
       domains: ['your-domain.com'],
       formats: ['image/webp', 'image/avif'],
     },
     
     // Bundle analysis (development only)
     ...(process.env.ANALYZE === 'true' && {
       bundleAnalyzer: {
         enabled: true,
       },
     }),
     
     // Security headers
     async headers() {
       return [
         {
           source: '/(.*)',
           headers: [
             {
               key: 'X-Frame-Options',
               value: 'DENY',
             },
             {
               key: 'X-Content-Type-Options',
               value: 'nosniff',
             },
             {
               key: 'Referrer-Policy',
               value: 'strict-origin-when-cross-origin',
             },
           ],
         },
       ]
     },
   }
   
   export default nextConfig
   ```

2. **Bundle Analysis**
   ```bash
   # Analyze bundle size
   npm install --save-dev @next/bundle-analyzer
   ANALYZE=true npm run build
   ```

### CDN and Caching

1. **Static Asset Caching**
   ```javascript
   // next.config.mjs
   const nextConfig = {
     async headers() {
       return [
         {
           source: '/static/(.*)',
           headers: [
             {
               key: 'Cache-Control',
               value: 'public, max-age=31536000, immutable',
             },
           ],
         },
       ]
     },
   }
   ```

2. **API Response Caching**
   ```typescript
   // API route caching
   export async function GET() {
     const response = NextResponse.json(data)
     response.headers.set('Cache-Control', 'public, max-age=60, s-maxage=300')
     return response
   }
   ```

### Database Optimization (Future)

When adding a database:

1. **Connection Pooling**
   ```typescript
   // Use connection pooling for database connections
   const pool = new Pool({
     connectionString: process.env.DATABASE_URL,
     max: 20,
     idleTimeoutMillis: 30000,
   })
   ```

2. **Query Optimization**
   ```typescript
   // Use prepared statements and indexes
   const result = await pool.query(
     'SELECT * FROM documents WHERE user_id = $1 AND type = $2',
     [userId, documentType]
   )
   ```

## Security Configuration

### HTTPS Setup

1. **Let's Encrypt (Manual servers)**
   ```bash
   # Install Certbot
   sudo apt install certbot python3-certbot-nginx
   
   # Generate certificate
   sudo certbot --nginx -d your-domain.com
   
   # Auto-renewal
   sudo crontab -e
   # Add: 0 12 * * * /usr/bin/certbot renew --quiet
   ```

2. **Platform HTTPS**
   - Most platforms (Vercel, Netlify, Railway) provide automatic HTTPS
   - Custom domains require DNS configuration

### Security Headers

Implement security headers in production:

```javascript
// next.config.mjs
const securityHeaders = [
  {
    key: 'X-DNS-Prefetch-Control',
    value: 'on'
  },
  {
    key: 'Strict-Transport-Security',
    value: 'max-age=63072000; includeSubDomains; preload'
  },
  {
    key: 'X-XSS-Protection',
    value: '1; mode=block'
  },
  {
    key: 'X-Frame-Options',
    value: 'SAMEORIGIN'
  },
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=()'
  },
  {
    key: 'X-Content-Type-Options',
    value: 'nosniff'
  },
  {
    key: 'Referrer-Policy',
    value: 'origin-when-cross-origin'
  }
]

const nextConfig = {
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: securityHeaders,
      }
    ]
  }
}
```

## Monitoring and Logging

### Application Monitoring

1. **Vercel Analytics**
   ```bash
   npm install @vercel/analytics
   ```
   
   ```typescript
   // app/layout.tsx
   import { Analytics } from '@vercel/analytics/react'
   
   export default function RootLayout({ children }) {
     return (
       <html>
         <body>
           {children}
           <Analytics />
         </body>
       </html>
     )
   }
   ```

2. **Error Tracking (Sentry)**
   ```bash
   npm install @sentry/nextjs
   ```
   
   ```javascript
   // sentry.client.config.js
   import * as Sentry from '@sentry/nextjs'
   
   Sentry.init({
     dsn: process.env.SENTRY_DSN,
     environment: process.env.NODE_ENV,
   })
   ```

### Health Checks

Create health check endpoint:

```typescript
// app/api/health/route.ts
export async function GET() {
  const health = {
    status: 'healthy',
    timestamp: new Date().toISOString(),
    services: {
      database: 'healthy', // Add when database is implemented
      googleAI: process.env.GOOGLE_GENERATIVE_AI_API_KEY ? 'configured' : 'missing',
      stripe: process.env.STRIPE_SECRET_KEY ? 'configured' : 'missing'
    }
  }
  
  return Response.json(health)
}
```

### Logging Strategy

```typescript
// lib/logger.ts
export const logger = {
  info: (message: string, data?: any) => {
    console.log(`[INFO] ${message}`, data || '')
  },
  error: (message: string, error?: any) => {
    console.error(`[ERROR] ${message}`, error || '')
  },
  warn: (message: string, data?: any) => {
    console.warn(`[WARN] ${message}`, data || '')
  }
}
```

## Backup and Disaster Recovery

### Code Repository Backup
- Ensure code is backed up to GitHub
- Regular repository mirroring to additional services
- Tag important releases

### Environment Configuration Backup
- Document all environment variables
- Store encrypted backups of configuration
- Maintain runbooks for disaster recovery

### Data Backup (Future)
When persistent storage is added:
- Automated daily database backups
- Point-in-time recovery capabilities
- Cross-region backup storage

## Maintenance

### Regular Maintenance Tasks

1. **Dependency Updates**
   ```bash
   # Check outdated packages
   npm outdated
   
   # Update packages
   npm update
   
   # Audit for vulnerabilities
   npm audit fix
   ```

2. **Security Updates**
   - Monitor security advisories
   - Update dependencies regularly
   - Rotate API keys quarterly

3. **Performance Monitoring**
   - Monitor application performance metrics
   - Check error rates and response times
   - Review and optimize slow queries/endpoints

### Deployment Rollback

1. **Vercel Rollback**
   ```bash
   # List deployments
   vercel list
   
   # Promote previous deployment
   vercel promote [deployment-url]
   ```

2. **Manual Rollback**
   ```bash
   # Git rollback
   git revert <commit-hash>
   git push origin main
   ```

### Monitoring Checklist

- [ ] Application response time < 2 seconds
- [ ] Error rate < 1%
- [ ] API endpoints returning correct status codes  
- [ ] SSL certificate validity
- [ ] Environment variable configuration
- [ ] Third-party service availability (Google AI, Stripe)
- [ ] Disk space and memory usage (manual deployments)

## Troubleshooting

### Common Deployment Issues

**Build Failures:**
```bash
# Check Node.js version
node --version  # Should be 18+

# Clear cache and reinstall
rm -rf node_modules package-lock.json
npm install
npm run build
```

**Environment Variable Issues:**
- Verify all required variables are set
- Check for typos in variable names
- Ensure production API keys are used
- Restart application after changes

**API Connection Issues:**
- Verify API keys are valid and have proper permissions
- Check network connectivity to external services
- Review rate limits and quotas

**Performance Issues:**
- Monitor memory usage and optimize if needed
- Check for memory leaks in long-running processes
- Review database query performance (when applicable)

This deployment guide should help you successfully deploy Pro Boost to your preferred platform. For platform-specific issues, consult the respective platform documentation or support channels.