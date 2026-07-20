# ArchSketch AI 📐

ArchSketch AI is a fullstack web application that automatically translates hand-drawn floor plan sketches into interactive digital vector blueprints using the Gemini 3.5 API and Fabric.js.

## 🚀 Tech Stack

- **Frontend**: React, TypeScript, Vite, Fabric.js (for vector rendering and layout interactivity)
- **Backend**: Node.js, Fastify, TypeScript, Prisma ORM
- **Database**: PostgreSQL
- **Package Manager**: `pnpm` (configured with workspace monorepo)
- **AI Engine**: Google Gemini 3.5 Flash Model

---

## 🛠️ Installation & Setup

### Prerequisites
Make sure you have Node.js (v20+) and `pnpm` installed:
```bash
npm install -g pnpm
```

### 1. Install Dependencies
Run `pnpm install` from the root workspace directory. This will resolve and install packages for both the `frontend` and `backend` folders:
```bash
pnpm install
```

### 2. Environment Variables
Create a `.env` file inside the `backend` folder:
`backend/.env`
```env
DATABASE_URL="postgresql://username:password@localhost:5432/databasename?schema=public"
PORT=3001
GEMINI_API_KEY="your-gemini-api-key-here"
```
*Get your Gemini API Key from [Google AI Studio](https://aistudio.google.com/).*

### 3. Generate Database Client
Generate the Prisma client client bindings for PostgreSQL:
```bash
pnpm --filter backend prisma:generate
```

---

## 💻 Running the Application

You can start both servers simultaneously or separately from the root directory:

### Start Backend Dev Server (Fastify)
```bash
pnpm run dev:backend
```
*Runs on [http://localhost:3001](http://localhost:3001)*

### Start Frontend Dev Server (Vite + React)
```bash
pnpm run dev:frontend
```
*Runs on [http://localhost:5173](http://localhost:5173)*

---

## 📐 How it Works

1. **Upload**: The user uploads a hand-drawn floor plan image in the React frontend.
2. **Backend Processing**: Fastify parses the image, converts it into a Base64 string, and forwards it to Gemini 3.5 Flash.
3. **Structured AI Analysis**: A strict OpenAPI JSON schema is passed to the Gemini API (`responseSchema`), instructing the AI to output exactly coordinates scaled from `0` to `1000` for all identified `wall`, `door`, and `window` objects.
4. **Interactive Render**: The backend forwards this JSON to the frontend. Fabric.js translates the normalized coordinates onto the local canvas size, rendering interactive vector structures that you can resize, move, or rotate.
