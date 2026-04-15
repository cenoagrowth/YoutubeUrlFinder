# YT URL Finder — User Guide

## What Is This Tool?

The YT URL Finder is a research tool that automatically finds YouTube videos and channels related to any topic you care about. You give it a subject (like "freelancer payment apps") and a language, and it:

1. Uses AI to brainstorm the search keywords a real person would type into YouTube
2. Searches YouTube using those keywords
3. Collects all the video and channel URLs it finds
4. Gives you a clean Excel file with everything organized

It's designed to save hours of manual YouTube research — what might take a person an afternoon to do manually, this tool does in minutes.

---

## Step-by-Step Guide

### Step 1: Open the Tool

Go to `http://localhost:5173` in your browser. You'll see a list of all past research runs (or an empty state if it's your first time).

The sidebar has:
- **Runs** — your research sessions
- **New Run** — start a new search
- **Settings** — configuration (informational)

---

### Step 2: Start a New Run

Click **New Run** in the sidebar (or the **+ New Run** button on the main page).

You'll see a simple form:

**Topic** — type the subject you want to research. Be specific.
- ✅ Good: `"how international freelancers receive USD payments"`
- ❌ Too vague: `"money"`

**Language** — choose:
- **English** — all keywords will be in English
- **Turkish** — all keywords will be in Turkish (great for Turkish audience research)
- **Both** — a 50/50 mix of English and Turkish keywords

Click **Create Run** when ready.

*What you'll see: A new run is created with status "Pending". You're taken to the run's detail page.*

---

### Step 3: Generate Keywords with AI

On the run detail page, you'll see the run status and an empty keyword list.

Click **Propose Keywords**. The AI will think for a few seconds and then show you 15–20 search keywords it recommends for your topic.

**Example output for topic "Payoneer alternatives":**
- "best Payoneer alternatives for freelancers"
- "how to receive money from Upwork without Payoneer"
- "Wise vs Payoneer for international freelancers"
- "USD account for freelancers outside US"
- "Payoneer fees too high alternatives"
- ... and more

*What you'll see: A list of keyword chips/cards, each showing the keyword and an on/off toggle.*

---

### Step 4: Review and Edit Keywords

Look through the suggested keywords and:

**✅ Keep keywords that are:**
- Relevant to your research goal
- How a real person would actually search on YouTube
- Covering different angles of the topic

**❌ Uncheck (reject) keywords that are:**
- Too broad or off-topic
- Duplicates of each other
- Not likely to return useful videos

**➕ Add your own keywords:**
At the bottom of the keyword list, there's an "Add keyword" field. Type any keyword you want to include and press Enter (or click **Add**).

**✏️ Edit a keyword:**
Click the edit icon next to any keyword to change its text.

> **Tip:** More targeted keywords = better results. "0.99% fee payment platform for freelancers" will find more relevant videos than just "payment platform".

---

### Step 5: Find YouTube URLs

Once you're happy with your keyword list, click **Find URLs**.

The tool will search YouTube for each approved keyword — 5 videos per keyword. This runs in the background, so:
- You'll see the status change to **Searching...**
- The page will update automatically as results come in
- For 15 keywords, expect to wait **2–4 minutes**

When complete, the status changes to **Done** and you'll see the results.

*What you'll see: Two sections — "Videos Found" and "Channels Found" — with counts.*

---

### Step 6: View Your Results

The results page shows:

**Videos** — YouTube video URLs, grouped by which keyword found them. Each entry shows:
- The video title
- The full URL
- Which keyword surfaced it

**Channels** — Unique YouTube channel URLs found across all keywords. Each shows:
- Channel name
- Channel URL (e.g., `youtube.com/@SomeFreelancerChannel`)

You can scroll through the results to spot the most relevant videos and channels.

---

### Step 7: Export to Excel

Click the **Export to Excel** button (or **Download .xlsx**).

Your browser will download a spreadsheet with 3 sheets:

1. **All URLs** — a complete deduplicated list of every video and channel URL found, with type (video/channel) and the keyword that found it. This is the "master list" for bulk upload or outreach.

2. **Videos by Keyword** — same videos but organized so you can see exactly which keywords produced which results. Useful for understanding which search angles are most productive.

3. **Channels** — a clean list of all unique channels found. Use this for influencer outreach, competitor analysis, or finding creators to partner with.

All columns are sized for readability. Headers are formatted in blue.

---

### Step 8: Revisit Old Runs

All runs are saved. Click **Runs** in the sidebar to see your history. Each run shows:
- The topic
- Status
- How many keywords were used
- How many URLs were found
- Date created

Click any run to re-open it, view its results, or download the export again.

---

## Common Issues and How to Fix Them

**Keywords didn't generate / AI failed**
→ The Anthropic API key may be invalid or quota may be exceeded. Check with the developer.

**Search completed but found 0 results**
→ YouTube's structure may have temporarily changed. Try running "Find URLs" again. If it keeps failing, `yt-dlp` may need to be updated (developer task).

**The search is taking forever**
→ With many keywords (20+), the search can take 5–10 minutes. Wait it out. The status will update when done.

**Export download doesn't start**
→ Make sure your browser allows file downloads from `localhost`. Check for popup blockers.

**I want to search again with the same topic but different keywords**
→ Create a **New Run** with the same topic. Runs are independent — you can have multiple runs on the same topic.

---

## Tips for Best Results

- **Start specific.** A narrow topic like "how Payoneer charges freelancers Turkey" will find more targeted content than "Payoneer".
- **Use Turkish + English together** if your audience is Turkish freelancers — you'll cover both the Turkish-language content they consume and the English-language content too.
- **Remove duplicate-ish keywords before searching.** If you have "Payoneer fee" and "Payoneer fees", keep only one — they'll return nearly the same videos.
- **The Channels sheet is gold.** Channels are often more useful than individual videos for partnership and outreach work.
- **Run it multiple times.** Try different topic angles in separate runs and compare what content is already out there.
