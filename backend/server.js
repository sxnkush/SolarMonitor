import express from "express";
import mongoose from "mongoose";
import {timingSafeEqual} from "node:crypto";
import {existsSync} from "node:fs";
import {fileURLToPath} from "node:url";
import path from "node:path";
import Reading from "./model.js";
import {validateReading} from "./validation.js";

const {MONGODB_URI, DEVICE_API_KEY, PORT=5000} = process.env;
if (!MONGODB_URI || !DEVICE_API_KEY || DEVICE_API_KEY.length < 16 || DEVICE_API_KEY.startsWith("replace-this")) {
  throw new Error("Set MONGODB_URI and a unique DEVICE_API_KEY (at least 16 characters)");
}
const app = express();
app.disable("x-powered-by");
app.use(express.json({limit:"4kb"}));
function authorized(req) {
  const provided = Buffer.from(req.get("x-device-key") || "");
  const expected = Buffer.from(DEVICE_API_KEY);
  return provided.length === expected.length && timingSafeEqual(provided, expected);
}
app.get("/api/health", (req,res) => res.status(mongoose.connection.readyState===1?200:503).json({database:mongoose.connection.readyState===1?"connected":"unavailable"}));
app.post("/api/readings", async (req,res) => {
  if (!authorized(req)) return res.status(401).json({error:"Invalid device key"});
  let reading;
  try {reading=validateReading(req.body)} catch(e) {return res.status(400).json({error:e.message})}
  const saved=await Reading.create(reading);
  res.status(201).json({id:saved._id, receivedAt:saved.createdAt});
});
function deviceId(req,res) {
  const id=req.query.deviceId ?? "SOLAR_01";
  if(typeof id!=="string" || !/^[A-Za-z0-9_-]{1,32}$/.test(id)){
    res.status(400).json({error:"Invalid deviceId"});return null;
  }
  return id;
}
app.get("/api/readings/latest", async(req,res) => {
  const id=deviceId(req,res); if(!id)return;
  res.json(await Reading.findOne({deviceId:id}).sort({createdAt:-1,_id:-1}).lean());
});
app.get("/api/readings", async(req,res) => {
  const id=deviceId(req,res);if(!id)return;
  const limit=Number(req.query.limit ?? 120);
  if(!Number.isInteger(limit)||limit<1||limit>500)return res.status(400).json({error:"limit must be 1–500"});
  const rows=await Reading.find({deviceId:id}).sort({createdAt:-1,_id:-1}).limit(limit).lean();
  res.json(rows.reverse());
});
app.use("/api",(req,res)=>res.status(404).json({error:"Unknown endpoint"}));
const dist=fileURLToPath(new URL("../frontend/dist/",import.meta.url));
if(existsSync(path.join(dist,"index.html"))){
  app.use(express.static(dist));
  app.get("/", (req,res)=>res.sendFile(path.join(dist,"index.html")));
}
app.use((err,req,res,next)=>{
  console.error(err.message);
  res.status(err.status===400?400:err.status===413?413:500).json({error:err.status===400?"Invalid JSON":err.status===413?"Payload too large":"Server error"});
});
await mongoose.connect(MONGODB_URI,{serverSelectionTimeoutMS:10000});
app.listen(Number(PORT),"0.0.0.0",()=>console.log("API listening on port "+PORT));
