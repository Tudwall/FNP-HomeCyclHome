import { z } from "zod";

export const selectedId = (message: string) =>
	z.coerce.number({ error: message }).int(message).positive(message);
