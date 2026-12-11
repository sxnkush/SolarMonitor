import mongoose from "mongoose";
const schema = new mongoose.Schema({
  deviceId: {type:String, required:true},
  temperature: {type:Number, default:null},
  humidity: {type:Number, default:null},
  current: {type:Number, default:null},
  voltage: {type:Number, default:null},
  power: {type:Number, default:null},
  rssi: {type:Number, required:true}
}, {timestamps:true, versionKey:false});
schema.index({deviceId:1, createdAt:-1});
export default mongoose.model("Reading", schema);
