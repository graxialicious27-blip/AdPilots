// Development proxy for local testing with Netlify CLI
// This allows the frontend to communicate with your local Express server

exports.handler = async (event, context) => {
  const axios = require('axios');
  
  try {
    // Extract the path from the event
    const path = event.path.replace('/.netlify/functions/proxy-dev', '');
    
    // Forward the request to your local Express server
    const response = await axios({
      method: event.httpMethod,
      url: `http://localhost:5000${path}`,
      headers: event.headers,
      data: event.body ? JSON.parse(event.body) : undefined,
    });
    
    // Return the response from your Express server
    return {
      statusCode: response.status,
      body: JSON.stringify(response.data),
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
      },
    };
  } catch (error) {
    console.error('Proxy error:', error);
    
    // Return the error
    return {
      statusCode: error.response?.status || 500,
      body: JSON.stringify({
        message: error.response?.data?.message || 'Internal Server Error',
      }),
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
      },
    };
  }
};