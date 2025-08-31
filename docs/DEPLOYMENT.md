# Deployment Guide

Pro Boost is a standard Next.js application that can be deployed on any platform supporting Node.js.

## Vercel (Recommended)

1. **Connect Repository to Vercel**
   - Visit [vercel.com](https://vercel.com) and connect your GitHub repository
   - Select the `pro-boost` directory as the root directory
   - Automatic deployments will trigger on pushes to main branch

2. **Environment Variables**
   Add these in your Vercel dashboard:
   ```env
   GOOGLE_GENERATIVE_AI_API_KEY=your_google_ai_api_key
   STRIPE_SECRET_KEY=sk_live_your_stripe_secret_key
   NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_live_your_stripe_publishable_key
   ```

3. **Production Considerations**
   - Use production Stripe keys (not test keys)
   - Ensure Google AI API key has sufficient quota
   - The app automatically handles PDF generation and file downloads

## Alternative Platforms

Pro Boost can also be deployed to:
- **Netlify**: Connect repo, set build directory to `pro-boost`, add environment variables
- **Railway**: Import GitHub repo, set root directory to `pro-boost`
- **DigitalOcean App Platform**: Use their GitHub integration
- **AWS/Google Cloud/Azure**: Standard Node.js deployment

## Required Environment Variables

```env
GOOGLE_GENERATIVE_AI_API_KEY=your_google_ai_api_key
STRIPE_SECRET_KEY=your_stripe_secret_key
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=your_stripe_publishable_key
```

## Build Settings

For most platforms, use these build settings:
- **Build Command**: `npm run build`
- **Start Command**: `npm start`
- **Node Version**: 18+
- **Root Directory**: `pro-boost`