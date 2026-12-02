// Grab all the HTML elements we need to control
const searchForm = document.getElementById("searchForm");
const usernameInput = document.getElementById("usernameInput");
const statusMessage = document.getElementById("statusMessage");
const dashboard = document.getElementById("dashboard");

// Profile elements
const avatar = document.getElementById("avatar");
const fullName = document.getElementById("fullName");
const githubLink = document.getElementById("githubLink");
const bio = document.getElementById("bio");
const repoCount = document.getElementById("repoCount");
const followerCount = document.getElementById("followerCount");
const followingCount = document.getElementById("followingCount");

// Analytics & AI elements
const languageList = document.getElementById("languageList");
const repoList = document.getElementById("repoList");
const runAiBtn = document.getElementById("runAiBtn");
const aiOutput = document.getElementById("aiOutput");

// Settings Modal elements
const openSettingsBtn = document.getElementById("openSettingsBtn");
const closeSettingsBtn = document.getElementById("closeSettingsBtn");
const saveSettingsBtn = document.getElementById("saveSettingsBtn");
const settingsModal = document.getElementById("settingsModal");
const apiKeyInput = document.getElementById("apiKeyInput");

// Store current developer data in memory so the AI button can read it
let currentProfile = null;
let currentTopLanguages = [];
let currentTopRepos = [];

// 1. Handle Search Form Submission
searchForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const username = usernameInput.value.trim();
  if (!username) return;

  await fetchDeveloperData(username);
});

// Helper: Fetch GitHub API via JSONP (bypasses Android file:// and CORS blocks)
function fetchGitHubJsonp(url) {
  return new Promise((resolve, reject) => {
    const callbackName = "gh_cb_" + Math.round(100000 * Math.random());
    const script = document.createElement("script");
    const separator = url.includes("?") ? "&" : "?";

    const timeout = setTimeout(() => {
      cleanup();
      reject(new Error("Request timed out. Check your internet connection."));
    }, 10000);

    function cleanup() {
      clearTimeout(timeout);
      delete window[callbackName];
      if (script.parentNode) script.parentNode.removeChild(script);
    }

    window[callbackName] = (response) => {
      cleanup();
      if (response && response.meta && response.meta.status >= 400) {
        reject(new Error(response.data?.message || "GitHub user not found."));
      } else {
        resolve(response.data);
      }
    };

    script.onerror = () => {
      cleanup();
      reject(new Error("Could not reach GitHub. Check your mobile data or DNS."));
    };

    script.src = `${url}${separator}callback=${callbackName}`;
    document.body.appendChild(script);
  });
}

// 2. Fetch Profile & Repositories from the GitHub API
async function fetchDeveloperData(username) {
  statusMessage.textContent = "Fetching live data from GitHub...";
  statusMessage.style.color = "#8b949e";
  dashboard.classList.add("hidden");

  const encodedUser = encodeURIComponent(username);
  const profileUrl = `https://api.github.com/users/${encodedUser}`;
  const reposUrl = `https://api.github.com/users/${encodedUser}/repos?per_page=100&sort=updated`;

  try {
    let profileData, reposData;

    try {
      // Try standard fetch first
      const [profileRes, reposRes] = await Promise.all([
        fetch(profileUrl),
        fetch(reposUrl)
      ]);
      if (!profileRes.ok) {
        if (profileRes.status === 404) throw new Error(`Developer "${username}" not found.`);
        throw new Error(`Error ${profileRes.status}`);
      }
      profileData = await profileRes.json();
      reposData = await reposRes.json();
    } catch (fetchErr) {
      // Automatic fallback to JSONP if Android WebView blocks fetch()
      [profileData, reposData] = await Promise.all([
        fetchGitHubJsonp(profileUrl),
        fetchGitHubJsonp(reposUrl)
      ]);
    }

    // Process languages and top repos
    currentProfile = profileData;
    currentTopLanguages = calculateTopLanguages(reposData);
    currentTopRepos = getTopRepositories(reposData);

    // Update the screen with the fetched data
    renderProfile(profileData);
    renderLanguages(currentTopLanguages);
    renderRepositories(currentTopRepos);

    // Reset AI box and reveal dashboard
    aiOutput.textContent = 'Click "Generate AI Insights" to let the built-in AI evaluate this developer\'s stack and projects.';
    statusMessage.textContent = "";
    dashboard.classList.remove("hidden");

  } catch (error) {
    statusMessage.textContent = error.message;
    statusMessage.style.color = "#f85149";
  }
}

