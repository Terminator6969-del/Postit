// Content data for the PostitZA landing page clone.
export type Agent = { href: string; label: string; icon: string };
export type Channel = { slug: string; label: string; icon: string };
export type Faq = { q: string; a: string };

export const AGENTS: Agent[] = [
  {
    "href": "/chatgpt",
    "label": "ChatGPT",
    "icon": "chatgpt"
  },
  {
    "href": "/dots",
    "label": "OpenAI dots",
    "icon": "dots"
  },
  {
    "href": "/claude",
    "label": "Claude",
    "icon": "claude"
  },
  {
    "href": "/claude-duet",
    "label": "Claude Duet",
    "icon": "claude-duet"
  },
  {
    "href": "/claude-cowork",
    "label": "Claude Cowork",
    "icon": "claude-cowork"
  },
  {
    "href": "/claude-code",
    "label": "Claude Code",
    "icon": "claude-code"
  },
  {
    "href": "/codex",
    "label": "Codex",
    "icon": "codex"
  },
  {
    "href": "/cursor",
    "label": "Cursor",
    "icon": "cursor"
  },
  {
    "href": "/openclaw",
    "label": "OpenClaw",
    "icon": "openclaw"
  },
  {
    "href": "/hermes",
    "label": "Hermes Agent",
    "icon": "hermes"
  },
  {
    "href": "/grok-bot",
    "label": "Grok Bot",
    "icon": "grok-bot"
  },
  {
    "href": "/grok-build",
    "label": "Grok Build",
    "icon": "grok-build"
  },
  {
    "href": "/muse",
    "label": "Muse",
    "icon": "muse"
  },
  {
    "href": "/manus",
    "label": "Manus",
    "icon": "manus"
  },
  {
    "href": "/cue",
    "label": "Cue",
    "icon": "cue"
  },
  {
    "href": "/perplexity-computer",
    "label": "Perplexity Computer",
    "icon": "perplexity"
  },
  {
    "href": "/nanoclaw",
    "label": "nanoclaw",
    "icon": "nanoclaw"
  },
  {
    "href": "/paperclip",
    "label": "Paperclip",
    "icon": "paperclip"
  },
  {
    "href": "/mcp",
    "label": "MCP Server",
    "icon": "mcp"
  },
  {
    "href": "/agent",
    "label": "AI Agents CLI",
    "icon": "terminal"
  }
];

export const CHANNELS: Channel[] = [
  { "slug": "instagram", "label": "Instagram", "icon": "Instagram" },
  { "slug": "facebook", "label": "Facebook", "icon": "Facebook" },
  { "slug": "tiktok", "label": "TikTok", "icon": "TikTok" },
  { "slug": "youtube", "label": "YouTube", "icon": "Youtube" },
  { "slug": "linkedin", "label": "LinkedIn", "icon": "Linkedin" },
  { "slug": "threads", "label": "Threads", "icon": "Threads" },
  { "slug": "pinterest", "label": "Pinterest", "icon": "Pinterest" },
];

export const FAQS: Faq[] = [
  {
    q: "What is PostitZA?",
    a: "<p>PostitZA is a social media scheduler built in South Africa. You write a post once, choose the channels, and everything lands in one visual calendar where you can review and reschedule before it goes out.</p><p>It supports Instagram, TikTok, Facebook, YouTube, LinkedIn, Threads and Pinterest. Each connected account counts as one channel.</p>"
  },
  {
    q: "Which social networks does PostitZA support?",
    a: "<p>This build supports seven networks: Instagram, TikTok, Facebook, YouTube, LinkedIn (profiles and pages), Threads and Pinterest.</p><p>Each connected account counts as one channel, and you can swap channels at any time.</p>"
  },
  {
    q: "How much does it cost?",
    a: "<p>PostitZA is priced in rand and payments are handled by Yoco. Billing is switched off in this local build, so you can explore the dashboard without a payment method.</p><p>If you host it yourself, the software costs nothing beyond your own infrastructure.</p>"
  },
  {
    q: "Can I schedule posts for a specific time?",
    a: "<p>Yes. Pick the date and time for each post in the calendar. Scheduling uses Africa/Johannesburg by default, so posts go out when you actually mean them to.</p>"
  },
  {
    q: "Can I cross-post the same content to multiple platforms?",
    a: "<p>Yes. Write a post once, pick the channels, and PostitZA publishes to all of them at the time you choose. Each channel gets its own preview so you can adjust the copy or media before it goes out.</p>"
  },
  {
    q: "Can I manage multiple brands or clients?",
    a: "<p>Yes. Organise your channels into separate workspaces so each brand or client has its own clean calendar, channels and team members. This is useful for agencies and freelancers running several accounts.</p>"
  },
  {
    q: "Does PostitZA have analytics?",
    a: "<p>Yes. See per-channel and per-post analytics in one dashboard. Coverage depends on what each network exposes through its official insights API, so some platforms show more detail than others.</p>"
  },
  {
    q: "Can I invite my team?",
    a: "<p>Yes. Invite team members to a workspace so everyone works from the same calendar. Admins manage channels and settings; members draft, schedule and review posts.</p>"
  },
  {
    q: "Is PostitZA open source?",
    a: "<p>Yes. You can self-host PostitZA with your own database and connect your own social accounts using your own developer credentials.</p>"
  },
  {
    q: "Do I need to connect a channel to try it?",
    a: "<p>No. On the sign-in screen there is a local-development shortcut that opens a demo dashboard with full access, no account setup required.</p>"
  },
];


export const HERO_ROTATOR = [
  { label: "AI agents", icon: null as string | null },
  { label: "ChatGPT", icon: "/svgs/agents/chatgpt.svg" },
  { label: "Claude", icon: "/svgs/agents/claude.svg" },
  { label: "Claude Code", icon: "/svgs/agents/claude-code.svg" },
  { label: "Grok Bot", icon: "/svgs/agents/grok-bot.svg" },
  { label: "Muse", icon: "/svgs/agents/muse.svg" },
  { label: "OpenAI dots", icon: "/svgs/agents/dots.svg" },
  { label: "OpenClaw", icon: "/svgs/agents/openclaw.svg" },
  { label: "Hermes Agent", icon: "/svgs/agents/hermes.svg" },
];

// Only platforms enabled in ALLOWED_PLATFORMS (integration.manager.ts).
export const HERO_SOCIALS = ["Instagram", "Youtube", "Facebook", "TikTok", "Linkedin", "Threads", "Pinterest"];

export const CHANNEL_GRID: string[][] = [
  ["Instagram", "Youtube", "Facebook", "TikTok", "Linkedin", "Threads", "Pinterest"],
];
