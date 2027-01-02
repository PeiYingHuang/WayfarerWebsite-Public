export type ApiEnvelope<T> = {
  isSuccess: boolean;
  message: string;
  data: T;
};

export type AuthResponse = {
  travellerId: string;
  name: string;
  accessToken: string;
  expiresAtUtc: string;
  refreshToken: string;
  refreshTokenExpiresAtUtc: string;
};

export type AuthSessionResponse = {
  travellerId: string;
  name: string;
  expiresAtUtc: string;
};

export type UpdateProfileRequest = {
  displayName: string;
};

export type ChangePasswordRequest = {
  currentPassword: string;
  newPassword: string;
};

export type Traveller = {
  id: string;
  email?: string;
  name: string;
};

export type SessionState = {
  expiresAtUtc: string;
  traveller: Traveller;
};

export type AdultMember = {
  id: string;
  name: string;
  travellerId: string;
  isPayer?: boolean;
};

export type ChildMember = {
  id: string;
  name: string;
  age: number;
  isPayer?: boolean;
};

export type FlightInfo = {
  flightNumber: string;
  airline: string;
  departureAirport: string;
  arrivalAirport: string;
  departureTime: string;
  arrivalTime: string;
  direction: "Outbound" | "Return" | "Transit";
};

export type Travel = {
  id: string;
  title: string;
  destination: string;
  startDate: string;
  endDate: string;
  consumptionCurrencyCode?: string;
  settlementCurrencyCode?: string;
  adults: AdultMember[];
  children: ChildMember[];
  flights: FlightInfo[];
  createdBy: string;
  createdAt: string;
};

export type ChecklistItem = {
  id: string;
  travelId: string;
  itemName: string;
  category: string;
  degree: "Important" | "General";
  isChecked: boolean;
};

export type ConfigIata = {
  iataCode: string;
  icaoCode: string | null;
  name: string | null;
  latitude: number | null;
  longitude: number | null;
};

export type ConfigCurrency = {
  code: string;
  numericCode: string | null;
  name: string;
  symbol: string | null;
  decimalPlaces: number;
  isActive: boolean;
};

export type ExpenseSummary = {
  id: string;
  travelId: string;
  payerMemberName: string;
  itemName: string;
  consumptionAmount: number;
  currencyCode: string;
  settlementAmount: number;
  category?: string | null;
  expenseTime: string;
  splitMemberNumber: number;
};

export type MemberExpenseItem = {
  expenseId: string;
  itemName: string;
  amount: number;
  role: "Payer" | "Split";
  expenseTime: string;
};

export type MemberExpenseRecord = {
  memberId: string;
  expenseId: string;
  itemName: string;
  amount: number;
  expenseTime?: string | null;
  category?: string | null;
};

export type SettlementTransaction = {
  fromMemberName: string;
  toMemberName: string;
  amount: number;
};

export type Expense = {
  id: string;
  travelId: string;
  payerMemberId: string;
  payerName: string;
  itemName: string;
  consumptionAmount: number;
  currencyCode: string;
  exchangeRate: number;
  settlementAmount: number;
  category?: string | null;
  note?: string | null;
  receiptUrls: string[];
  expenseTime: string;
  details: ExpenseDetail[];
  splits: ExpenseSplit[];
};

export type ExpenseDetail = {
  id: number;
  expenseId: string;
  item: string;
  unitPrice: number;
  quantity: number;
  amount: number;
  description?: string;
  detailSplits?: Array<{
    id: number;
    expenseDetailId: number;
    memberId: string;
    splitAmount: number;
  }>;
};

export type ExpenseSplit = {
  id: string;
  expenseId: string;
  memberId: string;
  splitAmount: number;
};

export type CreateExpenseDetailRequest = {
  item: string;
  unitPrice: number;
  quantity: number;
  amount: number;
  description?: string;
  detailSplits?: CreateExpenseSplitRequest[];
};

export type CreateExpenseSplitRequest = {
  memberId: string;
  splitAmount: number;
};

export type UpdateExpenseRequest = {
  payerMemberId: string;
  exchangeRate: number;
  settlementAmount: number;
  consumptionAmount: number;
  currencyCode: string;
  category?: string | null;
  note?: string | null;
  expenseTime?: string | null;
  itemName?: string;
  details?: CreateExpenseDetailRequest[];
  splits: CreateExpenseSplitRequest[];
};

