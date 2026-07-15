import type { FlightInfo, Travel, TravelResponse } from "@/types/domain";

export function mapResponseToTravel(t: TravelResponse): Travel {
  return {
    id: t.id,
    title: t.title,
    destination: t.destination ?? "",
    startDate: t.startDate ?? "",
    endDate: t.endDate ?? "",
    consumptionCurrencyCode: t.consumptionCurrencyCode ?? "TWD",
    settlementCurrencyCode: t.settlementCurrencyCode ?? "TWD",
    adults: t.members
      .filter((m) => m.memberType === "Adult")
      .map((m) => ({ id: m.id, name: m.name, travellerId: m.travellerId, isPayer: m.isPayer ?? true })),
    children: t.members
      .filter((m) => m.memberType === "Child")
      .map((m) => ({ id: m.id, name: m.name, travellerId: m.travellerId, age: m.age ?? 0, isPayer: m.isPayer ?? false })),
    flights: t.flights.map((f) => ({
      flightNumber: f.flightNumber ?? "",
      airline: "",
      departureAirport: f.departureAirport ?? "",
      arrivalAirport: f.arrivalAirport ?? "",
      departureTime: f.departureAt ?? "",
      arrivalTime: f.arrivalAt ?? "",
      direction: f.direction as FlightInfo["direction"],
    })),
    createdBy: t.createdBy,
    createdAt: t.createdAt,
  };
}