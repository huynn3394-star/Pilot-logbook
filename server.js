import {assertV14Bundle} from './lib/v14-bundle.js';
import http from "node:http";
import {weatherBatchResponse} from "./lib/weather-batch.js";
import {WeatherTrendService} from "./lib/weather-trend.js";
import {createFlightTracking} from "./lib/flight-tracking.js";
import {TropopauseService} from "./lib/tropopause.js";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { WeatherService } from "./lib/weather.js";
import { AirportReviewService } from "./lib/airport-review.js";
import { AirportVariationService } from "./lib/airport-variation.js";
import {createFirebaseAuthHandler,readFirebaseConfig} from "./lib/firebase-auth.js";
import { readATPLImage } from "./lib/atpl-media.js";
import {createAdminService} from './lib/admin.js';
import {createStaticResponder} from './lib/static-response.js';
const here = path.dirname(fileURLToPath(import.meta.url));
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webmanifest": "application/manifest+json",
  ".wasm": "application/wasm",
  ".gz": "application/gzip",
};
export function createServer({ weather = new WeatherService(), weatherTrend = new WeatherTrendService(), tropopause = new TropopauseService(), airportReview = new AirportReviewService(), airportVariation = new AirportVariationService(), firebaseConfig=readFirebaseConfig(), firebaseFetch=fetch, adminService, flightTracking=createFlightTracking() } = {}) {
  assertV14Bundle(here,firebaseConfig);
  const authHandler=createFirebaseAuthHandler({config:firebaseConfig,fetchImpl:firebaseFetch});
  const admin=adminService||createAdminService({firebaseConfig});
  const staticResponse=createStaticResponder();
  const server=http.createServer(async (req, res) => {
    const security = {
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      "Permissions-Policy": "geolocation=(), microphone=()",
      "X-Frame-Options": "DENY",
    };
    const send = (status, body, extra = {}) => {
      res.writeHead(status, { ...security, ...extra });
      res.end(body);
    };
    try {
      const url = new URL(req.url, "http://localhost");
      // Only this origin can embed app/quiz documents as companion views.
      if(['/','/index.html','/atpl/','/atpl/index.html'].includes(url.pathname)||/^\/atpl\/banks\/[A-Za-z0-9._-]+\.html$/.test(url.pathname)){
        security['X-Frame-Options']='SAMEORIGIN';
        security['Content-Security-Policy']="frame-ancestors 'self'";
      }
      res.once('finish',()=>admin.observe(url.pathname,res.statusCode));
      if(await admin.handle(req,res,url))return;
      if(await authHandler(req,res,url))return;
      if (!["GET", "HEAD"].includes(req.method))
        return send(405, "Method not allowed");
      if (url.pathname === "/api/health")
        return send(
          200,
          JSON.stringify({
            ok: true,
            app: "avilog-preview",
            version: "0.1.0",
            storage: "browser-local",
          }),
          { "Content-Type": "application/json", "Cache-Control": "no-store" },
        );
      if (url.pathname === "/api/flight-tracking") {
        if(req.method!=="GET")return send(405,JSON.stringify({error:"Method not allowed"}),{"Content-Type":"application/json","Cache-Control":"no-store"});
        const data=await flightTracking.get(url.searchParams.get("flight"));
        return send(200,JSON.stringify(data),{"Content-Type":"application/json","Cache-Control":"no-store"});
      }
      if (url.pathname === "/api/tropopause") {
        const data=await tropopause.get((url.searchParams.get("station")||"").toUpperCase());return send(200,JSON.stringify(data),{"Content-Type":"application/json","Cache-Control":"no-store"});
      }
      if (url.pathname === "/api/airport-variation") {
        const station=(url.searchParams.get("station")||"").toUpperCase();
        if(!/^[A-Z]{4}$/.test(station))return send(400,JSON.stringify({error:"ICAO required"}),{"Content-Type":"application/json","Cache-Control":"no-store"});
        const value=airportVariation.enabled?await airportVariation.get(await airportReview.get(station)):null;
        return send(200,JSON.stringify({station,enabled:airportVariation.enabled,variation:value}),{"Content-Type":"application/json","Cache-Control":"no-store"});
      }
      if (url.pathname === "/api/airport-review") {
        if(url.searchParams.has("stations")){const data=await airportReview.getMany((url.searchParams.get("stations")||"").toUpperCase().split(","));return send(200,JSON.stringify(data),{"Content-Type":"application/json","Cache-Control":"no-store"});}
        const data=await airportReview.get((url.searchParams.get("station")||"").toUpperCase());
        return send(200,JSON.stringify(data),{"Content-Type":"application/json","Cache-Control":"no-store"});
      }
      if (url.pathname === "/api/weather-trend") {
        if(req.method!=="GET")return send(405,JSON.stringify({error:"Method not allowed"}),{"Content-Type":"application/json","Cache-Control":"no-store"});
        return send(200,JSON.stringify(await weatherTrend.response(url.searchParams)),{"Content-Type":"application/json","Cache-Control":"no-store"});
      }
      if (url.pathname === "/api/weather") {
        if(url.searchParams.has("stations")){
          const result=await weatherBatchResponse(weather,url.searchParams);
          return send(200,JSON.stringify(result),{"Content-Type":"application/json","Cache-Control":"no-store"});
        }
        const data = await weather.get(
          (url.searchParams.get("station") || "").toUpperCase(),
          {force:url.searchParams.get('refresh')==='1'},
        );
        return send(200, JSON.stringify(data), {
          "Content-Type": "application/json",
          "Cache-Control": "no-store",
        });
      }
      if(url.pathname==='/admin')return send(302,null,{'Location':'/admin/','Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow'});
      if (url.pathname.startsWith("/atpl/media/")) {
        const filename = url.pathname.slice("/atpl/media/".length);
        const bytes = await readATPLImage(filename);
        if (!bytes) return send(404, "Not found");
        return send(200, req.method === "HEAD" ? null : bytes, {
          "Content-Type": types[path.extname(filename)],
          "Content-Length": bytes.length,
          "Cache-Control": "public, max-age=31536000, immutable",
        });
      }
      const mappings = [
        ["/vendor/pdfjs/", path.join(here, "node_modules/pdfjs-dist")],
        [
          "/vendor/tesseract/",
          path.join(here, "node_modules/tesseract.js/dist"),
        ],
        [
          "/vendor/tesseract-core/",
          path.join(here, "node_modules/tesseract.js-core"),
        ],
      ];
      let root = path.join(here, "public"),
        rel = decodeURIComponent(url.pathname).replace(/^\//, "");
      for (const [prefix, dir] of mappings)
        if (url.pathname.startsWith(prefix)) {
          root = dir;
          rel = decodeURIComponent(url.pathname.slice(prefix.length));
          break;
        }
      if (!rel) rel = "index.html";
      if (rel.endsWith("/")) rel += "index.html";
      if (
        rel.split("/").some((x) => x === ".." || x.startsWith(".")) ||
        rel.includes("\\") ||
        rel.includes("\0")
      )
        return send(404, "Not found");
      const file = path.resolve(root, rel);
      if (!file.startsWith(root + path.sep)) return send(404, "Not found");
      const data = await readFile(file);
      const isAdmin=rel.startsWith('admin/'),type=types[path.extname(file)]||'application/octet-stream';
      const response=isAdmin?{status:200,body:req.method==='HEAD'?null:data,headers:{'Cache-Control':'no-store, max-age=0'}}:await staticResponse(req,data,{
        compress:/^(text\/|application\/(javascript|json|manifest\+json))/.test(type),
        // These content-versioned public banks keep exactly the same source bytes.
        immutable:root===path.join(here,'public')&&/^atpl\/banks\/[A-Z]{2,4}-[a-f0-9]{16}\.html$/.test(rel),
      });
      send(response.status, response.body, {
        "Content-Type": types[path.extname(file)] || "application/octet-stream",
        ...response.headers,
        ...(rel==='sw.js'?{'Cache-Control':'no-cache'}:{}),
        ...(rel.startsWith('admin/')?{'X-Robots-Tag':'noindex, nofollow','Content-Security-Policy':"frame-ancestors 'none'"}:{}),
      });
    } catch (e) {
      const status =
        e.status || (e.code === "ENOENT" || e.code === "EISDIR" ? 404 : 500);
      send(
        status,
        JSON.stringify({ error: status === 500 ? "Server error" : e.message }),
        { "Content-Type": "application/json", "Cache-Control": "no-store" },
      );
    }
  });
  server.once('close',()=>admin.close());
  return server;
}
if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const port = Number(process.env.PORT || 3000);
  createServer().listen(port, "0.0.0.0", () =>
    console.log(`AviLog listening at http://localhost:${port}`),
  );
}
