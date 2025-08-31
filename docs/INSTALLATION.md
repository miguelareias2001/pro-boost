# Installation Guide

This guide will help you set up Pro Boost on your local development environment.

## System Requirements

- **Node.js**: Version 18.17 or later
- **Package Manager**: npm (comes with Node.js) or pnpm
- **Operating System**: Windows, macOS, or Linux
- **Browser**: Modern web browser (Chrome, Firefox, Safari, Edge)

## Quick Installation

### 1. Clone the Repository

```bash
git clone https://github.com/miguelareias2001/personal-branding-package.git
cd personal-branding-package/pro-boost
```

### 2. Install Dependencies

Using npm:
```bash
npm install
```

Using pnpm (recommended for faster installs):
```bash
pnpm install
```

### 3. Environment Setup

Create a `.env.local` file in the `pro-boost` directory with the following variables:

```env
# Google AI API Key (Required)
GOOGLE_GENERATIVE_AI_API_KEY=your_google_ai_api_key_here

# Stripe API Keys (Required)
STRIPE_SECRET_KEY=sk_test_your_stripe_secret_key
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_your_stripe_publishable_key

# Optional Environment Variables
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

### 4. Start Development Server

```bash
npm run dev
```

The application will be available at [http://localhost:3000](http://localhost:3000).

## Detailed Setup Instructions

### Google AI API Key Setup

1. **Visit Google AI Studio**
   - Go to [https://makersuite.google.com/app/apikey](https://makersuite.google.com/app/apikey)
   - Sign in with your Google account

2. **Create API Key**
   - Click "Create API Key"
   - Select an existing project or create a new one
   - Copy the generated API key

3. **Enable Billing** (if required)
   - Google AI may require billing to be enabled for API usage
   - Follow the prompts to set up billing

4. **Add to Environment**
   - Paste the API key in your `.env.local` file
   - Ensure there are no extra spaces or quotes

### Stripe API Setup

1. **Create Stripe Account**
   - Go to [https://stripe.com](https://stripe.com)
   - Sign up for a new account or log in

2. **Get API Keys**
   - Navigate to the Stripe Dashboard
   - Go to "Developers" → "API keys"
   - Copy both the "Publishable key" and "Secret key"
   - Use test keys for development (they start with `pk_test_` and `sk_test_`)

3. **Configure Keys**
   - Add both keys to your `.env.local` file
   - The publishable key is safe to expose to the client
   - Keep the secret key secure and never commit it to version control

### Verify Installation

1. **Check Dependencies**
   ```bash
   npm list
   ```

2. **Run Build Test**
   ```bash
   npm run build
   ```

3. **Run Linting**
   ```bash
   npm run lint
   ```

4. **Test Application**
   - Open [http://localhost:3000](http://localhost:3000)
   - Navigate through the application flow
   - Test document type selection
   - Verify style selection works
   - Check form functionality

## Troubleshooting Installation

### Common Issues

**Node.js Version Error**
```
Error: This package requires Node.js version 18.17 or later
```
*Solution*: Update Node.js to the latest LTS version from [nodejs.org](https://nodejs.org)

**Package Installation Fails**
```
npm ERR! peer dep missing
```
*Solution*: Try deleting `node_modules` and `package-lock.json`, then run `npm install` again

**Environment Variables Not Loading**
```
Error: Google API key not configured
```
*Solution*: 
- Ensure `.env.local` is in the correct directory (`pro-boost/`)
- Check that variable names match exactly
- Restart the development server after changes

**Port Already in Use**
```
Error: Port 3000 is already in use
```
*Solution*: 
- Stop other applications using port 3000
- Or specify a different port: `npm run dev -- -p 3001`

**Build Errors**
```
Type error: Cannot find module
```
*Solution*:
- Ensure all dependencies are installed
- Try: `rm -rf .next && npm run build`
- Check TypeScript configuration

### Getting Help

If you encounter issues not covered here:

1. **Check the logs** - Look at both browser console and terminal output
2. **Verify requirements** - Ensure all prerequisites are met
3. **Clean installation** - Delete `node_modules` and reinstall
4. **Check environment** - Verify all environment variables are set correctly
5. **Create an issue** - Report bugs on the GitHub repository

## Next Steps

After successful installation:

1. Read the [User Guide](USER_GUIDE.md) to understand how to use the application
2. Review the [API Documentation](API.md) if you plan to extend functionality  
3. Check the [Development Guide](DEVELOPMENT.md) for contribution guidelines
4. Explore the [Architecture Overview](ARCHITECTURE.md) to understand the codebase

## Production Installation

For production deployment, see the [Deployment Guide](DEPLOYMENT.md) for platform-specific instructions and configuration requirements.