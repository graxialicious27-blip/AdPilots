# Deploying AdPilot to Netlify

This guide provides step-by-step instructions for deploying the AdPilot application to Netlify, a modern platform for automating web projects.

## Prerequisites

1. A GitHub, GitLab, or Bitbucket account with your AdPilot repository
2. A Netlify account (sign up at [netlify.com](https://netlify.com))
3. Node.js and npm installed locally for testing

## Project Structure for Netlify

The AdPilot application has been configured for Netlify deployment with the following key files:

- `netlify.toml` - Configuration file for build settings and redirects
- `netlify/functions/api.js` - Serverless function to handle API requests

## Deployment Steps

### 1. Prepare Your Repository

Ensure your repository includes the following files:

- `netlify.toml` - Contains build settings and redirect rules
- `netlify/functions/api.js` - Serverless function for API endpoints

### 2. Connect to Netlify

1. Log in to your Netlify account
2. Click "New site from Git"
3. Select your Git provider (GitHub, GitLab, or Bitbucket)
4. Authorize Netlify to access your repositories
5. Select your AdPilot repository

### 3. Configure Build Settings

Netlify will automatically detect the build settings from your `netlify.toml` file, but you can review and adjust them:

- **Build command**: `npm run build`
- **Publish directory**: `dist/public`

### 4. Configure Environment Variables

Add the following environment variables in the Netlify UI (Site settings > Build & deploy > Environment):

- `NODE_ENV`: Set to `production`
- `DATABASE_URL`: Your database connection string
- `JWT_SECRET`: Secret for JWT authentication
- `OPTIMIZATION_SCHEDULER_ENABLED`: Set to `true` to enable the optimization scheduler

### 5. Deploy Your Site

1. Click "Deploy site"
2. Netlify will build and deploy your application
3. Once complete, you'll receive a unique Netlify URL (e.g., `your-site-name.netlify.app`)

## Understanding the Netlify Deployment

### Frontend Deployment

Netlify automatically builds and deploys your React frontend. The build process:

1. Runs `npm run build` to create optimized static files
2. Places these files in the `dist/public` directory
3. Serves these files from Netlify's global CDN

### Backend Deployment (Serverless Functions)

Since Netlify doesn't support running a traditional Express server, we've adapted the backend to use Netlify Functions:

1. The `netlify/functions/api.js` file contains a serverless version of the Express API
2. API requests are routed to this function via the `netlify.toml` configuration
3. The function handles API requests and communicates with your database

### Routing Configuration

The `netlify.toml` file includes redirect rules to ensure:

- API requests (`/api/*`) are routed to the serverless function
- All other requests are handled by the SPA (Single Page Application)

## Continuous Deployment

Netlify automatically rebuilds and deploys your site when you push changes to your repository. To take advantage of this:

1. Make changes to your code locally
2. Commit and push to your Git repository
3. Netlify automatically detects the changes and rebuilds your site

## Custom Domain Setup

To use a custom domain with your Netlify deployment:

1. Go to Site settings > Domain management
2. Click "Add custom domain"
3. Follow the instructions to configure DNS settings

## Troubleshooting

### Build Failures

If your build fails, check:

1. The Netlify build logs for specific errors
2. Your `package.json` for correct build scripts
3. The `netlify.toml` configuration for correct paths

### API Connection Issues

If the frontend can't connect to the API:

1. Check that the serverless function is deployed correctly
2. Verify environment variables are set correctly
3. Check browser console for CORS or other connection errors

## Limitations and Considerations

1. **Serverless Architecture**: Netlify Functions have cold start times and execution limits
2. **Database Connections**: Ensure your database allows connections from Netlify's IP ranges
3. **Environment Variables**: Sensitive information should be stored as environment variables, not in code

## Conclusion

By following this guide, you've deployed the AdPilot application to Netlify, taking advantage of its continuous deployment, CDN, and serverless functions. Your application is now accessible worldwide with minimal latency.