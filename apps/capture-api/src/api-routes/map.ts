import express from "express";

import type { BoundingBox, ParsedBounds } from "./mapBounds";
import { pool } from "../db";
import { boundsFilterMode, parseBounds } from "./mapBounds";

export type { BoundingBox, ParsedBounds };
export { parseBounds };

const mapRouter = express.Router();

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_PREVIEW_IMAGES = 2;

/**
 * All API routes for this file are prefixed with "/map".
 *   The API calls that associate with map systems should be defined here.
 *   This one will be complex as it handles many layers of relationships and data.
 *   Keep this file clean and organized for ease of finding endpoints and maintaining the codebase.
 */

////////////////////////////
//  HTTP GET Requests     //
////////////////////////////

mapRouter.get("/health", (_req, res) => {
  res.json({ ok: true });
});

/**
 * Returns map nodes combining site locations (from `sites` via PostGIS) with
 * attached non-draft record counts (from `records`).
 * Optional bounding-box filter: `?west=&south=&east=&north=`.
 */
mapRouter.get("/nodes", async (req, res) => {
  const parsedBounds = parseBounds(req.query);
  if (parsedBounds.kind === "invalid") {
    res.status(400).json({ error: parsedBounds.error });
    return;
  }

  const selectColumns = `select s.id as "siteId",
            s.name,
            ST_X(s.location::geometry) as lng,
            ST_Y(s.location::geometry) as lat,
            count(r.id)::int as "recordCount"
       from sites s
       left join records r
         on (r.site_id = s.id::text or r.site_id = s.slug)
        and r.submission <> 'draft'`;

  const mode =
    parsedBounds.kind === "bbox"
      ? boundsFilterMode(parsedBounds.bounds)
      : "world";

  const whereClause =
    mode === "geography"
      ? "where s.location && ST_MakeEnvelope($1, $2, $3, $4, 4326)::geography"
      : mode === "geometry"
        ? "where s.location::geometry && ST_MakeEnvelope($1, $2, $3, $4, 4326)"
        : "";

  const params =
    parsedBounds.kind === "bbox" && mode !== "world"
      ? [
          parsedBounds.bounds.west,
          parsedBounds.bounds.south,
          parsedBounds.bounds.east,
          parsedBounds.bounds.north,
        ]
      : [];

  const { rows } = await pool.query<Record<string, unknown>>(
    `${selectColumns}
      ${whereClause}
      group by s.id, s.name, s.location
      order by s.name asc`,
    params,
  );

  res.status(200).json(
    rows.map((row) => ({
      siteId: String(row.siteId),
      name: String(row.name),
      coordinates: [Number(row.lng), Number(row.lat)] as [number, number],
      recordCount: Number(row.recordCount),
    })),
  );
});

/**
 * Returns hover preview metadata for a single site node, including up to two
 * attached images when servable URLs are present in `image_records`.
 */
mapRouter.get("/nodes/:siteId/preview", async (req, res) => {
  const { siteId } = req.params;
  if (typeof siteId !== "string" || siteId.trim().length === 0) {
    res.status(404).json({ error: "Site not found." });
    return;
  }

  const isUuid = UUID_PATTERN.test(siteId);
  const siteQuery = isUuid
    ? `select id, slug, name from sites where id = $1::uuid`
    : `select id, slug, name from sites where slug = $1`;

  const siteResult = await pool.query<Record<string, unknown>>(siteQuery, [
    siteId,
  ]);
  const foundSite = siteResult.rows[0];
  if (!foundSite) {
    res.status(404).json({ error: "Site not found." });
    return;
  }

  const resolvedId = String(foundSite.id);
  const resolvedSlug = String(foundSite.slug);

  const imageResult = await pool.query<Record<string, unknown>>(
    `select ir.id,
            ir.storage_key,
            ir.original_filename,
            r.note
       from image_records ir
       join records r on r.id = ir.record_id
      where (r.site_id = $1 or r.site_id = $2)
        and r.submission <> 'draft'
        and ir.storage_key is not null
        and (ir.storage_key like 'http://%' or ir.storage_key like 'https://%' or ir.storage_key like '/%')
      order by r.created_at desc
      limit $3`,
    [resolvedId, resolvedSlug, MAX_PREVIEW_IMAGES],
  );

  const images = imageResult.rows.map((row) => ({
    id: String(row.id),
    url: String(row.storage_key),
    alt:
      (typeof row.note === "string" && row.note.trim()) ||
      (typeof row.original_filename === "string" &&
        row.original_filename.trim()) ||
      `Photo from ${String(foundSite.name)}`,
  }));

  res.status(200).json({
    siteId: resolvedId,
    name: String(foundSite.name),
    images,
  });
});

////////////////////////////
//  HTTP POST Requests    //
////////////////////////////

////////////////////////////
//  HTTP PUT Requests     //
////////////////////////////

////////////////////////////
//  HTTP PATCH Requests   //
////////////////////////////

////////////////////////////
//  HTTP DELETE Requests  //
////////////////////////////

/**
 * DO NOT REMOVE THIS EXPORT. It links this page to index.ts for API routing. Removing this will disconnect this file.
 */
export { mapRouter };
