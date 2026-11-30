// StickScene - Cloudflare Worker

async function generateStoryWithAI(story, sceneCount, durationSeconds, env) {
  const model = "@cf/zai-org/glm-4.7-flash";

  const systemPrompt = `
You are the story planner for StickScene, a 2D stickman video creator.

Return ONLY valid JSON. Do not include markdown or explanations.

Create exactly ${sceneCount} connected scenes from the user's story.

Every scene must have:
- sceneNumber: number
- durationSeconds: exactly ${durationSeconds}
- narration: voiceover text suitable for the scene duration
- characterAction: what the stickman physically does
- background: detailed setting description
- imagePrompt: detailed image-generation prompt
- animationPrompt: instructions for actual character movement

CHARACTER CONSISTENCY:
The main character is always the same simple 2D stickman:
white circular head, thin black outline, two small black eyes,
curved smile, thin black body, arms and legs.
No hair, clothes, or accessories.
Keep the character design and proportions consistent.

STORY RULES:
- Scenes must follow a clear beginning, middle, and ending.
- Make each scene visually interesting.
- Make the narration fit the selected duration.
- For 5 seconds, use approximately 8-15 spoken words.
- For 10 seconds, use approximately 18-30 spoken words.
- Describe visible actions, not just emotions.
- Do not put captions, subtitles, or words inside image prompts.
- Keep each scene connected to the previous scene.

Use this exact JSON structure:
{
  "title": "Story title",
  "scenes": [
    {
      "sceneNumber": 1,
      "durationSeconds": ${durationSeconds},
      "narration": "Voiceover for this scene.",
      "characterAction": "What the stickman does.",
      "background": "Description of the setting.",
      "imagePrompt": "Detailed image prompt.",
      "animationPrompt": "How the character moves."
    }
  ]
}
`;

  const response = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${env.CLOUDFLARE_ACCOUNT_ID}/ai/run/${model}`,
    {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${env.CLOUDFLARE_API_TOKEN}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        messages: [
          { role: "system", content: systemPrompt },
          {
            role: "user",
            content: `Create a ${sceneCount}-scene stickman story from this idea:\n\n${story}`
          }
        ],
        max_tokens: 7000
      })
    }
  );

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Cloudflare AI error: ${errorText}`);
  }

  const data = await response.json();

  const output =
    data.result?.response ??
    data.result?.choices?.[0]?.message?.content ??
    data.response;

  if (typeof output !== "string" || !output.trim()) {
    throw new Error("The story model returned an empty response.");
  }

  // Remove optional Markdown code fences.
  let cleaned = output.trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");

  // Extract the JSON object if the model added extra text.
  const firstBrace = cleaned.indexOf("{");
  const lastBrace = cleaned.lastIndexOf("}");

  if (firstBrace === -1 || lastBrace === -1) {
    throw new Error("The AI did not return valid story JSON.");
  }

  cleaned = cleaned.slice(firstBrace, lastBrace + 1);

  let parsed;

  try {
    parsed = JSON.parse(cleaned);
  } catch {
    throw new Error("The AI returned invalid JSON. Please try again.");
  }

  if (!Array.isArray(parsed.scenes) || parsed.scenes.length !== sceneCount) {
    throw new Error("The AI did not create the correct number of scenes. Please try again.");
  }

  const scenes = parsed.scenes.map((scene, index) => ({
    sceneNumber: index + 1,
    durationSeconds,
    narration: String(scene.narration || ""),
    characterAction: String(scene.characterAction || ""),
    background: String(scene.background || ""),
    imagePrompt: String(scene.imagePrompt || ""),
    animationPrompt: String(scene.animationPrompt || "")
  }));

  return {
    title: String(parsed.title || "My StickScene Story"),
    durationPerScene: durationSeconds,
    totalDurationSeconds: sceneCount * durationSeconds,
    scenes
  };
}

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

    // Generate a single image using the Classic Stickman
    if (url.pathname === "/api/generate-image" && request.method === "POST") {
      try {
        const body = await request.json();
        const prompt = body.prompt;
        const backgroundOnly = body.backgroundOnly === true;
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

        const backgroundOnly = body.backgroundOnly === true;

const characterDesign = backgroundOnly
  ? `
    Create a detailed 2D cartoon background only.
    Show the environment, scenery, objects, and lighting.
    Do not include any people, stickmen, characters,
    faces, animals, or human figures.
    Leave the main foreground area clear for an animated character.
    No text, captions, or subtitles.
  `
  : `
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

    // Generate a story broken into timed scenes
    if (url.pathname === "/api/generate-story" && request.method === "POST") {
      try {
        const body = await request.json();

        const story = body.story;
        const sceneCount = Number(body.sceneCount);
        const durationSeconds = Number(body.durationSeconds ?? 10);

        if (!story || typeof story !== "string" || !story.trim()) {
          return Response.json(
            { error: "Please enter a story idea." },
            { status: 400 }
          );
        }

        if (story.length > 6000) {
          return Response.json(
            { error: "Please keep your story idea under 6,000 characters." },
            { status: 400 }
          );
        }

        if (![4, 6, 8, 10].includes(sceneCount)) {
          return Response.json(
            { error: "Choose 4, 6, 8, or 10 scenes." },
            { status: 400 }
          );
        }

        if (![5, 10].includes(durationSeconds)) {
          return Response.json(
            { error: "Each scene must be either 5 or 10 seconds." },
            { status: 400 }
          );
        }

        if (!env.CLOUDFLARE_ACCOUNT_ID || !env.CLOUDFLARE_API_TOKEN) {
          return Response.json(
            { error: "Cloudflare AI credentials are not configured." },
            { status: 500 }
          );
        }

        const result = await generateStoryWithAI(
          story.trim(),
          sceneCount,
          durationSeconds,
          env
        );

        return Response.json({
          success: true,
          ...result
        });

      } catch (error) {
        return Response.json(
          {
            error: "Story generation failed.",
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
