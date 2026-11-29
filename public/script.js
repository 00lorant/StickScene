// StickScene - Main application script

const tabs = document.querySelectorAll(".tab");
const panels = document.querySelectorAll(".panel");

// Switch between app tabs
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

// Display messages
function showMessage(container, title, message) {
  container.innerHTML = `
    <div class="empty-icon">✦</div>
    <h3>${title}</h3>
    <p>${message}</p>
  `;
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
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ prompt })
    });

    if (!response.ok) {
      let errorMessage = "Image generation failed.";

      try {
        const errorData = await response.json();
        errorMessage = errorData.error || errorMessage;
      } catch {}

      throw new Error(errorMessage);
    }

    const imageBlob = await response.blob();
    const imageUrl = URL.createObjectURL(imageBlob);

    result.innerHTML = `
      <h3>Your StickScene image</h3>
      <img src="${imageUrl}" alt="Generated 2D stickman image">
      <p>Your image is ready!</p>
      <a href="${imageUrl}" download="stickscene-image.png" class="download-btn">
        Download Image
      </a>
    `;

  } catch (error) {
    showMessage(result, "Something went wrong", error.message);
  } finally {
    button.disabled = false;
    button.textContent = "Generate Image";
  }
});

// Story generator placeholder
document.getElementById("generateStory").addEventListener("click", () => {
  const story = document.getElementById("storyPrompt").value.trim();
  const result = document.getElementById("storyResult");

  if (!story) {
    showMessage(result, "Enter your story", "Write a story before creating scenes.");
    return;
  }

  showMessage(
    result,
    "Story generator coming next!",
    "The single-image generator is our first working feature. We'll build scene-by-scene generation next."
  );
});

.download-btn {
  display: inline-block;
  margin-top: 15px;
  padding: 12px 20px;
  background: #7040dc;
  color: white;
  text-decoration: none;
  border-radius: 9px;
  font-size: 13px;
  font-weight: bold;
}
