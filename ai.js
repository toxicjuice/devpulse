const DEVPULSE_API_URL =
  "https://devpulse-api.florencesimon541.workers.dev";

// Kept for compatibility with existing app code.
// DevPulse no longer needs personal API keys.
function saveAiApiKey(key) {
  return;
}

function getAiApiKey() {
  return "";
}

// Main AI review function
async function generateDeveloperReview(
  profileData,
  topLanguages,
  topRepos
) {
  const prompt = `
You are an expert technical recruiter and senior software engineer reviewing a developer's GitHub profile.

Analyze the following data and provide a concise, professional 3-part review:
1. Developer Persona
2. Key Strengths
3. One Actionable Portfolio Tip

Keep it under 160 words. Use plain text without markdown asterisks.

Name: ${profileData.name || profileData.login}
Bio: ${profileData.bio || "No bio provided"}
Public Repos: ${profileData.public_repos}
Followers: ${profileData.followers}

Top Languages:
${topLanguages.map(l =>
  `${l.name} (${l.percent}%)`
).join(", ") || "None listed"}

Top Repositories:
${topRepos.map(r =>
  `${r.name} (${r.stargazers_count} stars) - ${r.description || "No description"}`
).join("; ")}
  `.trim();

  try {
    const response = await fetch(DEVPULSE_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: prompt }
            ]
          }
        ]
      })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.error || `Server error: ${response.status}`
      );
    }

    const aiText =
      data?.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!aiText) {
      throw new Error("Empty response from Gemini.");
    }

    return `LIVE GEMINI AI ANALYSIS:\n\n${aiText.trim()}`;

  } catch (error) {
    const fallback = runSmartDemoReview(
      profileData,
      topLanguages,
      topRepos
    );

    if (error .message && error .message.includes("Failed to fetch")) {
      return `NETWORK BLOCKED: Your internet provider is blocking our live AI server. Please turn on a VPN (such as 1.1.1.1 WARP or Litron or anyother suitable VPN) and try again.\n\n${fallback}`;
  }

    return `AI REVIEW TEMPORARILY UNAVAILABLE: ${error.message}\n\n${fallback}`;
  }
}

// Smart Demo fallback
function runSmartDemoReview(profile, languages, repos) {
  const name = profile.name || profile.login;

  const primaryLang = languages.length > 0
    ? languages[0].name
    : "versatile";

  const topRepo = repos.length > 0 ? repos[0] : null;

  const totalStars = repos.reduce(
    (sum, repo) => sum + repo.stargazers_count,
    0
  );

  const persona =
    `${name} shows activity as a ${primaryLang}-focused developer with ${profile.public_repos} public repositories.`;

  const strengths = topRepo
    ? `Standout project: "${topRepo.name}" (${topRepo.stargazers_count} stars), with ${totalStars} total stars across the reviewed repositories.`
    : `Repository activity with ${profile.followers} community followers.`;

  const tip = !profile.bio
    ? "Add a concise GitHub bio highlighting your technical strengths and career focus."
    : "Ensure your top repositories include live demos and clear README documentation.";

  return `SMART DEMO ANALYSIS

1. Developer Persona:
${persona}

2. Key Strengths:
${strengths}

3. Portfolio Advice:
${tip}`;
}
