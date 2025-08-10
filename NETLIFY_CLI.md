# Using Netlify CLI with AdPilot

This guide explains how to use the Netlify CLI for local development and testing of the AdPilot application before deployment.

## Prerequisites

1. Node.js and npm installed
2. AdPilot repository cloned locally

## Installing Netlify CLI

Install the Netlify CLI globally:

```bash
npm install -g netlify-cli
```

## Local Development

### 1. Install Dependencies

First, install the project dependencies:

```bash
npm install
```

### 2. Prepare Netlify Functions

Generate the template for Netlify Functions:

```bash
npm run prepare-netlify
```

This script analyzes your Express routes and creates a template for adapting them to Netlify Functions.

### 3. Start the Development Server

Start the Netlify development server:

```bash
netlify dev
```

This command will:

- Start your Express server on port 5000 (as specified in netlify.toml)
- Start a Netlify dev server on port 8888
- Set up the proxy for API requests

### 4. Access the Application

Open your browser and navigate to:

```
http://localhost:8888
```

## Testing Netlify Functions

To test the serverless functions:

1. Make sure your functions are in the `netlify/functions` directory
2. Access them via `/.netlify/functions/[function-name]`

For example, to test the API function:

```
http://localhost:8888/.netlify/functions/api
```

## Building for Production

To build the application for production:

```bash
npm run build
```

This will create the static files in the `dist/public` directory.

## Testing the Production Build Locally

To test the production build locally:

```bash
netlify build
netlify dev --prod
```

This simulates the production environment on Netlify.

## Deploying to Netlify

To deploy directly from the CLI:

1. Login to Netlify:

```bash
netlify login
```

2. Initialize your site (first time only):

```bash
netlify init
```

3. Deploy your site:

```bash
netlify deploy
```

For a production deployment:

```bash
netlify deploy --prod
```

## Troubleshooting

### Function Invocation Failed

If you see "Function invocation failed" errors:

1. Check the function logs with `netlify functions:log`
2. Verify that all dependencies are installed
3. Check for syntax errors in your function code

### API Connection Issues

If the frontend can't connect to the API:

1. Check that the proxy configuration in `netlify.toml` is correct
2. Verify that your Express server is running on the expected port
3. Check browser console for CORS or other connection errors

## Additional Resources

- [Netlify CLI Documentation](https://docs.netlify.com/cli/get-started/)
- [Netlify Functions Documentation](https://docs.netlify.com/functions/overview/)
- [Netlify Dev Documentation](https://docs.netlify.com/cli/get-started/#run-a-local-development-environment)