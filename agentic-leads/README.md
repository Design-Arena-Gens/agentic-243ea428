## Agentic Lead Lab

Autonomous SDR workspace that sources leads across multiple simulated channels, qualifies them against your ICP, crafts personalized outreach (OpenAI optional), and schedules multi-channel automations.

### Feature Highlights

- **Campaign blueprinting**: define objective, ICP, tone, CTA, and channel mix in one panel.
- **Lead sourcing matrix**: modular strategies (LinkedIn, Crunchbase, Product Hunt) with smart filtering.
- **Qualification engine**: firmographic + intent scoring, fit reasoning, and prioritization.
- **AI messaging**: OpenAI-powered personalization with on-device fallback templates.
- **Automation queue**: scheduled sends with manual override, delivery feedback, and activity feed.

### Stack

- Next.js App Router, React, TypeScript, Tailwind CSS.
- API routes orchestrating sourcing, qualification, messaging, and automation layers.
- In-memory data store (swap in your own persistence when ready).

### Local Development

```bash
npm install
npm run dev
```

Then visit `http://localhost:3000` to launch the command center.

#### Optional: OpenAI Personalization

```bash
export OPENAI_API_KEY="sk-..."
```

Without the key the agent falls back to deterministic personalized templates.

### Quality Gates

```bash
npm run lint
npm run build
```

### Deploy

Pre-configured for Vercel. Ship with:

```bash
vercel deploy --prod --yes --token $VERCEL_TOKEN --name agentic-243ea428
```
