"use client";

import { useCallback, useMemo } from "react";
import { useApp } from "@/components/app-provider";
import {
  changeMyPassword as changeMyPasswordApi,
  getMyProfile as getMyProfileApi,
  updateMyProfile as updateMyProfileApi,
  getMyFriends as getMyFriendsApi
} from "@/lib/api/me";
import {
  deleteGoogleCalendarEvent as deleteGoogleCalendarEventApi,
  fetchGoogleCalendarEvents as fetchGoogleCalendarEventsApi,
  pushGoogleCalendarEvent as pushGoogleCalendarEventApi,
  updateGoogleCalendarEvent as updateGoogleCalendarEventApi,
} from "@/lib/api/google";
import {
  fetchCurrencies as fetchCurrenciesApi,
  fetchExchangeRate as fetchExchangeRateApi,
  fetchIataInfo as fetchIataInfoApi,
} from "@/lib/api/config";
import {
  createTravel as createTravelApi,
  deleteTravel as deleteTravelApi,
  getTravel as getTravelApi,
  getTravels as getTravelsApi,
  getTravelsSummary as getTravelsSummaryApi,
  updateTravel as updateTravelApi,
} from "@/lib/api/travel";
import {
  generateAiItinerary as generateAiItineraryApi,
  getItinerary as getItineraryApi,
  upsertItinerary as upsertItineraryApi,
} from "@/lib/api/itinerary";
import {
  getTravellerByEmail as getTravellerByEmailApi
} from "@/lib/api/traveller";
import {
  createExpense as createExpenseApi,
  deleteExpense as deleteExpenseApi,
  getByTravelId as getByTravelIdApi,
  getExpenseById as getExpenseByIdApi,
  getCalculateSettlements as getCalculateSettlementsApi,
  getMemberExpense as getMemberExpenseApi,
  updateExpense as updateExpenseApi,
  exportMemberExpense as exportMemberExpenseApi
} from "@/lib/api/expense";
import { parseReceipt as parseReceiptApi } from "@/lib/api/ocr";
import type {
  CreateExpenseRequest,
  SyncToGoogleCalendarRequest,
  UpsertItineraryBatchRequest,
  UpsertTravelRequest,
  UpdateExpenseRequest,
} from "@/types/domain";

