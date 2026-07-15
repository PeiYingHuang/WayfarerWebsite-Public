import type {
  Traveller
} from "@/types/domain";
import { readEnvelope, withBearer } from "@/lib/api/core";

export async function getMyProfile(token: string) {
  const response = await fetch("/api/me/profile", {
    method: "GET",
    headers: withBearer(token),
  });

  return readEnvelope<Traveller>(response);
}

export async function updateMyProfile(token: string, payload: { displayName: string }) {
  const response = await fetch("/api/me/profile", {
    method: "PUT",
    headers: {
      ...withBearer(token),
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  return readEnvelope<boolean>(response);
}

export async function changeMyPassword(token: string, payload: { currentPassword: string; newPassword: string }) {
  const response = await fetch("/api/me/password", {
    method: "PUT",
    headers: {
      ...withBearer(token),
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  return readEnvelope<boolean>(response);
}

export async function getMyFriends(token: string) {
  const response = await fetch("/api/me/friends", {
    method: "GET",
    headers: withBearer(token),
  });

  return readEnvelope<Traveller[]>(response);
}