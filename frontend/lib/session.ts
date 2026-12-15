import "server-only";
import { cache } from "react";
import { apiFetch, ApiError } from "./api";
import { notFound, redirect } from "next/navigation";

const ADMIN_ROLE = "admin";

export type SessionUser = {
	id: number;
	email: string;
	firstName: string;
	lastName: string;
	roles: string[];
};

export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
	try {
		return await apiFetch<SessionUser>("/auth/me");
	} catch (error) {
		if (error instanceof ApiError && error.status === 401) return null;
		throw error;
	}
});

export const getOptionalUser = cache(async (): Promise<SessionUser | null> => {
	try {
		return await getCurrentUser();
	} catch {
		return null;
	}
});

export async function requireUser(): Promise<SessionUser> {
	const user = await getCurrentUser();
	if (!user) redirect("/connexion");
	return user;
}

export function isAdmin(user: SessionUser | null): boolean {
	return user?.roles.includes(ADMIN_ROLE) ?? false;
}

export async function requireAdmin(): Promise<SessionUser> {
	const user = await requireUser();
	if (!isAdmin(user)) notFound();
	return user;
}