export function useApi() {
  const { getAccessToken } = useApp();

  const getMyProfile = useCallback(async () => {
    const token = await getAccessToken();
    return getMyProfileApi(token);
  }, [getAccessToken]);

  const updateMyProfile = useCallback(async (payload: { displayName: string }) => {
    const token = await getAccessToken();
    return updateMyProfileApi(token, payload);
  }, [getAccessToken]);

  const changeMyPassword = useCallback(async (payload: { currentPassword: string; newPassword: string }) => {
    const token = await getAccessToken();
    return changeMyPasswordApi(token, payload);
  }, [getAccessToken]);

  const getMyFriends = useCallback(async () => {
    const token = await getAccessToken();
    return getMyFriendsApi(token);
  }, [getAccessToken]);

  const fetchGoogleCalendarEvents = useCallback(async (payload: {
    googleAccessToken: string;
    timeMin: string;
    timeMax: string;
  }) => {
    const token = await getAccessToken();
    return fetchGoogleCalendarEventsApi({ token, ...payload });
  }, [getAccessToken]);

  const pushGoogleCalendarEvent = useCallback(async (body: SyncToGoogleCalendarRequest) => {
    const token = await getAccessToken();
    return pushGoogleCalendarEventApi({ token, body });
  }, [getAccessToken]);

  const updateGoogleCalendarEvent = useCallback(async (payload: {
    googleAccessToken: string;
    googleEventId: string;
    body: SyncToGoogleCalendarRequest;
  }) => {
    const token = await getAccessToken();
    return updateGoogleCalendarEventApi({ token, ...payload });
  }, [getAccessToken]);

  const deleteGoogleCalendarEvent = useCallback(async (payload: {
    googleAccessToken: string;
    googleEventId: string;
  }) => {
    const token = await getAccessToken();
    return deleteGoogleCalendarEventApi({ token, ...payload });
  }, [getAccessToken]);

  const fetchIataInfo = useCallback(async (iataCode: string) => {
    const token = await getAccessToken();
    return fetchIataInfoApi(token, iataCode);
  }, [getAccessToken]);

  const fetchCurrencies = useCallback(async () => {
    const token = await getAccessToken();
    return fetchCurrenciesApi(token);
  }, [getAccessToken]);

  const fetchExchangeRate = useCallback(async (consumptionCurrencyCode: string, settlementCurrencyCode: string) => {
    const token = await getAccessToken();
    return fetchExchangeRateApi(token, consumptionCurrencyCode, settlementCurrencyCode);
  }, [getAccessToken]);

  const getTravels = useCallback(async () => {
    const token = await getAccessToken();
    return getTravelsApi(token);
  }, [getAccessToken]);

  const getTravelsSummary = useCallback(async () => {
    const token = await getAccessToken();
    return getTravelsSummaryApi(token);
  }, [getAccessToken]);

  const getTravel = useCallback(async (travelId: string, options?: { force?: boolean }) => {
    const token = await getAccessToken();
    return getTravelApi(token, travelId, options);
  }, [getAccessToken]);

  const createTravel = useCallback(async (payload: UpsertTravelRequest) => {
    const token = await getAccessToken();
    return createTravelApi(token, payload);
  }, [getAccessToken]);

  const updateTravel = useCallback(async (id: string, payload: UpsertTravelRequest) => {
    const token = await getAccessToken();
    return updateTravelApi(token, id, payload);
  }, [getAccessToken]);

  const deleteTravel = useCallback(async (id: string) => {
    const token = await getAccessToken();
    return deleteTravelApi(token, id);
  }, [getAccessToken]);

  const getTravellerByEmail = useCallback(async (email: string) => {
    const token = await getAccessToken();
    return getTravellerByEmailApi(token, email);
  }, [getAccessToken]);

  const getItinerary = useCallback(async (travelId: string) => {
    const token = await getAccessToken();
    return getItineraryApi(token, travelId);
  }, [getAccessToken]);

  const upsertItinerary = useCallback(async (travelId: string, payload: UpsertItineraryBatchRequest) => {
    const token = await getAccessToken();
    return upsertItineraryApi(token, travelId, payload);
  }, [getAccessToken]);

  const generateAiItinerary = useCallback(async (travelId: string, userPreferences: string) => {
    const token = await getAccessToken();
    return generateAiItineraryApi(token, travelId, userPreferences);
  }, [getAccessToken]);

  const createExpense = useCallback(async (payload: CreateExpenseRequest, receiptFiles?: File[]) => {
    const token = await getAccessToken();
    return createExpenseApi(token, payload, receiptFiles);
  }, [getAccessToken]);

  const parseReceipt = useCallback(async (images: File | File[], currency?: string) => {
    const token = await getAccessToken();
    return parseReceiptApi(token, images, currency);
  }, [getAccessToken]);

  const getByTravelId = useCallback(async (travelId: string) => {
    const token = await getAccessToken();
    return getByTravelIdApi(token, travelId);
  }, [getAccessToken]);

  const getExpenseById = useCallback(async (id: string) => {
    const token = await getAccessToken();
    return getExpenseByIdApi(token, id);
  }, [getAccessToken]);

  const updateExpense = useCallback(async (id: string, payload: UpdateExpenseRequest) => {
    const token = await getAccessToken();
    return updateExpenseApi(token, id, payload);
  }, [getAccessToken]);

  const deleteExpense = useCallback(async (id: string) => {
    const token = await getAccessToken();
    return deleteExpenseApi(token, id);
  }, [getAccessToken]);

  const getCalculateSettlements = useCallback(async (travelId: string) => {
    const token = await getAccessToken();
    return getCalculateSettlementsApi(token, travelId);
  }, [getAccessToken]);

  const getMemberExpense = useCallback(async (travelId: string) => {
    const token = await getAccessToken();
    return getMemberExpenseApi(token, travelId);
  }, [getAccessToken]);
  const exportMemberExpense = useCallback(async (memberId: string) => {
    const token = await getAccessToken();
    return exportMemberExpenseApi(token, memberId);
  }, [getAccessToken]);

  return useMemo(
    () => ({
      getMyProfile,
      updateMyProfile,
      changeMyPassword,
      getMyFriends,
      fetchGoogleCalendarEvents,
      pushGoogleCalendarEvent,
      updateGoogleCalendarEvent,
      deleteGoogleCalendarEvent,
      fetchIataInfo,
      fetchCurrencies,
      fetchExchangeRate,
      getTravels,
      getTravelsSummary,
      getTravel,
      createTravel,
      updateTravel,
      deleteTravel,
      getTravellerByEmail,
      getItinerary,
      upsertItinerary,
      generateAiItinerary,
      createExpense,
      parseReceipt,
      getByTravelId,
      getExpenseById,
      updateExpense,
      deleteExpense,
      getCalculateSettlements,
      getMemberExpense,
      exportMemberExpense,
    }),
    [
      getMyProfile,
      updateMyProfile,
      changeMyPassword,
      getMyFriends,
      fetchGoogleCalendarEvents,
      pushGoogleCalendarEvent,
      updateGoogleCalendarEvent,
      deleteGoogleCalendarEvent,
      fetchIataInfo,
      fetchCurrencies,
      fetchExchangeRate,
      getTravels,
      getTravelsSummary,
      getTravel,
      createTravel,
      updateTravel,
      deleteTravel,
      getTravellerByEmail,
      getItinerary,
      upsertItinerary,
      generateAiItinerary,
      createExpense,
      parseReceipt,
      getByTravelId,
      getExpenseById,
      updateExpense,
      deleteExpense,
      getCalculateSettlements,
      getMemberExpense,
      exportMemberExpense,
    ],
  );
}
