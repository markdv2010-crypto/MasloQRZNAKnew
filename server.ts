import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = 3000;

  // API Proxy for Chestny Znak
  app.get("/api/proxy/gtin/:gtin", async (req, res) => {
    const { gtin } = req.params;
    try {
      const targetUrl = `https://mobile.national-catalog.ru/api/v4/product/info/${gtin}`;
      
      // Mimic a real mobile app request to avoid 403
      const response = await fetch(targetUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 ChestnyZnak/4.44.0',
          'Accept': 'application/json',
          'Accept-Language': 'ru-RU,ru;q=0.9',
          'Connection': 'keep-alive'
        },
        signal: AbortSignal.timeout(5000) // 5 second timeout
      });

      if (response.ok) {
        const data = await response.json();
        res.json(data);
      } else {
        res.status(response.status).json({ error: `Chestny Znak API returned ${response.status}` });
      }
    } catch (error: any) {
      // Handle DNS errors (ENOTFOUND) or timeouts
      if (error.code === 'ENOTFOUND' || error.name === 'TimeoutError' || error.message.includes('fetch failed')) {
        console.warn(`CZ API unreachable for GTIN ${gtin}: ${error.message}`);
        res.status(503).json({ error: "Chestny Znak API is currently unreachable" });
      } else {
        console.error(`Proxy error for GTIN ${gtin}:`, error);
        res.status(500).json({ error: "Internal server error during proxy request" });
      }
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
