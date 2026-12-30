import { apiRequest } from "./api";

export async function loginUser(username, password) {
  const data = await apiRequest("auth/login/", {
    method: "POST",
    body: JSON.stringify({
      username,
      password,
    }),
  });

  sessionStorage.setItem("token", data.token);

  return data;
}

export async function getCurrentUser() {
  return await apiRequest("auth/me/");
}

export async function logoutUser() {
  try {
    await apiRequest("auth/logout/", {
      method: "POST",
    });
  } finally {
    sessionStorage.removeItem("token");
  }
}