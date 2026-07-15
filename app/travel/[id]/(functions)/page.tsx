import { redirect } from "next/navigation";

export default async function TravelDetailRedirect({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  redirect(`/travel/${id}/itinerary`);
}
