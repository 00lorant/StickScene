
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
// AI image usage counter (current session)
let aiImageRequests = 0;

const usageCounter = document.createElement("p");
usageCounter.id = "aiUsageCounter";
usageCounter.textContent = "New AI image requests this session: 0";

document.getElementById("generateImage").after(usageCounter);

function updateUsageCounter() {
  aiImageRequests++;
  usageCounter.textContent =
    `New AI image requests this session: ${aiImageRequests}`;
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
  showMessage(result, "Checking saved images...", "Looking for an image already stored on this device.");

  try {
    const cacheKey = "single:" + prompt;
    let imageBlob = await getCachedImage(cacheKey);

    if (imageBlob) {
      button.textContent = "Loading saved image...";
    } else {
      button.textContent = "Generating image...";
      showMessage(result, "Creating your image...", "This may take a little while.");
     
      updateUsageCounter();
      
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

      imageBlob = await response.blob();
      await saveCachedImage(cacheKey, imageBlob);
    }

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

// StickScene image cache (stores images on this device)
function openImageCache() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("StickSceneImageCache", 1);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains("images")) {
        db.createObjectStore("images", { keyPath: "key" });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function getCachedImage(key) {
  try {
    const db = await openImageCache();

    return await new Promise((resolve, reject) => {
      const transaction = db.transaction("images", "readonly");
      const request = transaction.objectStore("images").get(key);

      request.onsuccess = () => {
        resolve(request.result ? request.result.blob : null);
        db.close();
      };

      request.onerror = () => {
        db.close();
        reject(request.error);
      };
    });
  } catch {
    return null;
  }
}

async function saveCachedImage(key, blob) {
  try {
    const db = await openImageCache();

    await new Promise((resolve, reject) => {
      const transaction = db.transaction("images", "readwrite");

      transaction.objectStore("images").put({
        key,
        blob,
        savedAt: Date.now()
      });

      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error);
    });

    db.close();
  } catch (error) {
    console.warn("Image could not be cached:", error);
  }
}
// Delete an image from saved storage
async function deleteCachedImage(key) {
  try {
    const db = await openImageCache();

    await new Promise((resolve, reject) => {
      const transaction = db.transaction("images", "readwrite");

      transaction.objectStore("images").delete(key);

      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error);
    });

    db.close();
    return true;
  } catch (error) {
    console.error("Could not delete image:", error);
    return false;
  }
}
// Display images saved on this device
async function loadSavedImages() {
  const container = document.getElementById("savedImagesResult");
  container.replaceChildren();

  try {
    const db = await openImageCache();

    const records = await new Promise((resolve, reject) => {
      const transaction = db.transaction("images", "readonly");
      const request = transaction.objectStore("images").getAll();

      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => reject(request.error);
      transaction.oncomplete = () => db.close();
    });

    if (records.length === 0) {
      showMessage(
        container,
        "No saved images yet",
        "Generate an image and it will be saved here automatically."
      );
      return;
    }

    records.sort((a, b) => b.savedAt - a.savedAt);

    records.forEach(record => {
      const card = document.createElement("div");
      const image = document.createElement("img");
      const link = document.createElement("a");

      const imageUrl = URL.createObjectURL(record.blob);

      image.src = imageUrl;
      image.alt = "Saved StickScene image";
      image.style.maxWidth = "100%";

      link.href = imageUrl;
      link.download = "stickscene-image.png";
      link.textContent = "Download image";
      const reuseButton = document.createElement("button");
reuseButton.type = "button";
reuseButton.textContent = "Reuse Image";

reuseButton.addEventListener("click", () => {
  const prompt = record.key.replace(/^(single:|background:)/, "");
  document.getElementById("imagePrompt").value = prompt;

  document.querySelector('[data-tab="single"]').click();

  const result = document.getElementById("imageResult");
  const reusedUrl = URL.createObjectURL(record.blob);

  result.replaceChildren();

  const heading = document.createElement("h3");
  heading.textContent = "Your saved image";

  const preview = document.createElement("img");
  preview.src = reusedUrl;
  preview.alt = "Reused saved StickScene image";

  result.append(heading, preview);
});

      const deleteButton = document.createElement("button");
deleteButton.type = "button";
deleteButton.textContent = "Delete";

deleteButton.addEventListener("click", async () => {
  const deleted = await deleteCachedImage(record.key);

  if (deleted) {
    loadSavedImages();
  }
});

card.append(image, link, reuseButton, deleteButton);
      container.append(card);
    });
  } catch (error) {
    showMessage(container, "Couldn't load images", "Please try again.");
  }
}

