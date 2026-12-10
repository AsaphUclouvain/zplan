import { z } from "zod";
import { NAME_MAX_LENGTH, NAME_MIN_LENGTH } from "./constants";

const nameMessage = `${NAME_MIN_LENGTH} to ${NAME_MAX_LENGTH} characters`;

export const registerSchema = z.object({
    name: z.string().trim().min(NAME_MIN_LENGTH, nameMessage).max(NAME_MAX_LENGTH, nameMessage),
    email: z.email(),
    password: z.string().min(1, "Required")
})

export const loginSchema = z.object({
    email: z.email(),
    password: z.string().min(1, "Required"),
})
