import { z } from "zod";

export const importRowSchema = z.object({
  rowKey: z.string(),
  dtProcessing: z.string(),
  contextType: z.string(),
  hasError: z.union([z.boolean(), z.number()]),
  orderNumber: z.string().nullable().optional(),
  xmlReturnPreview: z.string().nullable().optional(),
  xmlDataPreview: z.string().nullable().optional()
});

export const listResponseSchema = z.object({
  page: z.number(),
  limit: z.number(),
  totalCount: z.number(),
  rows: z.array(importRowSchema)
});

export const detailResponseSchema = z.object({
  row: z.record(z.any()).and(importRowSchema).and(
    z.object({
      xmlReturnFull: z.string().nullable().optional(),
      xmlDataFull: z.string().nullable().optional(),
      metricsMessage: z.string().nullable().optional(),
      extRef: z.string().nullable().optional(),
      idImportData: z.union([z.string(), z.number()]).nullable().optional(),
      returnCode: z.union([z.string(), z.number()]).nullable().optional()
    })
  )
});

export const featuresSchema = z.object({
  orderNumberEnabled: z.boolean(),
  xmlReturnEnabled: z.boolean(),
  xmlDataEnabled: z.boolean(),
  sseEnabled: z.boolean()
});

export type ImportRow = z.infer<typeof importRowSchema>;
export type ImportDetail = z.infer<typeof detailResponseSchema>;
export type Features = z.infer<typeof featuresSchema>;
export type ListResponse = z.infer<typeof listResponseSchema>;
