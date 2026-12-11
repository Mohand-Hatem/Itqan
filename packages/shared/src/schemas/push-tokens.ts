import { z } from "zod";

export const RegisterPushTokenSchema = z
  .object({
    token: z.string().trim().min(20).max(512),
  })
  .strict();

export type RegisterPushTokenDto = z.infer<typeof RegisterPushTokenSchema>;

export const RegisterPushTokenResponseSchema = z.object({
  id: z.string().uuid(),
  deviceId: z.string().uuid().nullable(),
  createdAt: z.coerce.date(),
});

export type RegisterPushTokenResponseDto = z.infer<typeof RegisterPushTokenResponseSchema>;

export const DeletePushTokenSchema = z
  .object({
    token: z.string().trim().min(20).max(512),
  })
  .strict();

export type DeletePushTokenDto = z.infer<typeof DeletePushTokenSchema>;

export const DeletePushTokenResponseSchema = z.object({
  deleted: z.boolean(),
});

export type DeletePushTokenResponseDto = z.infer<typeof DeletePushTokenResponseSchema>;

export const FirebaseWebConfigSchema = z.object({
  apiKey: z.string().min(1),
  authDomain: z.string().min(1),
  projectId: z.string().min(1),
  messagingSenderId: z.string().min(1),
  appId: z.string().min(1),
  vapidKey: z.string().min(1),
});

export type FirebaseWebConfig = z.infer<typeof FirebaseWebConfigSchema>;

export const PushConfigResponseSchema = z.object({
  enabled: z.boolean(),
  config: FirebaseWebConfigSchema.nullable(),
});

export type PushConfigResponseDto = z.infer<typeof PushConfigResponseSchema>;