export type CreateExpenseRequest = {
  travelId: string;
  itineraryDetailId?: string | null;
  payerMemberId: string;
  itemName: string;
  consumptionAmount: number;
  currencyCode: string;
  exchangeRate: number;
  settlementAmount: number;
  category?: string | null;
  note?: string | null;
  expenseTime?: string | null;
  details: CreateExpenseDetailRequest[];
  splits: CreateExpenseSplitRequest[];
};

export type ItineraryItem = {
  id: string;
  travelId: string;
  date: string;        // YYYY-MM-DD
  startTime?: string;  // HH:mm (optional)
  endTime?: string;    // HH:mm (optional)
  title: string;
  location?: string;
  notes?: string;
  category?: number | null;
  order: number;
};

export type ItineraryDetailDto = {
  id: string;
  itineraryId: string;
  title: string;
  description?: string | null;
  startTime?: string | null;
  endTime?: string | null;
  locationName?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  category?: number | null;
  sortOrder: number;
};

export type ItineraryDayDto = {
  id: string;
  travelId: string;
  dayNumber: number;
  travelDate: string;
  dayTitle?: string | null;
  details: ItineraryDetailDto[];
};

export type UpsertItineraryDetailRequest = {
  title: string;
  description?: string | null;
  startTime?: string | null;
  endTime?: string | null;
  locationName?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  category?: number | null;
  sortOrder: number;
};

export type UpsertItineraryDayRequest = {
  date: string;  // yyyy-MM-dd
  dayNumber: number;
  dayTitle?: string | null;
  details: UpsertItineraryDetailRequest[];
};

export type UpsertItineraryBatchRequest = {
  days: UpsertItineraryDayRequest[];
};

export type OcrReceiptItemDto = {
  name: string;
  quantity?: number | null;
  amount?: number | null;
  discount?: number | null;
  description?: string | null;
};

export type OcrReceiptDto = {
  merchantName?: string | null;
  expenseTime?: string | null;
  totalAmount?: number | null;
  items: OcrReceiptItemDto[];
};

export type ExchangeRateDto = {
  consumptionCurrencyCode: string;
  settlementCurrencyCode: string;
  rate: number;
};

// ---- Travel API types ----

export type UpsertTravelFlightRequest = {
  flightNumber?: string;
  departureAirport?: string;
  arrivalAirport?: string;
  departureAt?: string;
  arrivalAt?: string;
  direction: "Outbound" | "Return" | "Transit";
};

export type UpsertTravelMemberRequest = {
  name: string;
  travellerId?: string;
  memberType: "Adult" | "Child";
  age?: number;
  isPayer?: boolean;
};

export type UpsertTravelRequest = {
  title: string;
  destination?: string;
  startDate?: string;
  endDate?: string;
  consumptionCurrencyCode?: string;
  settlementCurrencyCode?: string;
  flights: UpsertTravelFlightRequest[];
  members: UpsertTravelMemberRequest[];
};

export type TravelFlightResponse = {
  id: string;
  flightNumber: string | null;
  departureAirport: string | null;
  arrivalAirport: string | null;
  departureAt: string | null;
  arrivalAt: string | null;
  direction: string;
};

export type TravelMemberResponse = {
  id: string;
  name: string;
  travellerId: string;
  memberType: string;
  age: number | null;
  isPayer: boolean;
};

export type TravelResponse = {
  id: string;
  title: string;
  destination: string | null;
  startDate: string | null;
  endDate: string | null;
  consumptionCurrencyCode?: string;
  settlementCurrencyCode?: string;
  createdBy: string;
  createdAt: string;
  flights: TravelFlightResponse[];
  members: TravelMemberResponse[];
};

export type TravelSummary = {
  id: string;
  title: string;
  destination: string | null;
  startDate: string | null;
  endDate: string | null;
  createdAt: string;
  adultCount: number;
  childCount: number;
  flightCount: number;
};

export type GoogleCalendarEvent = {
  googleEventId?: string;
  title: string;
  description?: string;
  location?: string;
  startTime?: string;
  endTime?: string;
  isAllDay: boolean;
};

export type SyncToGoogleCalendarRequest = {
  accessToken: string;
  title: string;
  description?: string;
  location?: string;
  startTime: string;
  endTime: string;
  isAllDay: boolean;
};
