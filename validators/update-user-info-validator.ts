import { z } from "zod";

export const UpdateUserInfoSchema = z.object({
    id: z.uuid("Your id must be a valid UUID."),
    name: z
        .string()
        .min(1, "Please enter your name.")
        .min(6, "Your name must have 6 characters or more."),
});

export type UpdateUserInfoInput = z.infer<typeof UpdateUserInfoSchema>;
