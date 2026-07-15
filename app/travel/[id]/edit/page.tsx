"use client";

import { use } from "react";
import { TravelForm } from "@/components/travel-form";

export default function EditTravelPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <TravelForm mode="edit" travelId={id} />;
}