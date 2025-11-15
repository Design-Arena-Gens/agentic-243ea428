import { NextResponse } from "next/server";
import { runCampaign } from "@/lib/agent";
import type { CampaignSettings } from "@/lib/types";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Partial<CampaignSettings>;

    const settings: CampaignSettings = {
      campaignName: body.campaignName ?? "New Campaign",
      objective: body.objective ?? "Book qualified discovery calls",
      targetIndustries: body.targetIndustries ?? [],
      targetLocations: body.targetLocations ?? [],
      idealRoles: body.idealRoles ?? [],
      valueProposition:
        body.valueProposition ?? "drive pipeline growth by automating multi-channel outreach tailored to each lead",
      tone: body.tone ?? "friendly",
      callToAction: body.callToAction ?? "Open to a quick 20-minute chat next week?",
      channels: body.channels ?? ["email", "linkedin"],
      personalizationLevel: body.personalizationLevel ?? "medium",
      maxLeads: Math.min(Math.max(body.maxLeads ?? 15, 5), 100),
    };

    const state = await runCampaign(settings);

    return NextResponse.json(state);
  } catch (error) {
    console.error("Failed to run campaign", error);
    return NextResponse.json({ error: "Failed to run campaign" }, { status: 500 });
  }
}
