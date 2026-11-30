
// StickScene - Main application script

const tabs = document.querySelectorAll(".tab");
const panels = document.querySelectorAll(".panel");

tabs.forEach(tab => {
  tab.addEventListener("click", () => {
    tabs.forEach(item => item.classList.remove("active"));
    panels.forEach(panel => panel.classList.remove("active"));

    tab.classList.add("active");

    const selectedPanel = document.getElementById(tab.dataset.tab);

    if (selectedPanel) {
      selectedPanel.classList.add("active");
    }
  });
});

function showMessage(container, title, message) {
  container.replaceChildren();

  const heading = document.createElement("h3");
  heading.textContent = title;

  const paragraph = document.createElement("p");
  paragraph.textContent = message;

  container.append(heading, paragraph);
}

// Generate a single image
document.getElementById("generateImage").addEventListener("click", async () => {
  const prompt = document.getElementById("imagePrompt").value.trim();
  const button = document.getElementById("generateImage");
  const result = document.getElementById("imageResult");

  if (!prompt) {
    showMessage(result, "Enter a description", "Write what you want your stickman image to look like.");
    return;
  }

  button.disabled = true;
  button.textContent = "Generating image...";
  showMessage(result, "Creating your image...", "This may take a little while.");

  try {
    const response = await fetch("/api/generate-image", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt })
    });

    if (!response.ok) {
      let errorMessage = "Image generation failed.";
      try {
        const errorData = await response.json();
        errorMessage = errorData.details || errorData.error || errorMessage;
      } catch {}
      throw new Error(errorMessage);
    }

    const imageBlob = await response.blob();
    const imageUrl = URL.createObjectURL(imageBlob);

    result.replaceChildren();

    const heading = document.createElement("h3");
    heading.textContent = "Your StickScene image";

    const image = document.createElement("img");
    image.src = imageUrl;
    image.alt = "Generated 2D stickman image";

    const link = document.createElement("a");
    link.href = imageUrl;
    link.target = "_blank";
    link.rel = "noopener";
    link.className = "download-btn";
    link.textContent = "Open Image to Save";

    const instructions = document.createElement("p");
    instructions.textContent = "On your iPhone, open the image, tap Share, then Save Image.";

    result.append(heading, image, link, instructions);

  } catch (error) {
    showMessage(result, "Something went wrong", error.message);
  } finally {
    button.disabled = false;
    button.textContent = "Generate Image";
  }
});

// Generate story scenes
document.getElementById("generateStory").addEventListener("click", async () => {
  const story = document.getElementById("storyPrompt").value.trim();
  const sceneCount = Number(document.getElementById("sceneCount").value);
  const durationSeconds = Number(document.getElementById("durationSeconds").value);

  const button = document.getElementById("generateStory");
  const result = document.getElementById("storyResult");

  if (!story) {
    showMessage(result, "Enter your story", "Write a story before creating scenes.");
    return;
  }

  button.disabled = true;
  button.textContent = "Creating story...";
  showMessage(result, "Creating your scenes...", "StickScene is planning your story and narration.");

  try {
    const response = await fetch("/api/generate-story", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ story, sceneCount, durationSeconds })
    });

    const data = await response.json();

    if (!response.ok || !data.success) {
      throw new Error(data.details || data.error || "Story generation failed.");
    }

    result.replaceChildren();

    const title = document.createElement("h2");
    title.textContent = data.title || "Your StickScene Story";
    result.appendChild(title);

    const summary = document.createElement("p");
    summary.textContent =
      `${data.scenes.length} scenes • ${durationSeconds} seconds each • ${data.totalDurationSeconds} seconds total`;
    result.appendChild(summary);

    const sceneCards = [];

    data.scenes.forEach(scene => {
      const card = document.createElement("article");
      card.className = "scene-card";

      const heading = document.createElement("h3");
      heading.textContent = `Scene ${scene.sceneNumber} — ${scene.durationSeconds} seconds`;
      card.appendChild(heading);

      const fields = [
        ["Voiceover", scene.narration],
        ["Character action", scene.characterAction],
        ["Background", scene.background],
        ["Image prompt", scene.imagePrompt],
        ["Animation prompt", scene.animationPrompt]
      ];

      fields.forEach(([label, value]) => {
        const section = document.createElement("div");
        section.className = "scene-detail";

        const fieldHeading = document.createElement("strong");
        fieldHeading.textContent = label;

        const paragraph = document.createElement("p");
        paragraph.textContent = value || "Not provided.";

        section.append(fieldHeading, paragraph);
        card.appendChild(section);
      });

      const imageArea = document.createElement("div");
      imageArea.className = "scene-image-area";

      const imageStatus = document.createElement("p");
      imageStatus.textContent = "Scene image not generated yet.";

      imageArea.appendChild(imageStatus);
      card.appendChild(imageArea);

      sceneCards.push({ scene, imageArea, imageStatus });
      result.appendChild(card);
    });

    // Button to generate all scene images
    const generateImagesButton = document.createElement("button");
    generateImagesButton.className = "generate-btn";
    generateImagesButton.textContent = "Generate All Scene Images";

    const progress = document.createElement("p");
    progress.textContent = "Your scene images will appear above.";

    result.append(generateImagesButton, progress);

    generateImagesButton.addEventListener("click", async () => {
      generateImagesButton.disabled = true;

      let completed = 0;
      let failed = 0;

      for (let i = 0; i < sceneCards.length; i++) {
        const item = sceneCards[i];

        item.imageStatus.textContent =
          `Generating image ${i + 1} of ${sceneCards.length}...`;

        progress.textContent =
          `Generating scene ${i + 1} of ${sceneCards.length}. Please keep this page open.`;

        generateImagesButton.textContent =
          `Generating ${i + 1}/${sceneCards.length}...`;

        try {
          const imageResponse = await fetch("/api/generate-image", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              prompt: `${item.scene.imagePrompt}. Character action: ${item.scene.characterAction}. Background: ${item.scene.background}.`
            })
          });

          if (!imageResponse.ok) {
            let errorMessage = "Image generation failed.";
            try {
              const errorData = await imageResponse.json();
              errorMessage = errorData.details || errorData.error || errorMessage;
            } catch {}
            throw new Error(errorMessage);
          }

          const imageBlob = await imageResponse.blob();
          const imageUrl = URL.createObjectURL(imageBlob);

          const image = document.createElement("img");
          image.src = imageUrl;
          image.alt = `StickScene image for scene ${item.scene.sceneNumber}`;

          const saveLink = document.createElement("a");
          saveLink.href = imageUrl;
          saveLink.target = "_blank";
          saveLink.rel = "noopener";
          saveLink.className = "download-btn";
          saveLink.textContent = `Open Scene ${item.scene.sceneNumber} Image to Save`;

          item.imageArea.replaceChildren(image, saveLink);
          completed++;

        } catch (error) {
          item.imageStatus.textContent =
            `Image failed: ${error.message}`;
          failed++;
        }

        progress.textContent =
          `${completed} images created, ${failed} failed. ${i + 1} of ${sceneCards.length} processed.`;
      }

      generateImagesButton.textContent = "Generate All Scene Images";
      generateImagesButton.disabled = false;

      progress.textContent =
        `Finished! ${completed} images created and ${failed} failed.`;
    });

  } catch (error) {
    showMessage(result, "Story generation failed", error.message);
  } finally {
    button.disabled = false;
    button.textContent = "Create Story Scenes";
  }
});
