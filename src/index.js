export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // Health check
    if (url.pathname === "/api/health") {
      return Response.json({
        status: "ok",
        app: "StickScene"
      });
    }

    // Generate a stickman image
    if (url.pathname === "/api/generate-image" && request.method === "POST") {
      try {
        const body = await request.json();
        const prompt = body.prompt;

        if (!prompt || typeof prompt !== "string") {
          return Response.json(
            { error: "Please enter an image description." },
            { status: 400 }
          );
        }

        if (!env.CLOUDFLARE_ACCOUNT_ID || !env.CLOUDFLARE_API_TOKEN) {
          return Response.json(
            { error: "Cloudflare AI credentials are not configured yet." },
            { status: 500 }
          );
        }

        const response = await fetch(
          `https://api.cloudflare.com/client/v4/accounts/${env.CLOUDFLARE_ACCOUNT_ID}/ai/run/@cf/black-forest-labs/flux-1-schnell`,
          {
            method: "POST",
            headers: {
              "Authorization": `Bearer ${env.CLOUDFLARE_API_TOKEN}`,
              "Content-Type": "application/json"
            },
            body: JSON.stringify({
              prompt: `Detailed 2D stickman illustration, clean professional cartoon art, consistent character design, clear outlines, polished colors. ${prompt}`
            })
          }
        );

        if (!response.ok) {
          const errorText = await response.text();
          return Response.json(
            { error: "Image generation failed.", details: errorText },
            { status: 502 }
          );
        }

        const imageData = await response.arrayBuffer();

        return new Response(imageData, {
          headers: {
            "Content-Type": response.headers.get("Content-Type") || "image/png",
            "Cache-Control": "no-store"
          }
        });

      } catch (error) {
        return Response.json(
          { error: "Something went wrong.", details: error.message },
          { status: 500 }
        );
      }
    }

    // Serve the app
    return env.ASSETS.fetch(request);
  }
};
