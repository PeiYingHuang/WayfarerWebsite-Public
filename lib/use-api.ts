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
  const { ensureSession } = useApp();

  const getMyProfile = useCallback(async () => {
    await ensureSession();
    return getMyProfileApi();
  }, [ensureSession]);

  const updateMyProfile = useCallback(async (payload: { displayName: string }) => {
    await ensureSession();
    return updateMyProfileApi(payload);
  }, [ensureSession]);

  const changeMyPassword = useCallback(async (payload: { currentPassword: string; newPassword: string }) => {
    await ensureSession();
    return changeMyPasswordApi(payload);
  }, [ensureSession]);

  const getMyFriends = useCallback(async () => {
    await ensureSession();
    return getMyFriendsApi();
  }, [ensureSession]);

  const fetchGoogleCalendarEvents = useCallback(async (payload: {
    googleAccessToken: string;
    timeMin: string;
    timeMax: string;
  }) => {
    await ensureSession();
    return fetchGoogleCalendarEventsApi(payload);
  }, [ensureSession]);

  const pushGoogleCalendarEvent = useCallback(async (body: SyncToGoogleCalendarRequest) => {
    await ensureSession();
    return pushGoogleCalendarEventApi({ body });
  }, [ensureSession]);

  const updateGoogleCalendarEvent = useCallback(async (payload: {
    googleAccessToken: string;
    googleEventId: string;
    body: SyncToGoogleCalendarRequest;
  }) => {
    await ensureSession();
    return updateGoogleCalendarEventApi(payload);
  }, [ensureSession]);

  const deleteGoogleCalendarEvent = useCallback(async (payload: {
    googleAccessToken: string;
    googleEventId: string;
  }) => {
    await ensureSession();
    return deleteGoogleCalendarEventApi(payload);
  }, [ensureSession]);

  const fetchIataInfo = useCallback(async (iataCode: string) => {
    await ensureSession();
    return fetchIataInfoApi(iataCode);
  }, [ensureSession]);

  const fetchCurrencies = useCallback(async () => {
    await ensureSession();
    return fetchCurrenciesApi();
  }, [ensureSession]);

  const fetchExchangeRate = useCallback(async (consumptionCurrencyCode: string, settlementCurrencyCode: string) => {
    await ensureSession();
    return fetchExchangeRateApi(consumptionCurrencyCode, settlementCurrencyCode);
  }, [ensureSession]);

  const getTravels = useCallback(async () => {
    await ensureSession();
    return getTravelsApi();
  }, [ensureSession]);

  const getTravelsSummary = useCallback(async () => {
    await ensureSession();
    return getTravelsSummaryApi();
  }, [ensureSession]);

  const getTravel = useCallback(async (travelId: string, options?: { force?: boolean }) => {
    const currentSession = await ensureSession();
    return getTravelApi(currentSession.traveller.id, travelId, options);
  }, [ensureSession]);

  const createTravel = useCallback(async (payload: UpsertTravelRequest) => {
    await ensureSession();
    return createTravelApi(payload);
  }, [ensureSession]);

  const updateTravel = useCallback(async (id: string, payload: UpsertTravelRequest) => {
    const currentSession = await ensureSession();
    return updateTravelApi(currentSession.traveller.id, id, payload);
  }, [ensureSession]);

  const deleteTravel = useCallback(async (id: string) => {
    await ensureSession();
    return deleteTravelApi(id);
  }, [ensureSession]);

  const getTravellerByEmail = useCallback(async (email: string) => {
    await ensureSession();
    return getTravellerByEmailApi(email);
  }, [ensureSession]);

  const getItinerary = useCallback(async (travelId: string) => {
    await ensureSession();
    return getItineraryApi(travelId);
  }, [ensureSession]);

  const upsertItinerary = useCallback(async (travelId: string, payload: UpsertItineraryBatchRequest) => {
    await ensureSession();
    return upsertItineraryApi(travelId, payload);
  }, [ensureSession]);

  const generateAiItinerary = useCallback(async (travelId: string, userPreferences: string) => {
    await ensureSession();
    return generateAiItineraryApi(travelId, userPreferences);
  }, [ensureSession]);

  const createExpense = useCallback(async (payload: CreateExpenseRequest, receiptFiles?: File[]) => {
    await ensureSession();
    return createExpenseApi(payload, receiptFiles);
  }, [ensureSession]);

  const parseReceipt = useCallback(async (images: File | File[], currency?: string) => {
    await ensureSession();
    return parseReceiptApi(images, currency);
  }, [ensureSession]);

  const getByTravelId = useCallback(async (travelId: string) => {
    await ensureSession();
    return getByTravelIdApi(travelId);
  }, [ensureSession]);

  const getExpenseById = useCallback(async (id: string) => {
    await ensureSession();
    return getExpenseByIdApi(id);
  }, [ensureSession]);

  const updateExpense = useCallback(async (id: string, payload: UpdateExpenseRequest) => {
    await ensureSession();
    return updateExpenseApi(id, payload);
  }, [ensureSession]);

  const deleteExpense = useCallback(async (id: string) => {
    await ensureSession();
    return deleteExpenseApi(id);
  }, [ensureSession]);

  const getCalculateSettlements = useCallback(async (travelId: string) => {
    await ensureSession();
    return getCalculateSettlementsApi(travelId);
  }, [ensureSession]);

  const getMemberExpense = useCallback(async (travelId: string) => {
    await ensureSession();
    return getMemberExpenseApi(travelId);
  }, [ensureSession]);
  const exportMemberExpense = useCallback(async (memberId: string) => {
    await ensureSession();
    return exportMemberExpenseApi(memberId);
  }, [ensureSession]);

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
