import sql from "mssql";
import { getPool } from "../db/pool";
import { TABLE_NAME } from "../db/sql";

export type ColumnMeta = {
  name: string;
  type: string;
  nullable: boolean;
};

export async function getColumnsMeta(): Promise<ColumnMeta[]> {
  const pool = await getPool();
  const result = await pool
    .request()
    .query(
      "SELECT c.name, t.name AS type, c.is_nullable AS nullable " +
        "FROM sys.columns c " +
        "JOIN sys.types t ON c.user_type_id = t.user_type_id " +
        `WHERE c.object_id = OBJECT_ID('${TABLE_NAME}') ` +
        "ORDER BY c.column_id"
    );

  return result.recordset.map((r: any) => ({
    name: r.name,
    type: r.type,
    nullable: Boolean(r.nullable)
  }));
}

export async function getPrimaryKeyColumn(): Promise<string | null> {
  const pool = await getPool();
  const result = await pool.request().query(
    "SELECT TOP 1 c.name " +
      "FROM sys.indexes i " +
      "JOIN sys.index_columns ic ON i.object_id = ic.object_id AND i.index_id = ic.index_id " +
      "JOIN sys.columns c ON ic.object_id = c.object_id AND ic.column_id = c.column_id " +
      `WHERE i.is_primary_key = 1 AND i.object_id = OBJECT_ID('${TABLE_NAME}') ` +
      "ORDER BY ic.key_ordinal"
  );

  if (!result.recordset.length) return null;
  return result.recordset[0].name as string;
}

export async function validateColumnExists(columnName: string): Promise<boolean> {
  if (!columnName) return false;
  const pool = await getPool();
  const result = await pool
    .request()
    .input("columnName", sql.NVarChar, columnName)
    .query(
      `SELECT 1 AS ok FROM sys.columns WHERE object_id = OBJECT_ID('${TABLE_NAME}') AND name = @columnName`
    );

  return result.recordset.length > 0;
}

export function columnExists(meta: ColumnMeta[], name: string): boolean {
  if (!name) return false;
  const set = new Set(meta.map((c) => c.name.toLowerCase()));
  return set.has(name.toLowerCase());
}