// 3. Display Developer Profile Info
function renderProfile(profile) {
  avatar.src = profile.avatar_url;
  fullName.textContent = profile.name || profile.login;
  githubLink.textContent = `@${profile.login}`;
  githubLink.href = profile.html_url;
  bio.textContent = profile.bio || "No bio provided on GitHub.";
  repoCount.textContent = profile.public_repos;
  followerCount.textContent = profile.followers;
  followingCount.textContent = profile.following;
}

// 4. Calculate Top 5 Programming Languages
function calculateTopLanguages(repos) {
  const counts = {};
  let totalWithLanguage = 0;

  repos.forEach((repo) => {
    if (repo.language) {
      counts[repo.language] = (counts[repo.language] || 0) + 1;
      totalWithLanguage++;
    }
  });

  if (totalWithLanguage === 0) return [];

  return Object.entries(counts)
    .map(([name, count]) => ({
      name,
      percent: Math.round((count / totalWithLanguage) * 100)
    }))
    .sort((a, b) => b.percent - a.percent)
    .slice(0, 5);
}

// 5. Render Language Progress Bars
function renderLanguages(languages) {
  languageList.innerHTML = "";

  if (languages.length === 0) {
    languageList.innerHTML = "<p style='color:#8b949e; font-size:0.9rem;'>No language data available.</p>";
    return;
  }

  languages.forEach((lang) => {
    const item = document.createElement("div");
    item.className = "lang-item";
    item.innerHTML = `
      <div class="lang-label">
        <span>${lang.name}</span>
        <span>${lang.percent}%</span>
      </div>
      <div class="lang-bar-bg">
        <div class="lang-bar-fill" style="width: ${lang.percent}%;"></div>
      </div>
    `;
    languageList.appendChild(item);
  });
}

// 6. Pick Top 4 Repositories by Stars
function getTopRepositories(repos) {
  return [...repos]
    .sort((a, b) => b.stargazers_count - a.stargazers_count)
    .slice(0, 4);
}

// 7. Render Repository Cards
function renderRepositories(repos) {
  repoList.innerHTML = "";

  if (repos.length === 0) {
    repoList.innerHTML = "<p style='color:#8b949e; font-size:0.9rem;'>No public repositories found.</p>";
    return;
  }

  repos.forEach((repo) => {
    const card = document.createElement("div");
    card.className = "repo-item";
    card.innerHTML = `
      <a href="${repo.html_url}" target="_blank">${repo.name}</a>
      <p>${repo.description || "No description provided."}</p>
      <div class="repo-meta">
        <span>★ ${repo.stargazers_count}</span>
        <span>⑂ ${repo.forks_count}</span>
        <span>${repo.language || "Plain Text"}</span>
      </div>
    `;
    repoList.appendChild(card);
  });
}

// 8. Handle "Generate AI Insights" Button Click
runAiBtn.addEventListener("click", async () => {
  if (!currentProfile) return;

  runAiBtn.disabled = true;
  runAiBtn.textContent = "Analyzing...";
  aiOutput.textContent = "AI is reviewing repositories and calculating insights...";

  const review = await generateDeveloperReview(
    currentProfile,
    currentTopLanguages,
    currentTopRepos
  );

  aiOutput.textContent = review;
  runAiBtn.disabled = false;
  runAiBtn.textContent = "Generate AI Insights";
});

// 9. Handle AI Settings Modal Open / Close / Save
openSettingsBtn.addEventListener("click", () => {
  apiKeyInput.value = getAiApiKey();
  settingsModal.classList.remove("hidden");
});

closeSettingsBtn.addEventListener("click", () => {
  settingsModal.classList.add("hidden");
});

saveSettingsBtn.addEventListener("click", () => {
  saveAiApiKey(apiKeyInput.value);
  settingsModal.classList.add("hidden");
  aiOutput.textContent = "AI Settings saved! Click 'Generate AI Insights' to run a review.";
});
