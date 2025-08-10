# Deploying AdPilot to Render.com

This guide will walk you through the process of deploying the AdPilot application to Render.com, a cloud platform that makes it easy to deploy and scale applications.

## Prerequisites

Before you begin, make sure you have:

1. A [Render.com](https://render.com) account (you can sign up using your GitHub account)
2. Your AdPilot codebase pushed to a GitHub repository
3. Ensured your application uses environment variables for configuration

## Step 1: Prepare Your Application for Deployment

### Port Configuration

Your server is already configured to use the PORT environment variable provided by Render:

```typescript
// In server/index.ts
const port = parseInt(process.env.PORT || '5000', 10);
server.listen({
  port,
  host: "0.0.0.0",
  reusePort: true,
}, () => {
  log(`serving on port ${port}`);
});
```

This configuration ensures your application will work correctly on Render's platform.

### Package.json Scripts and Procfile

Your package.json already has the correct build and start scripts:

```json
"scripts": {
  "dev": "NODE_ENV=development tsx server/index.ts",
  "build": "vite build && esbuild server/index.ts --platform=node --packages=external --bundle --format=esm --outdir=dist",
  "start": "NODE_ENV=production node dist/index.js"
}
```

A Procfile has been created to tell Render how to run your application:

```
web: npm start
```

This ensures Render will use the correct command to start your application.

## Step 2: Deploy to Render

You have two options for deploying to Render: manual deployment or using the Blueprint file.

### Option 1: Manual Deployment

1. **Log in to your Render account** and navigate to the dashboard

2. **Create a new Web Service**:
   - Click on the "New +" button in the top right
   - Select "Web Service"

3. **Connect your GitHub repository**:
   - Click "Connect account" under GitHub
   - Authorize Render to access your repositories
   - Select the repository containing your AdPilot application

4. **Configure your Web Service**:
   - **Name**: Choose a name for your service (e.g., "adpilot")
   - **Environment**: Select "Node"
   - **Region**: Choose the region closest to your users
   - **Branch**: Select the branch you want to deploy (usually "main" or "master")
   - **Build Command**: `npm run build`
   - **Start Command**: `npm start`

5. **Configure Environment Variables**:
   - Click on the "Advanced" button
   - Add any environment variables your application needs
   - For AdPilot, you'll need to configure the following variables (see `.env.example` file):
     - `DATABASE_URL`: Your database connection string
     - `PORT`: Set by Render automatically
     - `NODE_ENV`: Set to `production`
     - API keys for ad platforms (Google, Facebook, Twitter)
     - `JWT_SECRET`: Secret key for JWT authentication
     - Optimization scheduler settings
   - You can either add these variables individually or upload your `.env` file

6. **Select a Plan**:
   - Choose the free plan for testing or a paid plan for production use

7. **Create Web Service**:
   - Click the "Create Web Service" button

### Option 2: Blueprint Deployment (Infrastructure as Code)

A `render.yaml` Blueprint file has been created to automate the deployment process:

1. **Log in to your Render account** and navigate to the dashboard

2. **Create a new Blueprint**:
   - Click on the "New +" button in the top right
   - Select "Blueprint"

3. **Connect your GitHub repository**:
   - Select the repository containing your AdPilot application
   - Render will automatically detect the `render.yaml` file

4. **Review the Blueprint**:
   - Render will show you the resources that will be created:
     - A web service for the AdPilot application
     - A PostgreSQL database

5. **Apply the Blueprint**:
   - Click "Apply" to create all the resources
   - Render will automatically set up the web service and database with the correct configuration

The Blueprint approach is recommended as it ensures consistent deployments and automatically sets up the database with the correct connection string.

## Step 3: Monitor Deployment

Render will now build and deploy your application. You can monitor the progress in the Render dashboard.

- The build logs will show you any errors that occur during the build process
- Once the build is complete, Render will start your application

## Step 4: Access Your Deployed Application

Once the deployment is complete, your application will be available at:

`https://your-service-name.onrender.com`

Where "your-service-name" is the name you chose when creating the web service.

## Troubleshooting

### Application Not Starting

If your application fails to start, check the logs in the Render dashboard for error messages. Common issues include:

- Missing environment variables
- Build errors
- Incorrect start command

### Long Initial Load Time

The free tier of Render may have a cold start delay. The first request after inactivity might take longer to respond.

## Additional Configuration

### Continuous Integration with GitHub Actions

A GitHub Actions workflow has been set up in `.github/workflows/ci.yml` to run tests before deployment:

1. The workflow runs on pushes and pull requests to the main/master branch
2. It sets up Node.js, installs dependencies, and runs linting, build, and tests
3. This ensures that only working code gets deployed to Render

### Custom Domains

To use a custom domain with your Render deployment:

1. Go to your web service in the Render dashboard
2. Click on "Settings"
3. Scroll down to "Custom Domain"
4. Follow the instructions to add and verify your domain

### Automatic Deployments

Render automatically deploys your application when you push changes to your connected GitHub repository. You can disable this in the service settings if needed.

With the GitHub Actions workflow in place, the deployment process becomes:

1. Push changes to GitHub
2. GitHub Actions runs tests
3. If tests pass, Render automatically deploys the changes

## Conclusion

Your AdPilot application is now ready for deployment on Render.com! This guide has covered:

1. **Preparing your application** with proper port configuration and environment variables
2. **Deployment options** including manual deployment and Infrastructure as Code with Blueprints
3. **Continuous integration** with GitHub Actions to ensure code quality
4. **Additional configuration** for custom domains and automatic deployments

Render.com provides a robust platform for hosting your AdPilot application with features like:

- Automatic SSL certificates
- Continuous deployment from GitHub
- Managed PostgreSQL databases
- Horizontal scaling options
- DDoS protection
- Global CDN

With this setup, you can focus on developing and improving AdPilot while Render handles the infrastructure concerns.

For more information, refer to the [Render documentation](https://render.com/docs).

---

**Note**: The free tier of Render has some limitations, including:

- Limited compute resources
- Potential cold starts after periods of inactivity
- Limited database storage

For production use, consider upgrading to a paid plan for better performance and reliability.