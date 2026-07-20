import dotenv from 'dotenv';
// Load environment variables first
dotenv.config();

import Fastify from 'fastify';
import cors from '@fastify/cors';
import multipart from '@fastify/multipart';
import { GoogleGenAI } from '@google/genai';

const fastify = Fastify({
  logger: true
});

// Register CORS
await fastify.register(cors, {
  origin: true // Allow all origins for development
});

// Register Multipart for file uploads
await fastify.register(multipart, {
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB
  }
});

// Initialize Gemini Client
const apiKey = process.env.GEMINI_API_KEY;
const ai = new GoogleGenAI({ apiKey: apiKey || 'dummy-key' });

// Health check endpoint
fastify.get('/api/health', async (request, reply) => {
  return { status: 'ok', timestamp: new Date().toISOString(), hasApiKey: !!apiKey };
});

// Upload and analyze drawing endpoint
fastify.post('/api/analyze', async (request, reply) => {
  try {
    if (!apiKey) {
      return reply.status(500).send({
        error: 'GEMINI_API_KEY environment variable is not set.'
      });
    }

    const fileData = await request.file();
    if (!fileData) {
      return reply.status(400).send({ error: 'No image file uploaded.' });
    }

    const buffer = await fileData.toBuffer();
    const base64Image = buffer.toString('base64');
    const mimeType = fileData.mimetype;

    const prompt = `You are an expert architectural AI. I have provided a hand-drawn floor plan. Detect all the prominent items (walls, doors, windows). Output the result in pure JSON format. For every item you find, provide a label (e.g., 'wall', 'door', 'window') and a 2D bounding box giving the exact [y_min, x_min, y_max, x_max] coordinates normalized on a scale of 0 to 1000.`;

    const responseSchema = {
      type: 'OBJECT',
      properties: {
        elements: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            properties: {
              label: {
                type: 'STRING',
                enum: ['wall', 'door', 'window']
              },
              bbox: {
                type: 'ARRAY',
                items: {
                  type: 'INTEGER'
                },
                description: '[y_min, x_min, y_max, x_max] coordinates normalized on a scale of 0 to 1000'
              }
            },
            required: ['label', 'bbox']
          }
        }
      },
      required: ['elements']
    };

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: [
        {
          inlineData: {
            mimeType,
            data: base64Image
          }
        },
        { text: prompt }
      ],
      config: {
        responseMimeType: 'application/json',
        responseSchema: responseSchema
      }
    });

    const responseText = response.text;
    if (!responseText) {
      throw new Error('Empty response received from Gemini API');
    }

    // Clean up potential markdown formatting if Gemini didn't strictly follow responseMimeType
    let cleanedText = responseText.trim();
    if (cleanedText.startsWith('```')) {
      cleanedText = cleanedText.replace(/^```json\s*/, '').replace(/```$/, '').trim();
    }

    const parsedJson = JSON.parse(cleanedText);
    return parsedJson;

  } catch (error: any) {
    fastify.log.error(error);
    return reply.status(500).send({
      error: 'Failed to analyze scratch drawing.',
      details: error.message || error
    });
  }
});

// Run the server!
const start = async () => {
  try {
    const port = process.env.PORT ? parseInt(process.env.PORT, 10) : 3001;
    await fastify.listen({ port, host: '0.0.0.0' });
    console.log(`Server is running on http://localhost:${port}`);
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
};

start();
