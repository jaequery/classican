import { shareCard } from "@/app/shareCard";
import { siteCard } from "@/lib/card";

export const dynamic = "force-static";

export const GET = () => shareCard(siteCard);
