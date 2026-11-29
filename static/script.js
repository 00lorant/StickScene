
function showTab(tab) {
    const imagePanel = document.getElementById("imagePanel");
    const storyPanel = document.getElementById("storyPanel");
    const imageTab = document.getElementById("imageTab");
    const storyTab = document.getElementById("storyTab");

    if (tab === "image") {
        imagePanel.classList.remove("hidden");
        storyPanel.classList.add("hidden");

        imageTab.classList.add("active");
        storyTab.classList.remove("active");
    } else {
        storyPanel.classList.remove("hidden");
        imagePanel.classList.add("hidden");

        storyTab.classList.add("active");
        imageTab.classList.remove("active");
    }
}

function setLoading(isLoading, message = "Working on your creation...") {
    const loading = document.getElementById("loading");

    loading.textContent = message;
    loading.classList.toggle("hidden", !isLoading);
}

function showMessage(message) {
    const results = document.getElementById("results");

    results.innerHTML = `
        <div class="empty-state">
            <div class="empty-icon">✦</div>
            <h3>${escapeHTML(message)}</h3>
            <p>We're building this feature. Check back soon.</p>
        </div>
    `;
}

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}

async function sendRequest(endpoint, data) {
    setLoading(true);

    try {
        const response = await fetch(endpoint, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(data)
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.error || "Something went wrong.");
        }

        return result;

    } catch (error) {
        throw error;
    } finally {
        setLoading(false);
    }
}

async function generateImage() {
    const prompt = document.getElementById("imagePrompt").value.trim();

    if (!prompt) {
        alert("Please describe the stickman image you want to create.");
        return;
    }

    showMessage("Image generation is not connected yet");

    // The image-generation API will be connected in a later step.
}

async function generateStory() {
    const story = document.getElementById("storyPrompt").value.trim();
    const sceneCount = document.getElementById("sceneCount").value;
    const artStyle = document.getElementById("artStyle").value;

    if (!story) {
        alert("Please enter a story first.");
        return;
    }

    showMessage("Story generation is not connected yet");

    // Story-to-scenes generation will be connected in a later step.
}
