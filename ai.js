// Key name used to save the API key in the browser's local storage
const AI_KEY_STORAGE = "devpulse_gemini_api_key";

// Save the user's API key safely in their browser
function saveAiApiKey(key) {
  const trimmedKey = key.trim();
  if (trimmedKey) {
    localStorage.setItem(AI_KEY_STORAGE, trimmedKey);
  } else {
    localStorage.removeItem(AI_KEY_STORAGE);
  }
}

// Retrieve the saved API key
function getAiApiKey() {
  return localStorage.getItem(AI_KEY_STORAGE) || "";
}

// Main function called when the user clicks "Generate AI Insights"
async function generateDeveloperReview(profileData, topLanguages, topRepos) {
  const apiKey = getAiApiKey();

  // If no API key is entered, run Smart Demo Mode using real profile stats
  if (!apiKey) {
    return runSmartDemoReview(profileData, topLanguages, topRepos);
  }

  // Build a clear prompt for Google Gemini using the fetched GitHub data
  const prompt = `
You are an expert technical recruiter and senior software engineer reviewing a developer's GitHub profile.
Analyze the following data and provide a concise, professional 3-part review (Developer Persona, Key Strengths, and 1 Actionable Portfolio Tip). Keep it under 160 words and use plain text without markdown asterisks.

Name: ${profileData.name || profileData.login}
Bio: ${profileData.bio || "No bio provided"}
Public Repos: ${profileData.public_repos}
Followers: ${profileData.followers}
Top Languages: ${topLanguages.map(l => `${l.name} (${l.percent}%)`).join(", ") || "None listed"}
Top Repositories: ${topRepos.map(r => `${r.name} (${r.stargazers_count} stars) – ${r.description || "No description"}`).join("; ")}
  `.trim();

  try {
    const endpoint = "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent";

    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
  "Content-Type": "application/json",
  "x-goog-api-key": apiKey
},
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }]
      })
    });
if (!response.ok) {
  const errorData = await response.json();
  throw new Error(
    `Google Error ${response.status}: ${errorData.error?.message || "Unknown error"}`
  );
}
    
    const data = await response.json();
    const aiText = data?.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!aiText) {
      throw new Error("Empty response from AI.");
    }

    return `LIVE GEMINI AI ANALYSIS:\n\n${aiText.trim()}`;

  } catch (error) {
    // Fall back gracefully if the key fails or quota runs out
    const fallback = runSmartDemoReview(profileData, topLanguages, topRepos);
    return `Note: ${error.message}\n\n${fallback}`;
  }
}

// Smart Demo Mode – Generates an intelligent review from real GitHub metrics without needing a key
function runSmartDemoReview(profile, languages, repos) {
  const name = profile.name || profile.login;
  const primaryLang = languages.length > 0 ? languages[0].name : "versatile";
  const topRepo = repos.length > 0 ? repos[0] : null;
  const totalStars = repos.reduce((sum, repo) => sum + repo.stargazers_count, 0);

  let persona = `${name} shows strong activity as a ${primaryLang}-focused developer with ${profile.public_repos} public repositories.`;
  
  let strengths = topRepo
    ? `Standout project is "${topRepo.name}" (${topRepo.stargazers_count} stars), demonstrating practical code delivery across ${totalStars} total stars in top repos.`
    : `Consistent repository creation with ${profile.followers} community followers.`;

  let tip = !profile.bio
    ? "Actionable Tip: Add a concise GitHub bio highlighting your core tech stack and current career focus to attract recruiters."
    : "Actionable Tip: Ensure your top 3 repositories include live demo links and clear setup instructions in their README files.";

  return `SMART DEMO ANALYSIS (Add a Gemini API key in AI Settings for live LLM reviews):\n\n1. Developer Persona:\n${persona}\n\n2. Key Strengths:\n${strengths}\n\n3. Portfolio Advice:\n${tip}`;
}
