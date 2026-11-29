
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

    // Generate an image using the selected Classic Stickman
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
            { error: "Cloudflare AI credentials are not configured." },
            { status: 500 }
          );
        }

        const characterDesign = `
          Use this exact main character design:
          one simple 2D stickman, one white circular head,
          thin black outline around the head, two small black
          circular eyes, a simple curved black smile,
          thin black stick body, thin black arms and legs,
          no hair, no clothes, no accessories.
          Keep the same head, face, body proportions and
          line thickness in every image.
          Do not redesign the character.
          Do not add other main characters.
          Detailed clean 2D cartoon illustration.
        `;

        const response = await fetch(
          `https://api.cloudflare.com/client/v4/accounts/${env.CLOUDFLARE_ACCOUNT_ID}/ai/run/@cf/black-forest-labs/flux-1-schnell`,
          {
            method: "POST",
            headers: {
              "Authorization": `Bearer ${env.CLOUDFLARE_API_TOKEN}`,
              "Content-Type": "application/json"
            },
            body: JSON.stringify({
              prompt: `${characterDesign} Scene description: ${prompt}`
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

        const data = await response.json();
        const imageBase64 = data.result?.image;

        if (!imageBase64) {
          return Response.json(
            { error: "The AI did not return an image." },
            { status: 502 }
          );
        }

        const binary = atob(imageBase64);
        const imageBytes = new Uint8Array(binary.length);

        for (let i = 0; i < binary.length; i++) {
          imageBytes[i] = binary.charCodeAt(i);
        }

        return new Response(imageBytes, {
          headers: {
            "Content-Type": "image/png",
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

