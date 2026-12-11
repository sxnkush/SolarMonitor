import test from "node:test";
import assert from "node:assert/strict";
import {validateReading} from "./validation.js";
const sample={deviceId:"SOLAR_01",temperature:28,humidity:50,current:1.5,voltage:18,rssi:-65};
test("computes power on server",()=>assert.equal(validateReading({...sample,power:999}).power,27));
test("preserves invalid/missing sensor flags",()=>assert.equal(validateReading({...sample,voltage:null}).power,null));
test("rejects out of bounds / wrong types",()=>{for(const patch of [{voltage:100},{humidity:-5},{current:"1"},{deviceId:{$ne:"x"}},{rssi:15},{temperature:undefined}])assert.throws(()=>validateReading({...sample,...patch}));});
test("retains signed current",()=>assert.equal(validateReading({...sample,current:-1}).power,-18));
