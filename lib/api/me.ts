import type {
  Traveller
} from "@/types/domain";
import { readEnvelope } from "@/lib/api/core";

export async function getMyProfile() {
  const response = await fetch("/api/me/profile", {
    method: "GET",
  });

  return readEnvelope<Traveller>(response);
}

export async function updateMyProfile(payload: { displayName: string }) {
  const response = await fetch("/api/me/profile", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  return readEnvelope<boolean>(response);
}

export async function changeMyPassword(payload: { currentPassword: string; newPassword: string }) {
  const response = await fetch("/api/me/password", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  return readEnvelope<boolean>(response);
}

export async function getMyFriends() {
  const response = await fetch("/api/me/friends", {
    method: "GET",
  });

  return readEnvelope<Traveller[]>(response);
}