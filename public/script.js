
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

    // Generate a single stickman image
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

    // Generate a story and split it into scenes
    if (url.pathname === "/api/generate-story" && request.method === "POST") {
      try {
        const body = await request.json();
        const story = body.story;
        const sceneCount = Number(body.sceneCount);

        if (!story || typeof story !== "string" || !story.trim()) {
          return Response.json(
            { error: "Please enter a story." },
            { status: 400 }
          );
        }

        if (story.length > 6000) {
          return Response.json(
            { error: "Your story is too long. Please keep it under 6,000 characters." },
            { status: 400 }
          );
        }

        if (![4, 6, 8, 10].includes(sceneCount)) {
          return Response.json(
            { error: "Choose 4, 6, 8, or 10 scenes." },
            { status: 400 }
          );
        }

        if (!env.CLOUDFLARE_ACCOUNT_ID || !env.CLOUDFLARE_API_TOKEN) {
          return Response.json(
            { error: "Cloudflare AI credentials are not configured." },
            { status: 500 }
          );
        }

        const instructions = `
You are the story director for StickScene, a 2D stickman animation studio.

Turn the user's story into exactly ${sceneCount} connected scenes for a short narrated video.

The main character must always be the same Classic Stickman:
- One simple white circular head with a thin black outline.
- Two small black eyes and a curved smile.
- Thin black stick body, arms and legs.
- No hair, clothes or accessories.
- Keep the same character design and proportions in every scene.

Create clear, detailed scenes that could later be animated as a 2D cartoon.
The character should perform visible actions, not just stand still.
Use different camera views and backgrounds when appropriate.
Keep the story in the correct order.
Write natural narration that sounds good when spoken aloud.
Do not put captions, labels, subtitles, or written words inside image prompts.

Return ONLY valid JSON in this exact structure:
{
  "title": "Story title",
  "scenes": [
    {
      "sceneNumber": 1,
      "durationSeconds": 8,
      "narration": "Words spoken in this scene.",
      "characterAction": "What the stickman physically does.",
      "background": "Detailed description of the environment.",
      "imagePrompt": "A detailed 2D image prompt including the exact Classic Stickman design, pose, expression, environment, lighting and camera view.",
      "animationPrompt": "Describe how the character and environment should move during this scene."
    }
  ]
}

There must be exactly ${sceneCount} scenes.
Each scene should connect naturally to the next.
Keep the narration concise enough for a short video.
`;

        const response = await fetch(
          `https://api.cloudflare.com/client/v4/accounts/${env.CLOUDFLARE_ACCOUNT_ID}/ai/run/@cf/meta/llama-3.1-8b-instruct`,
          {
            method: "POST",
            headers: {
              "Authorization": `Bearer ${env.CLOUDFLARE_API_TOKEN}`,
              "Content-Type": "application/json"
            },
            body: JSON.stringify({
              messages: [
                {
                  role: "system",
                  content: instructions
                },
                {
                  role: "user",
                  content: story.trim()
                }
              ],
              max_tokens: 3500,
              temperature: 0.7
            })
          }
        );

        if (!response.ok) {
          const errorText = await response.text();
          return Response.json(
            {
              error: "Story generation failed.",
              details: errorText
            },
            { status: 502 }
          );
        }

        const data = await response.json();
        let generatedText = data.result?.response || "";

        generatedText = generatedText
          .replace(/```json/gi, "")
          .replace(/```/g, "")
          .trim();

        const firstBrace = generatedText.indexOf("{");
        const lastBrace = generatedText.lastIndexOf("}");

        if (firstBrace === -1 || lastBrace === -1) {
          return Response.json(
            { error: "The AI returned an invalid story. Please try again." },
            { status: 502 }
          );
        }

        const storyData = JSON.parse(
          generatedText.slice(firstBrace, lastBrace + 1)
        );

        if (
          !storyData.scenes ||
          !Array.isArray(storyData.scenes) ||
          storyData.scenes.length !== sceneCount
        ) {
          return Response.json(
            { error: "The AI did not create the requested number of scenes. Please try again." },
            { status: 502 }
          );
        }

        return Response.json({
          success: true,
          title: storyData.title || "Your StickScene Story",
          scenes: storyData.scenes
        });

      } catch (error) {
        return Response.json(
          {
            error: "Something went wrong while creating your story.",
            details: error.message
          },
          { status: 500 }
        );
      }
    }

    // Serve the app
    return env.ASSETS.fetch(request);
  }
};