document.querySelector('[data-tab="saved"]').addEventListener("click", loadSavedImages);
// Clear all saved images
document.getElementById("clearSavedImages").addEventListener("click", async () => {
  const button = document.getElementById("clearSavedImages");
  button.disabled = true;

  try {
    const db = await openImageCache();

    await new Promise((resolve, reject) => {
      const transaction = db.transaction("images", "readwrite");
      transaction.objectStore("images").clear();

      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error);
    });

    db.close();
    loadSavedImages();
  } catch (error) {
    alert("Couldn't clear saved images. Please try again.");
  } finally {
    button.disabled = false;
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
          const cacheKey = "background:" + item.scene.background;
let imageBlob = await getCachedImage(cacheKey);

if (imageBlob) {
  item.imageStatus.textContent = "Using saved image...";
} else {
  
  updateUsageCounter();
  
  const imageResponse = await fetch("/api/generate-image", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      prompt: item.scene.background,
      backgroundOnly: true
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

  imageBlob = await imageResponse.blob();
  await saveCachedImage(cacheKey, imageBlob);
}

const imageUrl = URL.createObjectURL(imageBlob);
          const image = document.createElement("img");
image.src = imageUrl;
image.alt = `StickScene background for scene ${item.scene.sceneNumber}`;

const sceneVisual = document.createElement("div");
sceneVisual.className = "scene-visual";

sceneVisual.appendChild(image);

// Create the separate Classic Stickman character
const characterOverlay = document.createElement("div");

const actionText = (
  item.scene.animationPrompt + " " + item.scene.characterAction
).toLowerCase();

let animationClass = "action-idle";

if (actionText.includes("run")) {
  animationClass = "action-run";
} else if (actionText.includes("walk")) {
  animationClass = "action-walk";
} else if (actionText.includes("jump")) {
  animationClass = "action-jump";
} else if (actionText.includes("wave")) {
  animationClass = "action-wave";
} else if (actionText.includes("talk")) {
  animationClass = "action-talk";
}

characterOverlay.className = `scene-character ${animationClass}`;

characterOverlay.innerHTML = `
  <svg viewBox="0 0 120 170" xmlns="http://www.w3.org/2000/svg">

    <g class="stickman-body">
      <circle cx="60" cy="30" r="23"
        fill="white" stroke="black" stroke-width="3"/>

      <circle cx="52" cy="27" r="2.5" fill="black"/>
      <circle cx="68" cy="27" r="2.5" fill="black"/>

      <path d="M52 39 Q60 45 68 39"
        fill="none" stroke="black" stroke-width="2"/>

      <path d="M60 53 L60 112"
        stroke="black" stroke-width="4" stroke-linecap="round"/>

      <g class="stickman-arm-left">
        <path d="M60 67 L28 94"
          stroke="black" stroke-width="4" stroke-linecap="round"/>
      </g>

      <g class="stickman-arm-right">
        <path d="M60 67 L92 94"
          stroke="black" stroke-width="4" stroke-linecap="round"/>
      </g>

      <g class="stickman-leg-left">
        <path d="M60 112 L35 155"
          stroke="black" stroke-width="4" stroke-linecap="round"/>
      </g>

      <g class="stickman-leg-right">
        <path d="M60 112 L85 155"
          stroke="black" stroke-width="4" stroke-linecap="round"/>
      </g>
    </g>

  </svg>
`;

sceneVisual.appendChild(characterOverlay);

// Save the complete scene (background + stickman)
await image.decode();

const canvas = document.createElement("canvas");
canvas.width = image.naturalWidth;
canvas.height = image.naturalHeight;

const context = canvas.getContext("2d");
context.drawImage(image, 0, 0, canvas.width, canvas.height);

const svg = characterOverlay.querySelector("svg");
const svgBlob = new Blob(
  [new XMLSerializer().serializeToString(svg)],
  { type: "image/svg+xml" }
);

const svgUrl = URL.createObjectURL(svgBlob);
const stickmanImage = new Image();

await new Promise((resolve, reject) => {
  stickmanImage.onload = resolve;
  stickmanImage.onerror = reject;
  stickmanImage.src = svgUrl;
});

const characterWidth = Math.min(canvas.width * 0.25, 120);
const characterHeight = characterWidth * 170 / 120;

context.drawImage(
  stickmanImage,
  (canvas.width - characterWidth) / 2,
  canvas.height * 0.93 - characterHeight,
  characterWidth,
  characterHeight
);

URL.revokeObjectURL(svgUrl);

const sceneBlob = await new Promise(resolve =>
  canvas.toBlob(resolve, "image/png")
);

if (!sceneBlob) {
  throw new Error("Could not save the complete scene.");
}

const sceneKey =
  "single:Scene " + item.scene.sceneNumber + " - " + item.scene.background;

await saveCachedImage(sceneKey, sceneBlob);

const sceneUrl = URL.createObjectURL(sceneBlob);

const saveLink = document.createElement("a");
saveLink.href = sceneUrl;
saveLink.download = `StickScene-Scene-${item.scene.sceneNumber}.png`;
saveLink.className = "download-btn";
saveLink.textContent = `Download Complete Scene ${item.scene.sceneNumber}`;

item.imageArea.replaceChildren(sceneVisual, saveLink);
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
